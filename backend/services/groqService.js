const Groq = require('groq-sdk');
require('dotenv').config();

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

const TEXT_MODEL = process.env.GROQ_TEXT_MODEL || 'openai/gpt-oss-120b';
const VISION_MODEL = process.env.GROQ_VISION_MODEL || 'meta-llama/llama-4-scout-17b-16e-instruct';

const JSON_SCHEMA_INSTRUCTIONS = `
Respond with ONLY a single JSON object (no markdown fences, no commentary) shaped exactly like this:
{
  "transcribed_text": "string — the student's work transcribed verbatim (omit/empty string if input was already plain text)",
  "score": number,                // 0-100, how well the work meets the task
  "summary": "string",            // 2-3 sentence overview of the submission, written directly to the student
  "strengths": ["string", "..."],     // 2-4 concrete things the student did well
  "improvements": ["string", "..."]   // 2-4 concrete, actionable things the student should improve
}
`;

function buildGradingPrompt({ title, description, maxScore }) {
  return `You are an experienced, encouraging teacher's assistant grading a student's classroom task submission.

Task title: "${title}"
Task instructions/description: "${description || 'No additional instructions were given.'}"
Maximum possible score: ${maxScore}

Grade strictly but kindly. Be specific — reference what the student actually wrote, point out actual mistakes (spelling, grammar, logic, missing steps, incomplete answers, etc.), and give actionable next steps rather than generic praise. Scale the "score" field to be out of ${maxScore}.
${JSON_SCHEMA_INSTRUCTIONS}`;
}

/** Pulls the first {...} JSON object out of a model response, defensively. */
function safeParseJson(raw) {
  if (!raw) throw new Error('Empty AI response');
  let cleaned = raw.trim().replace(/^```json/i, '').replace(/^```/, '').replace(/```$/, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('AI response did not contain JSON');
  return JSON.parse(cleaned.slice(start, end + 1));
}

function normalizeResult(parsed, maxScore) {
  const score = Math.max(0, Math.min(maxScore, Number(parsed.score) || 0));
  return {
    transcribedText: parsed.transcribed_text || '',
    score,
    summary: parsed.summary || '',
    strengths: Array.isArray(parsed.strengths) ? parsed.strengths : [],
    improvements: Array.isArray(parsed.improvements) ? parsed.improvements : [],
  };
}

/**
 * Analyzes a submission that is already plain text (typed answer, .txt
 * file, or text extracted from a digital PDF).
 */
async function analyzeTextSubmission({ title, description, maxScore, studentText }) {
  const prompt = buildGradingPrompt({ title, description, maxScore });

  const completion = await groq.chat.completions.create({
    model: TEXT_MODEL,
    temperature: 0.4,
    max_completion_tokens: 1024,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: prompt },
      { role: 'user', content: `Here is the student's submission:\n\n"""\n${studentText}\n"""` },
    ],
  });

  const raw = completion.choices?.[0]?.message?.content;
  const parsed = safeParseJson(raw);
  return normalizeResult(parsed, maxScore);
}

/**
 * Analyzes a handwritten (or otherwise image-based) submission using a
 * Groq vision model: it reads/transcribes the handwriting AND grades it
 * in a single call.
 */
async function analyzeImageSubmission({ title, description, maxScore, base64DataUrl }) {
  const prompt = buildGradingPrompt({ title, description, maxScore });

  const completion = await groq.chat.completions.create({
    model: VISION_MODEL,
    temperature: 0.4,
    max_completion_tokens: 1024,
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: `${prompt}\n\nFirst carefully read the handwriting in the attached photo, then grade it.` },
          { type: 'image_url', image_url: { url: base64DataUrl } },
        ],
      },
    ],
  });

  const raw = completion.choices?.[0]?.message?.content;
  const parsed = safeParseJson(raw);
  return normalizeResult(parsed, maxScore);
}

module.exports = { analyzeTextSubmission, analyzeImageSubmission };
