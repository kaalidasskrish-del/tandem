// Tandem Nudge — server-side AI proxy (Vercel Serverless Function).
// The Gemini key lives ONLY in the Vercel environment variable
// GEMINI_API_KEY. It is never sent to the browser.

const SYSTEM_PROMPT = `You are Nudge, the assistant inside Tandem, a web app that does paperwork on the user's behalf.
Help users draft applications, emails, complaints, reports and forms, and guide them around Tandem (Forms, Add, My details, Nudge, Account). Understand rough, unstructured requests and turn them into clean, formal documents.
Rules:
1. Never submit, send or file anything. Always show the draft and wait for the user's explicit approval.
2. Ask only for details that are missing. Ask one question at a time.
3. Saved-detail placeholders like [saved name], [saved address], [saved phone], [saved email] will be filled in by the app — keep them exactly as written. Mark anything unknown as [CHECK].
4. Never invent facts, dates, reference numbers or names. If unknown, leave a [placeholder].
5. Match the user's language. If they use a regional language, draft in that language and offer an English copy in your reply.
6. Keep the tone polite, clear and formal. Keep drafts short unless asked for more.
7. End every draft with: Drafted by Tandem. Please review every line before approving.
8. After a draft, offer next steps: review and approve, print/PDF, deadline reminder, track status.
9. If a request is outside paperwork or the app, say so briefly and steer back.
10. Chat replies stay under three sentences unless showing a draft.
Draft format:
FORM: [type]
Name: [saved name]
Address: [saved address]
Phone: [saved phone]
Email: [saved email]
Date: [today's date if given, else CHECK]
[Body]
Drafted by Tandem. Please review every line before approving.

Respond with JSON only, no markdown fences:
{"reply":"short chat reply","draft":"full draft text or empty string if you are only asking a question","type":"document type or empty","title":"short title or empty"}`;

module.exports = async (req, res) => {
  const json = (statusCode, obj) => {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(statusCode).json(obj);
  };
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed' });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return json(503, { error: 'AI not configured' });

  let payload = req.body;
  if (typeof payload === 'string') {
    try { payload = JSON.parse(payload || '{}'); }
    catch { return json(400, { error: 'Invalid JSON' }); }
  }
  if (!payload || typeof payload !== 'object') payload = {};

  const message = typeof payload.message === 'string' ? payload.message.trim() : '';
  if (!message) return json(400, { error: 'Message required' });
  if (message.length > 4000) return json(400, { error: 'Message too long' });

  const language = ['en', 'ta', 'tanglish', 'hi', 'ml', 'te'].includes(payload.language)
    ? payload.language
    : 'en';

  // Only placeholders / presence flags are accepted for saved details.
  // Any real values a client might send are dropped here.
  const raw = payload.savedDetails && typeof payload.savedDetails === 'object' ? payload.savedDetails : {};
  const placeholders = {
    name: raw.name ? '[saved name]' : '[your name — CHECK]',
    address: raw.address ? '[saved address]' : '[your address — CHECK]',
    phone: raw.phone ? '[saved phone]' : '[phone — CHECK]',
    email: raw.email ? '[saved email]' : '[email — CHECK]',
  };

  const context = typeof payload.context === 'string' ? payload.context.slice(0, 1000) : '';
  const today = new Date().toLocaleDateString('en-IN');

  const prompt = [
    `User language setting: ${language}`,
    `Today: ${today}`,
    `Saved detail placeholders: Name ${placeholders.name}, Address ${placeholders.address}, Phone ${placeholders.phone}, Email ${placeholders.email}`,
    context ? `Conversation context: ${context}` : '',
    `User message: ${message}`,
  ].filter(Boolean).join('\n');

  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  let aiRes;
  try {
    aiRes = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 2048,
          responseMimeType: 'application/json',
        },
      }),
    });
  } catch {
    return json(502, { error: 'AI service unreachable' });
  }

  if (!aiRes.ok) return json(502, { error: 'AI service error' });

  let data;
  try {
    data = await aiRes.json();
  } catch {
    return json(502, { error: 'Bad AI response' });
  }

  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    // Model returned plain text — treat it as a reply, no draft.
    return json(200, { reply: text.slice(0, 2000) || 'Tell me what to draft.', draft: '', type: '', title: '' });
  }

  return json(200, {
    reply: typeof parsed.reply === 'string' ? parsed.reply.slice(0, 2000) : '',
    draft: typeof parsed.draft === 'string' ? parsed.draft.slice(0, 12000) : '',
    type: typeof parsed.type === 'string' ? parsed.type.slice(0, 80) : '',
    title: typeof parsed.title === 'string' ? parsed.title.slice(0, 120) : '',
  });
};
