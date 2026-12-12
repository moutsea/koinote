package server

import (
	"context"
	"log"
	"net/http"
	"sync"
	"time"

	"koinote/backend/internal/httpx"
)

type homeStats struct {
	VerifiedUsers int64 `json:"verifiedUsers"`
	Documents     int64 `json:"documents"`
}

type homeStatsCache struct {
	mu      sync.Mutex
	expires time.Time
	value   homeStats
	err     error
}

func (a *App) loadHomeStats(ctx context.Context) (homeStats, error) {
	cache := &a.homeStats
	cache.mu.Lock()
	defer cache.mu.Unlock()
	if time.Now().Before(cache.expires) {
		return cache.value, cache.err
	}

	// A refresh serves all callers, even if the request that started it disconnects.
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), time.Second)
	defer cancel()
	var stats homeStats
	// These totals use the same definitions as the admin overview.
	err := a.db.QueryRow(ctx, `
		SELECT (SELECT COUNT(*) FROM users WHERE is_verified),
		       (SELECT COUNT(*) FROM documents WHERE trashed_at IS NULL)
	`).Scan(&stats.VerifiedUsers, &stats.Documents)
	ttl := time.Minute
	if err != nil {
		log.Printf("public home stats: %v", err)
		ttl = 5 * time.Second
	}
	cache.value, cache.err = stats, err
	cache.expires = time.Now().Add(ttl)
	return stats, err
}

func (a *App) publicHomeStats(w http.ResponseWriter, r *http.Request) {
	stats, err := a.loadHomeStats(r.Context())
	if err != nil {
		w.Header().Set("Cache-Control", "no-store")
		httpx.Error(w, http.StatusServiceUnavailable, "Home statistics unavailable")
		return
	}
	w.Header().Set("Cache-Control", "public, max-age=60")
	httpx.JSON(w, http.StatusOK, stats)
}
