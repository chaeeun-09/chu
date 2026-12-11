// 같이 공부하기: 방장이 목표를 하루 단위 계획으로 만들 때 Gemini를 호출하는 Edge Function.
// 필요한 비밀값: GEMINI_API_KEY (Google AI Studio에서 무료 발급), GEMINI_MODEL (선택, AI Studio에 보이는 무료 Flash 모델 ID)
import { createClient } from "npm:@supabase/supabase-js@2.119.2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST만 받아요." }, 405);

  // 방을 만든 사람(방장)만 AI를 쓸 수 있게 해서 무료 한도를 지킨다
  const auth = req.headers.get("Authorization") ?? "";
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: auth } },
  });
  const { data: u } = await sb.auth.getUser();
  if (!u?.user) return json({ error: "로그인이 필요해요." }, 401);
  const { count } = await sb.from("docs").select("path", { count: "exact", head: true })
    .eq("col", "rooms").eq("data->>by", u.user.id);
  if (!count) return json({ error: "방을 만든 사람만 AI 계획을 만들 수 있어요." }, 403);

  let prompt = "";
  try { prompt = String((await req.json()).prompt ?? ""); } catch { /* empty */ }
  if (!prompt || prompt.length > 4000) return json({ error: "요청 내용이 올바르지 않아요." }, 400);

  const key = Deno.env.get("GEMINI_API_KEY");
  if (!key) return json({ error: "GEMINI_API_KEY가 설정되지 않았어요." }, 500);
  const model = Deno.env.get("GEMINI_MODEL") ?? "gemini-flash-latest";

  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: "application/json", temperature: 0.6 },
    }),
  });
  if (r.status === 429) return json({ error: "AI 무료 한도에 걸렸어요. 잠시 뒤에 다시 시도해 주세요.", code: "rate_limited" }, 429);
  if (!r.ok) return json({ error: `AI 호출 실패 (${r.status}). GEMINI_MODEL 값을 확인해 주세요.` }, 502);

  const out = await r.json();
  const text = (out?.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? "").join("");
  try {
    return json(JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)));
  } catch {
    return json({ error: "AI 응답을 읽지 못했어요. 다시 시도해 주세요." }, 502);
  }
});
