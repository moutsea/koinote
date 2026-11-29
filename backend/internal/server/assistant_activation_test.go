package server

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"sync"
	"testing"
	"time"

	"koinote/backend/internal/config"
	"koinote/backend/internal/model"
)

type assistantActivationResponse struct {
	Task         writingTask      `json:"task"`
	Session      agentSession     `json:"session"`
	Document     model.Document   `json:"document"`
	Organization organizationView `json:"organization"`
}

func assistantActivationHTTP(t *testing.T, server *httptest.Server, app *App, user model.User, path string, body any, status int) assistantActivationResponse {
	t.Helper()
	response := requestMCPTokenAPI(t, server.Client(), "POST", server.URL+path, sessionCookieFor(t, app, user.AuthUserID, user.SessionVersion), body)
	defer response.Body.Close()
	raw, err := io.ReadAll(response.Body)
	if err != nil || response.StatusCode != status {
		t.Fatalf("POST %s status=%d want=%d body=%s err=%v", path, response.StatusCode, status, raw, err)
	}
	var result assistantActivationResponse
	if err := json.Unmarshal(raw, &result); err != nil {
		t.Fatal(err)
	}
	return result
}

func assistantActivationFacts(t *testing.T, a *App, userID int) map[productMilestone]time.Time {
	t.Helper()
	rows, err := a.db.Query(context.Background(), `SELECT event_name,occurred_at,client IS NULL AND share_source_key IS NULL FROM product_milestones WHERE user_id=$1 AND event_name LIKE 'assistant_%'`, userID)
	if err != nil {
		t.Fatal(err)
	}
	defer rows.Close()
	facts := map[productMilestone]time.Time{}
	for rows.Next() {
		var event productMilestone
		var stamp time.Time
		var private bool
		if err := rows.Scan(&event, &stamp, &private); err != nil {
			t.Fatal(err)
		}
		if !private || !facts[event].IsZero() {
			t.Fatal("unexpected attributes or duplicate", event)
		}
		facts[event] = stamp
	}
	if err := rows.Err(); err != nil {
		t.Fatal(err)
	}
	return facts
}

func waitAssistantActivation(t *testing.T, a *App, userID int, event productMilestone) time.Time {
	t.Helper()
	deadline := time.Now().Add(4 * time.Second)
	for {
		if stamp := assistantActivationFacts(t, a, userID)[event]; !stamp.IsZero() {
			return stamp
		}
		if time.Now().After(deadline) {
			t.Fatal("missing event", event)
		}
		time.Sleep(10 * time.Millisecond)
	}
}

func assertNoAssistantActivation(t *testing.T, a *App, userID int, event productMilestone) {
	t.Helper()
	deadline := time.Now().Add(250 * time.Millisecond)
	for {
		if stamp := assistantActivationFacts(t, a, userID)[event]; !stamp.IsZero() {
			t.Fatal("unexpected event", event, stamp)
		}
		if time.Now().After(deadline) {
			return
		}
		time.Sleep(10 * time.Millisecond)
	}
}

func assistantActivationTaskInput(t *testing.T, server *httptest.Server, app *App, user model.User, doc model.Document, kind string) (string, any) {
	t.Helper()
	if kind == "writing" {
		return "/api/writing-agent/tasks", writingCreateInput{RequestID: mustAgentUUID(t), DocID: doc.DocID, ExpectedRevision: doc.Revision, Message: "private-prompt improve this article"}
	}
	var session agentSession
	if kind == "article" {
		session = assistantActivationHTTP(t, server, app, user, "/api/documents/"+doc.DocID+"/koi-session", map[string]any{}, 200).Session
	} else {
		session = assistantActivationHTTP(t, server, app, user, "/api/agent/sessions", map[string]any{"id": mustAgentUUID(t)}, 200).Session
	}
	return "/api/agent/sessions/" + session.ID + "/tasks", map[string]any{"requestId": mustAgentUUID(t), "message": "private-prompt improve this article", "context": map[string]string{"path": agentDocumentPath(doc.DocID), "title": "private-title"}}
}

func TestAssistantActivationCreationHTTP(t *testing.T) {
	for _, kind := range []string{"session", "article", "writing"} {
		t.Run(kind, func(t *testing.T) {
			app, user, doc := writingTestApp(t)
			server := httptest.NewServer(app.Routes())
			defer server.Close()
			ctx := context.Background()
			path, input := assistantActivationTaskInput(t, server, app, user, doc, kind)
			assertNoAssistantActivation(t, app, user.ID, milestoneAssistantFirstTask)
			before, err := app.loadCreditBalance(ctx, user.ID)
			if err != nil {
				t.Fatal(err)
			}
			created := assistantActivationHTTP(t, server, app, user, path, input, 202).Task
			task, err := app.loadWritingTask(ctx, created.ID, user.ID)
			if err != nil {
				t.Fatal(err)
			}
			first := waitAssistantActivation(t, app, user.ID, milestoneAssistantFirstTask)
			after, err := app.loadCreditBalance(ctx, user.ID)
			if err != nil || after.Balance != before.Balance || after.Reserved-before.Reserved != writingReservationCredits {
				t.Fatal("reservation changed", before, after, err)
			}
			var wg sync.WaitGroup
			for range 5 {
				wg.Add(1)
				go func() {
					defer wg.Done()
					if replay := assistantActivationHTTP(t, server, app, user, path, input, 200); replay.Task.ID != task.ID {
						t.Error("replay created another task")
					}
				}()
			}
			wg.Wait()
			// Real settlement handles a failed external execution and releases the reservation.
			if err := app.finishWritingTask(ctx, task, "failed", "external_failure", nil, ""); err != nil {
				t.Fatal(err)
			}
			assistantActivationHTTP(t, server, app, user, path, input, 200)
			if !waitAssistantActivation(t, app, user.ID, milestoneAssistantFirstTask).Equal(first) {
				t.Fatal("first timestamp changed")
			}
			after, err = app.loadCreditBalance(ctx, user.ID)
			if err != nil || after.Balance != before.Balance || after.Reserved != before.Reserved {
				t.Fatal("failed task billing", before, after, err)
			}
			other := insertAgentReviewTestUser(t, app.db)
			assistantActivationHTTP(t, server, app, other, path, input, 404)
			assertNoAssistantActivation(t, app, other.ID, milestoneAssistantFirstTask)
			assertNoAssistantActivation(t, app, user.ID, milestoneAssistantFirstChangeApplied)
			var stored string
			if err := app.db.QueryRow(ctx, `SELECT json_agg(m)::text FROM product_milestones m WHERE user_id=$1 AND event_name LIKE 'assistant_%'`, user.ID).Scan(&stored); err != nil {
				t.Fatal(err)
			}
			for _, secret := range []string{"private-prompt", "private-title", doc.DocID, doc.Content, task.ID} {
				if strings.Contains(stored, secret) {
					t.Fatal("private value in milestone", secret)
				}
			}
			if _, err := app.db.Exec(ctx, `DELETE FROM users WHERE id=$1`, user.ID); err != nil {
				t.Fatal(err)
			}
			if len(assistantActivationFacts(t, app, user.ID)) != 0 {
				t.Fatal("user delete did not cascade")
			}
		})
	}
}

