package server

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"testing"
	"time"

	"koinote/backend/internal/config"

	"github.com/modelcontextprotocol/go-sdk/mcp"
	"github.com/stripe/stripe-go/v82"
)

func TestFirstPublishZhihuMilestoneHTTP(t *testing.T) {
	pool := newGCTestPool(t)
	for _, outcome := range []string{"success", "provider failure", "milestone failure"} {
		t.Run(outcome, func(t *testing.T) {
			app := New(config.Config{SessionSecret: "zhihu-action"}, pool)
			user := seedMCPUser(t, pool, app, membershipTierFree)
			doc, err := app.createDocument(context.Background(), createDocumentParams{User: user, Title: "Private title", Content: "Private body"})
			if err != nil {
				t.Fatal(err)
			}
			w := writingTestRequest(t, app, user, "PUT", "/api/zhihu/account", map[string]string{"appKey": user.AuthUserID, "appSecret": "private-secret"})
			if w.Code != 200 {
				t.Fatal(w.Code, w.Body.String())
			}
			calls := 0
			provider := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				calls++
				if r.Method != "POST" || r.URL.Path != zhihuPublishPath {
					t.Error("unexpected provider request")
				}
				if outcome == "provider failure" {
					w.WriteHeader(http.StatusBadGateway)
					return
				}
				_, _ = w.Write([]byte(`{"status":0,"data":{"content_token":"private-content-id","url":"https://zhuanlan.zhihu.com/p/123"}}`))
			}))
			defer provider.Close()
			app.zhihuAPIBaseURL, app.zhihuAPIHTTPClient = provider.URL, provider.Client()
			path := "/api/documents/" + doc.DocID + "/zhihu/publish"
			body := map[string]string{"title": "Private title", "html": "<p>Private body</p>"}
			if w := attributionRequest(t, app, "POST", path, body); w.Code != 401 {
				t.Fatal(w.Code, w.Body.String())
			}
			other := seedMCPUser(t, pool, app, membershipTierFree)
			if w := writingTestRequest(t, app, other, "POST", path, body); w.Code != 404 {
				t.Fatal(w.Code, w.Body.String())
			}
			if calls != 0 {
				t.Fatal("unauthorized publish reached provider")
			}
			assertActionMilestones(t, app, other.ID, nil)
			if outcome == "milestone failure" {
				rejectActionWrites(t, app, user.ID, false)
			}
			want := map[productMilestone]string{}
			if outcome == "success" {
				want[milestoneFirstPublishZhihu] = ""
			}
			var first map[productMilestone]actionMilestoneObservation
			for attempt := range 2 {
				w := writingTestRequest(t, app, user, "POST", path, body)
				wantStatus := 200
				if outcome == "provider failure" {
					wantStatus = 502
				}
				if w.Code != wantStatus || (w.Code == 200 && !strings.Contains(w.Body.String(), `"published":true`)) {
					t.Fatal(w.Code, w.Body.String())
				}
				got := assertActionMilestones(t, app, user.ID, want)
				if attempt == 0 {
					first = got
				} else if !reflect.DeepEqual(got, first) {
					t.Fatal("repeat publish changed first observation")
				}
			}
			if calls != 2 {
				t.Fatalf("provider calls=%d want=2", calls)
			}
		})
	}
}

