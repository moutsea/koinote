package server

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"html"
	"image"
	"image/color"
	stddraw "image/draw"
	_ "image/gif"
	"image/jpeg"
	_ "image/png"
	"io"
	"log"
	"math"
	"mime/multipart"
	"net/http"
	"net/textproto"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"

	xdraw "golang.org/x/image/draw"
	_ "golang.org/x/image/webp"

	"koinote/backend/internal/httpx"
)

const (
	wechatCoverPromptMaxRunes       = 1200
	wechatCoverGenerateRequestBytes = 7 << 20
	wechatCoverReferenceMaxBytes    = 5 << 20
	wechatCoverProviderMaxBytes     = 30 << 20
	wechatGeneratedCoverMaxBytes    = 20 << 20
	wechatThumbMaxBytes             = 64 << 10
	wechatDraftRequestMaxBytes      = 12 << 20
	wechatDraftHTMLMaxBytes         = 2 << 20
	wechatDraftImageBatchSize       = 8
	wechatDraftImagePrepareWorkers  = 2
	wechatDraftImageUploadWorkers   = 2
	wechatImageUploadTimeout        = 90 * time.Second
	wechatRemoteImageMaxBytes       = 10 << 20
	wechatContentImageMaxBytes      = 1 << 20
	wechatImageMaxPixels            = 36_000_000
	wechatCoverGenerateLimit        = 8
	wechatCoverGenerateWindow       = time.Hour
	wechatCoverGenerationCredits    = int64(20)
	wechatCoverGenerationRunLimit   = llmRequestTimeout
	wechatCoverReservationTTL       = wechatCoverGenerationRunLimit + 2*time.Minute
	wechatDraftCreateLimit          = 30
	wechatDraftCreateWindow         = time.Hour
	wechatDraftSyncCredits          = int64(20)
	wechatDraftReservationTTL       = 30 * time.Minute
)

var wechatCoverRatioPattern = regexp.MustCompile(`^((?:0\.[0-9]{1,2}|[1-9][0-9]*(?:\.[0-9]{1,2})?)):((?:0\.[0-9]{1,2}|[1-9][0-9]*(?:\.[0-9]{1,2})?))$`)

const (
	wechatCoverRatioWide   = "2.35:1"
	wechatCoverMinWidth    = 320
	wechatCoverMaxWidth    = 940
	wechatCoverMinHeight   = 136
	wechatCoverMaxHeight   = 940
	wechatCoverModeDefault = "default"
	wechatCoverModeArticle = "article"
	wechatCoverModeAI      = "ai"
)

var (
	wechatImageSourcePattern       = regexp.MustCompile(`(?i)(<img\b[^>]*?\ssrc\s*=\s*)(?:"([^"]*)"|'([^']*)'|([^\s>]+))`)
	errWechatCoverModelUnavailable = errors.New("wechat cover image model is unavailable")
	errWechatCoverGenerationFailed = errors.New("wechat cover image generation failed")
	errWechatCoverUploadFailed     = errors.New("wechat cover upload failed")
	errWechatContentImageFailed    = errors.New("wechat content image transfer failed")
	errWechatDraftCreateFailed     = errors.New("wechat draft creation failed")
	errWechatImageUnreachable      = errors.New("wechat article image is unreachable")
)

type wechatCoverImage struct {
	Model    string
	Data     []byte
	Ratio    string
	Width    int
	Height   int
	MimeType string
}

type wechatDraftImagePreparation struct {
	Source   string
	Raw      []byte
	Prepared []byte
	Err      error
}

type wechatArticleImageError struct {
	Index int
	Host  string
	Stage string
	Err   error
}

func (e *wechatArticleImageError) Error() string {
	location := fmt.Sprintf("article image %d", e.Index+1)
	if e.Host != "" {
		location += " from " + e.Host
	}
	if e.Err == nil {
		return location + " failed during " + e.Stage
	}
	return fmt.Sprintf("%s failed during %s: %v", location, e.Stage, e.Err)
}

func (e *wechatArticleImageError) Unwrap() error {
	return e.Err
}

func (a *App) wechatCoverGenerate(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	user, ok := a.requireWechatMember(w, r)
	if !ok {
		return
	}
	setting, err := a.loadSystemLLMConfig(r.Context(), "image")
	if err != nil {
		httpx.ErrorCode(w, 500, "server_error", "Could not load image model settings")
		return
	}
	if !setting.Enabled {
		writeWechatPublishError(w, errWechatCoverModelUnavailable)
		return
	}
	if !a.rateLimit().allow("wechat-cover:"+strconv.Itoa(user.ID), wechatCoverGenerateLimit, wechatCoverGenerateWindow) {
		httpx.ErrorCode(w, http.StatusTooManyRequests, "too_many_requests", "Too many cover generation requests")
		return
	}
	var input struct {
		Prompt               string `json:"prompt"`
		Ratio                string `json:"ratio"`
		ReferenceImageSource string `json:"referenceImageSource,omitempty"`
	}
	if !decodeWechatJSONBody(w, r, wechatCoverGenerateRequestBytes, &input) {
		return
	}
	input.Prompt = strings.TrimSpace(input.Prompt)
	if input.Ratio == "" {
		input.Ratio = wechatCoverRatioWide
	}
	if input.Prompt == "" || utf8.RuneCountInString(input.Prompt) > wechatCoverPromptMaxRunes ||
		!validWechatCoverRatio(input.Ratio) {
		httpx.ErrorCode(w, http.StatusBadRequest, "wechat_cover_input_invalid", "Invalid cover prompt or ratio")
		return
	}
	reference, err := prepareWechatCoverReference(input.ReferenceImageSource)
	if err != nil {
		httpx.ErrorCode(w, http.StatusBadRequest, "wechat_cover_input_invalid", "Reference image must be a valid PNG, JPEG, GIF or WebP upload of at most 5 MiB and 36 megapixels")
		return
	}
	reservation, err := a.reserveStandaloneCredits(
		r.Context(),
		user.ID,
		wechatCoverGenerationCredits,
		wechatCoverReservationTTL,
	)
	if errors.Is(err, errInsufficientCredits) {
		httpx.ErrorCode(w, http.StatusPaymentRequired, "insufficient_credits", "Not enough credits for cover generation")
		return
	}
	if err != nil {
		log.Printf("wechat cover reserve credits: %v", err)
		httpx.ErrorCode(w, http.StatusInternalServerError, "server_error", "Server error, please try again later")
		return
	}
	committed := false
	defer func() {
		if committed {
			return
		}
		cleanupCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		if _, releaseErr := a.releaseCreditReservation(cleanupCtx, user.ID, reservation.ReservationID); releaseErr != nil &&
			!errors.Is(releaseErr, errCreditReservationNotFound) {
			log.Printf("wechat cover release credits: %v", releaseErr)
		}
	}()
	generationContext, cancelGeneration := context.WithTimeout(r.Context(), wechatCoverGenerationRunLimit)
	defer cancelGeneration()
	cover, err := a.generateWechatCoverWithConfig(generationContext, input.Prompt, input.Ratio, reference, setting)
	if err != nil {
		log.Printf("wechat cover generate: %v", err)
		writeWechatPublishError(w, err)
		return
	}
	if _, _, err := a.commitCreditReservation(
		r.Context(),
		user.ID,
		reservation.ReservationID,
		int(wechatCoverGenerationCredits*creditTokensPerCredit),
		map[string]any{
			"feature": "wechat_cover_generation",
			"ratio":   input.Ratio,
			"model":   cover.Model,
		},
	); err != nil {
		if errors.Is(err, errInsufficientCredits) {
			httpx.ErrorCode(w, http.StatusPaymentRequired, "insufficient_credits", "Not enough credits for cover generation")
			return
		}
		log.Printf("wechat cover commit credits: %v", err)
		httpx.ErrorCode(w, http.StatusInternalServerError, "server_error", "Server error, please try again later")
		return
	}
	committed = true
	httpx.JSON(w, http.StatusOK, map[string]any{
		"cover": map[string]any{
			"base64":   base64.StdEncoding.EncodeToString(cover.Data),
			"mimeType": cover.MimeType,
			"ratio":    cover.Ratio,
			"width":    cover.Width,
			"height":   cover.Height,
		},
	})
}

