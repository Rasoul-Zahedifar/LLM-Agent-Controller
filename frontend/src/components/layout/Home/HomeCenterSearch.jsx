import React, { useEffect, useMemo, useRef, useState } from "react";
import { LuLoaderCircle, LuMessageCircleQuestion, LuSearch } from "react-icons/lu";

const HomeCenterSearch = ({
  onSearch,
  onPickSuggestion,
  getSuggestions,
  isSearching,
}) => {
  const [query, setQuery] = useState("");
  const [isFocused, setIsFocused] = useState(false);
  const [isHovering, setIsHovering] = useState(false);
  const [isPinnedOpen, setIsPinnedOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const rootRef = useRef(null);
  const inputRef = useRef(null);

  const suggestions = useMemo(() => {
    const cleanQuery = query.trim();
    if (!cleanQuery) return [];
    return getSuggestions(cleanQuery, 8);
  }, [getSuggestions, query]);

  useEffect(() => {
    setActiveIndex(suggestions.length ? 0 : -1);
  }, [suggestions]);

  const hasText = query.trim().length > 0;
  const isExpanded = isPinnedOpen || isHovering || isFocused || isSearching || hasText;

  const handleSubmit = async (event) => {
    event.preventDefault();
    const cleanQuery = query.trim();
    if (!cleanQuery || isSearching) return;

    await onSearch(cleanQuery);
    setQuery("");
    setActiveIndex(-1);
  };

  const handleSuggestionPick = async (suggestion) => {
    await onPickSuggestion(suggestion, query);
    setQuery("");
    setActiveIndex(-1);
  };

  const focusInput = () => {
    if (isSearching) return;
    if (document.activeElement === inputRef.current) return;
    inputRef.current?.focus();
  };

  const handleTriggerClick = async (event) => {
    if (isSearching) return;
    const cleanQuery = query.trim();

    // In collapsed/empty state, first click should open and focus input.
    if (!cleanQuery) {
      event.preventDefault();
      setIsPinnedOpen(true);
      inputRef.current?.focus();
      return;
    }

    await onSearch(cleanQuery);
    setQuery("");
    setActiveIndex(-1);
  };

  useEffect(() => {
    if (!isPinnedOpen) return undefined;

    const handleOutsideClick = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setIsPinnedOpen(false);
        setIsHovering(false);
        setIsFocused(false);
        inputRef.current?.blur();
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [isPinnedOpen]);

  const handleInputKeyDown = (event) => {
    if (!suggestions.length) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) =>
        prev <= 0 ? suggestions.length - 1 : prev - 1
      );
      return;
    }

    if (event.key === "Enter" && activeIndex >= 0 && activeIndex < suggestions.length) {
      event.preventDefault();
      handleSuggestionPick(suggestions[activeIndex]);
    }
  };

  return (
    <div className="home-center-search-wrap" ref={rootRef}>
      <form
        className={`home-center-search ${isExpanded ? "is-expanded" : "is-collapsed"}`}
        onSubmit={handleSubmit}
        onMouseEnter={() => {
          setIsHovering(true);
          focusInput();
        }}
        onMouseLeave={() => {
          setIsHovering(false);
          if (!isPinnedOpen && !hasText) {
            setIsFocused(false);
            inputRef.current?.blur();
          }
        }}
        onMouseDown={(event) => {
          setIsPinnedOpen(true);
          if (event.target === event.currentTarget) {
            inputRef.current?.focus();
          }
        }}
      >
        <button
          type="button"
          className="home-center-search-trigger"
          aria-label="Search pages, courses, or ask Argo"
          disabled={isSearching}
          onClick={handleTriggerClick}
        >
          {isSearching ? <LuLoaderCircle className="is-spinning" /> : <LuSearch />}
        </button>
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          onKeyDown={handleInputKeyDown}
          className="home-center-search-input"
          placeholder="Search pages, courses, contents, or ask a question..."
          aria-label="Smart search"
        />
        <span className="home-center-search-collapsed-hint" aria-hidden="true">
          Smart Search
        </span>
      </form>

      {isExpanded && suggestions.length ? (
        <div className="home-center-search-suggestions" role="listbox" aria-label="Search suggestions">
          {suggestions.map((suggestion, index) => (
            <button
              key={suggestion.id}
              type="button"
              className={`home-center-search-suggestion ${index === activeIndex ? "is-active" : ""}`}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => handleSuggestionPick(suggestion)}
            >
              <span className="home-center-search-suggestion-icon" aria-hidden="true">
                {suggestion.type === "bot" ? <LuMessageCircleQuestion /> : <LuSearch />}
              </span>
              <span className="home-center-search-suggestion-copy">
                <span className="home-center-search-suggestion-title">{suggestion.title}</span>
                <span className="home-center-search-suggestion-subtitle">{suggestion.subtitle}</span>
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
};

export default HomeCenterSearch;

