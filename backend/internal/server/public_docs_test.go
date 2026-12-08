package server

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"koinote/backend/internal/config"
)

func TestInternalAssistantGuideNotPublished(t *testing.T) {
	handler := New(config.Config{}, nil).Routes()
	for _, path := range []string{
		"/api/docs",
		"/api/docs/koinote-public-faqpage.md",
		"/api/docs?path=internal-docs/koinote-public-faqpage.md",
		"/internal-docs/koinote-public-faqpage.md",
		"/api/docs?path=internal-docs/koinote-hub-directory-indexing.md",
		"/internal-docs/koinote-hub-directory-indexing.md",
		"/api/docs/ai-assistant-public-naming-and-guide.md",
		"/api/docs?path=internal-docs/ai-assistant-public-naming-and-guide.md",
		"/internal-docs/ai-assistant-public-naming-and-guide.md",
	} {
		for _, method := range []string{http.MethodGet, http.MethodHead} {
			t.Run(method+" "+path, func(t *testing.T) {
				response := httptest.NewRecorder()
				handler.ServeHTTP(response, httptest.NewRequest(method, path, nil))
				if response.Code != http.StatusNotFound {
					t.Fatalf("status = %d, want 404", response.Code)
				}
				for _, private := range []string{"bb994c21-91aa-4ce6-b8fb-932e69d86e5e", "ai-assistant-public-naming-and-guide", "评审结论与责任", "b1028d18-e5ac-467d-96d0-c7b3438e3024", "koinote-hub-directory-indexing", "65122091-d0b6-4fe7-afe1-8c19937de47d", "koinote-public-faqpage", "Koinote 首页与指南的检索型问答"} {
					if strings.Contains(response.Body.String(), private) {
						t.Fatalf("internal requirement leaked %q", private)
					}
				}
			})
		}
	}
}