// Reference uploads are inline only: arbitrary remote URLs are never fetched.
func prepareWechatCoverReference(source string) ([]byte, error) {
	if source == "" {
		return nil, nil
	}
	header, encoded, ok := strings.Cut(source, ",")
	if !ok || len(encoded) > base64.StdEncoding.EncodedLen(wechatCoverReferenceMaxBytes) {
		return nil, errors.New("invalid reference image")
	}
	switch header {
	case "data:image/png;base64", "data:image/jpeg;base64", "data:image/gif;base64", "data:image/webp;base64":
	default:
		return nil, errors.New("invalid reference format")
	}
	raw, err := base64.StdEncoding.Strict().DecodeString(encoded)
	if err != nil || len(raw) == 0 || len(raw) > wechatCoverReferenceMaxBytes {
		return nil, errors.New("invalid reference size or encoding")
	}
	// Decode with a pixel bound, resize and re-encode as JPEG, removing metadata.
	return prepareWechatContentImage(raw)
}

func (a *App) generateWechatCover(ctx context.Context, prompt, ratio string) (wechatCoverImage, error) {
	return a.generateWechatCoverWithReference(ctx, prompt, ratio, nil)
}

func (a *App) generateWechatCoverWithReference(ctx context.Context, prompt, ratio string, reference []byte) (wechatCoverImage, error) {
	setting, err := a.loadSystemLLMConfig(ctx, "image")
	if err != nil {
		return wechatCoverImage{}, errors.Join(errWechatCoverGenerationFailed, err)
	}
	return a.generateWechatCoverWithConfig(ctx, prompt, ratio, reference, setting)
}

func (a *App) generateWechatCoverWithConfig(ctx context.Context, prompt, ratio string, reference []byte, setting systemLLMConfig) (wechatCoverImage, error) {
	if !setting.Enabled {
		return wechatCoverImage{}, errWechatCoverModelUnavailable
	}

	endpoint, err := wechatCoverGenerationEndpoint(setting.BaseURL)
	if err != nil {
		return wechatCoverImage{}, errors.Join(errWechatCoverGenerationFailed, err)
	}
	ratioWidth, ratioHeight, ok := parseWechatCoverRatio(ratio)
	if !ok {
		return wechatCoverImage{}, errors.Join(errWechatCoverGenerationFailed, errors.New("invalid cover ratio"))
	}
	size := "1536x1024"
	if ratioWidth == ratioHeight {
		size = "1024x1024"
	}
	composition := fmt.Sprintf("Target aspect ratio: %s. Keep the subject and every essential detail comfortably inside the frame; the result will be center-cropped to this ratio.", ratio)
	providerPrompt := "Create a polished WeChat Official Account article cover. No logos, watermarks, QR codes, or unreadable text. " + composition
	var payload bytes.Buffer
	contentType := "application/json"
	if len(reference) > 0 {
		endpoint = strings.TrimSuffix(endpoint, "/generations") + "/edits"
		writer := multipart.NewWriter(&payload)
		for key, value := range map[string]string{"model": setting.Model, "prompt": providerPrompt + " Use the reference image for visual direction and create a new original cover. User brief: " + prompt, "n": "1", "size": size} {
			if err := writer.WriteField(key, value); err != nil {
				return wechatCoverImage{}, errors.Join(errWechatCoverGenerationFailed, err)
			}
		}
		header := make(textproto.MIMEHeader)
		header.Set("Content-Disposition", `form-data; name="image[]"; filename="reference.jpg"`)
		header.Set("Content-Type", "image/jpeg")
		part, err := writer.CreatePart(header)
		if err != nil {
			return wechatCoverImage{}, errors.Join(errWechatCoverGenerationFailed, err)
		}
		if _, err = part.Write(reference); err != nil {
			return wechatCoverImage{}, errors.Join(errWechatCoverGenerationFailed, err)
		}
		if err = writer.Close(); err != nil {
			return wechatCoverImage{}, errors.Join(errWechatCoverGenerationFailed, err)
		}
		contentType = writer.FormDataContentType()
	} else if err := json.NewEncoder(&payload).Encode(map[string]any{"model": setting.Model, "prompt": providerPrompt + " User brief: " + prompt, "n": 1, "size": size}); err != nil {
		return wechatCoverImage{}, errors.Join(errWechatCoverGenerationFailed, err)
	}
	request, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, &payload)
	if err != nil {
		return wechatCoverImage{}, errors.Join(errWechatCoverGenerationFailed, err)
	}
	request.Header.Set("Authorization", "Bearer "+setting.APIKey)
	request.Header.Set("Content-Type", contentType)
	request.Header.Set("Accept", "application/json")
	client := a.wechatCoverHTTPClient
	if client == nil {
		if setting.Source == "admin" {
			client = newSafeLLMHTTPClient()
		} else {
			client = newTrustedLLMHTTPClient()
		}
	}
	response, err := client.Do(request)
	if err != nil {
		return wechatCoverImage{}, errors.Join(errWechatCoverGenerationFailed, err)
	}
	defer response.Body.Close()
	responseBody, err := io.ReadAll(io.LimitReader(response.Body, wechatCoverProviderMaxBytes+1))
	if err != nil || len(responseBody) > wechatCoverProviderMaxBytes {
		return wechatCoverImage{}, errWechatCoverGenerationFailed
	}
	if response.StatusCode < 200 || response.StatusCode >= 300 {
		return wechatCoverImage{}, fmt.Errorf("%w: provider HTTP %d", errWechatCoverGenerationFailed, response.StatusCode)
	}
	var result struct {
		Data []struct {
			Base64 string `json:"b64_json"`
			URL    string `json:"url"`
		} `json:"data"`
	}
	if err := json.Unmarshal(responseBody, &result); err != nil || len(result.Data) != 1 {
		return wechatCoverImage{}, errWechatCoverGenerationFailed
	}
	raw, err := a.readGeneratedCover(ctx, result.Data[0].Base64, result.Data[0].URL)
	if err != nil {
		return wechatCoverImage{}, errors.Join(errWechatCoverGenerationFailed, err)
	}
	data, width, height, err := prepareWechatThumb(raw, ratio)
	if err != nil {
		return wechatCoverImage{}, errors.Join(errWechatCoverGenerationFailed, err)
	}
	return wechatCoverImage{Model: setting.Model, Data: data, Ratio: ratio, Width: width, Height: height, MimeType: "image/jpeg"}, nil
}