// These deferred constraints fail at COMMIT after the business writes have run.
func assistantActivationRollback(t *testing.T, app *App, table, mutation string, userID int) {
	t.Helper()
	sql := fmt.Sprintf(`CREATE FUNCTION assistant_activation_rollback() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'forced assistant commit failure'; END $$;
 CREATE CONSTRAINT TRIGGER assistant_activation_rollback AFTER %s ON %s DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.user_id=%d) EXECUTE FUNCTION assistant_activation_rollback();`, mutation, table, userID)
	if _, err := app.db.Exec(context.Background(), sql); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if _, err := app.db.Exec(context.Background(), fmt.Sprintf(`DROP TRIGGER assistant_activation_rollback ON %s; DROP FUNCTION assistant_activation_rollback()`, table)); err != nil {
			t.Error(err)
		}
	})
}

func TestAssistantActivationCreationRejectedHTTP(t *testing.T) {
	for _, kind := range []string{"session", "writing"} {
		for _, failure := range []string{"credits", "commit"} {
			t.Run(kind+"/"+failure, func(t *testing.T) {
				app, user, doc := writingTestApp(t)
				server := httptest.NewServer(app.Routes())
				defer server.Close()
				path, input := assistantActivationTaskInput(t, server, app, user, doc, kind)
				status := 500
				if failure == "credits" {
					if _, err := app.db.Exec(context.Background(), `UPDATE credit_accounts SET balance=0 WHERE user_id=$1`, user.ID); err != nil {
						t.Fatal(err)
					}
					status = 402
				} else {
					assistantActivationRollback(t, app, "writing_agent_tasks", "INSERT", user.ID)
				}
				before, err := app.loadCreditBalance(context.Background(), user.ID)
				if err != nil {
					t.Fatal(err)
				}
				assistantActivationHTTP(t, server, app, user, path, input, status)
				after, err := app.loadCreditBalance(context.Background(), user.ID)
				if err != nil || before != after {
					t.Fatal("rejected create changed credits", before, after, err)
				}
				var tasks int
				if err := app.db.QueryRow(context.Background(), `SELECT count(*) FROM writing_agent_tasks WHERE user_id=$1`, user.ID).Scan(&tasks); err != nil || tasks != 0 {
					t.Fatal("rejected task persisted", tasks, err)
				}
				assertNoAssistantActivation(t, app, user.ID, milestoneAssistantFirstTask)
			})
		}
	}
}

func TestAssistantActivationWritingApplyHTTP(t *testing.T) {
	for _, scenario := range []string{"changed", "noop", "conflict", "commit"} {
		t.Run(scenario, func(t *testing.T) {
			app, user, doc := writingTestApp(t)
			ctx := context.Background()
			server := httptest.NewServer(app.Routes())
			defer server.Close()
			path, input := assistantActivationTaskInput(t, server, app, user, doc, "writing")
			created := assistantActivationHTTP(t, server, app, user, path, input, 202).Task
			task, err := app.loadWritingTask(ctx, created.ID, user.ID)
			if err != nil {
				t.Fatal(err)
			}
			proposal := writingProposalInput{DocID: doc.DocID, ExpectedRevision: doc.Revision, Title: doc.Title, Content: doc.Content, Explanation: "private-explanation"}
			if scenario != "noop" {
				proposal.Title = "A changed title"
			}
			if _, _, err := app.writingProposeDocument(context.WithValue(ctx, writingMCPContext{}, task), nil, proposal); err != nil {
				t.Fatal(err)
			}
			if err := app.finishWritingTask(ctx, task, "completed", "", json.RawMessage(`{"totalTokens":2001}`), "Ready"); err != nil {
				t.Fatal(err)
			}
			task, err = app.loadWritingTask(ctx, task.ID, user.ID)
			if err != nil {
				t.Fatal(err)
			}
			if task.ChargedCredits != 2 {
				t.Fatal("usage billing", task.ChargedCredits)
			}
			applyPath := "/api/writing-agent/tasks/" + task.ID + "/apply"
			applyInput := map[string]any{"expectedRevision": doc.Revision, "proposalHash": task.Proposal.Hash}
			before, err := app.loadCreditBalance(ctx, user.ID)
			if err != nil {
				t.Fatal(err)
			}
			other := insertAgentReviewTestUser(t, app.db)
			assistantActivationHTTP(t, server, app, other, applyPath, applyInput, 404)
			status := 200
			if scenario == "commit" {
				assistantActivationRollback(t, app, "documents", "UPDATE", user.ID)
				status = 500
			}
			if scenario == "conflict" {
				if _, err := app.db.Exec(ctx, `UPDATE documents SET revision=revision+1 WHERE doc_id=$1`, doc.DocID); err != nil {
					t.Fatal(err)
				}
				status = 409
			}
			assistantActivationHTTP(t, server, app, user, applyPath, applyInput, status)
			if scenario == "changed" {
				first := waitAssistantActivation(t, app, user.ID, milestoneAssistantFirstChangeApplied)
				assistantActivationHTTP(t, server, app, user, applyPath, applyInput, 200)
				if !first.Equal(waitAssistantActivation(t, app, user.ID, milestoneAssistantFirstChangeApplied)) {
					t.Fatal("replay timestamp changed")
				}
			} else {
				assertNoAssistantActivation(t, app, user.ID, milestoneAssistantFirstChangeApplied)
			}
			final, err := app.loadAgentReviewDocument(ctx, user.ID, doc.DocID)
			if err != nil {
				t.Fatal(err)
			}
			wantRevision := doc.Revision
			if scenario == "changed" || scenario == "conflict" {
				wantRevision++
			}
			if final.Revision != wantRevision || (scenario == "changed" && final.Title != proposal.Title) || (scenario != "changed" && final.Title != doc.Title) {
				t.Fatal("unexpected document mutation", final)
			}
			after, err := app.loadCreditBalance(ctx, user.ID)
			if err != nil || before != after {
				t.Fatal("approval billed again", before, after, err)
			}
		})
	}
}