func TestFirstPublishXThreadMilestoneHTTP(t *testing.T) {
	pool := newGCTestPool(t)
	for _, mode := range []string{"oauth1", "oauth2"} {
		for _, outcome := range []string{"success", "partial", "failure", "cancelled", "milestone failure"} {
			t.Run(mode+"/"+outcome, func(t *testing.T) {
				app := New(config.Config{SessionSecret: "x-action", XOAuth2ClientID: "client", XOAuth2ClientSecret: "secret"}, pool)
				user := seedMCPUser(t, pool, app, membershipTierLifetime)
				doc, err := app.createDocument(context.Background(), createDocumentParams{User: user, Title: "Private title", Content: "Private body"})
				if err != nil {
					t.Fatal(err)
				}
				if mode == "oauth1" {
					w := writingTestRequest(t, app, user, "PUT", "/api/x/account", map[string]string{"apiKey": "key", "apiSecret": "secret", "accessToken": "token", "accessTokenSecret": "token-secret"})
					if w.Code != 200 {
						t.Fatal(w.Code, w.Body.String())
					}
				} else {
					publicationTestTarget(t, app, user, "x")
				}
				ctx, cancel := context.WithCancel(context.Background())
				defer cancel()
				calls := 0
				client := &http.Client{Transport: roundTripFunc(func(r *http.Request) (*http.Response, error) {
					calls++
					if r.URL.Path != xTweetPath {
						return nil, errors.New("unexpected thread request")
					}
					if outcome == "cancelled" {
						cancel()
						return nil, r.Context().Err()
					}
					if outcome == "failure" || (outcome == "partial" && calls == 2) {
						return xErrorResponse(502), nil
					}
					return jsonResponse(fmt.Sprintf(`{"data":{"id":"%d"}}`, 123000+calls)), nil
				})}
				app.xAPIHTTPClient, app.xOAuth2HTTPClient = client, client
				path := "/api/documents/" + doc.DocID + "/x/publish"
				body := xPublishInput{Mode: mode, Posts: []string{"Private first", "Private second"}}
				if w := attributionRequest(t, app, "POST", path, body); w.Code != 401 {
					t.Fatal(w.Code, w.Body.String())
				}
				other := seedMCPUser(t, pool, app, membershipTierFree)
				if w := writingTestRequest(t, app, other, "POST", path, body); w.Code != 404 {
					t.Fatal(w.Code, w.Body.String())
				}
				if calls != 0 {
					t.Fatal("unauthorized publish reached X")
				}
				assertActionMilestones(t, app, other.ID, nil)
				if outcome == "milestone failure" {
					rejectActionWrites(t, app, user.ID, false)
				}
				before, err := app.loadCreditBalance(context.Background(), user.ID)
				if err != nil {
					t.Fatal(err)
				}
				req := httptest.NewRequest("POST", path, strings.NewReader(string(attributionJSON(t, body)))).WithContext(ctx)
				req.AddCookie(sessionCookieFor(t, app, user.AuthUserID, user.SessionVersion))
				w := httptest.NewRecorder()
				app.Routes().ServeHTTP(w, req)
				want := map[productMilestone]string{}
				if outcome == "success" || outcome == "milestone failure" {
					if w.Code != 200 || calls != 2 || !strings.Contains(w.Body.String(), `"postCount":2`) {
						t.Fatal(w.Code, w.Body.String(), calls)
					}
					if outcome == "success" {
						want[milestoneFirstPublishX] = mode + "_thread"
					}
				} else if w.Code != 502 {
					t.Fatal(w.Code, w.Body.String())
				}
				if outcome == "partial" && !strings.Contains(w.Body.String(), `"code":"x_partial_publish"`) {
					t.Fatal(w.Body.String())
				}
				assertActionMilestones(t, app, user.ID, want)
				after, err := app.loadCreditBalance(context.Background(), user.ID)
				if err != nil || before.Balance != after.Balance || after.Reserved != before.Reserved {
					t.Fatal("thread changed credits", before, after, err)
				}
			})
		}
	}
}