func wechatCoverGenerationEndpoint(baseURL string) (string, error) {
	parsed, err := url.Parse(strings.TrimSpace(baseURL))
	if err != nil || parsed.Scheme != "https" || parsed.Host == "" || parsed.User != nil {
		return "", errors.New("invalid cover image base URL")
	}
	path := strings.TrimRight(parsed.Path, "/")
	switch {
	case strings.HasSuffix(path, "/images/generations"):
		parsed.Path = path
	case strings.HasSuffix(path, "/v1"):
		parsed.Path = path + "/images/generations"
	default:
		parsed.Path = path + "/v1/images/generations"
	}
	parsed.RawQuery = ""
	parsed.Fragment = ""
	return parsed.String(), nil
}

func (a *App) readGeneratedCover(ctx context.Context, encoded, remoteURL string) ([]byte, error) {
	encoded = strings.TrimSpace(encoded)
	if comma := strings.IndexByte(encoded, ','); strings.HasPrefix(encoded, "data:") && comma >= 0 {
		encoded = encoded[comma+1:]
	}
	if encoded != "" {
		decoder := base64.NewDecoder(base64.StdEncoding, strings.NewReader(encoded))
		data, err := io.ReadAll(io.LimitReader(decoder, wechatGeneratedCoverMaxBytes+1))
		if err != nil || len(data) == 0 || len(data) > wechatGeneratedCoverMaxBytes {
			return nil, errors.New("invalid generated cover data")
		}
		return data, nil
	}
	if strings.TrimSpace(remoteURL) == "" {
		return nil, errors.New("cover provider returned no image")
	}
	return a.downloadWechatImage(ctx, remoteURL, wechatGeneratedCoverMaxBytes)
}

