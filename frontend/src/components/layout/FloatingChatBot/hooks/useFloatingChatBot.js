// frontend/src/components/layout/FloatingChatBot/hooks/useFloatingChatBot.js

import { useState, useEffect, useRef, useContext } from "react";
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
  API_BASE_URL,
  MATHJAX_CDN_URL,
  STORAGE_KEYS,
} from "../../../../constants/constants";

export default function useFloatingChatBot() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);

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
  const iconRef = useRef(null);
  const chatBoxRef = useRef(null);
  const resizerRef = useRef(null);

  const previousDelta = useRef({ x: 0, y: 0 });
  const previousPosition = useRef({ x: 0, y: 0 });

  const location = useLocation();
  const pageDataContext = useContext(PageDataContext);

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

  // Load MathJax script once
  useEffect(() => {
    const script = document.createElement("script");
    script.src = MATHJAX_CDN_URL;
    script.async = true;
    document.body.appendChild(script);

    return () => {
      document.body.removeChild(script);
    };
  }, []);

  // Auto-scroll on new messages / loading
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isLoading]);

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

    let chatBoxX = position.x;
    let chatBoxY = position.y - chatBoxHeight - 10; // default above

    // Open left or right depending on icon location
    if (position.x + iconWidth / 2 > viewportWidth / 2) {
      chatBoxX = position.x - chatBoxWidth + iconWidth;
    } else {
      chatBoxX = position.x;
    }

    // Open below if above would go off-screen
    if (position.y - chatBoxHeight < 10) {
      chatBoxY = position.y + iconHeight + 10;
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
  const handleSend = async () => {
    if (!input.trim()) return;

    const userMessage = { text: input, sender: "user" };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    let page_data = {};
    if (pageDataContext.pageData?.page === location.pathname) {
      page_data = pageDataContext.pageData;
    }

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
          history: messages,
          current_page: location.pathname,
          page_data,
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
    } catch (err) {
      const errorMessage = {
        text: "Error: Could not get response.",
        sender: "bot",
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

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
    handleIconMouseDown: (e) => handleMouseDown(e, iconRef, "icon"),
    handleHeaderMouseDown: (e) => handleMouseDown(e, chatBoxRef, "header"),
    handleResizeMouseDown,
    handleSend,
    handleRefresh,
  };
}
