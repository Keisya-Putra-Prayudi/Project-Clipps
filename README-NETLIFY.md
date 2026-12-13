# ClipKarya AI Studio PRO — Netlify package

## Deploy
1. Extract this ZIP.
2. For a quick static/PWA deployment, drag the extracted site folder into Netlify Drop.
3. For the included Netlify Function (`/.netlify/functions/gemini-agent`), deploy the folder through a connected Git repository or Netlify CLI so Netlify builds the function.
4. Open the published HTTPS URL.

## AI configuration
- The browser-side Studio can use provider API keys entered in **Set API Gemini**. Those keys are stored in the current browser profile and requests go directly to the selected AI provider. Do not use a shared/public device.
- For the included server-side function, set any of these in Netlify Site configuration → Environment variables:
  - `GEMINI_API_KEY`
  - `OPENAI_API_KEY`
  - `ANTHROPIC_API_KEY`
- Never commit real API keys to Git or put them in frontend source code.
- The server function does not accept API keys from the browser request.

## ClipKarya Studio update — Auto Clip / Editor / Export pages
- The workspace now has three focused pages: **Auto Clip & Subtitle**, **Editor Klip**, and **Ekspor**.
- Generated clips can be previewed in the editor or exported individually. Subtitle lines can be refined in the subtitle editor and downloaded as `.SRT`.
- Local video files and direct media URLs with valid browser/CORS access provide the most reliable editing and export workflow.
- Social-platform embeds are cross-origin. ClipKarya cannot universally download or inspect media bytes from every social network URL. Supported embeds can be opened in the player; Live Sync requires a user gesture and microphone permission. For reliable auto-transcription, clip timing, and export, upload a video file you own or are authorized to edit. Desktop users can also use the tab-capture bridge where browser support permits.
- If a source provides no transcript, Auto Clip creates draft time segments only; it does not invent dialogue or claim content-aware viral detection.

## Important capability notes
- Video rendering/export runs in the browser and depends on browser codec support, available memory, and device performance.
- Social platform embeds are subject to each platform's embed and access restrictions. A URL embed is not the same as downloading the source video.
- Google Sign-In requires your own OAuth Client ID and the matching authorized JavaScript origins configured in Google Cloud Console.
- PWA installation requires HTTPS (Netlify provides HTTPS).

## Package contents
- `index.html` — complete ClipKarya AI Studio interface and client-side features.
- `manifest.json`, `sw.js`, `icon.svg` — installable PWA assets.
- `netlify.toml` — Netlify publish and function configuration.
- `netlify/functions/gemini-agent.js` — optional server-side AI endpoint.


## Source download behavior
- The **Unduh** action can download a direct public video-file URL (for example, a CORS-enabled `.mp4` URL) when the host permits browser access.
- Social post URLs (YouTube/TikTok/Instagram/Facebook/X/Threads, etc.) are not direct media files. The browser cannot universally extract their media bytes from cross-origin embeds, private posts, login-gated content, DRM, or platform-restricted streams.
- For social posts, use the platform's own download/export feature when available and when you have the necessary rights, then upload that file to ClipKarya. The app intentionally does not bypass logins, DRM, privacy controls, or platform restrictions.


## Professional workspace update
- Added a responsive studio overview with quick-start actions and live session counters for imported source, generated clips, and subtitle rows.
- Added keyboard shortcut `Ctrl/Cmd + O` to start importing a video (when focus is not inside a text field).
- Improved visual hierarchy, focus visibility, reduced-motion handling, and mobile layout without removing the existing editing workflow.
- The overview counters describe the current browser session only; they are not cloud analytics or saved project history.


## AI provider accuracy
- The interface uses provider-neutral labels. The actual model and availability depend on the configured API provider and its current account access.
- No proprietary model tier is bundled with the website. API credentials and provider quotas are supplied by the site owner.


