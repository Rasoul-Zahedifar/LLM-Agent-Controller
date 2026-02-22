// frontend/src/components/layout/Home/BottomBar/SearchMenu.jsx
import { useEffect, useRef } from "react";
import searchIcon from "../../../../assets/static/appUI/icons-search.png";

const SearchMenu = ({ query, setQuery, submit, close, open, isOpen, response }) => {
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
    <div className="search-wrapper">
      <button className="bottom-icon bottom-icon-search" onClick={open}>
        <img src={searchIcon} alt="Search" className="bottom-icon-img" />
        <span className="hover-text">Course Search</span>
      </button>
      {isOpen && (
        <div className="search-dropdown" ref={dropdownRef}>
          <button className="close-button" onClick={close}>
            ×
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
              {response.suggestion && (
                <button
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