// frontend/src/components/layout/Home/hooks/useSearch.js
import axios from "axios";
import { useState } from "react";
import { API_BASE_URL } from "../../../../constants/constants";

const useSearch = (navigate) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [response, setResponse] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    try {
      const res = await axios.post(`${API_BASE_URL}/api/course_search`, {
        query,
      });
      setResponse(res.data);
      if (res.data.match) {
        setTimeout(() => {
          navigate(`/education/course/${res.data.slug}`);
        }, 1200);
      }
    } catch (error) {
      console.error("Search error:", error); // Log the error for debugging
      setResponse({ message: "Error occurred. Try again." });
    }
  };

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
    submit,
  };
};

export default useSearch;