/**
 * Shared helpers for Delta Learning journey LLM calls (quiz item + end report).
 * Keeps JSON parsing and stream decoding in one place.
 */

export function toPlainSnippet(value, maxLen = 4000) {
  const s = String(value || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!maxLen || s.length <= maxLen) return s;
  return `${s.slice(0, maxLen)}…`;
}

export function parseJsonObjectFromLlm(rawText) {
  const trimmed = String(rawText || "").trim();
  if (!trimmed) return null;
  let candidate = trimmed;
  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) candidate = fence[1].trim();
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1));
  } catch {
    return null;
  }
}

export function normalizeStreamText(rawText) {
  const text = String(rawText || "").trim();
  if (!text) return "";
  if (!text.includes("data:")) return text;

  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.replace(/^data:\s*/, ""))
    .filter((line) => line && line !== "[DONE]")
    .map((payload) => {
      if (!(payload.startsWith("{") && payload.endsWith("}"))) return payload;
      try {
        const parsed = JSON.parse(payload);
        if (typeof parsed?.text === "string") return parsed.text;
        if (typeof parsed?.content === "string") return parsed.content;
        if (typeof parsed?.response === "string") return parsed.response;
      } catch {
        return payload;
      }
      return payload;
    })
    .filter(Boolean);

  return lines.join("\n").trim() || text;
}

export async function readStreamResponseText(response) {
  if (!response?.body) return "";
  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let text = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    text += decoder.decode(value, { stream: true });
  }
  text += decoder.decode();
  return text;
}

export function getClientLocaleTimezone() {
  const locale = typeof navigator !== "undefined" ? navigator.language || "" : "";
  const timezone =
    typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone || "" : "";
  return { locale, timezone };
}

/**
 * Compact end-of-quiz report JSON from /api/chat (short read — navigation is UI-only).
 * Legacy long JSON is folded into this shape when needed.
 */
export function normalizeAiQuizReport(parsed) {
  if (!parsed || typeof parsed !== "object") return null;

  const hasCompact =
    Object.prototype.hasOwnProperty.call(parsed, "body") ||
    Object.prototype.hasOwnProperty.call(parsed, "timingNote") ||
    Array.isArray(parsed.bullets);

  if (hasCompact) {
    const headline = typeof parsed.headline === "string" ? parsed.headline.trim() : "";
    const body = typeof parsed.body === "string" ? parsed.body.trim() : "";
    const bullets = Array.isArray(parsed.bullets)
      ? parsed.bullets.filter((b) => typeof b === "string" && b.trim()).map((b) => b.trim()).slice(0, 4)
      : [];
    const timingNote = typeof parsed.timingNote === "string" ? parsed.timingNote.trim().slice(0, 320) : "";
    if (!headline && !body && !bullets.length && !timingNote) return null;
    return {
      headline: headline || "Quiz report",
      body,
      bullets,
      timingNote,
    };
  }

  const heading = typeof parsed.heading === "string" ? parsed.heading.trim() : "";
  const lead = typeof parsed.lead === "string" ? parsed.lead.trim() : "";
  const message = typeof parsed.message === "string" ? parsed.message.trim() : "";
  const tips = Array.isArray(parsed.tips)
    ? parsed.tips.filter((t) => typeof t === "string" && t.trim()).map((t) => t.trim()).slice(0, 4)
    : [];
  const bodyParagraphs = Array.isArray(parsed.bodyParagraphs)
    ? parsed.bodyParagraphs.filter((p) => typeof p === "string" && p.trim()).map((p) => p.trim()).slice(0, 4)
    : [];
  const weakPoints = Array.isArray(parsed.weakPoints)
    ? parsed.weakPoints
        .filter((w) => w && typeof w === "object")
        .map((w) => `${toPlainSnippet(w.question, 120)} — ${toPlainSnippet(w.correct, 200)}`)
        .slice(0, 3)
    : [];

  const body = [lead, message, ...bodyParagraphs].filter(Boolean).join("\n\n").trim();
  const bullets = [...tips, ...weakPoints.map((w) => `Fix: ${w}`)].filter(Boolean).slice(0, 4);

  if (!heading && !body && !bullets.length) return null;

  return {
    headline: heading || "Quiz report",
    body,
    bullets,
    timingNote: "",
  };
}

/**
 * Per-question feedback JSON from /api/chat.
 */
export function normalizePerQuestionFeedback(parsed) {
  if (!parsed || typeof parsed !== "object") return null;
  const headline = typeof parsed.headline === "string" ? parsed.headline.trim() : "";
  const wrongReason = typeof parsed.wrongReason === "string" ? parsed.wrongReason.trim() : "";
  const solutionTakeaway = typeof parsed.solutionTakeaway === "string" ? parsed.solutionTakeaway.trim() : "";
  const nextFocus = typeof parsed.nextFocus === "string" ? parsed.nextFocus.trim() : "";
  if (!headline && !wrongReason && !solutionTakeaway && !nextFocus) return null;
  return { headline, wrongReason, solutionTakeaway, nextFocus };
}