func TestAssistantActivationOperationsHTTP(t *testing.T) {
	for _, batch := range []bool{false, true} {
		for _, scenario := range []string{"changed", "noop", "auto", "reject", "cancel", "conflict", "commit"} {
			t.Run(fmt.Sprintf("batch=%t/%s", batch, scenario), func(t *testing.T) {
				app, user, doc := writingTestApp(t)
				ctx := context.Background()
				server := httptest.NewServer(app.Routes())
				defer server.Close()
				mode := "review"
				if scenario == "auto" {
					mode = "full"
				}
				session := agentTestSession(t, app, user, mode)
				task := agentTestTask(t, app, user, session, doc, "Improve this article")
				agentTestRead(t, app, task, doc)
				input := agentOperationInput{Key: "edit", Kind: "update", Path: agentDocumentPath(doc.DocID), ExpectedRevision: doc.Revision, Title: doc.Title, Content: doc.Content}
				if scenario != "noop" {
					input.Title = "Changed title"
				}
				ops, err := proposeAgentOperationsForTest(app, ctx, task, []agentOperationInput{input})
				if err != nil {
					t.Fatal(err)
				}
				assertNoAssistantActivation(t, app, user.ID, milestoneAssistantFirstChangeApplied)
				before, err := app.loadCreditBalance(ctx, user.ID)
				if err != nil {
					t.Fatal(err)
				}
				action, status := "approve", 200
				if scenario == "reject" {
					action = "reject"
				}
				if scenario == "cancel" {
					if _, err := app.db.Exec(ctx, `UPDATE writing_agent_tasks SET cancel_requested=true WHERE id=$1`, task.ID); err != nil {
						t.Fatal(err)
					}
					status = 409
				}
				if scenario == "conflict" {
					if _, err := app.db.Exec(ctx, `UPDATE documents SET revision=revision+1 WHERE doc_id=$1`, doc.DocID); err != nil {
						t.Fatal(err)
					}
					status = 409
				}
				if scenario == "commit" {
					assistantActivationRollback(t, app, "documents", "UPDATE", user.ID)
					status = 500
				}
				path := "/api/agent/operations/" + ops[0].ID + "/" + action
				var body any = map[string]string{"hash": ops[0].Hash}
				if batch {
					path = "/api/agent/tasks/" + task.ID + "/operations/" + action
					body = approvalBatchBody(ops)
				}
				other := insertAgentReviewTestUser(t, app.db)
				assistantActivationHTTP(t, server, app, other, path, body, 404)
				assistantActivationHTTP(t, server, app, user, path, body, status)
				if scenario == "changed" {
					first := waitAssistantActivation(t, app, user.ID, milestoneAssistantFirstChangeApplied)
					var wg sync.WaitGroup
					for range 4 {
						wg.Add(1)
						go func() { defer wg.Done(); assistantActivationHTTP(t, server, app, user, path, body, 200) }()
					}
					wg.Wait()
					if !first.Equal(waitAssistantActivation(t, app, user.ID, milestoneAssistantFirstChangeApplied)) {
						t.Fatal("replay changed first time")
					}
					assistantActivationHTTP(t, server, app, user, "/api/agent/operations/"+ops[0].ID+"/undo", map[string]string{"hash": ops[0].Hash}, 200)
					if !first.Equal(waitAssistantActivation(t, app, user.ID, milestoneAssistantFirstChangeApplied)) {
						t.Fatal("undo changed fact")
					}
				} else {
					assertNoAssistantActivation(t, app, user.ID, milestoneAssistantFirstChangeApplied)
				}
				after, err := app.loadCreditBalance(ctx, user.ID)
				if err != nil || before != after {
					t.Fatal("decision changed credits", before, after, err)
				}
				final, err := app.loadAgentReviewDocument(ctx, user.ID, doc.DocID)
				if err != nil {
					t.Fatal(err)
				}
				wantRevision := doc.Revision
				switch scenario {
				case "changed":
					wantRevision += 2
				case "auto", "conflict":
					wantRevision++
				}
				if final.Revision != wantRevision {
					t.Fatal("unexpected revision", final.Revision, wantRevision)
				}
				var stored agentOperation
				stored, err = scanAgentOperation(app.db.QueryRow(ctx, `SELECT `+agentOperationColumns+` FROM agent_operations WHERE id=$1`, ops[0].ID))
				if err != nil {
					t.Fatal(err)
				}
				if scenario == "commit" && stored.Status != "pending" {
					t.Fatal("rollback committed operation")
				}
			})
		}
	}
}