## Auto Clip Moment Finder — updated build
- Auto Clip now requests up to 20 candidate moments and asks the AI to rank them from 1–10.
- Candidate cards show the time range, duration, title/hook, score, and reason, with **Buka Editor** and preview actions.
- Candidate durations are selected naturally from the moment boundaries. The optional target duration is guidance, not a forced cut length.
- The API model loop typo (`argon4Models is not defined`) is fixed by iterating the configured `geminiModels` fallback list.
- The PWA cache name is bumped so browsers can fetch the updated app.

### Important source-access limitation
A pasted social-media URL usually loads an embedded player, not the original media bytes. Browser security and platform restrictions prevent a static Netlify page from freely reading the video's audio/timeline. For content-based moment detection, first provide a transcript/subtitles (for example, via Live Sync where available) or upload the original video and generate its transcript. The AI only scores timestamps supported by the available transcript; it does not invent a clip list when it has no source transcript.

### Export
Use the editor's export page after selecting a candidate. Export availability and format depend on the browser's MediaRecorder/codec support; test the result on the target Android browser before publishing at scale.


## YouTube Auto Caption + Moment Finder update
- New Netlify Function: `/.netlify/functions/youtube-transcript`. It attempts to retrieve public caption tracks and timestamps from a YouTube video page. It retrieves caption text only; it does not download the video/audio file.
- In AI Moment Finder, if the app has no transcript rows and the pasted URL is a YouTube URL, it calls the caption function automatically and fills the subtitle timeline before scoring moments.
- Caption retrieval is best-effort. Private, age-restricted, region-restricted, login-gated, livestreams without captions, and videos with captions disabled may fail. YouTube may change its page/player implementation and block automated requests.
- AI scoring can use a browser API key or the optional server-side `GEMINI_API_KEY` Netlify environment variable via `/.netlify/functions/gemini-agent`. For the server-side key, deploy through Git or Netlify CLI; Netlify Drop static upload alone does not deploy functions.
- Important: transcript-only analysis does not provide video frames/media bytes. The moment list can be generated without downloading the original video, but accurate preview and MP4 export still require an editable source video stream/file that the browser can access. This build does not bypass YouTube DRM, login, or platform restrictions.

## CapCut-inspired manual editor controls
- Added subtitle font family, text color, outline color/width, subtitle background mode/opacity, video filter, brightness, contrast, saturation, playback speed, and video volume controls.
- Existing controls remain available for subtitle placement, scale, alignment, aspect ratio, crop/zoom, trim, watermark, and export.
- Some editing/rendering features require a local or CORS-accessible media source. Test large files and MP4 codecs on the target device/browser.

## Chat Agent UI update
- Improved chat bubble wrapping, spacing, contrast, scrolling, mobile bottom-sheet height, and safe-area spacing to avoid overlap with the floating assistant orb and Android navigation area.


## v2.3 reliability patch
- YouTube transcript retrieval now tries the YouTube JSON3 caption format first, then srv3 and the default timed-text response. It parses both JSON3 events and legacy/srv3 XML captions and reports more specific failure codes.
- Caption tracks are selected with Indonesian first, then human-created captions, then the first available public track. Automatic captions are also accepted when they are the only public track.
- Gemini Agent now includes a bounded recent conversation history, has explicit instructions for casual conversation versus editor commands, and reports API failures honestly instead of claiming every setting was applied.
- On browsers that record WebM, the export flow attempts an in-browser FFmpeg.wasm conversion to MP4. Conversion is local to the device and does not upload the video. If the browser cannot load FFmpeg or device memory is insufficient, the original WebM is downloaded with a clear status message.
- Android browsers normally save downloads to the Download folder. A website cannot silently force a file into the device's Gallery; use the Android share/save action if the gallery app does not index the downloaded MP4 automatically.

## Deployment and verification notes
- Deploy using Netlify CLI or a connected Git repository so both Netlify Functions are published. Configure `GEMINI_API_KEY` in Netlify environment variables.
- YouTube caption retrieval is best-effort and can still fail when YouTube blocks automated requests, the video is private/age-restricted/region-restricted, or its caption track is not publicly accessible.
- MP4 conversion depends on FFmpeg.wasm CDN access, browser memory, and supported codecs. Test on the target Android device using a short clip first. The site cannot guarantee Gallery indexing because that is controlled by Android and the gallery application.