func TestMCPWechatMilestoneFailureBoundaries(t *testing.T) {
	pool := newGCTestPool(t)
	for _, outcome := range []string{"provider failure", "commit failure", "milestone failure", "read scope"} {
		t.Run(outcome, func(t *testing.T) {
			app := New(config.Config{SessionSecret: "mcp-action"}, pool)
			user := seedMCPUser(t, pool, app, membershipTierLifetime)
			doc, err := app.createDocument(context.Background(), createDocumentParams{User: user, Title: "Private", Content: "Private body"})
			if err != nil {
				t.Fatal(err)
			}
			publicationTestTarget(t, app, user, "wechat")
			grantCreditsForTest(t, pool, user.ID, 20, "mcp-action")
			if outcome == "commit failure" || outcome == "milestone failure" {
				rejectActionWrites(t, app, user.ID, outcome == "commit failure")
			}
			calls := 0
			app.wechatAPIHTTPClient = &http.Client{Transport: roundTripFunc(func(r *http.Request) (*http.Response, error) {
				calls++
				switch r.URL.Path {
				case "/cgi-bin/stable_token":
					return jsonResponse(`{"access_token":"token","expires_in":7200}`), nil
				case "/cgi-bin/material/add_material":
					return jsonResponse(`{"media_id":"thumb"}`), nil
				case "/cgi-bin/material/del_material":
					return jsonResponse(`{}`), nil
				case "/cgi-bin/draft/add":
					if outcome == "provider failure" {
						return jsonResponse(`{"errcode":40005,"errmsg":"failed"}`), nil
					}
					return jsonResponse(`{"media_id":"private-draft"}`), nil
				}
				return nil, errors.New("unexpected WeChat request")
			})}
			server := httptest.NewServer(app.Routes())
			defer server.Close()
			scope := "publish"
			if outcome == "read scope" {
				scope = "read"
			}
			token := createMCPTokenForTest(t, server, mcpSessionCookie(app, user.AuthUserID), "Milestone", scope)
			session, err := connectMCPClient(context.Background(), server.URL+"/mcp", token.Secret)
			if err != nil {
				t.Fatal(err)
			}
			defer session.Close()
			result, callErr := session.CallTool(context.Background(), &mcp.CallToolParams{Name: "push_wechat_draft", Arguments: map[string]any{"docId": doc.DocID}})
			if outcome == "read scope" {
				if callErr == nil || !strings.Contains(callErr.Error(), "unknown tool") {
					t.Fatalf("read scope exposed publishing: %v %v", result, callErr)
				}
			} else if callErr != nil || result.IsError != (outcome != "milestone failure") {
				t.Fatalf("MCP result=%+v err=%v", result, callErr)
			}
			if outcome == "read scope" && calls != 0 {
				t.Fatal("read scope reached provider")
			}
			assertActionMilestones(t, app, user.ID, nil)
			balance, err := app.loadCreditBalance(context.Background(), user.ID)
			wantBalance := int64(20)
			if outcome == "milestone failure" {
				wantBalance = 0
			}
			if err != nil || balance.Balance != wantBalance || balance.Reserved != 0 {
				t.Fatal(balance, err)
			}
		})
	}
}

func TestFirstActionMilestonesAgentCancellation(t *testing.T) {
	for _, channel := range []string{"wechat", "x"} {
		t.Run(channel, func(t *testing.T) {
			app, user, doc := writingTestApp(t)
			target := publicationTestTarget(t, app, user, channel)
			task := agentTestTask(t, app, user, agentTestSession(t, app, user, "review"), doc, "发送", http.Header{agentPublishingHeader: {"1"}})
			p := publicationTestPrepare(t, app, task, doc, target)
			if result := publicationTestAction(t, app, user, p, "reject"); result.Status != "rejected" {
				t.Fatal(result)
			}
			assertActionMilestones(t, app, user.ID, nil)
		})
	}
}

func TestFirstActionMilestonesCannotBeReportedByClients(t *testing.T) {
	pool := newGCTestPool(t)
	app := New(config.Config{SessionSecret: "action-client"}, pool)
	user := seedMCPUser(t, pool, app, membershipTierFree)
	for _, event := range []productMilestone{milestoneFirstShare, milestoneFirstSyncWechatDraft, milestoneFirstPublishZhihu, milestoneFirstPublishX, milestoneFirstSyncXDraft} {
		if w := writingTestRequest(t, app, user, "POST", "/api/analytics/events", map[string]string{"event": string(event)}); w.Code != 400 {
			t.Fatal(w.Code, w.Body.String())
		}
	}
	assertActionMilestones(t, app, user.ID, nil)
	for range 2 {
		if w := writingTestRequest(t, app, user, "POST", "/api/analytics/events", map[string]string{"event": "first_export"}); w.Code != 200 {
			t.Fatal(w.Code, w.Body.String())
		}
	}
	var count int
	if err := pool.QueryRow(context.Background(), `SELECT count(*) FROM product_milestones WHERE user_id=$1 AND event_name='first_export' AND detail IS NULL`, user.ID).Scan(&count); err != nil || count != 1 {
		t.Fatal(count, err)
	}
}

