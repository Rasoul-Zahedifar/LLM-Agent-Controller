// frontend/src/components/layout/Home/hooks/useSearch.js
import axios from "axios";
import { useCallback, useEffect, useMemo, useState } from "react";
import { API_BASE_URL } from "../../../../constants/api.constants";
import { STORAGE_KEYS } from "../../../../constants/storage.constants";

const CHATBOT_ASK_EVENT = "floating-chatbot:ask";
const MAX_SUGGESTIONS = 8;

const ROUTE_CATALOG = [
  {
    id: "route-learning",
    type: "route",
    title: "Learning Journey",
    subtitle: "Continue your learning path",
    path: "/learning?goto=last",
    message: "Opening your learning journey...",
    keywords: ["learning", "journey", "learning path", "resume journey"],
    priority: 50,
  },
  {
    id: "action-daily-question",
    type: "home-action",
    actionKey: "daily-question",
    title: "Daily Question",
    subtitle: "Open daily question popup",
    message: "Opening daily question...",
    keywords: ["daily question", "daily challenge", "question of the day"],
    priority: 48,
  },
  {
    id: "action-notifications",
    type: "home-action",
    actionKey: "notifications",
    title: "Notifications",
    subtitle: "Open notification center",
    message: "Opening notifications...",
    keywords: ["notification", "notifications", "alerts", "inbox"],
    priority: 47,
  },
  {
    id: "action-notification-settings",
    type: "home-action",
    actionKey: "notification-settings",
    title: "Notification Settings",
    subtitle: "Open notification preferences",
    message: "Opening notification settings...",
    keywords: [
      "notification settings",
      "reminder settings",
      "alerts settings",
      "settings notifications",
      "تنظیمات نوتیفیکیشن",
      "تنظیمات اعلان",
    ],
    priority: 47,
  },
  {
    id: "action-clear-chatbot",
    type: "home-action",
    actionKey: "clear-chatbot",
    title: "Clear Chatbot",
    subtitle: "Clear Argo conversation history",
    message: "Clearing chatbot history...",
    keywords: [
      "clear chatbot",
      "clear chat",
      "reset chatbot",
      "reset argo chat",
      "new chat",
      "پاک کردن چت",
      "پاک کردن چت بات",
      "ریست چت بات",
    ],
    priority: 46,
  },
  {
    id: "action-help-tour",
    type: "home-action",
    actionKey: "help-tour",
    title: "Help Tour",
    subtitle: "Start guided help tour",
    message: "Starting help tour...",
    keywords: ["help", "help tour", "guide", "tutorial"],
    priority: 46,
  },
  {
    id: "action-change-picture",
    type: "home-action",
    actionKey: "change-picture",
    title: "Profile",
    subtitle: "Open your profile page",
    message: "Opening profile...",
    keywords: ["change picture", "change avatar", "edit avatar", "profile picture", "avatar", "profile", "account"],
    priority: 46,
  },
  {
    id: "action-logout",
    type: "home-action",
    actionKey: "logout",
    title: "Log out",
    subtitle: "Sign out of your account",
    message: "Opening logout confirmation...",
    keywords: ["logout", "log out", "sign out", "exit account"],
    priority: 46,
  },
  {
    id: "route-controller",
    type: "route",
    title: "LLM Controller",
    subtitle: "Open the problem-solving controller",
    path: "/controller",
    message: "Opening the AI controller...",
    keywords: ["controller", "llm controller", "solver"],
    priority: 46,
  },
  {
    id: "route-flashcards",
    type: "route",
    title: "Flashcards",
    subtitle: "Practice with memory cards",
    path: "/flashcard",
    message: "Opening flashcards...",
    keywords: ["flashcard", "flashcards", "cards"],
    priority: 42,
  },
  {
    id: "route-education",
    type: "route",
    title: "Education",
    subtitle: "Open courses and lessons",
    path: "/education",
    message: "Opening education...",
    keywords: ["education", "course list", "lessons"],
    priority: 44,
  },
  {
    id: "route-courses",
    type: "route",
    title: "Courses Workspace",
    subtitle: "Open joined courses",
    path: "/courses",
    message: "Opening courses workspace...",
    keywords: ["courses", "classroom", "teacher student", "joined courses"],
    priority: 45,
  },
  {
    id: "route-teacher-courses",
    type: "route",
    title: "Teacher Courses",
    subtitle: "Manage teacher classes",
    path: "/teacher-courses",
    message: "Opening teacher courses...",
    keywords: ["teacher courses", "manage classes", "teacher class"],
    requiresTeacher: true,
    priority: 44,
  },
  {
    id: "route-content",
    type: "route",
    title: "Content Creation",
    subtitle: "Open content creation hub",
    path: "/content-creation",
    message: "Opening content creation...",
    keywords: ["content", "content creation", "create content"],
    priority: 43,
  },
  {
    id: "route-forum",
    type: "route",
    title: "Forum",
    subtitle: "Browse community discussions",
    path: "/forum",
    message: "Opening forum...",
    keywords: ["forum", "forums", "community"],
    priority: 40,
  },
  {
    id: "route-my-forum",
    type: "route",
    title: "My Discussions",
    subtitle: "Open your forum topics",
    path: "/forum?view=mine",
    message: "Opening your discussions...",
    keywords: ["my discussions", "my forum", "my topics"],
    priority: 41,
  },
  {
    id: "route-feedback",
    type: "route",
    title: "Feedback",
    subtitle: "Send product feedback",
    path: "/feedback",
    message: "Opening feedback...",
    keywords: ["feedback", "send feedback", "report feedback"],
    priority: 38,
  },
];