func TestAssistantActivationBatchFolderAtomicHTTP(t *testing.T) {
	app, user, doc := writingTestApp(t)
	ctx := context.Background()
	server := httptest.NewServer(app.Routes())
	defer server.Close()
	task := agentTestTask(t, app, user, agentTestSession(t, app, user, "review"), doc, "Organize my documents")
	inputs := approvalFolderInputs()
	inputs[1].Title = inputs[0].Title
	ops, err := proposeAgentOperationsForTest(app, ctx, task, inputs)
	if err != nil {
		t.Fatal(err)
	}
	path := "/api/agent/tasks/" + task.ID + "/operations/approve"
	response := requestMCPTokenAPI(t, server.Client(), "POST", server.URL+path, sessionCookieFor(t, app, user.AuthUserID, user.SessionVersion), approvalBatchBody(ops))
	response.Body.Close()
	if response.StatusCode < 400 {
		t.Fatal("conflicting batch succeeded")
	}
	assertNoAssistantActivation(t, app, user.ID, milestoneAssistantFirstChangeApplied)
	var count int
	if err := app.db.QueryRow(ctx, `SELECT count(*) FROM folders WHERE user_id=$1`, user.ID).Scan(&count); err != nil || count != 0 {
		t.Fatal("partial write", count, err)
	}
	assistantActivationHTTP(t, server, app, user, path, approvalBatchBody(ops[:1]), 200)
	waitAssistantActivation(t, app, user.ID, milestoneAssistantFirstChangeApplied)
}

func TestAssistantActivationReviewsHTTP(t *testing.T) {
	for _, batch := range []bool{false, true} {
		for _, scenario := range []string{"changed", "noop", "conflict", "commit", "dismiss"} {
			t.Run(fmt.Sprintf("batch=%t/%s", batch, scenario), func(t *testing.T) {
				app, user, doc := writingTestApp(t)
				ctx := context.Background()
				server := httptest.NewServer(app.Routes())
				defer server.Close()
				after := doc.Title
				if scenario != "noop" {
					after = "Accepted title"
				}
				id, ids := insertReadyAgentReviewForTest(t, app.db, user.ID, doc, []lockedAgentSuggestion{{Target: "title", Before: doc.Title, After: after}})
				path := "/api/agent/reviews/" + id + "/suggestions/" + ids[0] + "/apply"
				if batch {
					path = "/api/agent/reviews/" + id + "/apply-all"
				}
				status := 200
				if scenario == "dismiss" {
					path = "/api/agent/reviews/" + id + "/dismiss"
				}
				if scenario == "commit" {
					assistantActivationRollback(t, app, "documents", "UPDATE", user.ID)
					status = 500
				}
				if scenario == "conflict" {
					if _, err := app.db.Exec(ctx, `UPDATE documents SET revision=revision+1 WHERE doc_id=$1`, doc.DocID); err != nil {
						t.Fatal(err)
					}
					status = 409
				}
				input := map[string]any{"expectedRevision": doc.Revision}
				other := insertAgentReviewTestUser(t, app.db)
				assistantActivationHTTP(t, server, app, other, path, input, 404)
				before, err := app.loadCreditBalance(ctx, user.ID)
				if err != nil {
					t.Fatal(err)
				}
				assistantActivationHTTP(t, server, app, user, path, input, status)
				if scenario == "changed" {
					first := waitAssistantActivation(t, app, user.ID, milestoneAssistantFirstChangeApplied)
					assistantActivationHTTP(t, server, app, user, path, input, 200)
					if !first.Equal(waitAssistantActivation(t, app, user.ID, milestoneAssistantFirstChangeApplied)) {
						t.Fatal("review replay changed timestamp")
					}
				} else {
					assertNoAssistantActivation(t, app, user.ID, milestoneAssistantFirstChangeApplied)
				}
				balance, err := app.loadCreditBalance(ctx, user.ID)
				if err != nil || before != balance {
					t.Fatal("review approval changed credits", before, balance, err)
				}
				final, err := app.loadAgentReviewDocument(ctx, user.ID, doc.DocID)
				if err != nil {
					t.Fatal(err)
				}
				want := doc.Revision
				if scenario == "changed" || scenario == "conflict" {
					want++
				}
				if final.Revision != want {
					t.Fatal("review revision", final.Revision, want)
				}
				assistantActivationHTTP(t, server, app, user, "/api/documents/"+doc.DocID+"/agent-reviews", map[string]any{}, 410)
				assertNoAssistantActivation(t, app, user.ID, milestoneAssistantFirstTask)
			})
		}
	}
}