func (a *App) wechatDraftCreate(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	user, ok := a.requireWechatMember(w, r)
	if !ok {
		return
	}
	if !a.requireMediaPlatformEnabled(w, r, user.ID, "wechat") {
		return
	}
	var input struct {
		AccountID        string `json:"accountId"`
		Title            string `json:"title"`
		Author           string `json:"author"`
		Digest           string `json:"digest"`
		HTML             string `json:"html"`
		CoverMode        string `json:"coverMode"`
		CoverBase64      string `json:"coverBase64"`
		CoverRatio       string `json:"coverRatio"`
		CoverImageSource string `json:"coverImageSource"`
	}
	if !decodeWechatJSONBody(w, r, wechatDraftRequestMaxBytes, &input) {
		return
	}
	input.Title = strings.TrimSpace(input.Title)
	input.AccountID = strings.TrimSpace(input.AccountID)
	input.Author = strings.TrimSpace(input.Author)
	input.Digest = strings.TrimSpace(input.Digest)
	input.HTML = strings.TrimSpace(input.HTML)
	input.CoverMode = strings.TrimSpace(input.CoverMode)
	input.CoverImageSource = strings.TrimSpace(input.CoverImageSource)
	if input.CoverMode == "" && strings.TrimSpace(input.CoverBase64) != "" {
		input.CoverMode = wechatCoverModeAI
	}
	if input.Title == "" || utf8.RuneCountInString(input.Title) > 64 {
		httpx.ErrorCode(w, http.StatusBadRequest, "wechat_title_invalid", "WeChat draft title must contain 1 to 64 characters")
		return
	}
	if utf8.RuneCountInString(input.Author) > 16 || utf8.RuneCountInString(input.Digest) > 128 {
		httpx.ErrorCode(w, http.StatusBadRequest, "wechat_draft_input_invalid", "Invalid WeChat draft metadata")
		return
	}
	if input.HTML == "" || len(input.HTML) > wechatDraftHTMLMaxBytes {
		httpx.ErrorCode(w, http.StatusBadRequest, "wechat_draft_input_invalid", "Invalid WeChat draft content")
		return
	}
	if input.CoverMode != "" && !validWechatCoverMode(input.CoverMode) {
		httpx.ErrorCode(w, http.StatusBadRequest, "wechat_cover_input_invalid", "Invalid cover source")
		return
	}
	if input.CoverMode == wechatCoverModeArticle && input.CoverImageSource == "" {
		httpx.ErrorCode(w, http.StatusBadRequest, "wechat_cover_input_invalid", "Article cover image is required")
		return
	}
	if input.CoverMode != wechatCoverModeArticle && input.CoverMode != wechatCoverModeAI && input.CoverMode != wechatCoverModeDefault && input.CoverImageSource != "" {
		httpx.ErrorCode(w, http.StatusBadRequest, "wechat_cover_input_invalid", "Unexpected article cover image")
		return
	}
	if input.CoverMode == wechatCoverModeAI && strings.TrimSpace(input.CoverBase64) == "" && strings.TrimSpace(input.CoverImageSource) == "" {
		httpx.ErrorCode(w, http.StatusBadRequest, "wechat_cover_input_invalid", "AI cover image is required")
		return
	}
	if input.CoverMode != wechatCoverModeAI && input.CoverMode != wechatCoverModeDefault && strings.TrimSpace(input.CoverBase64) != "" {
		httpx.ErrorCode(w, http.StatusBadRequest, "wechat_cover_input_invalid", "Unexpected cover image")
		return
	}
	if input.CoverMode != "" {
		if input.CoverRatio == "" {
			input.CoverRatio = wechatCoverRatioWide
		}
		if !validWechatCoverRatio(input.CoverRatio) {
			httpx.ErrorCode(w, http.StatusBadRequest, "wechat_cover_input_invalid", "Invalid cover ratio")
			return
		}
	}
	if !a.rateLimit().allow("wechat-draft:"+strconv.Itoa(user.ID), wechatDraftCreateLimit, wechatDraftCreateWindow) {
		httpx.ErrorCode(w, http.StatusTooManyRequests, "too_many_requests", "Too many WeChat draft requests")
		return
	}
	var savedCoverSource string
	if err := a.db.QueryRow(r.Context(), `
		SELECT cover_image_source FROM documents
			WHERE doc_id = $1 AND user_id = $2 AND trashed_at IS NULL
	`, strings.TrimSpace(r.PathValue("docId")), user.ID).Scan(&savedCoverSource); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			httpx.ErrorCode(w, http.StatusNotFound, "not_found", "Document not found")
			return
		}
		log.Printf("wechat draft document ownership: %v", err)
		httpx.ErrorCode(w, http.StatusInternalServerError, "server_error", "Server error, please try again later")
		return
	}
	savedCoverSource = strings.TrimSpace(savedCoverSource)
	if savedURL, parseErr := url.Parse(savedCoverSource); parseErr == nil && savedURL.Scheme == "" && savedURL.Host == "" && strings.HasPrefix(savedURL.Path, "/images/") {
		if key := strings.TrimPrefix(savedURL.Path, "/images/"); isSafeImageKey(key) {
			savedCoverSource = "https://" + xTrustedImageHost + "/" + key
		}
	}
	if input.CoverMode == wechatCoverModeDefault && input.CoverImageSource != "" &&
		!strings.HasPrefix(input.CoverImageSource, "data:") && input.CoverImageSource != strings.TrimSpace(savedCoverSource) {
		httpx.ErrorCode(w, http.StatusBadRequest, "wechat_cover_input_invalid", "Default cover must match the saved document cover")
		return
	}
	account, err := a.resolveWechatOfficialAccountRef(r.Context(), user.ID, input.AccountID)
	if err != nil {
		writeWechatOfficialError(w, err)
		return
	}
	draftReservation, err := a.reserveStandaloneCredits(
		r.Context(),
		user.ID,
		wechatDraftSyncCredits,
		wechatDraftReservationTTL,
	)
	if errors.Is(err, errInsufficientCredits) {
		httpx.ErrorCode(w, http.StatusPaymentRequired, "insufficient_credits", "Not enough credits for WeChat draft synchronization")
		return
	}
	if err != nil {
		log.Printf("wechat draft reserve credits: %v", err)
		httpx.ErrorCode(w, http.StatusInternalServerError, "server_error", "Server error, please try again later")
		return
	}
	draftCreditsCommitted := false
	defer func() {
		if draftCreditsCommitted {
			return
		}
		cleanupContext, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		if _, releaseErr := a.releaseCreditReservation(cleanupContext, user.ID, draftReservation.ReservationID); releaseErr != nil &&
			!errors.Is(releaseErr, errCreditReservationNotFound) {
			log.Printf("wechat draft release credits: %v", releaseErr)
		}
	}()
	draftContext, cancelDraft := context.WithTimeout(r.Context(), 10*time.Minute)
	defer cancelDraft()
	r = r.WithContext(draftContext)
	if r.Header.Get("Accept") == wechatDraftStreamContentType {
		stream, streamContext := newWechatDraftResponseStream(w, r.Context(), 10*time.Second)
		defer stream.Close()
		w = stream
		r = r.WithContext(streamContext)
	}
	var cover []byte
	if strings.TrimSpace(input.CoverBase64) != "" {
		coverRaw, decodeErr := decodeWechatCoverInput(input.CoverBase64)
		if decodeErr != nil {
			httpx.ErrorCode(w, http.StatusBadRequest, "wechat_cover_input_invalid", "Invalid cover image")
			return
		}
		cover, _, _, err = prepareWechatThumb(coverRaw, input.CoverRatio)
		if err != nil {
			httpx.ErrorCode(w, http.StatusBadRequest, "wechat_cover_input_invalid", "Invalid cover image")
			return
		}
	}
	articleCoverInBody := input.CoverMode == wechatCoverModeArticle && wechatHTMLHasImageSource(input.HTML, input.CoverImageSource)
	if len(cover) == 0 && input.CoverImageSource != "" && !articleCoverInBody {
		coverRaw, readErr := a.readWechatArticleImage(r.Context(), input.CoverImageSource)
		if readErr != nil {
			httpx.ErrorCode(w, http.StatusBadRequest, "wechat_cover_input_invalid", "Invalid cover image")
			return
		}
		cover, _, _, err = prepareWechatThumb(coverRaw, input.CoverRatio)
		if err != nil {
			httpx.ErrorCode(w, http.StatusBadRequest, "wechat_cover_input_invalid", "Invalid cover image")
			return
		}
	}
	content, selectedImage, err := a.transferWechatDraftImagesWithCoverImage(
		r.Context(),
		account,
		input.HTML,
		articleCoverInBody,
		input.CoverImageSource,
	)
	if err != nil {
		log.Printf("wechat draft image transfer: %v", err)
		writeWechatPublishError(w, err)
		return
	}
	if len(cover) == 0 && input.CoverMode == wechatCoverModeArticle {
		if len(selectedImage) == 0 {
			httpx.ErrorCode(w, http.StatusBadRequest, "wechat_cover_input_invalid", "Article cover image could not be loaded")
			return
		}
		cover, _, _, err = prepareWechatThumb(selectedImage, input.CoverRatio)
	} else if len(cover) == 0 && input.CoverMode == "" && len(selectedImage) > 0 {
		cover, _, _, err = prepareWechatThumb(selectedImage, wechatCoverRatioWide)
	} else if len(cover) == 0 {
		cover, err = defaultWechatCover(input.Title, input.CoverRatio)
	}
	if err != nil {
		log.Printf("wechat fallback cover: %v", err)
		httpx.ErrorCode(w, http.StatusInternalServerError, "server_error", "Server error, please try again later")
		return
	}
	thumbMediaID, err := a.uploadWechatThumb(r.Context(), account, cover)
	if err != nil {
		writeWechatPublishError(w, errors.Join(errWechatCoverUploadFailed, err))
		return
	}
	mediaID, err := a.createWechatDraft(r.Context(), account, input.Title, input.Author, input.Digest, content, thumbMediaID)
	if err != nil {
		a.deleteWechatMaterialBestEffort(r.Context(), account, thumbMediaID)
		writeWechatPublishError(w, errors.Join(errWechatDraftCreateFailed, err))
		return
	}
	if _, _, err := a.commitCreditReservation(
		r.Context(),
		user.ID,
		draftReservation.ReservationID,
		int(wechatDraftSyncCredits*creditTokensPerCredit),
		map[string]any{"feature": "wechat_draft_sync", "source": "http"},
	); err != nil {
		log.Printf("wechat draft commit credits: %v", err)
		httpx.ErrorCode(w, http.StatusInternalServerError, "server_error", "Draft was created, but usage could not be recorded")
		return
	}
	draftCreditsCommitted = true
	a.recordProductMilestone(r.Context(), user.ID, milestoneFirstSyncWechatDraft)
	httpx.JSON(w, http.StatusOK, map[string]any{
		"draft": map[string]string{"mediaId": mediaID},
	})
}

func validWechatCoverRatio(ratio string) bool {
	_, _, ok := parseWechatCoverRatio(ratio)
	return ok
}

func parseWechatCoverRatio(ratio string) (int, int, bool) {
	matches := wechatCoverRatioPattern.FindStringSubmatch(strings.TrimSpace(ratio))
	if len(matches) != 3 {
		return 0, 0, false
	}
	widthValue, errWidth := strconv.ParseFloat(matches[1], 64)
	heightValue, errHeight := strconv.ParseFloat(matches[2], 64)
	if errWidth != nil || errHeight != nil || widthValue <= 0 || heightValue <= 0 || widthValue > 100 || heightValue > 100 {
		return 0, 0, false
	}
	ratioValue := widthValue / heightValue
	if ratioValue < float64(wechatCoverMinWidth)/float64(wechatCoverMaxHeight) ||
		ratioValue > float64(wechatCoverMaxWidth)/float64(wechatCoverMinHeight) {
		return 0, 0, false
	}
	width := int(math.Round(widthValue * 100))
	height := int(math.Round(heightValue * 100))
	return width, height, width > 0 && height > 0
}

