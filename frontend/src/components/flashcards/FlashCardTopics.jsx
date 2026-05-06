// frontend/src/components/flashcards/FlashCardTopics.jsx

import React from "react";
import { Link, useLocation } from "react-router-dom";
import { getFlashcardHubBackLink } from "../layout/DeltaLearningPath/config/lessonStudyLinks";
import "./style/FlashCardTopics.css";

const FlashCardTopics = () => {
  const location = useLocation();
  const back = getFlashcardHubBackLink(location.search);
  const withCurrentSearch = (path) => {
    const base = String(path || "#");
    if (base === "#") return "#";
    if (!location.search) return base;
    return `${base}${base.includes("?") ? "&" : "?"}${location.search.replace(/^\?/, "")}`;
  };

  const [topics, setTopics] = React.useState([]);
  const [loadFailed, setLoadFailed] = React.useState(false);

  React.useEffect(() => {
    let mounted = true;

    const loadTopics = async () => {
      try {
        const response = await fetch("/content/flashcards/topics.json");
        if (!response.ok) {
          throw new Error(`Failed to load topics: ${response.status}`);
        }
        const payload = await response.json();
        if (!Array.isArray(payload?.topics)) {
          throw new Error("Invalid topics payload");
        }

        if (mounted) {
          setTopics(payload.topics);
          setLoadFailed(false);
        }
      } catch {
        if (mounted) {
          setLoadFailed(true);
          setTopics([]);
        }
      }
    };

    loadTopics();
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <div className="wrapper" aria-label="Control Topics">
      <div className="back-button">
        <Link
          to={back.to}
          style={{
            display: "inline-flex",
            alignItems: "center",
            padding: "10px 20px",
            background: "linear-gradient(145deg, #2a9d8f, #2cbd8d)",
            color: "white",
            textDecoration: "none",
            borderRadius: "25px",
            fontWeight: 600,
            transition: "transform 0.2s, box-shadow 0.2s",
            boxShadow: "0 4px 15px rgba(0,0,0,0.2)",
          }}
          onMouseOver={(e) => {
            e.target.style.transform = "translateY(-2px)";
            e.target.style.boxShadow = "0 6px 20px rgba(0,0,0,0.3)";
          }}
          onMouseOut={(e) => {
            e.target.style.transform = "translateY(0)";
            e.target.style.boxShadow = "0 4px 15px rgba(0,0,0,0.2)";
          }}
        >
          {back.label}
        </Link>
      </div>

      <header className="flashcards-header">
        <h1>Flashcards</h1>
        <p>Choose the topic you want to explore:</p>
      </header>

      {loadFailed && (
        <p style={{ textAlign: "center", color: "white", fontWeight: 600 }}>
          Failed to load topics.json. Check /public/content/flashcards/topics.json
        </p>
      )}

      <section className="topics">
        {topics.map((topic, index) => {
          const topicPath = topic.path || (topic.slug ? `/flashcard/${topic.slug}` : "#");
          return topic.active ? (
            <Link key={index} to={withCurrentSearch(topicPath)}>
              <article className="blob-pill">
                <h3 className="blob-pill__label">{topic.name}</h3>
                <span className="blob-pill__inner">
                  <span className="blob-pill__blobs">
                    <span className="blob-pill__blob"></span>
                    <span className="blob-pill__blob"></span>
                    <span className="blob-pill__blob"></span>
                    <span className="blob-pill__blob"></span>
                  </span>
                </span>
              </article>
            </Link>
          ) : (
            <article key={index} className="blob-pill" style={{ opacity: 0.5, cursor: "not-allowed" }}>
              <h3 className="blob-pill__label">{topic.name}</h3>
              <span className="blob-pill__inner">
                <span className="blob-pill__blobs">
                  <span className="blob-pill__blob"></span>
                  <span className="blob-pill__blob"></span>
                  <span className="blob-pill__blob"></span>
                  <span className="blob-pill__blob"></span>
                </span>
              </span>
            </article>
          );
        })}
      </section>

      <svg xmlns="http://www.w3.org/2000/svg" version="1.1" style={{ position: "absolute", width: 0, height: 0 }}>
        <defs>
          <filter id="goo">
            <feGaussianBlur in="SourceGraphic" result="blur" stdDeviation="10"></feGaussianBlur>
            <feColorMatrix
              in="blur"
              mode="matrix"
              values="1 0 0 0 0
                      0 1 0 0 0
                      0 0 1 0 0
                      0 0 0 21 -7"
              result="goo"
            ></feColorMatrix>
            <feBlend in2="goo" in="SourceGraphic" result="mix"></feBlend>
          </filter>
        </defs>
      </svg>
    </div>
  );
};

export default FlashCardTopics;