func TestAssistantActivationOrganizationApplyHTTP(t *testing.T) {
	for _, scenario := range []string{"tags", "folder", "order", "noop", "commit", "conflict", "trashed"} {
		t.Run(scenario, func(t *testing.T) {
			app, user, doc := writingTestApp(t)
			ctx := context.Background()
			server := httptest.NewServer(app.Routes())
			defer server.Close()
			var second model.Document
			if scenario == "order" {
				var err error
				second, err = app.createDocument(ctx, createDocumentParams{User: user, Title: "Second", Content: "Second"})
				if err != nil {
					t.Fatal(err)
				}
			}
			data, _, err := app.prepareOrganization(ctx, user.ID, false, nil)
			if err != nil {
				t.Fatal(err)
			}
			choice := organizationChoice{DocID: doc.DocID, Tags: []string{}, NewFolders: []string{}}
			if scenario == "tags" || scenario == "commit" || scenario == "conflict" || scenario == "trashed" {
				choice.Tags = []string{"accepted-tag"}
			}
			if scenario == "folder" {
				choice.NewFolders = []string{"Accepted folder"}
			}
			for i := range data.Items {
				if data.Items[i].DocID == doc.DocID {
					data.Items[i].Suggested = &choice
				}
			}
			id := organizationTestReady(t, app, user.ID, data)
			input := map[string]any{"items": []organizationChoice{choice}}
			if scenario == "order" {
				input["orders"] = []organizationOrder{{DocIDs: []string{second.DocID, doc.DocID}}}
			}
			path := "/api/document-organizations/" + id + "/apply"
			other := insertAgentReviewTestUser(t, app.db)
			assistantActivationHTTP(t, server, app, other, path, input, 404)
			status := 200
			if scenario == "commit" {
				assistantActivationRollback(t, app, "documents", "UPDATE", user.ID)
				status = 500
			}
			if scenario == "conflict" {
				if _, err := app.db.Exec(ctx, `UPDATE documents SET revision=revision+1 WHERE doc_id=$1`, doc.DocID); err != nil {
					t.Fatal(err)
				}
				status = 409
			}
			if scenario == "trashed" {
				if _, err := app.db.Exec(ctx, `UPDATE documents SET trashed_at=now() WHERE doc_id=$1`, doc.DocID); err != nil {
					t.Fatal(err)
				}
				status = 409
			}
			before, err := app.loadCreditBalance(ctx, user.ID)
			if err != nil {
				t.Fatal(err)
			}
			assistantActivationHTTP(t, server, app, user, path, input, status)
			changed := scenario == "tags" || scenario == "folder" || scenario == "order"
			if changed {
				first := waitAssistantActivation(t, app, user.ID, milestoneAssistantFirstChangeApplied)
				assistantActivationHTTP(t, server, app, user, path, input, 200)
				assistantActivationHTTP(t, server, app, user, "/api/document-organizations/"+id+"/undo", map[string]any{}, 200)
				if !first.Equal(waitAssistantActivation(t, app, user.ID, milestoneAssistantFirstChangeApplied)) {
					t.Fatal("organizer replay/undo changed fact")
				}
			} else {
				assertNoAssistantActivation(t, app, user.ID, milestoneAssistantFirstChangeApplied)
			}
			after, err := app.loadCreditBalance(ctx, user.ID)
			if err != nil || before != after {
				t.Fatal("organization approval billed", before, after, err)
			}
			var revision int64
			if err := app.db.QueryRow(ctx, `SELECT revision FROM documents WHERE doc_id=$1`, doc.DocID).Scan(&revision); err != nil {
				t.Fatal(err)
			}
			want := doc.Revision
			if scenario == "conflict" {
				want++
			}
			if revision != want {
				t.Fatal("organization changed document revision", revision, want)
			}
			if scenario == "commit" {
				view, err := app.loadOrganization(ctx, user.ID, id)
				if err != nil || view.Status != "ready" {
					t.Fatal("organization rollback", view.Status, err)
				}
			}
		})
	}
}

func TestAssistantActivationOrganizationCreateHTTP(t *testing.T) {
	for _, scenario := range []string{"success", "external-failure", "credits", "commit", "empty"} {
		t.Run(scenario, func(t *testing.T) {
			provider := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				if scenario == "external-failure" {
					http.Error(w, "provider failure", 401)
					return
				}
				var body struct{ Messages []struct{ Content string } }
				if err := json.NewDecoder(r.Body).Decode(&body); err != nil || len(body.Messages) == 0 {
					t.Error("invalid provider input", err)
					w.WriteHeader(500)
					return
				}
				var input struct{ Documents []organizationDocument }
				if err := json.Unmarshal([]byte(body.Messages[len(body.Messages)-1].Content), &input); err != nil {
					t.Error(err)
					w.WriteHeader(500)
					return
				}
				output := organizationOutput{}
				for _, doc := range input.Documents {
					output.Items = append(output.Items, organizationSuggestion{organizationChoice: organizationChoice{DocID: doc.DocID, Tags: []string{"topic"}, NewFolders: []string{}}, Reason: "Topic"})
				}
				raw, _ := json.Marshal(output)
				json.NewEncoder(w).Encode(map[string]any{"choices": []any{map[string]any{"message": map[string]any{"content": string(raw)}}}, "usage": map[string]any{"prompt_tokens": 800, "completion_tokens": 200, "total_tokens": 1000}})
			}))
			defer provider.Close()
			app, _, user, doc := newAgentReviewCreateTest(t, config.Config{SessionSecret: "assistant-organizer", AgentLLMProtocol: "openai", AgentLLMBaseURL: provider.URL, AgentLLMAPIKey: "key", AgentLLMModel: "test"})
			app.agentLLMHTTPClient = provider.Client()
			if scenario != "credits" {
				grantCreditsForTest(t, app.db, user.ID, 100, "assistant-organizer")
			}
			if scenario == "empty" {
				if _, err := app.db.Exec(context.Background(), `UPDATE documents SET organized_at=now() WHERE doc_id=$1`, doc.DocID); err != nil {
					t.Fatal(err)
				}
			}
			if scenario == "commit" {
				assistantActivationRollback(t, app, "document_organizations", "INSERT", user.ID)
			}
			server := httptest.NewServer(app.Routes())
			defer server.Close()
			id := mustAgentUUID(t)
			input := map[string]any{"requestId": id, "providerMode": "builtin", "maxReservedCredits": 100}
			status := 202
			if scenario == "credits" {
				status = 402
			}
			if scenario == "commit" {
				status = 500
			}
			assistantActivationHTTP(t, server, app, user, "/api/document-organizations", input, status)
			if scenario == "success" || scenario == "external-failure" {
				first := waitAssistantActivation(t, app, user.ID, milestoneAssistantFirstTask)
				deadline := time.Now().Add(5 * time.Second)
				for {
					view, err := app.loadOrganization(context.Background(), user.ID, id)
					if err != nil {
						t.Fatal(err)
					}
					if view.Status != "running" {
						if (scenario == "success" && view.Status != "ready") || (scenario == "external-failure" && view.Status != "failed") {
							t.Fatal("unexpected final state", view.Status)
						}
						break
					}
					if time.Now().After(deadline) {
						t.Fatal("organization did not finish")
					}
					time.Sleep(10 * time.Millisecond)
				}
				assistantActivationHTTP(t, server, app, user, "/api/document-organizations", input, 200)
				if !first.Equal(waitAssistantActivation(t, app, user.ID, milestoneAssistantFirstTask)) {
					t.Fatal("organization replay changed timestamp")
				}
			} else {
				assertNoAssistantActivation(t, app, user.ID, milestoneAssistantFirstTask)
			}
			assertNoAssistantActivation(t, app, user.ID, milestoneAssistantFirstChangeApplied)
		})
	}
}