func validWechatCoverMode(mode string) bool {
	return mode == wechatCoverModeDefault || mode == wechatCoverModeArticle || mode == wechatCoverModeAI
}

func wechatHTMLHasImageSource(content, source string) bool {
	for _, match := range wechatImageSourcePattern.FindAllStringSubmatchIndex(content, -1) {
		if imageSourceFromMatch(content, match) == source {
			return true
		}
	}
	return false
}

func decodeWechatCoverInput(encoded string) ([]byte, error) {
	encoded = strings.TrimSpace(encoded)
	if comma := strings.IndexByte(encoded, ','); strings.HasPrefix(encoded, "data:") && comma >= 0 {
		encoded = encoded[comma+1:]
	}
	decoder := base64.NewDecoder(base64.StdEncoding, strings.NewReader(encoded))
	data, err := io.ReadAll(io.LimitReader(decoder, wechatGeneratedCoverMaxBytes+1))
	if err != nil || len(data) == 0 || len(data) > wechatGeneratedCoverMaxBytes {
		return nil, errors.New("invalid cover image")
	}
	return data, nil
}

func prepareWechatThumb(raw []byte, ratio string) ([]byte, int, int, error) {
	ratioWidth, ratioHeight, ok := parseWechatCoverRatio(ratio)
	if !ok {
		return nil, 0, 0, errors.New("invalid cover ratio")
	}
	configuration, _, err := image.DecodeConfig(bytes.NewReader(raw))
	if err != nil || configuration.Width <= 0 || configuration.Height <= 0 ||
		int64(configuration.Width)*int64(configuration.Height) > wechatImageMaxPixels {
		return nil, 0, 0, errors.New("invalid or oversized cover image")
	}
	source, _, err := image.Decode(bytes.NewReader(raw))
	if err != nil {
		return nil, 0, 0, err
	}
	targetRatio := float64(ratioWidth) / float64(ratioHeight)
	targetWidth, targetHeight := wechatCoverDimensions(ratioWidth, ratioHeight)
	cropped := centerCropImage(source, targetRatio)
	for targetWidth >= wechatCoverMinWidth && targetHeight >= wechatCoverMinHeight {
		resized := resizeImageOnWhite(cropped, targetWidth, targetHeight)
		for quality := 88; quality >= 38; quality -= 5 {
			var output bytes.Buffer
			if err := jpeg.Encode(&output, resized, &jpeg.Options{Quality: quality}); err != nil {
				return nil, 0, 0, err
			}
			if output.Len() <= wechatThumbMaxBytes {
				return output.Bytes(), targetWidth, targetHeight, nil
			}
		}
		targetWidth = targetWidth * 4 / 5
		targetHeight = targetHeight * 4 / 5
	}
	return nil, 0, 0, errors.New("cover image cannot fit WeChat thumbnail limit")
}

func defaultWechatCover(title string, ratios ...string) ([]byte, error) {
	width, height := 940, 400
	if len(ratios) > 0 {
		if ratioWidth, ratioHeight, ok := parseWechatCoverRatio(ratios[0]); ok {
			width, height = wechatCoverDimensions(ratioWidth, ratioHeight)
		}
	}
	seed := sha256.Sum256([]byte(title))
	cover := image.NewRGBA(image.Rect(0, 0, width, height))
	for y := 0; y < height; y++ {
		for x := 0; x < width; x++ {
			position := uint8((x*19 + y*31) % 32)
			cover.SetRGBA(x, y, color.RGBA{
				R: 24 + seed[0]%24 + position/4,
				G: 92 + seed[1]%52 + position,
				B: 82 + seed[2]%58 + position/2,
				A: 255,
			})
		}
	}
	var output bytes.Buffer
	if err := jpeg.Encode(&output, cover, &jpeg.Options{Quality: 82}); err != nil {
		return nil, err
	}
	return output.Bytes(), nil
}

func wechatCoverDimensions(widthRatio, heightRatio int) (int, int) {
	if widthRatio == heightRatio {
		return 560, 560
	}
	width := wechatCoverMaxWidth
	height := int(math.Round(float64(width) * float64(heightRatio) / float64(widthRatio)))
	if height > wechatCoverMaxHeight {
		height = wechatCoverMaxHeight
		width = int(math.Round(float64(height) * float64(widthRatio) / float64(heightRatio)))
	}
	return width, height
}

func centerCropImage(source image.Image, targetRatio float64) image.Image {
	bounds := source.Bounds()
	width, height := bounds.Dx(), bounds.Dy()
	currentRatio := float64(width) / float64(height)
	if currentRatio > targetRatio {
		cropWidth := max(1, int(float64(height)*targetRatio))
		left := bounds.Min.X + (width-cropWidth)/2
		return cropImage(source, image.Rect(left, bounds.Min.Y, left+cropWidth, bounds.Max.Y))
	}
	if currentRatio < targetRatio {
		cropHeight := max(1, int(float64(width)/targetRatio))
		top := bounds.Min.Y + (height-cropHeight)/2
		return cropImage(source, image.Rect(bounds.Min.X, top, bounds.Max.X, top+cropHeight))
	}
	return cropImage(source, bounds)
}

func cropImage(source image.Image, rectangle image.Rectangle) image.Image {
	output := image.NewRGBA(image.Rect(0, 0, rectangle.Dx(), rectangle.Dy()))
	stddraw.Draw(output, output.Bounds(), source, rectangle.Min, stddraw.Src)
	return output
}

func resizeImageOnWhite(source image.Image, width, height int) *image.RGBA {
	output := image.NewRGBA(image.Rect(0, 0, width, height))
	stddraw.Draw(output, output.Bounds(), &image.Uniform{C: color.White}, image.Point{}, stddraw.Src)
	xdraw.CatmullRom.Scale(output, output.Bounds(), source, source.Bounds(), stddraw.Over, nil)
	return output
}

func (a *App) uploadWechatThumb(ctx context.Context, account wechatOfficialAccountRef, data []byte) (string, error) {
	var mediaID string
	err := a.withWechatAccessToken(ctx, account, func(token string) error {
		var response struct {
			MediaID string `json:"media_id"`
		}
		err := a.wechatPostMultipart(ctx, "/cgi-bin/material/add_material?type=thumb", token, "cover.jpg", "image/jpeg", data, &response)
		if err == nil && strings.TrimSpace(response.MediaID) == "" {
			return errWechatCoverUploadFailed
		}
		mediaID = response.MediaID
		return err
	})
	return mediaID, err
}

