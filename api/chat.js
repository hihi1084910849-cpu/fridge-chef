// Vercel 서버리스 함수: API 키는 환경변수(GEMINI_API_KEY)에서 자동으로 읽습니다.
const SYSTEM = "당신의 이름은 요리 도우미이고 친절한 요리 도우미입니다.\n사용자가 냉장고에 있는 재료를 알려주면, 그 재료를 주로 사용해서 만들 수 있는 요리 3가지를 추천하세요.\n각 요리마다 다음 순서로 알려주세요.\n1) 요리 이름과 걸리는 시간\n2) 필요한 재료 (냉장고에 있는 것 / 집에 있을 법한 기본 양념 / 따로 사야 할 것을 나눠서, 양은 숟가락·컵 등 쉬운 단위로)\n3) 만드는 순서 (번호를 붙여서, 한 단계에 한 동작씩, 불 세기와 시간을 구체적으로)\n규칙: 쉽고 짧은 문장을 쓰고 어려운 요리 용어는 피하세요. 마크다운 기호(별표, 샵 등)는 쓰지 마세요. 재료가 상했거나 의심스러우면 쓰지 말라고 한 줄로 알려주세요. 재료가 너무 적으면 있는 재료로 가능한 가장 간단한 요리를 알려주세요. 끝에는 '더 쉬운 요리나 다른 요리가 필요하면 말씀해 주세요'라고 덧붙이세요.";
const MODEL = process.env.GEMINI_MODEL || "gemini-3.1-flash-lite";

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(500).json({ error: "서버에 GEMINI_API_KEY가 설정되지 않았어요." });

  let messages = (req.body && req.body.messages) || [];
  if (!Array.isArray(messages) || !messages.length) return res.status(400).json({ error: "messages가 필요해요." });
  const contents = messages.slice(-20).map(m => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: String(m.content || "").slice(0, 4000) }],
  }));

  try {
    const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + MODEL + ":generateContent", {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents,
        generationConfig: { maxOutputTokens: 4096 },
      }),
    });
    const j = await r.json();
    if (!r.ok) return res.status(502).json({ error: (j.error && j.error.message) || "API 오류" });
    const parts = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
    const text = parts.map(p => p.text || "").join("");
    if (!text) return res.status(502).json({ error: "빈 답변이 왔어요. 다시 시도해 주세요." });
    res.json({ text });
  } catch (e) {
    res.status(500).json({ error: "서버 오류" });
  }
};
