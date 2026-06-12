// frontend/src/components/layout/AdminPanel/QuestionBankHub.jsx
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { API_BASE_URL } from "../../../constants/api.constants";
import MathHtml from "../../common/MathHtml";
import { getJourneyLessonDisplayTitle } from "../DeltaLearningPath/config/lessonDisplayTitle";
import "./style/QuestionBankHub.css";

const TABS = [
  { id: "quiz", label: "Journey Quizzes" },
  { id: "practice", label: "Solved Examples" },
  { id: "daily", label: "Daily Questions" },
  { id: "ai", label: "AI-Generated" },
];

const getAdminHeaders = () => {
  const token = localStorage.getItem("admin_token");
  const h = { "Content-Type": "application/json" };
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
};

const getAdminUploadHeaders = () => {
  const token = localStorage.getItem("admin_token");
  const h = {};
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
};

const educationImageSnippet = (absoluteUrl) =>
  `\n<p><img src="${absoluteUrl}" alt="" class="edu-content-image" loading="lazy" /></p>\n`;

async function postEducationImage(file) {
  const fd = new FormData();
  fd.append("file", file);
  const r = await fetch(`${API_BASE_URL}/api/admin/education/upload-image`, {
    method: "POST",
    headers: getAdminUploadHeaders(),
    body: fd,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const d = j.detail;
    const msg = Array.isArray(d) ? d.map((x) => x.msg || String(x)).join("; ") : d || "Image upload failed";
    throw new Error(typeof msg === "string" ? msg : "Image upload failed");
  }
  const url = j.url;
  if (!url || typeof url !== "string") throw new Error("Invalid upload response");
  return url.startsWith("http") ? url : `${String(API_BASE_URL).replace(/\/$/, "")}${url}`;
}

const stripHtmlSnippet = (html, max = 120) => {
  const t = String(html || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return t.length > max ? `${t.slice(0, max)}…` : t;
};

const OPTION_LABELS = ["A", "B", "C", "D"];

function McqOptionsList({ options, correctIndex, plainText }) {
  const opts = Array.isArray(options) ? options : [];
  if (!opts.length) return null;
  return (
    <ul className="qb-card__options" role="list">
      {opts.map((opt, i) => (
        <li
          key={i}
          className={`qb-card__option${Number(correctIndex) === i ? " qb-card__option--correct" : ""}`}
        >
          <span className="qb-card__option-letter">{OPTION_LABELS[i]}</span>
          {plainText ? (
            <div className="qb-card__option-text qb-card__plain">{opt}</div>
          ) : (
            <MathHtml className="qb-card__option-text qb-card__html" html={String(opt || "")} />
          )}
        </li>
      ))}
    </ul>
  );
}

function ExpandableCard({ itemKey, expandedKey, onToggle, badge, meta, title, previewText, actions, detail, cardClass = "" }) {
  const isOpen = expandedKey === itemKey;
  return (
    <article className={`qb-card${isOpen ? " qb-card--open" : ""}${cardClass ? ` ${cardClass}` : ""}`}>
      <div className="qb-card__head">
        {badge}
        {meta}
        <div className="qb-card__actions">{actions}</div>
      </div>
      {title ? <h3 className="qb-card__title">{title}</h3> : null}
      <button type="button" className="qb-card__toggle" onClick={() => onToggle(itemKey)} aria-expanded={isOpen}>
        <span className={`qb-card__chevron${isOpen ? " qb-card__chevron--open" : ""}`} aria-hidden />
        <span className="qb-card__preview">{previewText}</span>
        <span className="qb-card__toggle-hint">{isOpen ? "Collapse" : "View full"}</span>
      </button>
      {isOpen ? <div className="qb-card__detail">{detail}</div> : null}
    </article>
  );
}

export default function QuestionBankHub() {
  const [lessons, setLessons] = useState([]);
  const [lessonSlug, setLessonSlug] = useState("");
  const [tab, setTab] = useState("quiz");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [items, setItems] = useState([]);
  const [aiKindTab, setAiKindTab] = useState("quiz");
  const [modal, setModal] = useState(null);
  const [expandedKey, setExpandedKey] = useState(null);

  const lessonLabel = useMemo(() => {
    const m = lessons.find((l) => l.course_slug === lessonSlug);
    if (!m) return lessonSlug;
    return getJourneyLessonDisplayTitle({ id: m.course_slug, title: m.title });
  }, [lessons, lessonSlug]);

  const loadLessons = useCallback(async () => {
    try {
      const r = await fetch(`${API_BASE_URL}/api/admin/journey-lessons`, { headers: getAdminHeaders() });
      if (!r.ok) throw new Error("Failed to load lessons");
      const data = await r.json();
      setLessons(Array.isArray(data) ? data : []);
      setLessonSlug((prev) => {
        if (prev) return prev;
        const first = Array.isArray(data) && data[0] ? String(data[0].course_slug || "").trim() : "";
        return first;
      });
    } catch (e) {
      console.error(e);
      setError("Could not load lesson list.");
    }
  }, []);

  const fetchTab = useCallback(async () => {
    if (!lessonSlug) return;
    setLoading(true);
    setError("");
    try {
      if (tab === "quiz") {
        const r = await fetch(`${API_BASE_URL}/api/admin/education/quiz/${encodeURIComponent(lessonSlug)}`, {
          headers: getAdminHeaders(),
        });
        if (!r.ok) throw new Error("Quiz load failed");
        const d = await r.json();
        setItems(d.items || []);
      } else if (tab === "practice") {
        const r = await fetch(`${API_BASE_URL}/api/admin/education/practice/${encodeURIComponent(lessonSlug)}`, {
          headers: getAdminHeaders(),
        });
        if (!r.ok) throw new Error("Practice load failed");
        const d = await r.json();
        setItems(d.items || []);
      } else if (tab === "daily") {
        const r = await fetch(
          `${API_BASE_URL}/api/admin/education/daily?lesson_slug=${encodeURIComponent(lessonSlug)}`,
          { headers: getAdminHeaders() },
        );
        if (!r.ok) throw new Error("Daily load failed");
        const d = await r.json();
        setItems(d.questions || []);
      } else if (tab === "ai") {
        const [rQuiz, rPractice] = await Promise.all([
          fetch(
            `${API_BASE_URL}/api/admin/education/ai-questions?lesson_slug=${encodeURIComponent(lessonSlug)}`,
            { headers: getAdminHeaders() },
          ),
          fetch(
            `${API_BASE_URL}/api/admin/education/ai-practice?lesson_slug=${encodeURIComponent(lessonSlug)}`,
            { headers: getAdminHeaders() },
          ),
        ]);
        if (!rQuiz.ok || !rPractice.ok) throw new Error("AI load failed");
        const dQuiz = await rQuiz.json();
        const dPractice = await rPractice.json();
        const merged = [
          ...(dQuiz.items || []).map((x) => ({ ...x, ai_kind: "quiz" })),
          ...(dPractice.items || []).map((x) => ({ ...x, ai_kind: "practice" })),
        ].sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")));
        setItems(merged);
      }
    } catch (e) {
      console.error(e);
      setError(String(e.message || e));
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [lessonSlug, tab]);

  useEffect(() => {
    void loadLessons();
  }, [loadLessons]);

  useEffect(() => {
    void fetchTab();
  }, [fetchTab]);

  useEffect(() => {
    setExpandedKey(null);
  }, [lessonSlug, tab]);

  const visibleItems = useMemo(() => {
    if (tab !== "ai") return items;
    return items.filter((x) => (x.ai_kind || "quiz") === aiKindTab);
  }, [items, tab, aiKindTab]);

  const onDelete = async (meta) => {
    if (!window.confirm("Delete this item permanently?")) return;
    try {
      let url = "";
      if (tab === "quiz") url = `${API_BASE_URL}/api/admin/education/quiz/${lessonSlug}/${meta.display_id}`;
      else if (tab === "practice") url = `${API_BASE_URL}/api/admin/education/practice/${lessonSlug}/${meta.display_id}`;
      else if (tab === "daily") url = `${API_BASE_URL}/api/admin/education/daily/${meta.id}`;
      else if (tab === "ai")
        url =
          meta.ai_kind === "practice"
            ? `${API_BASE_URL}/api/admin/education/ai-practice/${encodeURIComponent(meta.id)}`
            : `${API_BASE_URL}/api/admin/education/ai-questions/${encodeURIComponent(meta.id)}`;
      const r = await fetch(url, { method: "DELETE", headers: getAdminHeaders() });
      if (!r.ok) throw new Error("Delete failed");
      void fetchTab();
    } catch (e) {
      alert(String(e.message || e));
    }
  };

  return (
    <div className="qb-hub">
      <header className="qb-hub__header">
        <div>
          <h1 className="qb-hub__title">Question bank</h1>
          <p className="qb-hub__subtitle">
            Manage journey quizzes, solved-problem bank, daily MCQs, and AI pool — all stored in the database.
          </p>
        </div>
      </header>

      <div className="qb-hub__toolbar">
        <div className="qb-hub__toolbar-row">
          <label className="qb-hub__field qb-hub__field--lesson">
            <select
              className="qb-hub__select"
              value={lessonSlug}
              onChange={(e) => setLessonSlug(e.target.value)}
            >
              {lessons.map((l) => (
                <option key={l.course_slug} value={l.course_slug}>
                  {getJourneyLessonDisplayTitle({ id: l.course_slug, title: l.title })}
                </option>
              ))}
            </select>
          </label>
          <div className="qb-hub__tabs-wrap">
            <nav className="qb-hub__tabs" aria-label="Content type">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`qb-hub__tab${tab === t.id ? " qb-hub__tab--active" : ""}`}
                  onClick={() => setTab(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </nav>
          </div>
          <div className="qb-hub__toolbar-actions">
            <button
              type="button"
              className="qb-hub__btn qb-hub__btn--primary"
              onClick={() => setModal({ mode: "create", tab })}
              disabled={!lessonSlug || tab === "ai"}
              title={tab === "ai" ? "AI items are created by the learning app; edit or remove them here." : undefined}
            >
              Add new
            </button>
            <button type="button" className="qb-hub__btn qb-hub__btn--ghost" onClick={() => void fetchTab()} disabled={loading}>
              Refresh
            </button>
          </div>
        </div>
      </div>

      {error ? <div className="qb-hub__error">{error}</div> : null}

      <div className="qb-hub__panel">
        {loading ? <div className="qb-hub__loading">Loading…</div> : null}

        {!loading && tab === "ai" ? (
          <div className="qb-ai-kind-tabs" role="tablist" aria-label="AI type">
            <button
              type="button"
              role="tab"
              aria-selected={aiKindTab === "quiz"}
              className={`qb-ai-kind-tab${aiKindTab === "quiz" ? " qb-ai-kind-tab--active" : ""}`}
              onClick={() => setAiKindTab("quiz")}
            >
              AI Quiz
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={aiKindTab === "practice"}
              className={`qb-ai-kind-tab${aiKindTab === "practice" ? " qb-ai-kind-tab--active" : ""}`}
              onClick={() => setAiKindTab("practice")}
            >
              AI Practice
            </button>
          </div>
        ) : null}

        {!loading && visibleItems.length === 0 ? <div className="qb-hub__empty">No items for this lesson in this category.</div> : null}

        {!loading && tab === "quiz"
          ? visibleItems.map((row) => {
              const k = `quiz-${row.display_id}`;
              return (
                <ExpandableCard
                  key={k}
                  itemKey={k}
                  expandedKey={expandedKey}
                  onToggle={(key) => setExpandedKey((cur) => (cur === key ? null : key))}
                  badge={<span className="qb-card__badge">Quiz #{row.display_id}</span>}
                  previewText={stripHtmlSnippet(row.question, 140)}
                  actions={
                    <>
                      <button type="button" className="qb-hub__btn qb-hub__btn--sm" onClick={() => setModal({ mode: "edit", tab: "quiz", row })}>
                        Edit
                      </button>
                      <button
                        type="button"
                        className="qb-hub__btn qb-hub__btn--sm qb-hub__btn--danger"
                        onClick={() => onDelete({ display_id: row.display_id })}
                      >
                        Delete
                      </button>
                    </>
                  }
                  detail={
                    <>
                      <div className="qb-detail__section">
                        <h4 className="qb-detail__heading">Question</h4>
                        <MathHtml className="qb-card__html" html={row.question} />
                      </div>
                      <div className="qb-detail__section">
                        <h4 className="qb-detail__heading">Options</h4>
                        <McqOptionsList options={row.options} correctIndex={row.correct_option} />
                      </div>
                      <div className="qb-detail__section">
                        <h4 className="qb-detail__heading">Solution</h4>
                        <MathHtml className="qb-card__html" html={row.solution} />
                      </div>
                      {row.time_limit_seconds != null && row.time_limit_seconds !== "" ? (
                        <p className="qb-detail__meta">Time limit (override): {row.time_limit_seconds}s</p>
                      ) : null}
                    </>
                  }
                />
              );
            })
          : null}

        {!loading && tab === "practice"
          ? visibleItems.map((row) => {
              const k = `practice-${row.display_id}`;
              return (
                <ExpandableCard
                  key={k}
                  itemKey={k}
                  expandedKey={expandedKey}
                  onToggle={(key) => setExpandedKey((cur) => (cur === key ? null : key))}
                  badge={<span className="qb-card__badge">Practice #{row.display_id}</span>}
                  title={row.title || `Problem ${row.display_id}`}
                  previewText={stripHtmlSnippet(row.question, 140)}
                  actions={
                    <>
                      <button type="button" className="qb-hub__btn qb-hub__btn--sm" onClick={() => setModal({ mode: "edit", tab: "practice", row })}>
                        Edit
                      </button>
                      <button
                        type="button"
                        className="qb-hub__btn qb-hub__btn--sm qb-hub__btn--danger"
                        onClick={() => onDelete({ display_id: row.display_id })}
                      >
                        Delete
                      </button>
                    </>
                  }
                  detail={
                    <>
                      <div className="qb-detail__section">
                        <h4 className="qb-detail__heading">Problem</h4>
                        <MathHtml className="qb-card__html" html={row.question} />
                      </div>
                      <div className="qb-detail__section">
                        <h4 className="qb-detail__heading">Solution</h4>
                        <MathHtml className="qb-card__html" html={row.solution} />
                      </div>
                    </>
                  }
                />
              );
            })
          : null}

        {!loading && tab === "daily"
          ? visibleItems.map((row) => {
              const k = `daily-${row.id}`;
              return (
                <ExpandableCard
                  key={k}
                  itemKey={k}
                  expandedKey={expandedKey}
                  onToggle={(key) => setExpandedKey((cur) => (cur === key ? null : key))}
                  badge={<span className="qb-card__badge">Daily · id {row.id}</span>}
                  previewText={stripHtmlSnippet(row.question, 160)}
                  actions={
                    <>
                      <button type="button" className="qb-hub__btn qb-hub__btn--sm" onClick={() => setModal({ mode: "edit", tab: "daily", row })}>
                        Edit
                      </button>
                      <button
                        type="button"
                        className="qb-hub__btn qb-hub__btn--sm qb-hub__btn--danger"
                        onClick={() => onDelete({ id: row.id, ai_kind: row.ai_kind })}
                      >
                        Delete
                      </button>
                    </>
                  }
                  detail={
                    <>
                      <div className="qb-detail__section">
                        <h4 className="qb-detail__heading">Question</h4>
                        <MathHtml className="qb-card__html" html={row.question} />
                      </div>
                      <div className="qb-detail__section">
                        <h4 className="qb-detail__heading">Options</h4>
                        <McqOptionsList options={row.options} correctIndex={row.correct_answer} plainText />
                      </div>
                      <p className="qb-detail__meta">
                        Score: {row.score} · Lesson: {row.lesson_slug || row.category || "—"}
                      </p>
                    </>
                  }
                />
              );
            })
          : null}

        {!loading && tab === "ai"
          ? visibleItems.map((row) => {
              const k = `ai-${row.id}`;
              return (
                <ExpandableCard
                  key={k}
                  itemKey={k}
                  expandedKey={expandedKey}
                  onToggle={(key) => setExpandedKey((cur) => (cur === key ? null : key))}
                  cardClass="qb-card--ai"
                  badge={<span className="qb-card__badge qb-card__badge--ai">{row.ai_kind || "quiz"} · {row.status}</span>}
                  meta={
                    <span className="qb-card__meta">
                      ⭐ {Number(row.rating_avg || 0).toFixed(2)} ({row.rating_count || 0})
                    </span>
                  }
                  previewText={stripHtmlSnippet(row.question, 140)}
                  actions={
                    <>
                      <button type="button" className="qb-hub__btn qb-hub__btn--sm" onClick={() => setModal({ mode: "edit", tab: "ai", row })}>
                        Edit
                      </button>
                      <button
                        type="button"
                        className="qb-hub__btn qb-hub__btn--sm qb-hub__btn--danger"
                        onClick={() => onDelete({ id: row.id, ai_kind: row.ai_kind })}
                      >
                        Delete
                      </button>
                    </>
                  }
                  detail={
                    <>
                      <div className="qb-detail__section">
                        <h4 className="qb-detail__heading">Question</h4>
                        <MathHtml className="qb-card__html" html={row.question} />
                      </div>
                      {row.ai_kind !== "practice" ? (
                        <div className="qb-detail__section">
                          <h4 className="qb-detail__heading">Options</h4>
                          <McqOptionsList options={row.options} correctIndex={row.correct_option} />
                        </div>
                      ) : null}
                      <div className="qb-detail__section">
                        <h4 className="qb-detail__heading">Solution</h4>
                        <MathHtml className="qb-card__html" html={row.solution} />
                      </div>
                      <p className="qb-detail__meta">AI pool · kind: {row.ai_kind || "quiz"} · status: {row.status}</p>
                    </>
                  }
                />
              );
            })
          : null}
      </div>

      {modal ? (
        <EditorModal
          lessonSlug={lessonSlug}
          lessonLabel={lessonLabel}
          modal={modal}
          lessons={lessons}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            void fetchTab();
          }}
        />
      ) : null}
    </div>
  );
}

function EditorModal({ lessonSlug, lessonLabel, modal, lessons, onClose, onSaved }) {
  const { mode, tab, row } = modal;
  const isEdit = mode === "edit";

  const [saving, setSaving] = useState(false);
  const [imageUploading, setImageUploading] = useState(false);
  const imageTargetRef = useRef("question");
  const imageFileRef = useRef(null);
  const [form, setForm] = useState(() => initialForm(tab, row, lessonSlug));

  useEffect(() => {
    setForm(initialForm(tab, row, lessonSlug));
  }, [mode, tab, row, lessonSlug]);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (tab === "quiz") {
        const body = {
          question: form.question,
          options: [form.o0, form.o1, form.o2, form.o3],
          correct_option: Number(form.correct_option),
          solution: form.solution,
          time_limit_seconds: form.time_limit_seconds ? Number(form.time_limit_seconds) : null,
        };
        if (form.default_time_limit_seconds) {
          body.default_time_limit_seconds = Number(form.default_time_limit_seconds);
        }
        if (isEdit) {
          const r = await fetch(`${API_BASE_URL}/api/admin/education/quiz/${lessonSlug}/${row.display_id}`, {
            method: "PUT",
            headers: getAdminHeaders(),
            body: JSON.stringify(body),
          });
          if (!r.ok) throw new Error((await r.json().catch(() => ({}))).detail || "Save failed");
        } else {
          const r = await fetch(`${API_BASE_URL}/api/admin/education/quiz/${lessonSlug}`, {
            method: "POST",
            headers: getAdminHeaders(),
            body: JSON.stringify(body),
          });
          if (!r.ok) throw new Error((await r.json().catch(() => ({}))).detail || "Save failed");
        }
      } else if (tab === "practice") {
        const body = {
          title: form.title,
          question: form.question,
          solution: form.solution,
        };
        if (isEdit) {
          const r = await fetch(`${API_BASE_URL}/api/admin/education/practice/${lessonSlug}/${row.display_id}`, {
            method: "PUT",
            headers: getAdminHeaders(),
            body: JSON.stringify(body),
          });
          if (!r.ok) throw new Error((await r.json().catch(() => ({}))).detail || "Save failed");
        } else {
          const r = await fetch(`${API_BASE_URL}/api/admin/education/practice/${lessonSlug}`, {
            method: "POST",
            headers: getAdminHeaders(),
            body: JSON.stringify(body),
          });
          if (!r.ok) throw new Error((await r.json().catch(() => ({}))).detail || "Save failed");
        }
      } else if (tab === "daily") {
        const body = {
          question: form.question,
          optionA: form.o0,
          optionB: form.o1,
          optionC: form.o2,
          optionD: form.o3,
          correct_answer: Number(form.correct_option),
          score: Number(form.score),
          lesson_slug: form.lesson_slug,
        };
        if (isEdit) {
          const r = await fetch(`${API_BASE_URL}/api/admin/education/daily/${row.id}`, {
            method: "PUT",
            headers: getAdminHeaders(),
            body: JSON.stringify(body),
          });
          if (!r.ok) throw new Error((await r.json().catch(() => ({}))).detail || "Save failed");
        } else {
          const r = await fetch(`${API_BASE_URL}/api/admin/education/daily`, {
            method: "POST",
            headers: getAdminHeaders(),
            body: JSON.stringify(body),
          });
          if (!r.ok) throw new Error((await r.json().catch(() => ({}))).detail || "Save failed");
        }
      } else if (tab === "ai") {
        const isPracticeAi = row?.ai_kind === "practice";
        const body = isPracticeAi
          ? {
              title: form.title,
              question: form.question,
              solution: form.solution,
              status: form.status,
            }
          : {
              question: form.question,
              options: [form.o0, form.o1, form.o2, form.o3],
              correct_option: Number(form.correct_option),
              solution: form.solution,
              status: form.status,
            };
        const r = await fetch(
          isPracticeAi
            ? `${API_BASE_URL}/api/admin/education/ai-practice/${encodeURIComponent(row.id)}`
            : `${API_BASE_URL}/api/admin/education/ai-questions/${encodeURIComponent(row.id)}`,
          {
            method: "PUT",
            headers: getAdminHeaders(),
            body: JSON.stringify(body),
          },
        );
        if (!r.ok) throw new Error((await r.json().catch(() => ({}))).detail || "Save failed");
      }
      onSaved();
    } catch (err) {
      alert(String(err.message || err));
    } finally {
      setSaving(false);
    }
  };

  const openImagePicker = (target) => {
    imageTargetRef.current = target;
    imageFileRef.current?.click();
  };

  const onImagePicked = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setImageUploading(true);
    try {
      const abs = await postEducationImage(file);
      const snippet = educationImageSnippet(abs);
      const field = imageTargetRef.current;
      if (field === "solution") {
        setForm((f) => ({ ...f, solution: `${f.solution || ""}${snippet}` }));
      } else {
        setForm((f) => ({ ...f, question: `${f.question || ""}${snippet}` }));
      }
    } catch (err) {
      alert(String(err.message || err));
    } finally {
      setImageUploading(false);
    }
  };

  const showImageTools = tab === "quiz" || tab === "practice" || tab === "ai" || tab === "daily";

  return (
    <div className="qb-modal-root" role="dialog" aria-modal="true" aria-labelledby="qb-modal-title">
      <button type="button" className="qb-modal-backdrop" aria-label="Close" onClick={onClose} />
      <div className="qb-modal">
        <div className="qb-modal__accent" aria-hidden />
        <div className="qb-modal__head">
          <div className="qb-modal__head-text">
            <p className="qb-modal__eyebrow">{isEdit ? "Edit item" : "New item"}</p>
            <h2 id="qb-modal-title" className="qb-modal__title">
              {TABS.find((t) => t.id === tab)?.label}
            </h2>
            <p className="qb-modal__lesson">
              <span className="qb-modal__lesson-label">Lesson</span>
              <span className="qb-modal__lesson-value">{lessonLabel}</span>
              <code className="qb-modal__lesson-slug">{lessonSlug}</code>
            </p>
          </div>
          <button type="button" className="qb-modal__close" onClick={onClose} aria-label="Close dialog">
            <span aria-hidden>×</span>
          </button>
        </div>
        <form className="qb-modal__form-shell" onSubmit={submit}>
          <div className="qb-modal__body">
            {tab === "practice" || (tab === "ai" && row?.ai_kind === "practice") ? (
              <label className="qb-modal__label">
                Title
                <input className="qb-modal__input" value={form.title || ""} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </label>
            ) : null}

            {tab === "quiz" && !isEdit ? (
              <label className="qb-modal__label">
                Default lesson time limit (seconds, optional)
                <input
                  className="qb-modal__input"
                  type="number"
                  min={1}
                  value={form.default_time_limit_seconds || ""}
                  onChange={(e) => setForm({ ...form, default_time_limit_seconds: e.target.value })}
                  placeholder="e.g. 90"
                />
              </label>
            ) : null}

            {tab === "quiz" ? (
              <label className="qb-modal__label">
                This question — time limit override (seconds, optional)
                <input
                  className="qb-modal__input"
                  type="number"
                  min={1}
                  value={form.time_limit_seconds || ""}
                  onChange={(e) => setForm({ ...form, time_limit_seconds: e.target.value })}
                />
              </label>
            ) : null}

            <label className="qb-modal__label">
              {tab === "daily" ? "Question (plain text or HTML for images)" : "Question (HTML / LaTeX allowed)"}
              <textarea className="qb-modal__textarea" rows={5} value={form.question} onChange={(e) => setForm({ ...form, question: e.target.value })} required />
            </label>

            {showImageTools ? (
              <div className="qb-modal__image-tools">
                <input
                  ref={imageFileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  className="qb-modal__file-input"
                  onChange={onImagePicked}
                />
                <button
                  type="button"
                  className="qb-hub__btn qb-hub__btn--sm"
                  disabled={imageUploading}
                  onClick={() => openImagePicker("question")}
                >
                  {imageUploading ? "Uploading…" : "Add image → question"}
                </button>
                {(tab === "quiz" || tab === "practice" || tab === "ai") && (
                  <button
                    type="button"
                    className="qb-hub__btn qb-hub__btn--sm"
                    disabled={imageUploading}
                    onClick={() => openImagePicker("solution")}
                  >
                    Add image → solution
                  </button>
                )}
                <span className="qb-modal__image-hint">JPEG, PNG, GIF, WebP · max 4MB · stored on server</span>
              </div>
            ) : null}

            {(tab === "quiz" || tab === "daily" || (tab === "ai" && row?.ai_kind !== "practice")) && (
              <div className="qb-modal__section">
                <div className="qb-modal__section-head">
                  <span className="qb-modal__section-title">Answer choices</span>
                  <span className="qb-modal__section-hint">Four options · pick the correct letter</span>
                </div>
                <div className="qb-modal__options-grid">
                  {["Option A", "Option B", "Option C", "Option D"].map((lbl, i) => (
                    <label key={lbl} className="qb-modal__label qb-modal__label--option">
                      {lbl}
                      <textarea
                        className="qb-modal__textarea qb-modal__textarea--sm"
                        rows={2}
                        value={form[`o${i}`]}
                        onChange={(e) => setForm({ ...form, [`o${i}`]: e.target.value })}
                        required
                      />
                    </label>
                  ))}
                </div>
                <label className="qb-modal__label qb-modal__label--inline">
                  <span className="qb-modal__inline-label">Correct option</span>
                  <select
                    className="qb-modal__input qb-modal__input--select"
                    value={form.correct_option}
                    onChange={(e) => setForm({ ...form, correct_option: e.target.value })}
                  >
                    <option value="0">A</option>
                    <option value="1">B</option>
                    <option value="2">C</option>
                    <option value="3">D</option>
                  </select>
                </label>
              </div>
            )}

            {tab === "daily" ? (
              <div className="qb-modal__row2">
                <label className="qb-modal__label">
                  Score
                  <input
                    className="qb-modal__input"
                    type="number"
                    min={1}
                    max={100}
                    value={form.score}
                    onChange={(e) => setForm({ ...form, score: e.target.value })}
                    required
                  />
                </label>
                <label className="qb-modal__label">
                  Category (lesson)
                  <select
                    className="qb-modal__input qb-modal__input--select"
                    value={form.lesson_slug}
                    onChange={(e) => setForm({ ...form, lesson_slug: e.target.value })}
                  >
                    {lessons.map((l) => (
                      <option key={l.course_slug} value={l.course_slug}>
                        {l.title}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            ) : null}

            {(tab === "quiz" || tab === "practice" || tab === "ai") && (
              <label className="qb-modal__label">
                Solution (HTML)
                <textarea className="qb-modal__textarea" rows={6} value={form.solution || ""} onChange={(e) => setForm({ ...form, solution: e.target.value })} required />
              </label>
            )}

            {tab === "ai" && isEdit ? (
              <label className="qb-modal__label">
                Status
                <select className="qb-modal__input qb-modal__input--select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="trial">trial</option>
                  <option value="accepted">accepted</option>
                </select>
              </label>
            ) : null}
          </div>

          <div className="qb-modal__footer">
            <button type="button" className="qb-hub__btn qb-hub__btn--ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="qb-hub__btn qb-hub__btn--primary" disabled={saving}>
              {saving ? "Saving…" : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function initialForm(tab, row, lessonSlug) {
  if (tab === "quiz") {
    if (row) {
      const opts = row.options || [];
      return {
        question: row.question || "",
        o0: opts[0] || "",
        o1: opts[1] || "",
        o2: opts[2] || "",
        o3: opts[3] || "",
        correct_option: String(row.correct_option ?? 0),
        solution: row.solution || "",
        time_limit_seconds: row.time_limit_seconds != null ? String(row.time_limit_seconds) : "",
        default_time_limit_seconds:
          row.default_time_limit_seconds != null ? String(row.default_time_limit_seconds) : "",
      };
    }
    return {
      question: "",
      o0: "",
      o1: "",
      o2: "",
      o3: "",
      correct_option: "0",
      solution: "",
      time_limit_seconds: "",
      default_time_limit_seconds: "",
    };
  }
  if (tab === "practice") {
    if (row) {
      return { title: row.title || "", question: row.question || "", solution: row.solution || "" };
    }
    return { title: "", question: "", solution: "" };
  }
  if (tab === "daily") {
    if (row) {
      const opts = row.options || [];
      return {
        question: row.question || "",
        o0: opts[0] || "",
        o1: opts[1] || "",
        o2: opts[2] || "",
        o3: opts[3] || "",
        correct_option: String(row.correct_answer ?? 0),
        score: String(row.score ?? 10),
        lesson_slug: row.lesson_slug || row.category || lessonSlug,
      };
    }
    return {
      question: "",
      o0: "",
      o1: "",
      o2: "",
      o3: "",
      correct_option: "0",
      score: "10",
      lesson_slug: lessonSlug,
    };
  }
  if (tab === "ai" && row) {
    if (row.ai_kind === "practice") {
      return {
        title: row.title || "",
        question: row.question || "",
        solution: row.solution || "",
        status: row.status || "trial",
      };
    }
    const opts = row.options || [];
    return {
      question: row.question || "",
      o0: opts[0] || "",
      o1: opts[1] || "",
      o2: opts[2] || "",
      o3: opts[3] || "",
      correct_option: String(row.correct_option ?? 0),
      solution: row.solution || "",
      status: row.status || "trial",
    };
  }
  return {};
}
