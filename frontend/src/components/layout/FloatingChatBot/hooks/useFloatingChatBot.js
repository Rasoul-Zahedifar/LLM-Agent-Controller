// frontend/src/components/layout/FloatingChatBot/hooks/useFloatingChatBot.js

import { useState, useEffect, useRef, useContext, useCallback } from "react";
import { useLocation } from "react-router-dom";
import { PageDataContext } from "../../../../PageDataContext";
import {
  ICON_SIZE,
  MARGIN,
  INITIAL_CHATBOX_HEIGHT,
  INITIAL_CHATBOX_WIDTH,
  MIN_CHATBOX_HEIGHT,
  MIN_CHATBOX_WIDTH,
  INITIAL_FONT_SIZE,
  DRAG_THRESHOLD,
  SHAKE_THRESHOLD,
} from "../../../../constants/chatbot.constants";
import { API_BASE_URL } from "../../../../constants/api.constants";
import { MATHJAX_CDN_URL } from "../../../../constants/mathjax.constants";
import { STORAGE_KEYS } from "../../../../constants/storage.constants";

const CHATBOT_ASK_EVENT = "floating-chatbot:ask";
const CHATBOT_CLEAR_EVENT = "floating-chatbot:clear";
const JOURNEY_ACTION_EVENT = "journey:action";
const DOCK_EDGE_GAP = 18;
const FOCUS_MARKER_REGEX = /\[\[\s*FOCUS\s*:\s*([A-Za-z0-9._:-]+)(?:\|([^\]]*))?\s*\]\]/i;
const FOCUS_HIGHLIGHT_CLASS = "chatbot-focus-highlight";

const toCompactText = (value, maxLen = 700) => {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (!text) return "";
  return text.length > maxLen ? `${text.slice(0, maxLen)}...` : text;
};

const isElementVisible = (element) => {
  if (!element) return false;
  if (element.getAttribute("aria-hidden") === "true") return false;
  if (element.classList.contains("dlp-orch1-quiz-host--hidden")) return false;
  const style = window.getComputedStyle(element);
  if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") return false;
  if (element.offsetParent === null && style.position !== "fixed") return false;
  return true;
};

const ensureFocusHighlightStyle = () => {
  if (typeof document === "undefined") return;
  if (document.getElementById("chatbot-focus-highlight-style")) return;
  const style = document.createElement("style");
  style.id = "chatbot-focus-highlight-style";
  style.textContent = `
    .${FOCUS_HIGHLIGHT_CLASS} {
      outline: 3px solid #7c4dff !important;
      box-shadow: 0 0 0 6px rgba(124, 77, 255, 0.24) !important;
      border-radius: 10px !important;
      transition: box-shadow 0.2s ease;
    }
  `;
  document.head.appendChild(style);
};