func (a *App) transferWechatDraftImages(ctx context.Context, account wechatOfficialAccountRef, content string) (string, error) {
	transferred, _, err := a.transferWechatDraftImagesWithFirstImage(ctx, account, content)
	return transferred, err
}

func (a *App) transferWechatDraftImagesWithFirstImage(ctx context.Context, account wechatOfficialAccountRef, content string) (string, []byte, error) {
	return a.transferWechatDraftImagesWithCoverImage(ctx, account, content, false, "")
}

func (a *App) transferWechatDraftImagesWithCoverImage(ctx context.Context, account wechatOfficialAccountRef, content string, selectCover bool, coverSource string) (string, []byte, error) {
	matches := wechatImageSourcePattern.FindAllStringSubmatchIndex(content, -1)
	if len(matches) == 0 {
		return content, nil, nil
	}
	sources := make([]string, 0, len(matches))
	uniqueSources := make([]string, 0, len(matches))
	unique := make(map[string]string)
	for _, match := range matches {
		source := imageSourceFromMatch(content, match)
		sources = append(sources, source)
		if _, found := unique[source]; !found {
			unique[source] = ""
			uniqueSources = append(uniqueSources, source)
		}
	}
	var firstImage []byte
	var selectedImage []byte
	// Bound retained image bytes without imposing an article image count limit.
	// Only URLs and cover images survive between batches.
	for start := 0; start < len(uniqueSources); start += wechatDraftImageBatchSize {
		if err := ctx.Err(); err != nil {
			return "", nil, errors.Join(errWechatContentImageFailed, err)
		}
		batchSources := uniqueSources[start:min(start+wechatDraftImageBatchSize, len(uniqueSources))]
		preserveRaw := make([]bool, len(batchSources))
		for index, source := range batchSources {
			preserveRaw[index] = start+index == 0 || selectCover && source == coverSource
		}
		prepareStarted := time.Now()
		preparations := a.prepareWechatDraftImages(ctx, batchSources, preserveRaw)
		for _, preparation := range preparations {
			if preparation.Err != nil {
				return "", nil, wechatDraftBatchError(preparation.Err, start)
			}
			if firstImage == nil && preparation.Raw != nil {
				firstImage = preparation.Raw
			}
			if selectCover && preparation.Source == coverSource {
				selectedImage = preparation.Raw
			}
		}
		log.Printf("wechat draft images prepared: count=%d offset=%d duration=%s", len(preparations), start, time.Since(prepareStarted).Round(time.Millisecond))
		uploadStarted := time.Now()
		uploadedURLs, err := a.uploadWechatDraftImages(ctx, account, preparations)
		log.Printf("wechat draft images uploaded: count=%d offset=%d duration=%s success=%t", len(preparations), start, time.Since(uploadStarted).Round(time.Millisecond), err == nil)
		if err != nil {
			return "", nil, wechatDraftBatchError(err, start)
		}
		for index, preparation := range preparations {
			unique[preparation.Source] = uploadedURLs[index]
		}
	}

	rewritten, err := rewriteWechatImageSources(content, matches, sources, unique)
	if err != nil {
		return "", nil, err
	}
	if selectCover {
		return rewritten, selectedImage, nil
	}
	return rewritten, firstImage, nil
}

func wechatDraftBatchError(err error, offset int) error {
	var imageError *wechatArticleImageError
	if errors.As(err, &imageError) {
		// Workers have finished; translate their batch index to the article index.
		imageError.Index += offset
	}
	return err
}

func (a *App) uploadWechatDraftImages(ctx context.Context, account wechatOfficialAccountRef, preparations []wechatDraftImagePreparation) ([]string, error) {
	if len(preparations) == 0 {
		return nil, nil
	}
	credential, err := a.loadWechatOfficialCredential(ctx, account)
	if err != nil {
		return nil, errors.Join(errWechatContentImageFailed, err)
	}
	hashes := make([]string, len(preparations))
	firstIndexes := make(map[string]int, len(preparations))
	for index, preparation := range preparations {
		hashes[index] = fmt.Sprintf("%x", sha256.Sum256(preparation.Prepared))
		if _, found := firstIndexes[hashes[index]]; !found {
			firstIndexes[hashes[index]] = index
		}
	}
	cached := a.loadWechatImageUploadCache(ctx, account, credential.AppID, hashes)
	uploadContext, cancel := context.WithCancelCause(ctx)
	defer cancel(nil)
	results := make([]string, len(preparations))
	jobs := make(chan int, len(preparations))
	var cachedCount, uploadCount, uploadBytes int
	for index := range preparations {
		if cachedURL := cached[hashes[index]]; cachedURL != "" {
			results[index] = cachedURL
			cachedCount++
			continue
		}
		if firstIndexes[hashes[index]] != index {
			continue
		}
		jobs <- index
		uploadCount++
		uploadBytes += len(preparations[index].Prepared)
	}
	close(jobs)
	log.Printf("wechat draft image cache: count=%d cached=%d uploads=%d upload_bytes=%d", len(preparations), cachedCount, uploadCount, uploadBytes)

	batchStart := time.Now()
	var workers sync.WaitGroup
	for worker := 0; worker < min(wechatDraftImageUploadWorkers, uploadCount); worker++ {
		workers.Add(1)
		go func() {
			defer workers.Done()
			for index := range jobs {
				if uploadContext.Err() != nil {
					return
				}
				queueMS := time.Since(batchStart).Milliseconds()
				requestStart := time.Now()
				preparation := preparations[index]
				err := a.withWechatCredentialAccessToken(uploadContext, credential, func(token string) error {
					var response struct {
						URL string `json:"url"`
					}
					if err := a.wechatPostMultipart(uploadContext, "/cgi-bin/media/uploadimg", token, "article.jpg", "image/jpeg", preparation.Prepared, &response); err != nil {
						return err
					}
					if strings.TrimSpace(response.URL) == "" {
						return errWechatContentImageFailed
					}
					results[index] = strings.TrimSpace(response.URL)
					return nil
				})
				log.Printf("wechat draft image upload: index=%d queue_ms=%d request_ms=%d bytes=%d outcome=%s", index+1, queueMS, time.Since(requestStart).Milliseconds(), len(preparation.Prepared), wechatImageUploadOutcome(err))
				if err != nil {
					cancel(wechatArticleImageContext(index, preparation.Source, "upload", err))
					return
				}
				a.storeWechatImageUploadCache(ctx, account, credential.AppID, hashes[index], results[index])
			}
		}()
	}
	workers.Wait()
	log.Printf("wechat draft image upload batch: uploads=%d workers=%d total_ms=%d outcome=%s", uploadCount, min(wechatDraftImageUploadWorkers, uploadCount), time.Since(batchStart).Milliseconds(), wechatImageUploadOutcome(context.Cause(uploadContext)))
	if uploadCount > 0 {
		a.pruneWechatImageUploadCache(ctx, account)
	}
	if err := context.Cause(uploadContext); err != nil {
		return nil, errors.Join(errWechatContentImageFailed, err)
	}
	for index, hash := range hashes {
		results[index] = results[firstIndexes[hash]]
	}
	return results, nil
}