func TestFirstActionMilestonesPreserveExistingHTTPAndMCPEvents(t *testing.T) {
	pool := newGCTestPool(t)
	app := New(config.Config{
		SessionSecret: "legacy-actions", InternalToken: "legacy-internal",
		StripeSecretKey: "sk_test_mock", StripeLifetimeProductID: "prod_lifetime", AppURL: "https://koinote.app",
	}, pool)
	user := seedMCPUser(t, pool, app, membershipTierFree)
	for range 2 {
		w := writingTestRequest(t, app, user, "POST", "/api/documents", map[string]string{"title": "Legacy document", "content": "Body"})
		if w.Code != 201 && w.Code != 200 {
			t.Fatal(w.Code, w.Body.String())
		}
	}
	image := map[string]any{"key": "u/" + user.AuthUserID + "/" + strings.Repeat("a", 32) + ".png", "bytes": 100, "upload": true, "complete": false}
	headers := http.Header{"X-Koinote-Internal-Token": {"legacy-internal"}, "X-Auth-User-Id": {user.AuthUserID}}
	if w := writingTestRequest(t, app, user, "POST", "/api/images/record", image, headers); w.Code != 200 {
		t.Fatal(w.Code, w.Body.String())
	}
	var uploads int
	if err := pool.QueryRow(context.Background(), `SELECT count(*) FROM product_milestones WHERE user_id=$1 AND event_name='first_upload'`, user.ID).Scan(&uploads); err != nil || uploads != 0 {
		t.Fatal("incomplete upload recorded", uploads, err)
	}
	image["complete"] = true
	for range 2 {
		if w := writingTestRequest(t, app, user, "POST", "/api/images/record", image, headers); w.Code != 200 {
			t.Fatal(w.Code, w.Body.String())
		}
		if w := writingTestRequest(t, app, user, "POST", "/api/analytics/events", map[string]string{"event": "first_export"}); w.Code != 200 {
			t.Fatal(w.Code, w.Body.String())
		}
	}
	paid := paidLifetimeCheckout()
	paid.ID += "_" + user.AuthUserID
	paid.PaymentIntent.ID += "_" + user.AuthUserID
	paid.Customer.ID += "_" + user.AuthUserID
	paid.ClientReferenceID = user.AuthUserID
	paid.Metadata["koinote_auth_user_id"] = user.AuthUserID
	paid.Metadata["koinote_user_id"] = fmt.Sprint(user.ID)
	stripeClient := &fakeStripeCheckoutClient{
		createResponse: &stripe.CheckoutSession{ID: paid.ID, URL: "https://checkout.stripe.test/legacy", Status: stripe.CheckoutSessionStatusOpen},
		retrieveResult: paid,
	}
	app.stripeCheckout = stripeClient
	if w := writingTestRequest(t, app, user, "POST", "/api/billing/checkout", map[string]string{"currency": "usd"}); w.Code != 200 {
		t.Fatal(w.Code, w.Body.String())
	}
	for range 2 {
		if w := writingTestRequest(t, app, user, "POST", "/api/billing/checkout/confirm", map[string]string{"sessionId": paid.ID}); w.Code != 200 {
			t.Fatal(w.Code, w.Body.String())
		}
	}
	server := httptest.NewServer(app.Routes())
	defer server.Close()
	token := createMCPTokenForTest(t, server, mcpSessionCookie(app, user.AuthUserID), "Legacy reader", "read")
	session, err := connectMCPClient(context.Background(), server.URL+"/mcp", token.Secret)
	if err != nil {
		t.Fatal(err)
	}
	defer session.Close()
	callMCPToolOK(t, session, "list_documents", map[string]any{})
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	for {
		var events int
		err = pool.QueryRow(ctx, `SELECT count(*) FROM product_milestones WHERE user_id=$1
			AND event_name IN ('first_document','first_upload','first_export','mcp_connected','checkout_started','checkout_completed')
			AND detail IS NULL AND share_source_key IS NULL`, user.ID).Scan(&events)
		if err != nil {
			t.Fatal(err)
		}
		if events == 6 {
			break
		}
		time.Sleep(10 * time.Millisecond)
	}
	assertActionMilestones(t, app, user.ID, nil)
}