const QUESTION_HINTS = [
  "what",
  "why",
  "how",
  "when",
  "where",
  "who",
  "can",
  "could",
  "should",
  "explain",
  "tell me",
  "help me",
  "is",
  "are",
  "does",
  "do",
];

const normalizeText = (value = "") =>
  String(value).toLowerCase().trim().replace(/\s+/g, " ");

const tokenize = (value = "") => normalizeText(value).split(" ").filter(Boolean);

const buildSearchText = (...parts) =>
  normalizeText(
    parts
      .map((part) => (part == null ? "" : String(part)))
      .filter(Boolean)
      .join(" ")
  );

const createAskSuggestion = (query) => ({
  id: `ask-${query}`,
  type: "bot",
  title: `Ask chatbot: "${query}"`,
  subtitle: "Send this exact text to Argo",
  query,
  searchText: buildSearchText(query),
  score: 999,
});

const scoreSuggestion = (normalizedQuery, suggestion) => {
  if (!normalizedQuery) return 0;

  const title = suggestion.titleNorm || "";
  const searchText = suggestion.searchText || "";
  const tokens = tokenize(normalizedQuery);
  let score = Number(suggestion.priority || 0);

  if (title === normalizedQuery) score += 130;
  if (title.startsWith(normalizedQuery)) score += 90;
  if (searchText.includes(normalizedQuery)) score += 44;

  const matchedTokens = tokens.filter((token) => searchText.includes(token)).length;
  if (matchedTokens === tokens.length && tokens.length > 0) score += 24;
  score += matchedTokens * 8;

  return score;
};

