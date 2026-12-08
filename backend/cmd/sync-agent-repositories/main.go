// Run once from the deployed backend container. Scheduling belongs to the
// workflow, so application restarts never trigger an unexpected catalog refresh.
package main

import (
	"context"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"koinote/backend/internal/config"
	"koinote/backend/internal/db"
	"koinote/backend/internal/server"
)

var errCompatibilityTimeLimit = errors.New("compatibility check time limit reached")

func main() { os.Exit(run()) }

func run() int {
	apply := flag.Bool("apply", false, "Apply verified upstream changes (default: read-only preview)")
	id := flag.Int64("workspace-id", 0, "Only update this system repository (default: all)")
	discover := flag.Bool("discover", false, "Find and publish up to 20 new popular Skills repositories per Shanghai calendar day")
	convertLinks := flag.Bool("convert-public-to-links", false, "Convert publicly available system GitHub mirrors to links; retain unavailable or hidden sources")
	checkKoi := flag.Bool("check-koi-installability", false, "Check Koi AI compatibility only; requires --apply")
	flag.Parse()
	if flag.NArg() != 0 || *id < 0 || (*discover && (*id != 0 || *convertLinks)) || (*checkKoi && (!*apply || *discover || *convertLinks || *id != 0)) {
		fmt.Fprintln(os.Stderr, "Use one mode: --discover, --workspace-id, --convert-public-to-links, or --check-koi-installability --apply; IDs must be nonnegative")
		return 2
	}
	token := strings.TrimSpace(os.Getenv("GITHUB_TOKEN"))
	if token == "" || strings.ContainsAny(token, "\r\n\t ") {
		fmt.Fprintln(os.Stderr, "GITHUB_TOKEN is required; pass credentials through stdin/environment, never flags")
		return 2
	}
	cfg := config.Load()
	if err := cfg.ValidateAgentRepositoryStorage(); err != nil {
		fmt.Fprintln(os.Stderr, "Repository storage configuration is invalid")
		return 2
	}
	signalCtx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	ctx, cancel := context.WithTimeout(signalCtx, time.Hour)
	defer cancel()
	pool, err := db.Connect(ctx, cfg.DatabaseURL)
	if err != nil {
		fmt.Fprintln(os.Stderr, "Cannot connect to the repository database")
		return 1
	}
	defer pool.Close()
	// Never migrate from this command: run only against the deployed schema.
	encoder := json.NewEncoder(os.Stdout)
	app := server.New(cfg, pool)
	var summary any
	checked := 0
	if *convertLinks {
		summary, err = app.ConvertPublicSystemRepositoriesToLinks(ctx, server.SystemRepositoryLinkOptions{
			Apply: *apply, WorkspaceID: *id, GitHubToken: token,
			OnResult: func(result server.SystemRepositoryLinkResult) {
				if encoder.Encode(result) != nil {
					cancel()
				}
			},
		})
	} else if *discover {
		summary, err = app.DiscoverSystemAgentRepositories(ctx, server.SystemRepositoryDiscoveryOptions{
			Apply: *apply, LinkOnly: true, GitHubToken: token,
			OnResult: func(result server.SystemRepositoryDiscoveryResult) {
				if encoder.Encode(result) != nil {
					cancel()
				}
			},
		})
	} else if !*checkKoi {
		summary, err = app.SyncSystemAgentRepositories(ctx, server.SystemRepositorySyncOptions{
			Apply: *apply, WorkspaceID: *id, GitHubToken: token,
			OnResult: func(result server.SystemRepositorySyncResult) {
				if encoder.Encode(result) != nil {
					cancel()
				}
			},
		})
	}
	var checkErr error
	if *checkKoi || (*apply && *id == 0 && !*convertLinks && (err == nil || errors.Is(err, server.ErrSystemRepositoriesNeedAttention))) {
		checked, checkErr = checkCompatibilityWithin(ctx, 10*time.Minute, func(ctx context.Context) (int, error) {
			return app.RefreshAgentRepositoryKoiInstallability(ctx, token)
		})
	}
	return finishMaintenance(os.Stdout, os.Stderr, summary, *apply, checked, err, checkErr)
}

func checkCompatibilityWithin(ctx context.Context, limit time.Duration, check func(context.Context) (int, error)) (int, error) {
	checkCtx, cancel := context.WithTimeoutCause(ctx, limit, errCompatibilityTimeLimit)
	defer cancel()
	checked, err := check(checkCtx)
	if errors.Is(err, context.DeadlineExceeded) && context.Cause(checkCtx) == errCompatibilityTimeLimit {
		return checked, errCompatibilityTimeLimit
	}
	return checked, err
}

func finishMaintenance(stdout, stderr io.Writer, summary any, applied bool, checked int, err, checkErr error) int {
	deferred := true
	switch {
	case errors.Is(checkErr, errCompatibilityTimeLimit):
		fmt.Fprintln(stderr, "Compatibility check time limit reached; saved results are retained and pending checks remain eligible for a later maintenance run")
	case errors.Is(checkErr, server.ErrKoiInstallabilityDeferred):
		fmt.Fprintf(stderr, "Compatibility checks deferred because GitHub is temporarily unavailable (code=%s); saved results for deferred checks are retained and pending checks remain eligible for a later maintenance run\n", server.SystemRepositoryErrorCode(checkErr))
	default:
		deferred = false
		if checkErr != nil {
			err = checkErr
		}
	}
	if encodeErr := json.NewEncoder(stdout).Encode(map[string]any{"summary": summary, "applied": applied, "compatibilityChecks": checked, "compatibilityDeferred": deferred}); encodeErr != nil {
		return 1
	}
	if err != nil {
		if errors.Is(err, server.ErrSystemRepositoriesNeedAttention) {
			// Every failure is a permanent upstream state that no retry can clear.
			// The sweep itself succeeded, so stay quiet instead of mailing the
			// operator once per night until the entries are retired by hand.
			fmt.Fprintln(stderr, "System repository maintenance completed; entries listed with status=failed need attention and were left unchanged")
			return 0
		}
		// Classify instead of printing the raw error: database/network errors can
		// contain connection details or credentials. The code keeps the log
		// actionable, which a bare "did not complete" does not.
		fmt.Fprintf(stderr, "System repository maintenance did not complete successfully (code=%s); see the results and summary\n", server.SystemRepositoryErrorCode(err))
		return 1
	}
	return 0
}
