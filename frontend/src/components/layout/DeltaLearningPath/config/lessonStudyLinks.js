/**
 * Static study destinations for Delta Learning (not LLM-generated).
 * Extend FLASHCARD_BY_LESSON as new flashcard decks ship.
 */

/** @param {string} lessonId */
export function getFlashcardDeckPath(lessonId) {
  const map = {
    "what-is-a-control-system": "/flashcard/system-characteristics",
    "open-vs-closed-loop": "/flashcard/open-loop-vs-closed-loop",
    "differential-to-transfer": "/flashcard/system-characteristics",
    "block-diagram": "/flashcard/system-characteristics",
    "block-diagram-reduction": "/flashcard/system-characteristics",
    "state-space-representation": "/flashcard/system-characteristics",
    "mathematical-modeling": "/flashcard/system-characteristics",
    linearization: "/flashcard/system-characteristics",
    "time-response-foundations": "/flashcard/rise-time-settling-time-overshoot",
    "first-order-response": "/flashcard/first-vs-second-order-systems",
    "second-order-response": "/flashcard/first-vs-second-order-systems",
    "higher-order-response": "/flashcard/first-vs-second-order-systems",
    "stability-concept": "/flashcard/stability-definition",
    "characteristic-equation": "/flashcard/pole-location-stability",
    "routh-hurwitz": "/flashcard/absolute-vs-relative-stability",
    "steady-state-error": "/flashcard/input-type-vs-steady-state-error",
    "root-locus": "/flashcard/purpose-of-root-locus",
    "bode-plot": "/flashcard/meaning-of-frequency-response",
    nyquist: "/flashcard/gain-margin-phase-margin",
    "relative-stability": "/flashcard/absolute-vs-relative-stability",
    "pid-controls": "/flashcard/pid-controller-effects",
    ackermann: "/flashcard/pole-location-stability",
    "pole-placement": "/flashcard/pole-location-stability",
  };
  return map[String(lessonId || "").trim()] || "/flashcard";
}

/** Attach deterministic return target to flashcard route. */
export function withReportReturnQuery(path, lessonId) {
  const base = String(path || "/flashcard");
  const lid = String(lessonId || "").trim();
  if (!lid) return base;
  const [pathname, rawQuery = ""] = base.split("?");
  const params = new URLSearchParams(rawQuery);
  params.set("restoreReport", "1");
  params.set("lesson", lid);
  const q = params.toString();
  return q ? `${pathname}?${q}` : pathname;
}

export const REPORT_SNAPSHOT_PREFIX = "dlp_firstlesson_report_";
export const REPORT_RESTORE_FLAG = "dlp_restore_first_lesson_report";
export const REPORT_RESTORE_LESSON_KEY = "dlp_restore_report_lesson_id";
export const REPORT_RESTORE_CONTEXT_KEY = "dlp_restore_report_context_v1";
export const REPORT_RESTORE_RETURN_URL_KEY = "dlp_restore_report_return_url_v1";

/** Back navigation when user opened flashcards from the first-lesson quiz report. */
export function getFlashcardHubBackLink(currentSearch = "") {
  const buildReportLink = (lessonId) => ({
    to: `/learning?restoreReport=1&lesson=${encodeURIComponent(lessonId)}`,
    label: "← Back to quiz report",
  });

  try {
    const params = new URLSearchParams(String(currentSearch || ""));
    const lessonValues = params.getAll("lesson");
    const restoreValues = params.getAll("restoreReport");
    const lessonIdFromQuery = lessonValues.length ? lessonValues[lessonValues.length - 1] : "";
    const wantsRestoreFromQuery = restoreValues.length
      ? restoreValues[restoreValues.length - 1] === "1"
      : false;
    if (wantsRestoreFromQuery && lessonIdFromQuery) {
      return buildReportLink(lessonIdFromQuery);
    }
  } catch {
    /* noop */
  }

  // Deterministic fallback: exact return URL captured when opening flashcards from report.
  try {
    if (typeof sessionStorage !== "undefined") {
      const rawReturnUrl = String(sessionStorage.getItem(REPORT_RESTORE_RETURN_URL_KEY) || "").trim();
      if (rawReturnUrl.startsWith("/learning?")) {
        return { to: rawReturnUrl, label: "← Back to quiz report" };
      }
    }
  } catch {
    /* noop */
  }

  try {
    if (typeof sessionStorage !== "undefined") {
      const raw = sessionStorage.getItem(REPORT_RESTORE_CONTEXT_KEY) || "";
      if (raw) {
        const ctx = JSON.parse(raw);
        const lessonId = String(ctx?.lessonId || "").trim();
        if (lessonId) {
          return buildReportLink(lessonId);
        }
      }
    }
  } catch {
    /* noop */
  }

  try {
    if (typeof sessionStorage !== "undefined" && sessionStorage.getItem(REPORT_RESTORE_FLAG) === "1") {
      const lessonId = sessionStorage.getItem(REPORT_RESTORE_LESSON_KEY) || "";
      if (lessonId) {
        return buildReportLink(lessonId);
      }
      return { to: "/learning?restoreReport=1", label: "← Back to quiz report" };
    }
  } catch {
    /* noop */
  }
  return { to: "/", label: "← Back to Home" };
}

/**
 * Compact stats for the post-quiz LLM (answer pacing).
 * @param {Array<{ isAnswered?: boolean, isCorrect?: boolean, isTimedOut?: boolean, timeToAnswerSeconds?: number | null }>} questionResults
 */
export function summarizeQuizTimingStats(questionResults = []) {
  const fastThresholdSec = 8;
  const wrongs = questionResults.filter((r) => r?.isAnswered && !r?.isCorrect);
  const timeouts = questionResults.filter((r) => r?.isTimedOut).length;
  const times = wrongs
    .map((r) => (typeof r?.timeToAnswerSeconds === "number" ? r.timeToAnswerSeconds : null))
    .filter((t) => t !== null);
  const fastWrongGuesses = wrongs.filter(
    (r) => !r?.isTimedOut && typeof r?.timeToAnswerSeconds === "number" && r.timeToAnswerSeconds < fastThresholdSec,
  ).length;
  const avgWrongSec = times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null;
  const minWrongSec = times.length ? Math.min(...times) : null;
  return {
    fastWrongGuessesUnder8s: fastWrongGuesses,
    timedOutQuestions: timeouts,
    avgSecondsOnWrongItems: avgWrongSec,
    minSecondsOnWrongItems: minWrongSec,
    fastThresholdSec,
  };
}