const useSearch = (navigate, options = {}) => {
  const onOpenDailyQuestion = options.onOpenDailyQuestion;
  const onOpenNotifications = options.onOpenNotifications;
  const onOpenHelpTour = options.onOpenHelpTour;
  const onOpenChangePicture = options.onOpenChangePicture;
  const onOpenLogout = options.onOpenLogout;
  const onOpenNotificationSettings = options.onOpenNotificationSettings;
  const onClearChatBot = options.onClearChatBot;
  const onOpenChatBot = options.onOpenChatBot;
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [response, setResponse] = useState(null);
  const [isSearching, setIsSearching] = useState(false);
  const [catalog, setCatalog] = useState({
    educationCourses: [],
    joinedCourses: [],
    contents: [],
  });

  const availableRouteSuggestions = useMemo(
    () =>
      ROUTE_CATALOG
        .filter((entry) => !entry.requiresTeacher || options.canAccessTeacherCourses)
        .map((entry) => ({
          ...entry,
          searchText: buildSearchText(entry.title, entry.subtitle, entry.keywords.join(" ")),
          titleNorm: normalizeText(entry.title),
        })),
    [options.canAccessTeacherCourses]
  );

  const suggestionIndex = useMemo(
    () => [
      ...availableRouteSuggestions,
      ...catalog.educationCourses,
      ...catalog.joinedCourses,
      ...catalog.contents,
    ],
    [availableRouteSuggestions, catalog]
  );

  useEffect(() => {
    let mounted = true;

    const loadSuggestionCatalog = async () => {
      const token = localStorage.getItem(STORAGE_KEYS.TOKEN);
      const headers = token ? { Authorization: `Bearer ${token}` } : {};

      const [coursesResult, joinedCoursesResult, contentsResult] = await Promise.allSettled([
        fetch("/content/courses.json"),
        token
          ? axios.get(`${API_BASE_URL}/api/teacher-courses/joined`, { headers })
          : Promise.resolve({ data: [] }),
        axios.get(`${API_BASE_URL}/api/contents`, { headers }).catch(() => ({ data: [] })),
      ]);

      if (!mounted) return;

      let educationCourses = [];
      if (coursesResult.status === "fulfilled") {
        try {
          const payload = await coursesResult.value.json();
          educationCourses = Array.isArray(payload)
            ? payload
                .filter((item) => item?.active && item?.slug)
                .slice(0, 300)
                .map((item) => ({
                  id: `edu-${item.slug}`,
                  type: "education-course",
                  title: String(item.title || item.slug),
                  subtitle: "Education course",
                  slug: String(item.slug),
                  message: `Opening ${String(item.title || item.slug)}...`,
                  priority: 36,
                  searchText: buildSearchText(item.title, item.slug, item.description),
                  titleNorm: normalizeText(item.title || item.slug),
                }))
            : [];
        } catch {
          educationCourses = [];
        }
      }

      const joinedCoursesPayload = joinedCoursesResult.status === "fulfilled" ? joinedCoursesResult.value?.data : [];
      const joinedCourses = Array.isArray(joinedCoursesPayload)
        ? joinedCoursesPayload
            .filter((item) => item?.course_slug)
            .slice(0, 300)
            .map((item) => ({
              id: `joined-${String(item.course_slug)}`,
              type: "joined-course",
              title: String(item.name || item.course_slug),
              subtitle: "Courses workspace",
              slug: String(item.course_slug),
              prefill: String(item.name || item.course_slug),
              message: "Opening courses workspace...",
              priority: 34,
              searchText: buildSearchText(item.name, item.course_slug, item.description),
              titleNorm: normalizeText(item.name || item.course_slug),
            }))
        : [];

      const contentsPayload = contentsResult.status === "fulfilled" ? contentsResult.value?.data : [];
      const contents = Array.isArray(contentsPayload)
        ? contentsPayload
            .filter((item) => item?.id && item?.title)
            .slice(0, 500)
            .map((item) => ({
              id: `content-${String(item.id)}`,
              type: "content",
              title: String(item.title),
              subtitle: `Content creation${item.type ? ` • ${String(item.type)}` : ""}`,
              contentId: Number(item.id),
              prefill: String(item.title),
              message: "Opening content creation...",
              priority: 32,
              searchText: buildSearchText(
                item.title,
                item.type,
                item.author,
                String(item.content || "").slice(0, 220)
              ),
              titleNorm: normalizeText(item.title),
            }))
        : [];

      setCatalog({
        educationCourses,
        joinedCourses,
        contents,
      });
    };

    loadSuggestionCatalog();
    return () => {
      mounted = false;
    };
  }, []);

  const askFloatingBot = useCallback((text) => {
    const cleanText = String(text || "").trim();
    if (!cleanText) return;

    if (typeof onOpenChatBot === "function") {
      onOpenChatBot();
    }

    window.dispatchEvent(
      new CustomEvent(CHATBOT_ASK_EVENT, {
        detail: {
          query: cleanText,
          source: "smart-search",
          originPage: window.location?.pathname || "/",
        },
      })
    );
  }, [onOpenChatBot]);

  const getSuggestions = useCallback(
    (rawQuery, limit = MAX_SUGGESTIONS) => {
      const cleanQuery = String(rawQuery || "").trim();
      if (!cleanQuery) return [];

      const normalizedQuery = normalizeText(cleanQuery);
      const askSuggestion = createAskSuggestion(cleanQuery);

      if (normalizedQuery.length < 2) {
        const quickRoutes = availableRouteSuggestions
          .slice()
          .sort((a, b) => (b.priority || 0) - (a.priority || 0))
          .slice(0, Math.max(1, limit - 1));
        return [askSuggestion, ...quickRoutes];
      }

      const ranked = suggestionIndex
        .map((entry) => ({ ...entry, score: scoreSuggestion(normalizedQuery, entry) }))
        .filter((entry) => entry.score > 0)
        .sort((a, b) => b.score - a.score);

      const unique = [];
      const seen = new Set();
      for (const item of ranked) {
        const key = `${item.type}:${item.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        unique.push(item);
        if (unique.length >= Math.max(1, limit - 1)) break;
      }

      return [askSuggestion, ...unique];
    },
    [availableRouteSuggestions, suggestionIndex]
  );

  const executeSuggestion = useCallback(
    async (suggestion, rawQuery = "") => {
      if (!suggestion) {
        return { type: "none", message: "No suggestion selected." };
      }

      const cleanQuery = String(rawQuery || suggestion.query || "").trim();

      if (suggestion.type === "bot") {
        askFloatingBot(suggestion.query || cleanQuery);
        return { type: "bot", message: "Question sent to Argo." };
      }

      if (suggestion.type === "route" && suggestion.path) {
        navigate(suggestion.path);
        return { type: "route", message: suggestion.message || "Opening page..." };
      }

      if (suggestion.type === "home-action" && suggestion.actionKey === "daily-question") {
        if (typeof onOpenDailyQuestion === "function") {
          onOpenDailyQuestion();
          return { type: "home-action", message: suggestion.message || "Opening daily question..." };
        }
        return { type: "home-action", message: "Daily question is only available on Home." };
      }

      if (suggestion.type === "home-action" && suggestion.actionKey === "notifications") {
        if (typeof onOpenNotifications === "function") {
          onOpenNotifications();
          return { type: "home-action", message: suggestion.message || "Opening notifications..." };
        }
        return { type: "home-action", message: "Notifications are only available on Home." };
      }

      if (suggestion.type === "home-action" && suggestion.actionKey === "notification-settings") {
        if (typeof onOpenNotificationSettings === "function") {
          onOpenNotificationSettings();
          return { type: "home-action", message: suggestion.message || "Opening notification settings..." };
        }
        return { type: "home-action", message: "Notification settings are only available on Home." };
      }

      if (suggestion.type === "home-action" && suggestion.actionKey === "help-tour") {
        if (typeof onOpenHelpTour === "function") {
          onOpenHelpTour();
          return { type: "home-action", message: suggestion.message || "Starting help tour..." };
        }
        return { type: "home-action", message: "Help tour is only available on Home." };
      }

      if (suggestion.type === "home-action" && suggestion.actionKey === "change-picture") {
        if (typeof onOpenChangePicture === "function") {
          onOpenChangePicture();
          return { type: "home-action", message: suggestion.message || "Opening profile..." };
        }
        return { type: "home-action", message: "Avatar editor is only available on Home." };
      }

      if (suggestion.type === "home-action" && suggestion.actionKey === "logout") {
        if (typeof onOpenLogout === "function") {
          onOpenLogout();
          return { type: "home-action", message: suggestion.message || "Opening logout confirmation..." };
        }
        localStorage.removeItem(STORAGE_KEYS.TOKEN);
        localStorage.removeItem("token");
        navigate("/login");
        return { type: "home-action", message: "Logged out." };
      }

      if (suggestion.type === "home-action" && suggestion.actionKey === "clear-chatbot") {
        if (typeof onClearChatBot === "function") {
          onClearChatBot();
          return { type: "home-action", message: suggestion.message || "Clearing chatbot history..." };
        }
        return { type: "home-action", message: "Chatbot is not available on this page." };
      }

      if (suggestion.type === "education-course" && suggestion.slug) {
        navigate(`/education/course/${suggestion.slug}`);
        return { type: "course", message: suggestion.message || "Opening course..." };
      }

      if (suggestion.type === "joined-course") {
        const prefill = suggestion.prefill || suggestion.title || cleanQuery;
        navigate(`/courses?search=${encodeURIComponent(prefill)}`);
        return { type: "joined-course", message: "Opening courses workspace..." };
      }

      if (suggestion.type === "content") {
        const prefill = suggestion.prefill || suggestion.title || cleanQuery;
        const params = new URLSearchParams();
        params.set("search", prefill);
        if (suggestion.contentId) params.set("contentId", String(suggestion.contentId));
        navigate(`/content-creation?${params.toString()}`);
        return { type: "content", message: "Opening content creation..." };
      }

      askFloatingBot(cleanQuery);
      return { type: "bot", message: "Sent to Argo." };
    },
    [
      askFloatingBot,
      navigate,
      onOpenChangePicture,
      onOpenDailyQuestion,
      onOpenHelpTour,
      onOpenLogout,
      onOpenNotificationSettings,
      onOpenNotifications,
      onClearChatBot,
    ]
  );

  const looksLikeQuestion = useCallback((rawQuery) => {
    const normalizedQuery = normalizeText(rawQuery);
    if (!normalizedQuery) return false;
    if (/[?\u061F]/.test(rawQuery)) return true;
    return QUESTION_HINTS.some(
      (hint) => normalizedQuery === hint || normalizedQuery.startsWith(`${hint} `)
    );
  }, []);

  const searchCourse = useCallback(async (rawQuery) => {
    const res = await axios.post(`${API_BASE_URL}/api/course_search`, {
      query: rawQuery,
    });
    return res.data;
  }, []);

  const findMatchingRoute = useCallback(
    (rawQuery) => {
      const normalizedQuery = normalizeText(rawQuery);
      if (!normalizedQuery) return null;

      const directPathMatch = normalizedQuery.match(/^\/[a-z0-9\-/?=&_%]*$/);
      if (directPathMatch) {
        return {
          type: "route",
          path: normalizedQuery,
          message: "Opening page...",
        };
      }

      const tokenCount = normalizedQuery.split(" ").filter(Boolean).length;
      const isCommandLike = tokenCount <= 5;

      return (
        availableRouteSuggestions.find((entry) => {
          if (entry.titleNorm === normalizedQuery) return true;
          if (!isCommandLike) return false;
          return entry.keywords.some((keyword) => {
            const normalizedKeyword = normalizeText(keyword);
            return (
              normalizedQuery === normalizedKeyword ||
              normalizedQuery.startsWith(`${normalizedKeyword} `) ||
              normalizedQuery.endsWith(` ${normalizedKeyword}`) ||
              normalizedQuery.includes(` ${normalizedKeyword} `)
            );
          });
        }) || null
      );
    },
    [availableRouteSuggestions]
  );

  const submit = async (event) => {
    event?.preventDefault?.();
    const cleanQuery = query.trim();
    if (!cleanQuery || isSearching) return;

    setIsSearching(true);
    try {
      const matchedRoute = findMatchingRoute(cleanQuery);
      if (matchedRoute?.path) {
        setResponse({ message: matchedRoute.message });
        navigate(matchedRoute.path);
        return;
      }
      if (matchedRoute?.type === "home-action") {
        const result = await executeSuggestion(matchedRoute, cleanQuery);
        setResponse({ message: result.message });
        return;
      }

      const result = await searchCourse(cleanQuery);
      setResponse(result);
      if (result.match && result.slug) {
        setTimeout(() => {
          navigate(`/education/course/${result.slug}`);
        }, 900);
      }
    } catch (error) {
      console.error("Search error:", error);
      setResponse({ message: "Error occurred. Try again." });
    } finally {
      setIsSearching(false);
    }
  };

  const smartSearch = useCallback(
    async (rawQuery) => {
      const cleanQuery = String(rawQuery || "").trim();
      if (!cleanQuery || isSearching) return { type: "none", message: "" };

      setIsSearching(true);
      try {
        const matchedRoute = findMatchingRoute(cleanQuery);
        if (matchedRoute?.path) {
          navigate(matchedRoute.path);
          return { type: "route", message: matchedRoute.message || "Opening page..." };
        }
        if (matchedRoute?.type === "home-action") {
          return await executeSuggestion(matchedRoute, cleanQuery);
        }

        const suggested = getSuggestions(cleanQuery, 4).find((item) => item.type !== "bot");
        if (suggested && Number(suggested.score || 0) >= 92) {
          return await executeSuggestion(suggested, cleanQuery);
        }

        if (looksLikeQuestion(cleanQuery)) {
          askFloatingBot(cleanQuery);
          return { type: "bot", message: "Question sent to Argo." };
        }

        const result = await searchCourse(cleanQuery);
        if (result.match && result.slug) {
          navigate(`/education/course/${result.slug}`);
          return { type: "course", message: result.message || "Course found." };
        }

        if (result.slug) {
          navigate(`/education/course/${result.slug}`);
          return {
            type: "course-suggestion",
            message:
              result.message || `No exact match. Opened ${result.suggestion || "a related course"}.`,
          };
        }

        askFloatingBot(cleanQuery);
        return { type: "bot", message: "No direct result found. Asking Argo..." };
      } catch (error) {
        console.error("Smart search error:", error);
        askFloatingBot(cleanQuery);
        return { type: "bot", message: "Search unavailable. Asking Argo..." };
      } finally {
        setIsSearching(false);
      }
    },
    [askFloatingBot, executeSuggestion, findMatchingRoute, getSuggestions, isSearching, looksLikeQuestion, navigate, searchCourse]
  );

  return {
    isOpen,
    open: () => setIsOpen(true),
    close: () => {
      setIsOpen(false);
      setQuery("");
      setResponse(null);
    },
    query,
    setQuery,
    response,
    isSearching,
    submit,
    smartSearch,
    getSuggestions,
    executeSuggestion,
  };
};

export default useSearch;
