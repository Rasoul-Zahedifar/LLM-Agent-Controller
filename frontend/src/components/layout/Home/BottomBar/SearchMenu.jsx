// frontend/src/components/layout/Home/BottomBar/SearchMenu.jsx
import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import searchIcon from "../../../../assets/static/appUI/icons-search.png";

const SearchMenu = ({ query, setQuery, submit, close, open, isOpen, response, hideTrigger = false }) => {
  const navigate = useNavigate();
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        close();
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen, close]);

  return (
    <div className={`search-wrapper ${hideTrigger ? 'search-wrapper--headless' : ''}`}>
      {!hideTrigger ? (
        <button className="bottom-icon bottom-icon-search" onClick={open} data-tour="search-trigger">
          <img src={searchIcon} alt="Search" className="bottom-icon-img" />
          <span className="hover-text">Course Search</span>
        </button>
      ) : null}

      {isOpen && (
        <div className="search-dropdown" ref={dropdownRef}>
          <button className="close-button" onClick={close}>
            x
          </button>
          <h2>Course Search</h2>

          <form onSubmit={submit}>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="What are you looking to learn?"
              className="search-input"
            />
            <button type="submit" className="submit-button">
              Search
            </button>
          </form>

          {response && (
            <div className="search-response">
              <p>{response.message}</p>
              {response.suggestion && response.slug && (
                <button
                  type="button"
                  onClick={() => navigate(`/education/course/${response.slug}`)}
                  className="suggestion-button"
                >
                  Go to {response.suggestion}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default SearchMenu;
