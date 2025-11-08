import { useState, useEffect, useRef, useContext } from 'react';
import { useLocation } from 'react-router-dom'; // Added to get the current pathname
import robotIcon from '../../assets/static/robot-icon.png';
import refreshIcon from '../../assets/static/icons-refresh.png';
import { PageDataContext } from '../../PageDataContext';

const FloatingChatBot = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const ICON_SIZE = 60;
  const MARGIN = 25;
  const INITIAL_CHATBOX_HEIGHT = 420;
  const INITIAL_CHATBOX_WIDTH = 320;
  const MIN_CHATBOX_HEIGHT = INITIAL_CHATBOX_HEIGHT;
  const MIN_CHATBOX_WIDTH = INITIAL_CHATBOX_WIDTH;
  const INITIAL_FONT_SIZE = 14; // Initial font size
  const [chatBoxDimensions, setChatBoxDimensions] = useState({
    width: INITIAL_CHATBOX_WIDTH,
    height: INITIAL_CHATBOX_HEIGHT,
  });
  const [fontSize, setFontSize] = useState(INITIAL_FONT_SIZE); // New state for font size
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 }); 
  const [hasMoved, setHasMoved] = useState(false); 
  const [dragTarget, setDragTarget] = useState(null); 
  const [isShaking, setIsShaking] = useState(false);
  const [shakeCount, setShakeCount] = useState(0);
  const previousDelta = useRef({ x: 0, y: 0 });
  const previousPosition = useRef({ x: 0, y: 0 });
  const DRAG_THRESHOLD = 5; 
  const SHAKE_THRESHOLD = 10; 
  const messagesEndRef = useRef(null);
  const iconRef = useRef(null);
  const chatBoxRef = useRef(null);
  const resizerRef = useRef(null);
  const [isResizing, setIsResizing] = useState(false);
  const [resizeStart, setResizeStart] = useState({ x: 0, y: 0 });
  const location = useLocation(); 
  const pageDataContext = useContext(PageDataContext);

  useEffect(()=>{
    const width = window.innerWidth;
    const height = window.innerHeight;
    setDimensions({ width, height });
    setPosition({
      x: width - ICON_SIZE - MARGIN,
      y: height - ICON_SIZE - MARGIN,
    });
  }, [])

  // Load MathJax script once
  useEffect(() => {
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/mathjax/3.2.2/es5/tex-mml-chtml.js';
    script.async = true;
    document.body.appendChild(script);

    return () => {
      document.body.removeChild(script);
    };
  }, []);

  // Auto-scroll to bottom when new messages are added
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading]);

  // // Re-render MathJax when messages change
  useEffect(() => {
    const renderMath = async () => {
      if (typeof window !== 'undefined' && window.MathJax && window.MathJax.typesetPromise) {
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
    // Calculate new font size based on chat box dimensions
    // Use square root of average changes in width and height to make font increase slower
    const scaleFactor = Math.sqrt(
      (chatBoxDimensions.width / INITIAL_CHATBOX_WIDTH) * 
      (chatBoxDimensions.height / INITIAL_CHATBOX_HEIGHT)
    );
    const newFontSize = INITIAL_FONT_SIZE * (1 + (scaleFactor - 1) * 0.3); // 30% of dimension change
    setFontSize(Math.max(12, Math.min(newFontSize, 18))); // Limit font between 12px and 18px
  }, [chatBoxDimensions]);

  // Turn off shaking after 2 seconds
  useEffect(() => {
    if (isShaking) {
      const timer = setTimeout(() => setIsShaking(false), 2000);
      return () => clearTimeout(timer);
    }
  }, [isShaking]);

  // Handle window resize to adjust position proportionally and clamp to viewport with margins
  useEffect(() => {
    const handleResize = () => {
      const newWidth = window.innerWidth;
      const newHeight = window.innerHeight;

      setPosition((prev) => {
        const ratioX = prev.x / dimensions.width;
        const ratioY = prev.y / dimensions.height;
        let newX = ratioX * newWidth;
        let newY = ratioY * newHeight;

        // Clamp to keep within viewport with margins
        newX = Math.max(MARGIN, Math.min(newX, newWidth - ICON_SIZE - MARGIN));
        newY = Math.max(MARGIN, Math.min(newY, newHeight - ICON_SIZE - MARGIN));

        return { x: newX, y: newY };
      });

      setDimensions({ width: newWidth, height: newHeight });
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [dimensions]); // Dependency on dimensions ensures correct ratios

  // Calculate chatbox position to stay within viewport
  const getChatBoxPosition = () => {
    const chatBoxWidth = chatBoxDimensions.width; // Dynamic width
    const chatBoxHeight = chatBoxDimensions.height; // Dynamic height
    const iconWidth = ICON_SIZE; // Width of icon
    const iconHeight = ICON_SIZE; // Height of icon
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    let chatBoxX = position.x;
    let chatBoxY = position.y - chatBoxHeight - 10; // Default: above icon

    // Adjust X: Open to left if icon is on right half, to right if on left half
    if (position.x + iconWidth / 2 > viewportWidth / 2) {
      chatBoxX = position.x - chatBoxWidth + iconWidth; // Open to left
    } else {
      chatBoxX = position.x; // Open to right
    }

    // Adjust Y: Open below if icon is too high
    if (position.y - chatBoxHeight < 10) {
      chatBoxY = position.y + iconHeight + 10; // Open below
    }

    // Ensure chatbox stays within viewport with margins
    chatBoxX = Math.max(MARGIN, Math.min(chatBoxX, viewportWidth - chatBoxWidth - MARGIN));
    chatBoxY = Math.max(MARGIN, Math.min(chatBoxY, viewportHeight - chatBoxHeight - MARGIN));

    return { x: chatBoxX, y: chatBoxY };
  };

  // Handle toggle chat (only if not dragging)
  const handleToggle = () => {
    setIsOpen(!isOpen);
  };

  // Handle drag start on icon or chatbox header
  const handleMouseDown = (e, ref) => {
    e.preventDefault(); // Prevent text selection or other defaults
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
      setDragTarget(ref === iconRef ? 'icon' : 'header');
      setIsDragging(true);
    }
  };

  // Handle drag move
  const handleMouseMove = (e) => {
    if (isDragging) {
      const deltaX = Math.abs(e.clientX - dragStart.x);
      const deltaY = Math.abs(e.clientY - dragStart.y);
      if (deltaX > DRAG_THRESHOLD || deltaY > DRAG_THRESHOLD) {
        setHasMoved(true);
      }
      if (hasMoved) {
        const newX = e.clientX - dragOffset.x;
        const newY = e.clientY - dragOffset.y;
        const maxX = window.innerWidth - ICON_SIZE - MARGIN;
        const maxY = window.innerHeight - (isOpen ? chatBoxDimensions.height + MARGIN : ICON_SIZE + MARGIN);
        const clampedX = Math.max(MARGIN, Math.min(newX, maxX));
        const clampedY = Math.max(MARGIN, Math.min(newY, maxY));
        setPosition({ x: clampedX, y: clampedY });

        // Detect shake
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

  // Handle drag end
  const handleMouseUp = () => {
    if (isDragging) {
      setIsDragging(false);
      // If not moved (i.e., it was a click) and drag started on icon, toggle open/close
      if (!hasMoved && dragTarget === 'icon') {
        handleToggle();
      }
      setHasMoved(false);
      setDragTarget(null);
      setShakeCount(0);
    }
    if (isResizing) {
      setIsResizing(false);
    }
  };

  // Handle resize start
  const handleResizeMouseDown = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setResizeStart({ x: e.clientX, y: e.clientY });
    setIsResizing(true);
  };

  // Handle resize move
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

  // Attach global mouse event listeners for dragging and resizing
  useEffect(() => {
    if (isDragging || isResizing) {
      window.addEventListener('mousemove', isDragging ? handleMouseMove : handleResizeMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', isDragging ? handleMouseMove : handleResizeMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, isResizing, dragOffset, dragStart, hasMoved, dragTarget, shakeCount, isShaking, resizeStart]);

  const handleSend = async () => {
    if (!input.trim()) return;

    const userMessage = { text: input, sender: 'user' };
    setMessages([...messages, userMessage]);
    setInput('');
    setIsLoading(true);

    let page_data = {};
    if(pageDataContext.pageData?.page == location.pathname){
      page_data = pageDataContext.pageData
    }

    // Add Authorization header if token exists
    const token = localStorage.getItem('token');
    const headers = { 'Content-Type': 'application/json' };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    try {
      const response = await fetch('http://localhost:8000/api/chat', {
        method: 'POST',
        headers: headers,
        body: JSON.stringify({ 
          query: input, 
          history: messages,
          current_page: location.pathname, // Added: Send current page pathname to backend
          page_data
        }),
      });

      if (!response.ok) throw new Error('Network error');

      // Stream the response
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let botText = '';
      const botMessage = { text: '', sender: 'bot' };
      setMessages((prev) => [...prev, botMessage]);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value);
        botText += chunk;
        // Update the last message
        setMessages((prev) => {
          const newMessages = [...prev];
          newMessages[newMessages.length - 1].text = botText;
          return newMessages;
        });
      }
    } catch (error) {
      const errorMessage = { text: 'Error: Could not get response.', sender: 'bot' };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRefresh = () => {
    setMessages([]);
  };

  const chatBoxPosition = getChatBoxPosition();

  return (
    <>
      <div
        className={`chatbot-floating-icon ${isShaking ? 'shaking' : ''}`}
        ref={iconRef}
        style={{ top: `${position.y}px`, left: `${position.x}px`, position: 'fixed' }}
        onMouseDown={(e) => handleMouseDown(e, iconRef)}
      >
        <img src={robotIcon} alt="Chatbot Icon" className="chatbot-robot-icon" />
        {isShaking && (
          <div className="stars">
            <span className="star star1">★</span>
            <span className="star star2">★</span>
            <span className="star star3">★</span>
            <span className="star star4">★</span>
          </div>
        )}
      </div>
      {isOpen && (
        <div
          className="chatbot-box chatbot-box-animate"
          ref={chatBoxRef}
          style={{ 
            top: `${chatBoxPosition.y}px`, 
            left: `${chatBoxPosition.x}px`, 
            position: 'fixed', 
            width: `${chatBoxDimensions.width}px`, 
            height: `${chatBoxDimensions.height}px`,
            '--chatbot-font-size': `${fontSize}px` 
          }}
        >
          <div 
            className="chatbot-header"
            onMouseDown={(e) => handleMouseDown(e, chatBoxRef)} // Allow dragging on header when open
          >
            <span>Argo</span>
            <button onClick={handleRefresh} className="chatbot-refresh-button">
              <img src={refreshIcon} alt="Refresh Icon" className="chatbot-refresh-icon" />
            </button>
            <button onClick={() => setIsOpen(false)}>×</button> {/* Changed to directly close */}
          </div>
          <div className="chatbot-messages">
            {messages.map((msg, index) => (
              <div
                key={index}
                className={`chatbot-message chatbot-message-${msg.sender} chatbot-message-animate`}
              >
                {msg.text}
              </div>
            ))}
            {isLoading && (
              <div className="chatbot-message chatbot-message-bot chatbot-typing">
                <span className="chatbot-typing-dot"></span>
                <span className="chatbot-typing-dot"></span>
                <span className="chatbot-typing-dot"></span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
          <div className="chatbot-input">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Type your question..."
            />
            <button onClick={handleSend} className="chatbot-send-button">
              Send
            </button>
          </div>
          <div
            ref={resizerRef}
            className="chatbot-resizer"
            onMouseDown={handleResizeMouseDown}
          />
        </div>
      )}
    </>
  );
};

export default FloatingChatBot;