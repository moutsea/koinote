package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"testing"
	"time"

	"koinote/backend/internal/server"
)

func TestCheckCompatibilityWithinDefersOnlyItsOwnDeadline(t *testing.T) {
	parent := context.Background()
	interrupted, cancel := context.WithCancel(parent)
	cancel()
	expired, cancel := context.WithDeadline(parent, time.Now().Add(-time.Second))
	defer cancel()
	databaseErr := errors.New("database failure")
	for _, tc := range []struct {
		name    string
		ctx     context.Context
		limit   time.Duration
		failure error
		want    error
	}{
		{name: "compatibility deadline", ctx: parent, want: errCompatibilityTimeLimit},
		{name: "parent deadline", ctx: expired, limit: time.Minute, want: context.DeadlineExceeded},
		{name: "parent canceled", ctx: interrupted, limit: time.Minute, want: context.Canceled},
		{name: "operation deadline", ctx: parent, limit: time.Minute, failure: context.DeadlineExceeded, want: context.DeadlineExceeded},
		{name: "database failure at compatibility deadline", ctx: parent, failure: databaseErr, want: databaseErr},
	} {
		t.Run(tc.name, func(t *testing.T) {
			checked, err := checkCompatibilityWithin(tc.ctx, tc.limit, func(ctx context.Context) (int, error) {
				if tc.failure != nil {
					return 3, tc.failure
				}
				return 3, fmt.Errorf("compatibility work interrupted: %w", ctx.Err())
			})
			if checked != 3 || !errors.Is(err, tc.want) {
				t.Fatalf("checked %d, error %v; want 3, %v", checked, err, tc.want)
			}
		})
	}
}

func TestMaintenanceExitStatusPreservesFatalErrors(t *testing.T) {
	deferred := fmt.Errorf("%w: private upstream error", server.ErrKoiInstallabilityDeferred)
	fatal := errors.New("private database error")
	for _, test := range []struct {
		name         string
		operationErr error
		checkErr     error
		wantExit     int
		wantDeferred bool
	}{
		{name: "successful checks"},
		{name: "retryable checks allow deployment", checkErr: deferred, wantDeferred: true},
		{name: "compatibility deadline allows deployment", checkErr: errCompatibilityTimeLimit, wantDeferred: true},
		{name: "manual review and deferred checks", operationErr: server.ErrSystemRepositoriesNeedAttention, checkErr: deferred, wantDeferred: true},
		{name: "prior sync failure remains fatal", operationErr: fatal, checkErr: deferred, wantExit: 1, wantDeferred: true},
		{name: "compatibility deadline preserves a prior failure", operationErr: fatal, checkErr: errCompatibilityTimeLimit, wantExit: 1, wantDeferred: true},
		{name: "system check failure blocks deployment", checkErr: fatal, wantExit: 1},
		{name: "manual review cannot hide system failure", operationErr: server.ErrSystemRepositoriesNeedAttention, checkErr: fatal, wantExit: 1},
		{name: "interruption blocks deployment", checkErr: context.Canceled, wantExit: 1},
		{name: "other deadline blocks deployment", checkErr: context.DeadlineExceeded, wantExit: 1},
	} {
		t.Run(test.name, func(t *testing.T) {
			var stdout, stderr bytes.Buffer
			exit := finishMaintenance(&stdout, &stderr, nil, true, 3, test.operationErr, test.checkErr)
			var result struct {
				Applied               bool `json:"applied"`
				CompatibilityChecks   int  `json:"compatibilityChecks"`
				CompatibilityDeferred bool `json:"compatibilityDeferred"`
			}
			if err := json.Unmarshal(stdout.Bytes(), &result); err != nil {
				t.Fatal(err)
			}
			if exit != test.wantExit || result.CompatibilityDeferred != test.wantDeferred || result.CompatibilityChecks != 3 || !result.Applied {
				t.Fatalf("unexpected maintenance outcome: exit=%d result=%+v log=%s", exit, result, stderr.String())
			}
			if strings.Contains(stderr.String(), "private") || strings.Contains(stdout.String(), "private") {
				t.Fatal("maintenance output exposed a raw error")
			}
			if test.wantDeferred && !strings.Contains(stderr.String(), "later maintenance run") {
				t.Fatal("deferred checks were reported as a silent success")
			}
		})
	}
}