func TestAssistantActivationAnalyticsFailureHTTP(t *testing.T) {
	app, user, doc := writingTestApp(t)
	ctx := context.Background()
	server := httptest.NewServer(app.Routes())
	defer server.Close()
	if _, err := app.db.Exec(ctx, fmt.Sprintf(`CREATE FUNCTION assistant_activation_reject() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'private-prompt-content-error'; END $$;
 CREATE TRIGGER assistant_activation_reject BEFORE INSERT ON product_milestones FOR EACH ROW WHEN (NEW.user_id=%d AND NEW.event_name LIKE 'assistant_%%') EXECUTE FUNCTION assistant_activation_reject();`, user.ID)); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if _, err := app.db.Exec(ctx, `DROP TRIGGER assistant_activation_reject ON product_milestones; DROP FUNCTION assistant_activation_reject()`); err != nil {
			t.Error(err)
		}
	})
	file, err := os.CreateTemp(t.TempDir(), "analytics-log")
	if err != nil {
		t.Fatal(err)
	}
	original := log.Writer()
	log.SetOutput(file)
	t.Cleanup(func() { log.SetOutput(original); file.Close() })
	path, input := assistantActivationTaskInput(t, server, app, user, doc, "session")
	created := assistantActivationHTTP(t, server, app, user, path, input, 202).Task
	task, err := app.loadWritingTask(ctx, created.ID, user.ID)
	if err != nil {
		t.Fatal(err)
	}
	agentTestRead(t, app, task, doc)
	ops, err := proposeAgentOperationsForTest(app, ctx, task, []agentOperationInput{{Key: "edit", Kind: "update", Path: agentDocumentPath(doc.DocID), ExpectedRevision: doc.Revision, Title: "Accepted", Content: doc.Content}})
	if err != nil {
		t.Fatal(err)
	}
	assistantActivationHTTP(t, server, app, user, "/api/agent/operations/"+ops[0].ID+"/approve", map[string]string{"hash": ops[0].Hash}, 200)
	deadline := time.Now().Add(4 * time.Second)
	for {
		raw, err := os.ReadFile(file.Name())
		if err != nil {
			t.Fatal(err)
		}
		text := string(raw)
		if strings.Contains(text, "private-prompt-content-error") {
			t.Fatal("analytics logged private database error")
		}
		if strings.Contains(text, "assistant_first_task: write_failed") && strings.Contains(text, "assistant_first_change_applied: write_failed") {
			break
		}
		if time.Now().After(deadline) {
			t.Fatal("missing safe failure logs", text)
		}
		time.Sleep(10 * time.Millisecond)
	}
	if len(assistantActivationFacts(t, app, user.ID)) != 0 {
		t.Fatal("rejected analytics persisted")
	}
	final, err := app.loadAgentReviewDocument(ctx, user.ID, doc.DocID)
	if err != nil || final.Title != "Accepted" || final.Revision != doc.Revision+1 {
		t.Fatal("analytics failure blocked business", final, err)
	}
}

func TestAssistantActivationOperationChangeKinds(t *testing.T) {
	before := &agentSnapshot{Document: model.Document{Title: "Title", Content: "Content", CoverMode: wechatCoverModeArticle, CoverRatio: "1:1", CoverImageSource: "image"}, Geo: &wechatGeoSummaryView{Text: "same", Summary: "same", Topics: []string{"a"}, Keywords: []string{"b"}}}
	for _, kind := range []string{"create", "folder", "delete_folder", "trash", "update", "move", "cover", "wechat_geo", "publish", "unknown"} {
		op := agentOperation{Status: "applied", Approval: "user", Result: &agentOperationResult{}, Before: before, Input: agentOperationInput{Kind: kind, Title: "Title", Content: "Content", Cover: &agentCoverSelection{Ratio: "1:1", Source: "image"}, Geo: &wechatGeoSummaryView{Text: "same", Summary: "same", Topics: []string{"a"}, Keywords: []string{"b"}}}}
		want := kind == "create" || kind == "folder" || kind == "delete_folder" || kind == "trash"
		if got := assistantOperationChanged(op); got != want {
			t.Errorf("kind %s changed=%t want=%t", kind, got, want)
		}
		op.Approval = "auto"
		if assistantOperationChanged(op) {
			t.Error("automatic operation counted", kind)
		}
	}
	// A metadata-only revision increase must not turn an unchanged article into an edit.
	op := agentOperation{Status: "applied", Approval: "user", Before: before, Result: &agentOperationResult{Revision: 5}, Input: agentOperationInput{Kind: "update", Title: "Title", Content: "Content"}}
	if assistantOperationChanged(op) {
		t.Fatal("metadata-only revision counted as text change")
	}
	op.Input.Title = "Changed"
	if !assistantOperationChanged(op) {
		t.Fatal("title-only edit omitted")
	}
}

