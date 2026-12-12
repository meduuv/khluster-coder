const endpoint = "https://api.groq.com/openai/v1/chat/completions";

function send(res, status, payload) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json");
  return res.status(status).json(payload);
}

function cleanText(value) {
  return String(value || "")
    .replace(/^\s*```(?:json|html|css|javascript|js)?\s*/i, "")
    .replace(/\s*```\s*$/, "")
    .trim();
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return send(res, 405, { error: "Method not allowed." });
  }

  if (!process.env.GROQ_API_KEY) {
    return send(res, 500, { error: "Add GROQ_API_KEY to the server environment." });
  }

  const body = req.body && typeof req.body === "object" ? req.body : {};
  const mode = body.mode;
  const model = process.env.GROQ_MODEL || "openai/gpt-oss-20b";
  let messages;
  let requestOptions;

  if (mode === "build") {
    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";

    if (!prompt || prompt.length > 1600) {
      return send(res, 400, { error: "Describe your project in 1,600 characters or fewer." });
    }

    messages = [
      {
        role: "system",
        content: "You are a senior frontend engineer. Return one valid JSON object with exactly three string properties: html, css, and js. html must be a complete HTML5 document with a viewport meta tag. Put all styling in css and all behavior in js. Do not put inline style tags, inline script tags, stylesheet link tags, or script src attributes in html because the separate css and js files are injected into the preview automatically. Build a polished, responsive, accessible interface that fully implements the request. Use semantic HTML, thoughtful empty states, working interactions, and sensible mobile layouts. Do not use external libraries, remote assets, or external network requests. Do not include Markdown fences or explanations."
      },
      {
        role: "user",
        content: prompt
      }
    ];
    requestOptions = {
      temperature: 0.35,
      max_tokens: 6000,
      response_format: { type: "json_object" }
    };
  } else if (mode === "complete") {
    const code = typeof body.code === "string" ? body.code : "";
    const language = typeof body.language === "string" ? body.language.slice(0, 40) : "plaintext";

    if (!code.trim() || code.length > 9000) {
      return send(res, 200, { completion: "" });
    }

    messages = [
      {
        role: "system",
        content: "You are a precise inline code completion engine. Continue the user's code from the exact cursor position. Return only the next 1 to 3 useful lines of code, with no Markdown, explanation, or repeated prefix. Preserve the language, formatting, and indentation. Prefer a small, context-aware continuation over a large rewrite. If no useful continuation is clear, return an empty string."
      },
      {
        role: "user",
        content: `Language: ${language}\nThe code below ends exactly where the cursor is. Continue from there:\n\n${code}`
      }
    ];
    requestOptions = {
      temperature: 0.2,
      max_tokens: 180
    };
  } else {
    return send(res, 400, { error: "Unknown AI request mode." });
  }

  try {
    const upstream = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model,
        messages,
        ...requestOptions
      })
    });

    const result = await upstream.json().catch(() => ({}));

    if (!upstream.ok) {
      const message = result?.error?.message || "Groq could not complete the request.";
      return send(res, upstream.status === 429 ? 429 : 502, { error: message });
    }

    const output = cleanText(result?.choices?.[0]?.message?.content);

    if (mode === "complete") {
      return send(res, 200, { completion: output.slice(0, 1800) });
    }

    let files;

    try {
      files = JSON.parse(output);
    } catch {
      return send(res, 502, { error: "Groq returned an invalid project. Try a more specific prompt." });
    }

    const safeFiles = {
      "index.html": typeof files.html === "string" ? files.html.slice(0, 120000) : "",
      "styles.css": typeof files.css === "string" ? files.css.slice(0, 120000) : "",
      "script.js": typeof files.js === "string" ? files.js.slice(0, 120000) : ""
    };

    if (!safeFiles["index.html"]) {
      return send(res, 502, { error: "The generated project did not include an HTML document." });
    }

    return send(res, 200, { files: safeFiles });
  } catch {
    return send(res, 502, { error: "Could not reach Groq. Check the server configuration and try again." });
  }
}
