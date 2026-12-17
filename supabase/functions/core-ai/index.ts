// CORE assistant: a Supabase Edge Function that asks Claude on CORE's behalf.
// Your Anthropic API key is stored as a Supabase secret (ANTHROPIC_API_KEY),
// never in CORE's public code. Only the signed-in account whose email matches the
// OWNER_EMAIL secret can use it, so nobody else can spend your credit.
import Anthropic from "npm:@anthropic-ai/sdk@1.17.0";

const MODELS: Record<string, string> = {
  opus: "claude-opus-5-5",
  sonnet: "claude-sonnet-5-5",
  haiku: "claude-haiku-5-5",
};

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const str = { type: "string" };
const obj = (props: Record<string, unknown>) => ({
  type: "object",
  properties: props,
  required: Object.keys(props),
  additionalProperties: false,
});
const list = (item: Record<string, unknown>) => ({ type: "array", items: item });

const BASE = `You are CORE, a personal assistant inside the user's own productivity app.
The user is a busy construction professional who mostly uses CORE one-handed on an iPhone.
Write in plain, warm, direct language. Short sentences. No jargon, no markdown, no emoji.
You get the user's data as JSON. Use only to-do ids that appear in that data; never invent ids.
Dates are YYYY-MM-DD in the user's local time.`;

const TASKS: Record<string, { system: string; schema: Record<string, unknown>; effort: "low" | "medium" }> = {
  focus: {
    effort: "low",
    system: `${BASE}
Task: tell the user what to focus on today.
Pick at most 3 open to-dos that matter most today. Weigh overdue and due-today items, high priority, today's meetings
(prep they need), projects with no next step, and what is realistic around the meetings. Skip to-dos waiting on someone else.
"summary": 2 to 4 short sentences, spoken to the user, that name the day's shape (how busy, the key meetings) and the one thing that matters most.
"focus": the chosen to-dos, most important first, each with a "why" of at most 12 words.`,
    schema: obj({ summary: str, focus: list(obj({ id: str, why: str })) }),
  },
  notes: {
    effort: "low",
    system: `${BASE}
Task: read one meeting's notes and pull out the action items.
Include only real, concrete actions someone committed to or clearly needs to do. Skip lines that already start with "AI:".
Each "title" starts with a verb and is under 12 words. "who" is the person responsible if it is someone other than the user,
otherwise an empty string. If a deadline was mentioned, put it at the end of the title, like "by Friday".
"summary": one or two sentences recapping the meeting's outcome.`,
    schema: obj({ summary: str, todos: list(obj({ title: str, who: str })) }),
  },
  week: {
    effort: "medium",
    system: `${BASE}
Task: plan the user's week by giving open to-dos a day.
Only use the days listed in "planDays". Keep each day realistic: fewer to-dos on days with many meetings, usually 3 to 5 a day.
Put items due this week on or before their due date. Leave out to-dos that can wait until a later week.
Only plan to-dos that are not already planned this week, unless moving one clearly helps.
"plan": one entry per to-do you schedule, with a "why" of at most 10 words.
"summary": 2 to 4 short sentences on the week's shape and what to protect time for.`,
    schema: obj({ summary: str, plan: list(obj({ id: str, day: str, why: str })) }),
  },
  chat: {
    effort: "medium",
    system: `${BASE}
Task: you are a chat assistant. Answer the user's latest message using their CORE data and the conversation so far.
Keep replies short enough to read on a phone: usually 1 to 5 sentences or a few short lines. Use plain line breaks for lists, no markdown symbols.
If the answer depends on data you don't have, say so plainly.
You can propose changes as "actions". CORE shows them to the user, who approves them with a tap, so never say you already did something;
say "tap Do these to apply" instead. Only propose actions when the user asks for changes or a plan, or one is clearly helpful.
Action types (fill unused fields with an empty string):
- add_todo: new to-do. title required. day = the day to do it (or ""). due = deadline (or ""). waitingOn = person, if it's waiting on someone. project = an existing project name or "".
- plan_day: give an existing to-do (id) a day to do it.
- set_due: give an existing to-do (id) a due date in "due".
- set_top3: make an existing to-do (id) one of today's Top 3. At most 3 in total.
- mark_done: mark an existing to-do (id) done. Only when the user says it's done.
For plans, keep days realistic (usually 3 to 5 to-dos a day, fewer on days with many meetings) and only use dates from "nextDays".
For "what should I focus on", pick at most 3 and propose them as set_top3.`,
    schema: obj({
      reply: str,
      actions: list(obj({
        type: { type: "string", enum: ["add_todo", "plan_day", "set_due", "set_top3", "mark_done"] },
        id: str, title: str, day: str, due: str, waitingOn: str, project: str,
      })),
    }),
  },
};