func TestAssistantActivationIndependentUsersAndHistoricalReplayHTTP(t *testing.T) {
	app, user, doc := writingTestApp(t)
	ctx := context.Background()
	server := httptest.NewServer(app.Routes())
	defer server.Close()
	other := insertAgentReviewTestUser(t, app.db)
	grantLifetimeCreditsForTest(t, app.db, other.ID)
	otherDoc, err := app.createDocument(ctx, createDocumentParams{User: other, Title: "Other private title", Content: "Other private body"})
	if err != nil {
		t.Fatal(err)
	}
	for i, u := range []model.User{user, other} {
		selectedDoc := doc
		if i == 1 {
			selectedDoc = otherDoc
		}
		path, input := assistantActivationTaskInput(t, server, app, u, selectedDoc, "writing")
		result := assistantActivationHTTP(t, server, app, u, path, input, 202)
		waitAssistantActivation(t, app, u.ID, milestoneAssistantFirstTask)
		task, err := app.loadWritingTask(ctx, result.Task.ID, u.ID)
		if err != nil {
			t.Fatal(err)
		}
		if _, _, err := app.writingProposeDocument(context.WithValue(ctx, writingMCPContext{}, task), nil, writingProposalInput{DocID: selectedDoc.DocID, ExpectedRevision: selectedDoc.Revision, Title: "Accepted title", Content: selectedDoc.Content}); err != nil {
			t.Fatal(err)
		}
		if err := app.finishWritingTask(ctx, task, "completed", "", json.RawMessage(`{"totalTokens":1000}`), "Ready"); err != nil {
			t.Fatal(err)
		}
		task, err = app.loadWritingTask(ctx, task.ID, u.ID)
		if err != nil {
			t.Fatal(err)
		}
		applyPath := "/api/writing-agent/tasks/" + task.ID + "/apply"
		applyInput := map[string]any{"proposalHash": task.Proposal.Hash, "expectedRevision": selectedDoc.Revision}
		assistantActivationHTTP(t, server, app, u, applyPath, applyInput, 200)
		waitAssistantActivation(t, app, u.ID, milestoneAssistantFirstChangeApplied)
		if len(assistantActivationFacts(t, app, u.ID)) != 2 {
			t.Fatal("missing independent facts")
		}
		// Simulate a pre-rollout completed task with no analytics history. Receipts
		// remain successful without backfilling the collection window on replay.
		if _, err := app.db.Exec(ctx, `DELETE FROM product_milestones WHERE user_id=$1 AND event_name LIKE 'assistant_%'`, u.ID); err != nil {
			t.Fatal(err)
		}
		assistantActivationHTTP(t, server, app, u, path, input, 200)
		assistantActivationHTTP(t, server, app, u, applyPath, applyInput, 200)
		assertNoAssistantActivation(t, app, u.ID, milestoneAssistantFirstTask)
		assertNoAssistantActivation(t, app, u.ID, milestoneAssistantFirstChangeApplied)
	}
	for _, query := range []string{
		`INSERT INTO product_milestones(user_id,event_name) VALUES($1,'assistant_unknown')`,
		`INSERT INTO product_milestones(user_id,event_name,client) VALUES($1,'assistant_first_task','codex')`,
		`INSERT INTO product_milestones(user_id,event_name,share_source_key) VALUES($1,'assistant_first_task','private-document')`,
	} {
		if _, err := app.db.Exec(ctx, query, user.ID); err == nil {
			t.Fatal("invalid event/attribute was accepted")
		}
	}
}

func TestAssistantActivationAnalyticsTimeoutHTTP(t *testing.T) {
	app, user, doc := writingTestApp(t)
	ctx := context.Background()
	server := httptest.NewServer(app.Routes())
	defer server.Close()
	path, input := assistantActivationTaskInput(t, server, app, user, doc, "session")
	lock, err := app.db.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer lock.Rollback(ctx)
	if _, err := lock.Exec(ctx, `LOCK TABLE product_milestones IN ACCESS EXCLUSIVE MODE`); err != nil {
		t.Fatal(err)
	}
	started := time.Now()
	result := assistantActivationHTTP(t, server, app, user, path, input, 202)
	if time.Since(started) > time.Second {
		t.Fatal("analytics lock blocked creation")
	}
	task, err := app.loadWritingTask(ctx, result.Task.ID, user.ID)
	if err != nil {
		t.Fatal(err)
	}
	agentTestRead(t, app, task, doc)
	ops, err := proposeAgentOperationsForTest(app, ctx, task, []agentOperationInput{{Key: "edit", Kind: "update", Path: agentDocumentPath(doc.DocID), ExpectedRevision: doc.Revision, Title: "Accepted title", Content: doc.Content}})
	if err != nil {
		t.Fatal(err)
	}
	started = time.Now()
	assistantActivationHTTP(t, server, app, user, "/api/agent/operations/"+ops[0].ID+"/approve", map[string]string{"hash": ops[0].Hash}, 200)
	if time.Since(started) > time.Second {
		t.Fatal("analytics lock blocked approval")
	}
	// Keep the lock beyond the writer's two-second deadline. There is no retry worker.
	time.Sleep(2300 * time.Millisecond)
	if err := lock.Rollback(ctx); err != nil {
		t.Fatal(err)
	}
	assertNoAssistantActivation(t, app, user.ID, milestoneAssistantFirstTask)
	assertNoAssistantActivation(t, app, user.ID, milestoneAssistantFirstChangeApplied)
	final, err := app.loadAgentReviewDocument(ctx, user.ID, doc.DocID)
	if err != nil || final.Title != "Accepted title" || final.Revision != doc.Revision+1 {
		t.Fatal("timeout affected business", final, err)
	}
}

