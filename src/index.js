export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/chat") {
      if (request.method !== "POST") {
        return new Response(JSON.stringify({ error: "Method not allowed." }), {
          status: 405,
          headers: { "Content-Type": "application/json" }
        });
      }

      try {
        const apiKey = env.GEMINI_API_KEY;
        if (!apiKey) {
          return new Response(
            JSON.stringify({ error: "Missing GEMINI_API_KEY in Cloudflare settings." }),
            { status: 500, headers: { "Content-Type": "application/json" } }
          );
        }

        const { messages } = await request.json();
        if (!Array.isArray(messages) || messages.length === 0) {
          return new Response(
            JSON.stringify({ error: "Please send at least one message." }),
            { status: 400, headers: { "Content-Type": "application/json" } }
          );
        }

        const contents = messages
          .filter((m) => m && typeof m.text === "string" && m.text.trim().length > 0)
          .slice(-20)
          .map((m) => ({
            role: m.role === "assistant" ? "model" : "user",
            parts: [{ text: m.text.trim() }]
          }));

        const geminiRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              systemInstruction: {
                parts: [
                  {
                    text: "You are a helpful, clear, and engaging AI assistant. Keep answers well-structured and easy to read on mobile."
                  }
                ]
              },
              contents,
              generationConfig: {
                temperature: 0.7
              }
            })
          }
        );

        const geminiData = await geminiRes.json();
        if (!geminiRes.ok) {
          return new Response(
            JSON.stringify({ error: geminiData?.error?.message || "Gemini API error." }),
            { status: 502, headers: { "Content-Type": "application/json" } }
          );
        }

        const reply =
          geminiData?.candidates?.[0]?.content?.parts?.[0]?.text ||
          "Sorry, I couldn't generate a response.";

        return new Response(JSON.stringify({ reply }), {
          status: 200,
          headers: { "Content-Type": "application/json" }
        });
      } catch (err) {
        return new Response(JSON.stringify({ error: err.message || "Server error." }), {
          status: 500,
          headers: { "Content-Type": "application/json" }
        });
      }
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response("Not found", { status: 404 });
  }
};