export default function useFloatingChatBot({ mode = "floating", dockRef = null } = {}) {
  const isDockedMode = mode === "home-sidebar";
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [dockTravel, setDockTravel] = useState(0);

  const [chatBoxDimensions, setChatBoxDimensions] = useState({
    width: INITIAL_CHATBOX_WIDTH,
    height: INITIAL_CHATBOX_HEIGHT,
  });
  const [fontSize, setFontSize] = useState(INITIAL_FONT_SIZE);

  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const [hasBeenDragged, setHasBeenDragged] = useState(false);
  const previousPathname = useRef(null);

  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [hasMoved, setHasMoved] = useState(false);
  const [dragTarget, setDragTarget] = useState(null);

  const [isShaking, setIsShaking] = useState(false);
  const [shakeCount, setShakeCount] = useState(0);

  const [isResizing, setIsResizing] = useState(false);
  const [resizeStart, setResizeStart] = useState({ x: 0, y: 0 });

  const messagesEndRef = useRef(null);
  const messagesRef = useRef([]);
  const iconRef = useRef(null);
  const chatBoxRef = useRef(null);
  const resizerRef = useRef(null);

  const previousDelta = useRef({ x: 0, y: 0 });
  const previousPosition = useRef({ x: 0, y: 0 });
  const recentJourneyActionsRef = useRef([]);

  const location = useLocation();
  const pageDataContext = useContext(PageDataContext);

  const buildClientContext = useCallback(
    (requestMeta = {}) => ({
      route: {
        pathname: location.pathname,
        search: location.search || "",
        hash: location.hash || "",
      },
      document_title:
        typeof document !== "undefined" ? document.title || "" : "",
      viewport:
        typeof window !== "undefined"
          ? { width: window.innerWidth, height: window.innerHeight }
          : {},
      locale:
        typeof navigator !== "undefined" ? navigator.language || "" : "",
      timezone:
        typeof Intl !== "undefined"
          ? Intl.DateTimeFormat().resolvedOptions().timeZone || ""
          : "",
      request_source: requestMeta.source || "floating-bot",
      request_origin_page: requestMeta.originPage || location.pathname,
    }),
    [location.hash, location.pathname, location.search]
  );

  const buildJourneyRuntimePageData = useCallback(() => {
    if (typeof document === "undefined") return null;
    if (location.pathname !== "/learning") return null;

    const anchors = Array.from(document.querySelectorAll("[data-journey-anchor]"))
      .filter(isElementVisible)
      .slice(0, 12)
      .map((node) => {
        const id = String(node.getAttribute("data-journey-anchor") || "").trim();
        if (!id) return null;
        const title = toCompactText(node.getAttribute("data-journey-title") || id, 120);
        const bodyText = toCompactText(node.innerText || node.textContent || "", 1300);
        const metaText = toCompactText(node.getAttribute("data-journey-meta") || "", 1400);
        const text = toCompactText(`${bodyText} ${metaText}`.trim(), 1700);
        return { id, title, text };
      })
      .filter(Boolean);

    const focus_targets = anchors.map((item) => ({
      id: item.id,
      title: item.title,
    }));
    const active_anchor_id = anchors[0]?.id || "";

    return {
      journey_scope: "delta-learning",
      section: pageDataContext.pageData?.section || "",
      lesson: pageDataContext.pageData?.lesson || null,
      videoUrl: pageDataContext.pageData?.videoUrl || "",
      currentTime: Number(pageDataContext.pageData?.currentTime || 0),
      active_anchor_id,
      focus_targets,
      content_blocks: anchors,
      recent_actions: recentJourneyActionsRef.current.slice(-8),
    };
  }, [location.pathname, pageDataContext.pageData]);

  useEffect(() => {
    if (location.pathname !== "/learning") {
      recentJourneyActionsRef.current = [];
      return undefined;
    }

    const handleJourneyAction = (event) => {
      const detail = event?.detail;
      if (!detail || typeof detail !== "object") return;
      const action = String(detail.action || "").trim();
      if (!action) return;
      const nextItem = {
        action,
        meta: detail.meta && typeof detail.meta === "object" ? detail.meta : {},
        at: new Date().toISOString(),
      };
      recentJourneyActionsRef.current = [...recentJourneyActionsRef.current.slice(-7), nextItem];
    };

    window.addEventListener(JOURNEY_ACTION_EVENT, handleJourneyAction);
    return () => window.removeEventListener(JOURNEY_ACTION_EVENT, handleJourneyAction);
  }, [location.pathname]);

  const applyFocusTarget = useCallback((targetId) => {
    if (!targetId || typeof document === "undefined") return false;
    ensureFocusHighlightStyle();
    const selected = Array.from(document.querySelectorAll(`[data-journey-anchor="${targetId}"]`)).find(
      isElementVisible
    );
    if (!selected) return false;

    selected.scrollIntoView({ behavior: "smooth", block: "center" });
    selected.classList.add(FOCUS_HIGHLIGHT_CLASS);
    window.setTimeout(() => {
      selected.classList.remove(FOCUS_HIGHLIGHT_CLASS);
    }, 2600);
    return true;
  }, []);

  const extractFocusDirective = useCallback((text) => {
    const raw = String(text || "");
    const match = raw.match(FOCUS_MARKER_REGEX);
    const cleanText = raw.replace(FOCUS_MARKER_REGEX, "").trim();
    if (!match) {
      return { cleanText: raw, focusTargetId: "" };
    }
    return {
      cleanText: cleanText || " ",
      focusTargetId: String(match[1] || "").trim(),
    };
  }, []);

  useEffect(() => {
    if (!isDockedMode) return undefined;

    const updateDockTravel = () => {
      const containerWidth = dockRef?.current?.clientWidth || 0;
      const nextTravel = Math.max(0, containerWidth - ICON_SIZE - DOCK_EDGE_GAP * 2);
      setDockTravel(nextTravel);
    };

    updateDockTravel();

    let resizeObserver = null;
    if (dockRef?.current && typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(updateDockTravel);
      resizeObserver.observe(dockRef.current);
    }

    window.addEventListener("resize", updateDockTravel);

    return () => {
      window.removeEventListener("resize", updateDockTravel);
      if (resizeObserver) {
        resizeObserver.disconnect();
      }
    };
  }, [dockRef, isDockedMode]);

  // Initial position (bottom-right or bottom-left for forum pages)
  useEffect(() => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    setDimensions({ width, height });
    
    // Reset position when route changes (each page has its own initial position)
    const isRouteChanged = previousPathname.current !== null && 
                          previousPathname.current !== location.pathname;
    
    if (isRouteChanged) {
      // Reset drag state when route changes
      setHasBeenDragged(false);
    }
    
    // Set initial position based on current route
    if (!hasBeenDragged || isRouteChanged) {
      // Check if we're on a forum page
      const isForumPage = location.pathname.startsWith('/forum');
      
      setPosition({
        x: isForumPage ? MARGIN : width - ICON_SIZE - MARGIN,
        y: height - ICON_SIZE - MARGIN,
      });
    }
    
    // Update previous pathname
    previousPathname.current = location.pathname;
  }, [location.pathname, hasBeenDragged]);

  // Ensure MathJax exists without injecting duplicate runtimes.
  useEffect(() => {
    if (typeof document === "undefined") return;
    const alreadyProvided =
      document.getElementById("MathJax-script") ||
      document.getElementById("mathjax-script") ||
      window.MathJax?.typesetPromise;
    if (alreadyProvided) return;
    const script = document.createElement("script");
    script.id = "mathjax-script";
    script.src = MATHJAX_CDN_URL;
    script.async = true;
    document.head.appendChild(script);
    return () => {
      script.remove();
    };
  }, []);

  // Auto-scroll on new messages / loading
  useEffect(() => {
    const messagesContainer = chatBoxRef.current?.querySelector?.(".chatbot-messages");
    if (messagesContainer) {
      messagesContainer.scrollTop = messagesContainer.scrollHeight;
      return;
    }

    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({
        behavior: "auto",
        block: "nearest",
        inline: "nearest",
      });
    }
  }, [messages, isLoading]);

  // Keep live messages available for async handlers and external events
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  // Re-render MathJax when messages change
  useEffect(() => {
    const renderMath = async () => {
      if (
        typeof window !== "undefined" &&
        window.MathJax &&
        window.MathJax.typesetPromise
      ) {
        try {
          await window.MathJax.typesetPromise();
        } catch (err) {
          console.error("MathJax render error:", err);
        }
      }
    };

    renderMath();
  }, [messages]);

  // Update font size when chatBoxDimensions change
  useEffect(() => {
    const scaleFactor = Math.sqrt(
      (chatBoxDimensions.width / INITIAL_CHATBOX_WIDTH) *
        (chatBoxDimensions.height / INITIAL_CHATBOX_HEIGHT)
    );
    const newFontSize =
      INITIAL_FONT_SIZE * (1 + (scaleFactor - 1) * 0.3); // 30% of dimension change
    setFontSize(Math.max(12, Math.min(newFontSize, 18)));
  }, [chatBoxDimensions]);

  // Turn off shaking after 2 seconds
  useEffect(() => {
    if (isShaking) {
      const timer = setTimeout(() => setIsShaking(false), 2000);
      return () => clearTimeout(timer);
    }
  }, [isShaking]);

  // Handle window resize to adjust position proportionally
  useEffect(() => {
    const handleResize = () => {
      const newWidth = window.innerWidth;
      const newHeight = window.innerHeight;

      setPosition((prev) => {
        const ratioX = dimensions.width ? prev.x / dimensions.width : 1;
        const ratioY = dimensions.height ? prev.y / dimensions.height : 1;
        let newX = ratioX * newWidth;
        let newY = ratioY * newHeight;

        newX = Math.max(MARGIN, Math.min(newX, newWidth - ICON_SIZE - MARGIN));
        newY = Math.max(MARGIN, Math.min(newY, newHeight - ICON_SIZE - MARGIN));

        return { x: newX, y: newY };
      });

      setDimensions({ width: newWidth, height: newHeight });
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [dimensions]);

  // Compute chatbox position based on icon position
  const getChatBoxPosition = () => {
    const chatBoxWidth = chatBoxDimensions.width;
    const chatBoxHeight = chatBoxDimensions.height;
    const iconWidth = ICON_SIZE;
    const iconHeight = ICON_SIZE;
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    let iconX = position.x;
    let iconY = position.y;

    if (isDockedMode && iconRef.current) {
      const rect = iconRef.current.getBoundingClientRect();
      iconX = rect.left;
      iconY = rect.top;
    }

    let chatBoxX = iconX;
    let chatBoxY = iconY - chatBoxHeight - 10; // default above

    // Open left or right depending on icon location
    if (iconX + iconWidth / 2 > viewportWidth / 2) {
      chatBoxX = iconX - chatBoxWidth + iconWidth;
    } else {
      chatBoxX = iconX;
    }

    // Open below if above would go off-screen
    if (iconY - chatBoxHeight < 10) {
      chatBoxY = iconY + iconHeight + 10;
    }

    // Clamp within viewport
    chatBoxX = Math.max(MARGIN, Math.min(chatBoxX, viewportWidth - chatBoxWidth - MARGIN));
    chatBoxY = Math.max(MARGIN, Math.min(chatBoxY, viewportHeight - chatBoxHeight - MARGIN));

    return { x: chatBoxX, y: chatBoxY };
  };

  const toggleOpen = () => {
    setIsOpen((prev) => !prev);
  };

  // Drag start (icon or header)
  const handleMouseDown = (e, ref, targetType) => {
    if (isDockedMode) return;
    e.preventDefault();
    if (ref.current) {
      const rect = ref.current.getBoundingClientRect();
      setDragOffset({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      });
      setDragStart({ x: e.clientX, y: e.clientY });
      setHasMoved(false);
      setShakeCount(0);
      previousDelta.current = { x: 0, y: 0 };
      previousPosition.current = position;
      setDragTarget(targetType); // "icon" or "header"
      setIsDragging(true);
    }
  };

  const handleMouseMove = (e) => {
    if (isDragging) {
      const deltaX = Math.abs(e.clientX - dragStart.x);
      const deltaY = Math.abs(e.clientY - dragStart.y);
      if (deltaX > DRAG_THRESHOLD || deltaY > DRAG_THRESHOLD) {
        setHasMoved(true);
      }

      if (hasMoved) {
        setHasBeenDragged(true);
        const newX = e.clientX - dragOffset.x;
        const newY = e.clientY - dragOffset.y;
        const maxX = window.innerWidth - ICON_SIZE - MARGIN;
        const maxY = window.innerHeight -
          (isOpen ? chatBoxDimensions.height + MARGIN : ICON_SIZE + MARGIN);

        const clampedX = Math.max(MARGIN, Math.min(newX, maxX));
        const clampedY = Math.max(MARGIN, Math.min(newY, maxY));
        setPosition({ x: clampedX, y: clampedY });

        // Detect "shake" motion
        const currentDeltaX = clampedX - previousPosition.current.x;
        const currentDeltaY = clampedY - previousPosition.current.y;

        if (
          (Math.sign(currentDeltaX) !== Math.sign(previousDelta.current.x) &&
            Math.abs(currentDeltaX) > SHAKE_THRESHOLD) ||
          (Math.sign(currentDeltaY) !== Math.sign(previousDelta.current.y) &&
            Math.abs(currentDeltaY) > SHAKE_THRESHOLD)
        ) {
          setShakeCount((prev) => prev + 1);
        }

        previousDelta.current = { x: currentDeltaX, y: currentDeltaY };
        previousPosition.current = { x: clampedX, y: clampedY };

        if (shakeCount >= 4 && !isShaking) {
          setIsShaking(true);
        }
      }
    }
  };

  const handleMouseUp = () => {
    if (isDragging) {
      setIsDragging(false);
      if (!hasMoved && dragTarget === "icon") {
        // click behavior on icon
        toggleOpen();
      }
      setHasMoved(false);
      setDragTarget(null);
      setShakeCount(0);
    }
    if (isResizing) {
      setIsResizing(false);
    }
  };

  // Resize handlers
  const handleResizeMouseDown = (e) => {
    if (isDockedMode) return;
    e.preventDefault();
    e.stopPropagation();
    setResizeStart({ x: e.clientX, y: e.clientY });
    setIsResizing(true);
  };

  const handleResizeMouseMove = (e) => {
    if (isResizing) {
      const deltaX = resizeStart.x - e.clientX;
      const deltaY = resizeStart.y - e.clientY;
      setChatBoxDimensions((prev) => ({
        width: Math.max(MIN_CHATBOX_WIDTH, prev.width + deltaX),
        height: Math.max(MIN_CHATBOX_HEIGHT, prev.height + deltaY),
      }));
      setResizeStart({ x: e.clientX, y: e.clientY });
    }
  };

  // Attach global mouse events for drag/resize
  useEffect(() => {
    if (isDragging || isResizing) {
      window.addEventListener("mousemove", isDragging ? handleMouseMove : handleResizeMouseMove);
      window.addEventListener("mouseup", handleMouseUp);
    }
    return () => {
      window.removeEventListener(
        "mousemove",
        isDragging ? handleMouseMove : handleResizeMouseMove
      );
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [
    isDragging,
    isResizing,
    dragOffset,
    dragStart,
    hasMoved,
    dragTarget,
    shakeCount,
    isShaking,
    resizeStart,
    chatBoxDimensions,
    isOpen,
  ]);

  // Messaging logic
  const sendMessage = useCallback(async (rawText, requestMeta = {}) => {
    const cleanText = rawText.trim();
    if (!cleanText || isLoading) return;

    const userMessage = { text: cleanText, sender: "user" };
    const requestHistory = [...messagesRef.current, userMessage];
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    let page_data = {};
    if (pageDataContext.pageData?.page === location.pathname) {
      page_data = pageDataContext.pageData;
    }
    const journeyRuntimeData = buildJourneyRuntimePageData();
    if (journeyRuntimeData) {
      page_data = {
        ...page_data,
        data: {
          ...(page_data?.data && typeof page_data.data === "object" ? page_data.data : {}),
          journey_runtime: journeyRuntimeData,
        },
      };
    }
    const clientContext = buildClientContext(requestMeta);

    const token = localStorage.getItem(STORAGE_KEYS.TOKEN);
    const headers = { "Content-Type": "application/json" };
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/chat`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          query: userMessage.text,
          history: requestHistory,
          current_page: location.pathname,
          page_data,
          client_context: clientContext,
          request_context: {
            source: requestMeta.source || "floating-bot",
            origin_page: requestMeta.originPage || location.pathname,
          },
        }),
      });

      if (!response.ok) throw new Error("Network error");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let botText = "";
      const botMessage = { text: "", sender: "bot" };
      setMessages((prev) => [...prev, botMessage]);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value);
        botText += chunk;
        setMessages((prev) => {
          const newMessages = [...prev];
          newMessages[newMessages.length - 1].text = botText;
          return newMessages;
        });
      }

      const { cleanText, focusTargetId } = extractFocusDirective(botText);
      if (focusTargetId) {
        applyFocusTarget(focusTargetId);
      }
      setMessages((prev) => {
        const next = [...prev];
        if (next.length > 0) {
          next[next.length - 1] = { ...next[next.length - 1], text: cleanText };
        }
        return next;
      });
    } catch {
      const errorMessage = {
        text: "Error: Could not get response.",
        sender: "bot",
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  }, [applyFocusTarget, buildClientContext, buildJourneyRuntimePageData, extractFocusDirective, isLoading, location.pathname, pageDataContext.pageData]);

  const handleSend = useCallback(async () => {
    await sendMessage(input);
  }, [input, sendMessage]);

  // Allow other components to open and ask the floating bot directly.
  useEffect(() => {
    const handleExternalAsk = async (event) => {
      const externalQuery = String(event?.detail?.query || "").trim();
      if (!externalQuery) return;
      setIsOpen(true);
      await sendMessage(externalQuery, {
        source: String(event?.detail?.source || "smart-search"),
        originPage: String(event?.detail?.originPage || location.pathname),
      });
    };

    window.addEventListener(CHATBOT_ASK_EVENT, handleExternalAsk);
    return () => window.removeEventListener(CHATBOT_ASK_EVENT, handleExternalAsk);
  }, [location.pathname, sendMessage]);

  // Allow global clear action (e.g., Smart Search command).
  useEffect(() => {
    const handleExternalClear = (event) => {
      setMessages([]);
      setInput("");
      setIsLoading(false);
      if (event?.detail?.open === true) {
        setIsOpen(true);
      }
    };

    window.addEventListener(CHATBOT_CLEAR_EVENT, handleExternalClear);
    return () => window.removeEventListener(CHATBOT_CLEAR_EVENT, handleExternalClear);
  }, []);

  const handleRefresh = () => {
    setMessages([]);
  };

  return {
    // state
    isOpen,
    setIsOpen,
    messages,
    input,
    setInput,
    isLoading,
    chatBoxDimensions,
    fontSize,
    position,
    isShaking,
    // refs
    iconRef,
    chatBoxRef,
    resizerRef,
    messagesEndRef,
    // computed
    chatBoxPosition: getChatBoxPosition(),
    // handlers
    mode,
    isDockedMode,
    dockTravel,
    handleIconClick: isDockedMode ? () => setIsOpen(true) : undefined,
    handleIconMouseDown: isDockedMode ? undefined : (e) => handleMouseDown(e, iconRef, "icon"),
    handleHeaderMouseDown: isDockedMode ? undefined : (e) => handleMouseDown(e, chatBoxRef, "header"),
    handleResizeMouseDown,
    handleSend,
    handleRefresh,
  };
}
