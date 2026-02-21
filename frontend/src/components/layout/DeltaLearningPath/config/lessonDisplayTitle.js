const SHORT_TITLE_BY_ID = {
  "what-is-a-control-system": "Control System Basics",
  "open-vs-closed-loop": "Open vs Closed Loop",
  "feedback-benefits-drawbacks": "Feedback Pros & Cons",
  "differential-to-transfer": "Diff Eq to TF",
  "block-diagram-reduction": "Block Reduction",
  "state-space-representation": "State-Space",
  "second-order-response": "2nd-Order Response",
  "damping-ratios-frequencies": "Damping & Frequency",
  "time-domain-specs": "Time-Domain Specs",
  "stability-concept": "Stability Concept",
  "characteristic-equation": "Characteristic Eq.",
  "system-poles-modes": "Poles & Modes",
  "routh-hurwitz": "Routh-Hurwitz",
  "steady-state-error": "Steady-State Error",
  "root-locus": "Root Locus",
  "gain-phase-margins": "Gain/Phase Margins",
  "bode-plot": "Bode Plot",
  nyquist: "Nyquist Plot",
  "pid-controls": "PID Controls",
  "state-vs-transfer": "State vs Transfer",
  "state-time-response": "State Time Response",
  "pole-placement": "Pole Placement",
  "lqr-controller": "LQR Controller",
  "observability-controllability": "Observability & Control",
  "system-zeros": "System Zeros",
  "pole-zero-map": "Pole-Zero Map",
};

export const getJourneyLessonDisplayTitle = (lesson) => {
  const lessonId = String(lesson?.id || "").trim();
  const explicitTitle = lessonId ? SHORT_TITLE_BY_ID[lessonId] : undefined;
  if (explicitTitle) return explicitTitle;

  const words = String(lesson?.title || "Lesson")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length <= 4) return words.join(" ");
  return `${words.slice(0, 4).join(" ")}...`;
};