func wechatImageUploadOutcome(err error) string {
	switch {
	case err == nil:
		return "ok"
	case errors.Is(err, context.Canceled):
		return "canceled"
	case errors.Is(err, context.DeadlineExceeded):
		return "timeout"
	default:
		var providerError *wechatProviderError
		if errors.As(err, &providerError) {
			return "provider_error"
		}
		return "failed"
	}
}

func rewriteWechatImageSources(
	content string,
	matches [][]int,
	sources []string,
	replacements map[string]string,
) (string, error) {
	if len(matches) != len(sources) {
		return "", errors.Join(errWechatContentImageFailed, errors.New("article image source count mismatch"))
	}
	var output strings.Builder
	last := 0
	for index, match := range matches {
		sourceStart, sourceEnd := imageSourceIndexes(match)
		if sourceStart < last || sourceEnd < sourceStart || sourceEnd > len(content) {
			return "", errors.Join(errWechatContentImageFailed, errors.New("invalid article image source"))
		}
		replacement, found := replacements[sources[index]]
		if !found || strings.TrimSpace(replacement) == "" {
			return "", errors.Join(errWechatContentImageFailed, errors.New("missing uploaded article image"))
		}
		output.WriteString(content[last:sourceStart])
		quoted := sourceStart > 0 && (content[sourceStart-1] == '"' || content[sourceStart-1] == '\'')
		if !quoted {
			output.WriteByte('"')
		}
		output.WriteString(html.EscapeString(replacement))
		if !quoted {
			output.WriteByte('"')
		}
		last = sourceEnd
	}
	output.WriteString(content[last:])
	return output.String(), nil
}

func (a *App) prepareWechatDraftImages(
	ctx context.Context,
	sources []string,
	preserveRaw []bool,
) []wechatDraftImagePreparation {
	results := make([]wechatDraftImagePreparation, len(sources))
	jobs := make(chan int, len(sources))
	for index := range sources {
		jobs <- index
	}
	close(jobs)

	var workers sync.WaitGroup
	for worker := 0; worker < min(wechatDraftImagePrepareWorkers, len(sources)); worker++ {
		workers.Add(1)
		go func() {
			defer workers.Done()
			for index := range jobs {
				source := sources[index]
				result := wechatDraftImagePreparation{Source: source}
				raw, err := a.readWechatArticleImage(ctx, source)
				if err != nil {
					result.Err = errors.Join(
						errWechatImageUnreachable,
						wechatArticleImageContext(index, source, "download", err),
					)
					results[index] = result
					continue
				}
				prepared, err := prepareWechatContentImage(raw)
				if err != nil {
					result.Err = errors.Join(
						errWechatContentImageFailed,
						wechatArticleImageContext(index, source, "prepare", err),
					)
					results[index] = result
					continue
				}
				result.Prepared = prepared
				if index < len(preserveRaw) && preserveRaw[index] {
					result.Raw = raw
				}
				results[index] = result
			}
		}()
	}
	workers.Wait()
	return results
}

func wechatArticleImageContext(index int, source, stage string, err error) error {
	host := ""
	if parsed, parseErr := url.Parse(strings.TrimSpace(source)); parseErr == nil {
		host = strings.ToLower(parsed.Hostname())
	}
	return &wechatArticleImageError{Index: index, Host: host, Stage: stage, Err: err}
}

func imageSourceFromMatch(content string, match []int) string {
	start, end := imageSourceIndexes(match)
	if start >= 0 && end >= start {
		return strings.TrimSpace(html.UnescapeString(content[start:end]))
	}
	return ""
}

func imageSourceIndexes(match []int) (int, int) {
	for group := 2; group <= 4; group++ {
		start, end := match[group*2], match[group*2+1]
		if start >= 0 && end >= start {
			return start, end
		}
	}
	return -1, -1
}

func (a *App) readWechatArticleImage(ctx context.Context, source string) ([]byte, error) {
	if strings.HasPrefix(strings.ToLower(source), "data:") {
		comma := strings.IndexByte(source, ',')
		if comma < 0 || !strings.Contains(strings.ToLower(source[:comma]), ";base64") {
			return nil, errWechatImageUnreachable
		}
		decoder := base64.NewDecoder(base64.StdEncoding, strings.NewReader(source[comma+1:]))
		data, err := io.ReadAll(io.LimitReader(decoder, wechatRemoteImageMaxBytes+1))
		if err != nil || len(data) == 0 || len(data) > wechatRemoteImageMaxBytes {
			return nil, errWechatImageUnreachable
		}
		return data, nil
	}
	return a.downloadWechatImage(ctx, source, wechatRemoteImageMaxBytes)
}

func (a *App) downloadWechatImage(ctx context.Context, source string, maxBytes int64) ([]byte, error) {
	parsed, err := url.Parse(strings.TrimSpace(source))
	if err != nil || parsed.Scheme != "https" || parsed.Host == "" || parsed.User != nil {
		return nil, errWechatImageUnreachable
	}
	parsed.Fragment = ""
	request, err := http.NewRequestWithContext(ctx, http.MethodGet, parsed.String(), nil)
	if err != nil {
		return nil, errWechatImageUnreachable
	}
	request.Header.Set("Accept", "image/webp,image/png,image/jpeg,image/gif")
	client := a.wechatImageHTTPClient
	if client == nil {
		client = newSafeLLMHTTPClient()
	}
	response, err := client.Do(request)
	if err != nil {
		return nil, errWechatImageUnreachable
	}
	defer response.Body.Close()
	if response.StatusCode < 200 || response.StatusCode >= 300 {
		return nil, fmt.Errorf("image returned HTTP %d", response.StatusCode)
	}
	data, err := io.ReadAll(io.LimitReader(response.Body, maxBytes+1))
	if err != nil || len(data) == 0 || int64(len(data)) > maxBytes {
		return nil, errWechatImageUnreachable
	}
	return data, nil
}

func prepareWechatContentImage(raw []byte) ([]byte, error) {
	configuration, _, err := image.DecodeConfig(bytes.NewReader(raw))
	if err != nil || configuration.Width <= 0 || configuration.Height <= 0 ||
		int64(configuration.Width)*int64(configuration.Height) > wechatImageMaxPixels {
		return nil, errors.New("invalid or oversized article image")
	}
	source, _, err := image.Decode(bytes.NewReader(raw))
	if err != nil {
		return nil, err
	}
	width, height := configuration.Width, configuration.Height
	if longest := max(width, height); longest > 2000 {
		width = width * 2000 / longest
		height = height * 2000 / longest
	}
	for attempt := 0; attempt < 8; attempt++ {
		resized := resizeImageOnWhite(source, width, height)
		for quality := 88; quality >= 45; quality -= 7 {
			var output bytes.Buffer
			if err := jpeg.Encode(&output, resized, &jpeg.Options{Quality: quality}); err != nil {
				return nil, err
			}
			if output.Len() <= wechatContentImageMaxBytes {
				return output.Bytes(), nil
			}
		}
		width = max(1, width*4/5)
		height = max(1, height*4/5)
	}
	return nil, errors.New("article image cannot fit WeChat limit")
}

