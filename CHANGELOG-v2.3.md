# ClipKarya AI Studio PRO v2.3 — Reliability Patch

## Fixed / improved
- YouTube caption retrieval supports JSON3 and timed-text XML formats, tries multiple caption response formats, and returns more diagnostic errors.
- Indonesian captions are preferred; public auto-generated captions are accepted as a fallback.
- Gemini Agent receives recent conversation context and is instructed to distinguish casual chat from editor commands.
- Agent no longer claims all settings were changed when the AI request fails; it displays the actual failure reason.
- MP4 is preferred when the browser supports native MP4 recording. Otherwise, the app attempts local WebM-to-MP4 conversion with FFmpeg.wasm.
- If MP4 conversion is unavailable or too large for device memory, the app downloads WebM and explains the fallback.
- PWA cache version is bumped to v12 to reduce stale-client issues.

## Not guaranteed / still requires device-side validation
- YouTube may block automated caption requests or hide tracks for restricted videos.
- FFmpeg.wasm conversion requires CDN access and sufficient RAM; test a short clip on the target Android device.
- Web apps cannot force a download into the Android Gallery. Downloads normally go to Downloads; Android/gallery indexing and manual save/share are device-controlled.
- This package has not been tested against a live YouTube video, a real Gemini API key/quota, or a physical Android export session in this environment.
