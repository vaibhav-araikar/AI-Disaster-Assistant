import express from "express";
import bodyParser from "body-parser";
import fetch from "node-fetch";
import cors from "cors";

const app = express();
app.use(bodyParser.json());
app.use(cors());

// Use /v1/completions (since model returns choices[0].text, not message.content)
const LM_STUDIO_URL = "http://127.0.0.1:1234/v1/completions";

app.post("/ask", async (req, res) => {
  const { message } = req.body;

  try {
    const response = await fetch(LM_STUDIO_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "mistral-7b-instruct-v0.2",
        prompt: `You are 🌍 AI Disaster Assistant. 
Provide clear, short, step-by-step safety guidance. 
User: ${message}\nAssistant:`,
        temperature: 0.7,
        max_tokens: 300,
      }),
    });

    const data = await response.json();
    console.log("🔍 LM Studio raw response:", JSON.stringify(data, null, 2));

    // ✅ Properly extract response from choices[0].text
    let reply = "Sorry, I couldn't generate a response.";
    if (data.choices && data.choices.length > 0) {
      reply = data.choices[0].text?.trim() || reply;
    }

    res.json({ reply });
  } catch (error) {
    console.error("❌ Backend error:", error);
    res.status(500).json({ error: "Failed to connect with LM Studio" });
  }
});

app.listen(5000, () => {
  console.log("🚀 Backend running at http://localhost:5000");
});