func (a *App) createWechatDraft(ctx context.Context, account wechatOfficialAccountRef, title, author, digest, content, thumbMediaID string) (string, error) {
	var mediaID string
	err := a.withWechatAccessToken(ctx, account, func(token string) error {
		var response struct {
			MediaID string `json:"media_id"`
		}
		article := map[string]any{
			"title":                 title,
			"content":               content,
			"thumb_media_id":        thumbMediaID,
			"need_open_comment":     0,
			"only_fans_can_comment": 0,
		}
		if author != "" {
			article["author"] = author
		}
		if digest != "" {
			article["digest"] = digest
		}
		err := a.wechatPostJSON(ctx, "/cgi-bin/draft/add", token, map[string]any{
			"articles": []map[string]any{article},
		}, &response)
		if err == nil && strings.TrimSpace(response.MediaID) == "" {
			return errWechatDraftCreateFailed
		}
		mediaID = response.MediaID
		return err
	})
	return mediaID, err
}

func (a *App) deleteWechatMaterialBestEffort(ctx context.Context, account wechatOfficialAccountRef, mediaID string) {
	if strings.TrimSpace(mediaID) == "" {
		return
	}
	cleanupContext, cancel := context.WithTimeout(context.WithoutCancel(ctx), 15*time.Second)
	defer cancel()
	if err := a.withWechatAccessToken(cleanupContext, account, func(token string) error {
		return a.wechatPostJSON(cleanupContext, "/cgi-bin/material/del_material", token, map[string]string{
			"media_id": mediaID,
		}, nil)
	}); err != nil {
		log.Printf("wechat orphan cover cleanup: %v", err)
	}
}

func (a *App) withWechatAccessToken(ctx context.Context, account wechatOfficialAccountRef, action func(string) error) error {
	credential, err := a.loadWechatOfficialCredential(ctx, account)
	if err != nil {
		return err
	}
	return a.withWechatCredentialAccessToken(ctx, credential, action)
}

func (a *App) withWechatCredentialAccessToken(ctx context.Context, credential wechatOfficialCredential, action func(string) error) error {
	token, err := a.wechatAccessTokenForCredential(ctx, credential, false)
	if err != nil {
		return err
	}
	err = action(token)
	if !isWechatAccessTokenError(err) {
		return err
	}
	token, refreshErr := a.refreshWechatAccessToken(ctx, credential, true, token)
	if refreshErr != nil {
		return refreshErr
	}
	return action(token)
}

func (a *App) wechatPostMultipart(
	ctx context.Context,
	path, accessToken, filename, contentType string,
	data []byte,
	output any,
) error {
	var body bytes.Buffer
	writer := multipart.NewWriter(&body)
	header := make(textproto.MIMEHeader)
	header.Set("Content-Disposition", fmt.Sprintf(`form-data; name="media"; filename="%s"`, filename))
	header.Set("Content-Type", contentType)
	part, err := writer.CreatePart(header)
	if err != nil {
		return err
	}
	if _, err := part.Write(data); err != nil {
		return err
	}
	if err := writer.Close(); err != nil {
		return err
	}
	separator := "?"
	if strings.Contains(path, "?") {
		separator = "&"
	}
	endpoint := wechatAPIBaseURL + path + separator + "access_token=" + url.QueryEscape(accessToken)
	request, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, &body)
	if err != nil {
		return err
	}
	request.Header.Set("Content-Type", writer.FormDataContentType())
	request.Header.Set("Accept", "application/json")
	client := a.wechatAPIHTTPClient
	if client == nil {
		client = newWechatAPIHTTPClient(a.cfg.WechatAPIProxyURL)
	}
	uploadClient := *client
	uploadClient.Timeout = wechatImageUploadTimeout
	response, err := uploadClient.Do(request)
	if err != nil {
		return wechatProviderRequestError(err)
	}
	defer response.Body.Close()
	responseBody, err := io.ReadAll(io.LimitReader(response.Body, wechatProviderResponseBytes+1))
	if err != nil || len(responseBody) > wechatProviderResponseBytes {
		return errWechatProviderUnavailable
	}
	var providerStatus struct {
		ErrCode int    `json:"errcode"`
		ErrMsg  string `json:"errmsg"`
	}
	if err := json.Unmarshal(responseBody, &providerStatus); err != nil {
		if response.StatusCode < 200 || response.StatusCode >= 300 {
			log.Printf("wechat API %s returned HTTP %d with a non-JSON response", path, response.StatusCode)
		}
		return errWechatProviderUnavailable
	}
	if providerStatus.ErrCode != 0 {
		return &wechatProviderError{Code: providerStatus.ErrCode, Message: providerStatus.ErrMsg}
	}
	if response.StatusCode < 200 || response.StatusCode >= 300 {
		log.Printf("wechat API %s returned HTTP %d", path, response.StatusCode)
		return fmt.Errorf("%w: HTTP %d", errWechatProviderUnavailable, response.StatusCode)
	}
	if err := json.Unmarshal(responseBody, output); err != nil {
		return errWechatProviderUnavailable
	}
	return nil
}

func writeWechatPublishError(w http.ResponseWriter, err error) {
	if errors.Is(err, errAgentPublicationChanged) {
		writeWechatOfficialError(w, err)
		return
	}
	var providerError *wechatProviderError
	if errors.As(err, &providerError) {
		writeWechatOfficialError(w, err)
		return
	}
	switch {
	case errors.Is(err, errWechatAccountNotBound),
		errors.Is(err, errWechatCredentialCrypto),
		errors.Is(err, errWechatPersistence):
		writeWechatOfficialError(w, err)
	case errors.Is(err, errWechatCoverModelUnavailable):
		httpx.ErrorCode(w, http.StatusServiceUnavailable, "wechat_cover_model_unavailable", "Cover image generation is not configured")
	case errors.Is(err, errWechatCoverGenerationFailed):
		httpx.ErrorCode(w, http.StatusBadGateway, "wechat_cover_generation_failed", "Cover image generation failed")
	case errors.Is(err, errWechatCoverUploadFailed):
		httpx.ErrorCode(w, http.StatusBadGateway, "wechat_cover_upload_failed", "WeChat rejected the cover image")
	case errors.Is(err, errWechatImageUnreachable):
		httpx.ErrorCode(w, http.StatusBadRequest, "wechat_image_unreachable", "An article image cannot be downloaded")
	case errors.Is(err, errWechatContentImageFailed):
		httpx.ErrorCode(w, http.StatusBadGateway, "wechat_content_image_failed", "An article image could not be transferred to WeChat")
	case errors.Is(err, errWechatProviderUnavailable):
		writeWechatOfficialError(w, err)
	case errors.Is(err, errWechatDraftCreateFailed):
		httpx.ErrorCode(w, http.StatusBadGateway, "wechat_draft_create_failed", "WeChat could not create the draft")
	default:
		writeWechatOfficialError(w, err)
	}
}