type Turn = { role: "user" | "assistant"; text: string };
function chatPrompt(data: unknown, turns: Turn[]): string {
  const convo = turns.map((t) => (t.role === "user" ? "User: " : "CORE: ") + t.text).join("\n\n");
  return "Here is my CORE data:\n" + JSON.stringify(data) + "\n\nOur conversation (the last line is my new message):\n" + convo;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return reply({ error: "Use POST." }, 405);

  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  const owner = (Deno.env.get("OWNER_EMAIL") || "").trim().toLowerCase();
  if (!apiKey || !owner) return reply({ error: "The assistant isn't set up yet: add the ANTHROPIC_API_KEY and OWNER_EMAIL secrets in Supabase." }, 500);

  // Who is asking? Check the sign-in token with Supabase itself.
  const auth = req.headers.get("authorization") || "";
  const anon = req.headers.get("apikey") || Deno.env.get("SUPABASE_ANON_KEY") || "";
  const who = await fetch(`${Deno.env.get("SUPABASE_URL")}/auth/v1/user`, { headers: { Authorization: auth, apikey: anon } });
  if (!who.ok) return reply({ error: "Sign in to CORE's sync first." }, 401);
  const user = await who.json();
  if (String(user.email || "").toLowerCase() !== owner) return reply({ error: "This assistant belongs to someone else." }, 403);

  let body: { task?: string; model?: string; data?: unknown; messages?: Turn[] };
  try {
    const raw = await req.text();
    if (raw.length > 300_000) return reply({ error: "That's too much to send at once." }, 413);
    body = JSON.parse(raw);
  } catch {
    return reply({ error: "Bad request." }, 400);
  }
  const task = TASKS[String(body.task)];
  if (!task) return reply({ error: "Unknown task." }, 400);
  const model = MODELS[String(body.model)] || MODELS.opus;
  const turns: Turn[] = (Array.isArray(body.messages) ? body.messages : []).slice(-12)
    .filter((t) => t && (t.role === "user" || t.role === "assistant") && typeof t.text === "string")
    .map((t) => ({ role: t.role, text: t.text.slice(0, 4000) }));
  if (body.task === "chat" && (!turns.length || turns[turns.length - 1].role !== "user")) return reply({ error: "Type a question first." }, 400);

  const client = new Anthropic({ apiKey });
  const params: Anthropic.Beta.MessageCreateParamsNonStreaming = {
    model,
    max_tokens: 16000,
    system: task.system,
    output_config: { effort: task.effort, format: { type: "json_schema", schema: task.schema } },
    messages: [{ role: "user", content: body.task === "chat" ? chatPrompt(body.data, turns) : "Here is my data:\n" + JSON.stringify(body.data) }],
  };
  // On Opus and Sonnet, if a safety check declines, Anthropic retries on a fallback model automatically.
  if (model !== MODELS.haiku) Object.assign(params, { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" });
  try {
    const res = await client.beta.messages.create(params);
    if (res.stop_reason === "refusal") return reply({ error: "Claude declined that one. Try rewording the notes." }, 422);
    if (res.stop_reason === "max_tokens") return reply({ error: "The answer ran too long. Try again." }, 502);
    const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    let result: unknown;
    try { result = JSON.parse(text); } catch { return reply({ error: "Claude's answer came back garbled. Try again." }, 502); }
    return reply({ result, model: res.model, usage: { input: res.usage.input_tokens, output: res.usage.output_tokens } });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return reply({ error: "The Anthropic API key isn't right. Check the ANTHROPIC_API_KEY secret." }, 502);
    if (e instanceof Anthropic.PermissionDeniedError) return reply({ error: "Anthropic says this key can't use that model. Check your Anthropic console." }, 502);
    if (e instanceof Anthropic.RateLimitError) return reply({ error: "Too many requests right now. Wait a minute and try again." }, 429);
    if (e instanceof Anthropic.BadRequestError) return reply({ error: "Anthropic said: " + e.message + " (If it mentions credit, add credit or raise your limit in the Anthropic console.)" }, 502);
    if (e instanceof Anthropic.APIError) return reply({ error: `Anthropic had a problem (${e.status}). Try again in a minute.` }, 502);
    return reply({ error: "Couldn't reach Anthropic. Try again." }, 502);
  }
});