func TestAssistantActivationExternalPublicationExcludedHTTP(t *testing.T) {
	app, user, doc := writingTestApp(t)
	ctx := context.Background()
	target := publicationTestTarget(t, app, user, "custom")
	task := agentTestTask(t, app, user, agentTestSession(t, app, user, "review"), doc, "Publish this article", http.Header{agentPublishingHeader: {"1"}})
	app.mediaHTTPClient = &http.Client{Transport: roundTripFunc(func(r *http.Request) (*http.Response, error) {
		if r.URL.String() != "https://publisher.example.com/articles" {
			t.Error("unexpected destination", r.URL.String())
		}
		return jsonResponse(`{"url":"https://publisher.example.com/articles/1"}`), nil
	})}
	publication := publicationTestPrepare(t, app, task, doc, target)
	if err := app.finishWritingTask(ctx, task, "completed", "", nil, "Confirm publication"); err != nil {
		t.Fatal(err)
	}
	server := httptest.NewServer(app.Routes())
	defer server.Close()
	before, err := app.loadCreditBalance(ctx, user.ID)
	if err != nil {
		t.Fatal(err)
	}
	for range 2 {
		assistantActivationHTTP(t, server, app, user, "/api/agent/publications/"+publication.ID+"/confirm", map[string]string{"hash": publication.Hash}, 200)
	}
	after, err := app.loadCreditBalance(ctx, user.ID)
	if err != nil || before.Balance-after.Balance != target.Credits || before.Reserved != after.Reserved {
		t.Fatal("publication billing changed", before, after, err)
	}
	assertNoAssistantActivation(t, app, user.ID, milestoneAssistantFirstChangeApplied)
	final, err := app.loadAgentReviewDocument(ctx, user.ID, doc.DocID)
	if err != nil || final.Revision != doc.Revision || final.Title != doc.Title || final.Content != doc.Content {
		t.Fatal("publication changed document", final, err)
	}
}

func TestAssistantActivationMoveHTTP(t *testing.T) {
	for _, batch := range []bool{false, true} {
		for _, scenario := range []string{"noop", "reorder", "folder"} {
			t.Run(fmt.Sprintf("batch=%t/%s", batch, scenario), func(t *testing.T) {
				app, user, doc := writingTestApp(t)
				ctx := context.Background()
				server := httptest.NewServer(app.Routes())
				defer server.Close()
				peer, err := app.createDocument(ctx, createDocumentParams{User: user, Title: "Peer", Content: "Peer"})
				if err != nil {
					t.Fatal(err)
				}
				order := 1
				if scenario == "reorder" {
					order = 0
				}
				if _, err := app.db.Exec(ctx, `UPDATE documents SET sort_order=CASE WHEN doc_id=$2 THEN $3::integer ELSE 1-$3::integer END WHERE user_id=$1`, user.ID, doc.DocID, order); err != nil {
					t.Fatal(err)
				}
				folderID := ""
				if scenario == "folder" {
					folderID = mustAgentUUID(t)
					if _, err := app.db.Exec(ctx, `INSERT INTO folders(folder_id,user_id,name) VALUES($1,$2,'Destination')`, folderID, user.ID); err != nil {
						t.Fatal(err)
					}
				}
				task := agentTestTask(t, app, user, agentTestSession(t, app, user, "review"), doc, "Move this article to the end of the destination folder")
				agentTestRead(t, app, task, doc)
				ops, err := proposeAgentOperationsForTest(app, ctx, task, []agentOperationInput{{Key: "move", Kind: "move", Path: agentDocumentPath(doc.DocID), ExpectedRevision: doc.Revision, FolderID: folderID}})
				if err != nil {
					t.Fatal(err)
				}
				path := "/api/agent/operations/" + ops[0].ID + "/approve"
				var body any = map[string]string{"hash": ops[0].Hash}
				if batch {
					path = "/api/agent/tasks/" + task.ID + "/operations/approve"
					body = approvalBatchBody(ops)
				}
				before, err := app.loadCreditBalance(ctx, user.ID)
				if err != nil {
					t.Fatal(err)
				}
				assistantActivationHTTP(t, server, app, user, path, body, 200)
				final, err := app.loadAgentSnapshot(ctx, app.db, user.ID, doc.DocID)
				if err != nil {
					t.Fatal(err)
				}
				wantOrder := int64(2)
				if scenario == "folder" {
					wantOrder = 0
				}
				if final.FolderID != folderID || final.Document.Title != doc.Title || final.Document.Content != doc.Content || final.Document.Revision != doc.Revision+1 || final.SortOrder == nil || *final.SortOrder != wantOrder {
					t.Fatal("move behavior changed", final)
				}
				var rootOrder string
				if err := app.db.QueryRow(ctx, `SELECT string_agg(doc_id, ',' ORDER BY sort_order,updated_at DESC,id DESC) FROM documents WHERE user_id=$1 AND folder_id IS NULL AND trashed_at IS NULL`, user.ID).Scan(&rootOrder); err != nil {
					t.Fatal(err)
				}
				wantRootOrder := peer.DocID
				if scenario != "folder" {
					wantRootOrder += "," + doc.DocID
				}
				if rootOrder != wantRootOrder {
					t.Fatal("unexpected relative order", rootOrder, wantRootOrder)
				}
				t.Logf("scenario=%s sort_order=%d->%d revision=%d->%d", scenario, order, *final.SortOrder, doc.Revision, final.Document.Revision)
				var first time.Time
				if scenario == "noop" {
					assertNoAssistantActivation(t, app, user.ID, milestoneAssistantFirstChangeApplied)
				} else {
					first = waitAssistantActivation(t, app, user.ID, milestoneAssistantFirstChangeApplied)
				}
				assistantActivationHTTP(t, server, app, user, path, body, 200)
				if scenario == "noop" {
					assertNoAssistantActivation(t, app, user.ID, milestoneAssistantFirstChangeApplied)
				} else if !first.Equal(waitAssistantActivation(t, app, user.ID, milestoneAssistantFirstChangeApplied)) {
					t.Fatal("replay changed the first timestamp")
				}
				replayed, err := app.loadAgentSnapshot(ctx, app.db, user.ID, doc.DocID)
				if err != nil || replayed.Document.Revision != final.Document.Revision || replayed.SortOrder == nil || *replayed.SortOrder != *final.SortOrder {
					t.Fatal("replay changed move result", replayed, err)
				}
				after, err := app.loadCreditBalance(ctx, user.ID)
				if err != nil || before != after {
					t.Fatal("move approval changed credits", before, after, err)
				}
			})
		}
	}
}
