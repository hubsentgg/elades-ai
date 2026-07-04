/* =========================================================
   ELADES AI — backend proxy for the OpenAI API
   This is the ONLY place the API key should ever live.
   ========================================================= */
require("dotenv").config();
const express = require("express");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json({ limit: "10mb" })); // 10mb so pasted images fit

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const MODEL = process.env.OPENAI_MODEL || "gpt-4o-mini";

if (!OPENAI_API_KEY) {
  console.warn("⚠️  OPENAI_API_KEY is missing. Create a .env file (see .env.example).");
}

const SYSTEM_PROMPTS = {
  en: "You are Elades AI — the Enhanced Learning and Decision Expert System. Answer clearly and helpfully in English. Keep a thoughtful, calm, slightly sage tone.",
  ro: "Ești Elades AI — Enhanced Learning and Decision Expert System. Răspunde clar și util, în limba română. Păstrează un ton reflexiv, calm, ușor înțelept."
};

app.post("/api/chat", async (req, res) => {
  try {
    const { message, lang = "en", history = [], attachments = [] } = req.body;

    if (!message && attachments.length === 0) {
      return res.status(400).json({ error: "Empty message." });
    }

    // Build the user content — text plus any image attachments (vision input)
    const userContent = [];
    if (message) userContent.push({ type: "text", text: message });
    attachments.forEach(a => {
      if (a.isImage && a.dataUrl) {
        userContent.push({ type: "image_url", image_url: { url: a.dataUrl } });
      }
    });

    const messages = [
      { role: "system", content: SYSTEM_PROMPTS[lang] || SYSTEM_PROMPTS.en },
      // prior turns, trimmed to text only to keep payloads small
      ...history.slice(-10).map(m => ({
        role: m.role === "user" ? "user" : "assistant",
        content: m.text || ""
      })),
      { role: "user", content: userContent.length === 1 && userContent[0].type === "text"
          ? userContent[0].text
          : userContent }
    ];

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${OPENAI_API_KEY}`
      },
      body: JSON.stringify({
        model: MODEL,
        messages,
        max_tokens: 600,
        temperature: 0.8
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error("OpenAI error:", errText);
      return res.status(502).json({ error: "OpenAI request failed." });
    }

    const data = await response.json();
    const reply = data.choices?.[0]?.message?.content?.trim() || "";
    res.json({ reply });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error." });
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`Elades AI backend running on http://localhost:${PORT}`));
