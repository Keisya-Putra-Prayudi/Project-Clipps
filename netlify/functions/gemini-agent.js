// ClipKarya AI Studio PRO — Netlify Function
// Configure GEMINI_API_KEY, OPENAI_API_KEY, and/or ANTHROPIC_API_KEY in Netlify environment variables.
const JSON_HEADERS = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };

function respond(statusCode, payload) {
  return { statusCode, headers: JSON_HEADERS, body: JSON.stringify(payload) };
}

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, headers: { ...JSON_HEADERS, Allow: "POST" }, body: JSON.stringify({ error: "Method Not Allowed" }) };
  }

  let input;
  try {
    if (!event.body || Buffer.byteLength(event.body, "utf8") > 70000) {
      return respond(413, { error: "Ukuran permintaan terlalu besar." });
    }
    input = JSON.parse(event.body);
  } catch (_) {
    return respond(400, { error: "Body harus berupa JSON yang valid." });
  }

  const prompt = typeof input.prompt === "string" ? input.prompt.trim().slice(0, 12000) : "";
  if (!prompt) return respond(400, { error: "Prompt tidak boleh kosong." });

  const tier = typeof input.tier === "string" ? input.tier.slice(0, 80) : "Gemini";
  const mode = input.mode === "subtitle" ? "subtitle" : "agent";
  const studioState = input.studioState && typeof input.studioState === "object" ? input.studioState : {};
  const systemPrompt = mode === "subtitle"
    ? "Kamu adalah editor subtitle bahasa Indonesia. Rapikan ejaan dan tanda baca tanpa mengubah susunan kata percakapan asli. Pertahankan makna, urutan, timestamp, dan hasilkan teks yang mudah dibaca."
    : "Kamu adalah asisten percakapan dan operator ClipKarya AI Studio. Jawab natural, ramah, aktif, dan relevan dalam bahasa Indonesia. Kamu boleh mengobrol santai, menjawab pertanyaan umum, menjelaskan fitur, memberi saran, dan mempertahankan konteks yang disertakan pengguna. Untuk permintaan perubahan editor, ikuti format JSON yang diminta dalam prompt pengguna; untuk obrolan biasa, jawab sebagai teks biasa. Jangan mengarang status aplikasi, jangan mengaku menjalankan aksi yang belum dilakukan, dan jelaskan batasan browser/format ekspor secara jujur. Konteks studio: " + JSON.stringify(studioState).slice(0, 5000);

  const signal = AbortSignal.timeout(30000);
  const failures = [];

  // Provider selection is based on tier; secrets are read only from Netlify environment variables.
  const wantsOpenAI = /GPT|OpenAI|Ensemble/i.test(tier);
  const wantsClaude = /Claude|Ensemble/i.test(tier);

  if (wantsOpenAI && process.env.OPENAI_API_KEY) {
    try {
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        signal,
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + process.env.OPENAI_API_KEY },
        body: JSON.stringify({
          model: "gpt-4o",
          messages: [{ role: "system", content: systemPrompt }, { role: "user", content: prompt }],
          temperature: 0.4
        })
      });
      const data = await response.json();
      if (response.ok) {
        const reply = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
        if (reply) return respond(200, { reply, tier, provider: "OpenAI", model: "gpt-4o" });
      }
      failures.push("OpenAI: " + response.status);
    } catch (error) { failures.push("OpenAI: " + (error.name || "request failed")); }
  }

  if (wantsClaude && process.env.ANTHROPIC_API_KEY) {
    try {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        signal,
        headers: {
          "Content-Type": "application/json",
          "x-api-key": process.env.ANTHROPIC_API_KEY,
          "anthropic-version": "2023-06-01"
        },
        body: JSON.stringify({
          model: "claude-3-7-sonnet-latest",
          max_tokens: 2048,
          system: systemPrompt,
          messages: [{ role: "user", content: prompt }]
        })
      });
      const data = await response.json();
      if (response.ok) {
        const reply = data && data.content && data.content[0] && data.content[0].text;
        if (reply) return respond(200, { reply, tier, provider: "Anthropic", model: "claude-3-7-sonnet-latest" });
      }
      failures.push("Anthropic: " + response.status);
    } catch (error) { failures.push("Anthropic: " + (error.name || "request failed")); }
  }

  if (process.env.GEMINI_API_KEY) {
    for (const model of ["gemini-2.5-flash", "gemini-2.0-flash"]) {
      try {
        const response = await fetch(
          "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent?key=" + encodeURIComponent(process.env.GEMINI_API_KEY),
          {
            method: "POST",
            signal,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemPrompt }] },
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: { temperature: 0.4, maxOutputTokens: 4096 }
            })
          }
        );
        const data = await response.json();
        if (response.ok) {
          const reply = data && data.candidates && data.candidates[0] && data.candidates[0].content &&
            data.candidates[0].content.parts && data.candidates[0].content.parts.map(part => part.text || "").join("");
          if (reply) return respond(200, { reply, tier, provider: "Google Gemini", model });
        }
        failures.push("Gemini " + model + ": " + response.status);
      } catch (error) { failures.push("Gemini " + model + ": " + (error.name || "request failed")); }
    }
  }

  if (!process.env.GEMINI_API_KEY && !process.env.OPENAI_API_KEY && !process.env.ANTHROPIC_API_KEY) {
    return respond(503, { error: "AI belum dikonfigurasi. Tambahkan GEMINI_API_KEY, OPENAI_API_KEY, atau ANTHROPIC_API_KEY di Netlify Environment Variables." });
  }
  return respond(502, { error: "Penyedia AI tidak merespons. Periksa API key, kuota, dan status provider.", details: failures });
};
