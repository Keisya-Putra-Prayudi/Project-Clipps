// Best-effort retrieval of publicly available YouTube caption tracks.
// This endpoint retrieves transcript text/timestamps only; it never downloads video/audio.
const HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store'
};
const reply = (statusCode, data) => ({ statusCode, headers: HEADERS, body: JSON.stringify(data) });

function decodeEntities(value) {
  return String(value || '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => {
      const cp = Number(n);
      return cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => {
      const cp = parseInt(n, 16);
      return cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
    });
}

function parseJson3(data) {
  const rows = [];
  const events = Array.isArray(data && data.events) ? data.events : [];
  for (const event of events) {
    const start = Number(event.tStartMs) / 1000;
    const duration = Number(event.dDurationMs) / 1000;
    const text = (event.segs || []).map(seg => seg.utf8 || '').join('')
      .replace(/\s+/g, ' ').trim();
    if (Number.isFinite(start) && text) {
      rows.push({ start, end: start + (Number.isFinite(duration) && duration > 0 ? duration : 2), text });
    }
  }
  return rows;
}

function parseCaptionXml(xml) {
  const rows = [];
  // YouTube legacy timedtext uses <text>; srv3 commonly uses <p t="ms" d="ms"><s>text</s></p>.
  const re = /<(?:text|p)\b([^>]*)>([\s\S]*?)<\/(?:text|p)>/gi;
  let match;
  while ((match = re.exec(String(xml || ''))) && rows.length < 20000) {
    const attrs = match[1] || '';
    const get = key => {
      const m = attrs.match(new RegExp('(?:^|\\s)' + key + '="([^"]+)"', 'i'));
      return m ? m[1] : '';
    };
    let start = Number(get('start'));
    let duration = Number(get('dur'));
    if (!Number.isFinite(start)) start = Number(get('t')) / 1000;
    if (!Number.isFinite(duration)) duration = Number(get('d')) / 1000;
    const raw = match[2].replace(/<br\s*\/?\s*>/gi, ' ').replace(/<[^>]+>/g, ' ');
    const text = decodeEntities(raw).replace(/\s+/g, ' ').trim();
    if (Number.isFinite(start) && text) {
      rows.push({ start, end: start + (Number.isFinite(duration) && duration > 0 ? duration : 2), text });
    }
  }
  return rows;
}

function parseCaptionPayload(body, contentType) {
  const trimmed = String(body || '').trim();
  if (!trimmed) return [];
  if (/json/i.test(contentType || '') || trimmed[0] === '{') {
    try {
      const parsed = JSON.parse(trimmed);
      const rows = parseJson3(parsed);
      if (rows.length) return rows;
    } catch (_) {}
  }
  return parseCaptionXml(trimmed);
}

function extractPlayerResponse(html) {
  // YouTube has used both assignment and serialized bootstrap variants.
  const patterns = [
    /ytInitialPlayerResponse\s*=\s*/,
    /"playerResponse"\s*:\s*/
  ];
  for (const pattern of patterns) {
    const match = pattern.exec(html);
    if (!match) continue;
    const start = match.index + match[0].length;
    let depth = 0, quoted = false, escaped = false;
    for (let i = start; i < html.length; i++) {
      const ch = html[i];
      if (quoted) {
        if (escaped) escaped = false;
        else if (ch === '\\') escaped = true;
        else if (ch === '"') quoted = false;
        continue;
      }
      if (ch === '"') quoted = true;
      else if (ch === '{') depth++;
      else if (ch === '}' && depth > 0) {
        depth--;
        if (depth === 0) {
          try { return JSON.parse(html.slice(start, i + 1)); } catch (_) { break; }
        }
      }
    }
  }
  return null;
}

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return reply(405, { error: 'Gunakan POST.' });
  let body;
  try { body = JSON.parse(event.body || '{}'); }
  catch (_) { return reply(400, { error: 'JSON tidak valid.' }); }

  const videoId = String(body.videoId || '').trim();
  if (!/^[A-Za-z0-9_-]{11}$/.test(videoId)) {
    return reply(400, { error: 'ID video YouTube tidak valid.' });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 22000);
  const headers = {
    'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7'
  };

  try {
    const watch = await fetch('https://www.youtube.com/watch?v=' + encodeURIComponent(videoId), {
      headers, signal: controller.signal
    });
    if (!watch.ok) return reply(502, { error: 'Halaman YouTube tidak dapat diakses (HTTP ' + watch.status + ').' });

    const html = await watch.text();
    const player = extractPlayerResponse(html);
    if (!player) {
      return reply(422, {
        error: 'Metadata pemutar YouTube tidak ditemukan. YouTube mungkin mengubah halaman atau membatasi permintaan otomatis.',
        code: 'PLAYER_RESPONSE_NOT_FOUND'
      });
    }

    const tracks = player?.captions?.playerCaptionsTracklistRenderer?.captionTracks || [];
    if (!tracks.length) {
      return reply(404, {
        error: 'YouTube tidak menampilkan track caption untuk video ini. Pastikan caption dapat dilihat publik dan bukan video privat/terbatas.',
        code: 'NO_PUBLIC_CAPTION_TRACK'
      });
    }

    const preferred = tracks.find(t => /^id(-|$)/i.test(t.languageCode || '')) ||
      tracks.find(t => t.kind !== 'asr') || tracks[0];

    if (!preferred.baseUrl) return reply(502, { error: 'Track caption ditemukan tetapi URL caption tidak tersedia.' });

    const formats = ['json3', 'srv3', ''];
    let transcript = [];
    let lastStatus = 0;
    for (const format of formats) {
      const captionUrl = new URL(preferred.baseUrl);
      if (format) captionUrl.searchParams.set('fmt', format);
      else captionUrl.searchParams.delete('fmt');
      const capRes = await fetch(captionUrl.toString(), { headers, signal: controller.signal });
      lastStatus = capRes.status;
      if (!capRes.ok) continue;
      const payload = await capRes.text();
      transcript = parseCaptionPayload(payload, capRes.headers.get('content-type'));
      if (transcript.length >= 1) break;
    }

    if (!transcript.length) {
      return reply(502, {
        error: 'Track caption terdeteksi, tetapi format caption tidak berhasil dibaca.',
        code: 'CAPTION_PARSE_FAILED',
        upstreamStatus: lastStatus
      });
    }

    transcript = transcript
      .filter(row => Number.isFinite(row.start) && Number.isFinite(row.end) && row.end > row.start && row.text)
      .sort((a, b) => a.start - b.start)
      .slice(0, 20000);

    return reply(200, {
      videoId,
      language: preferred.languageCode || 'unknown',
      trackName: preferred.name?.simpleText || '',
      isAutoGenerated: preferred.kind === 'asr',
      transcript,
      duration: transcript[transcript.length - 1].end,
      source: 'youtube-public-captions'
    });
  } catch (error) {
    return reply(502, {
      error: error.name === 'AbortError' ? 'Pengambilan caption melewati batas waktu. Coba lagi beberapa saat.' : 'Gagal menghubungi YouTube untuk mengambil caption.',
      code: error.name === 'AbortError' ? 'YOUTUBE_TIMEOUT' : 'YOUTUBE_FETCH_FAILED'
    });
  } finally {
    clearTimeout(timeout);
  }
};
