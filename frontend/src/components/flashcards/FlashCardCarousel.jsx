// frontend/src/components/flashcards/FlashCardCarousel.jsx

import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { getFlashcardHubBackLink } from '../layout/DeltaLearningPath/config/lessonStudyLinks';
import "./style/FlashCardCarousel.css";

const FlashCardCarousel = () => {
  const location = useLocation();
  const back = getFlashcardHubBackLink(location.search);
  const backLink = back.to === "/" ? { to: "/flashcard", label: "← Back to topics" } : back;
  const { topicSlug } = useParams();
  const normalizedSlug = String(topicSlug || "system-characteristics").trim().toLowerCase();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isMissingTopic, setIsMissingTopic] = useState(false);
  const [topicData, setTopicData] = useState({
    title: "Control System Flashcards",
    cards: [],
  });

  useEffect(() => {
    let mounted = true;

    const loadTopicCards = async () => {
      setIsLoading(true);
      setIsMissingTopic(false);

      try {
        const response = await fetch(`/content/flashcards/${normalizedSlug}.json`);
        if (!response.ok) {
          throw new Error(`Topic file not found: ${response.status}`);
        }

        const payload = await response.json();
        const cards = Array.isArray(payload?.cards) ? payload.cards : [];

        if (!mounted) return;

        if (cards.length === 0) {
          setTopicData({
            title: payload?.title || "Flashcards",
            subtitle: payload?.subtitle || "No flashcards are available for this topic yet.",
            cards: [],
          });
          return;
        }

        setTopicData({
          title: payload?.title || "Control System Flashcards",
          cards,
        });
      } catch {
        if (!mounted) return;
        setTopicData({
          title: "Topic Not Ready",
          subtitle: "This flashcard topic does not have a JSON file yet.",
          cards: [],
        });
        setIsMissingTopic(true);
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    };

    loadTopicCards();
    return () => {
      mounted = false;
    };
  }, [normalizedSlug]);

  const flashCardsData = topicData.cards;
  const totalCards = flashCardsData.length;

  useEffect(() => {
    setCurrentIndex(0);
  }, [normalizedSlug, totalCards]);

  const nextCard = useCallback(() => {
    if (totalCards === 0) return;
    setCurrentIndex((prev) => (prev + 1) % totalCards);
  }, [totalCards]);

  const prevCard = useCallback(() => {
    if (totalCards === 0) return;
    setCurrentIndex((prev) => (prev - 1 + totalCards) % totalCards);
  }, [totalCards]);

  const goToCard = (index) => {
    setCurrentIndex(index);
  };

  const flipCurrentCard = useCallback(() => {
    const currentCard = document.querySelector(`.flash-card-container[data-index="${currentIndex}"] .flash-card`);
    if (currentCard) currentCard.classList.toggle("flipped");
  }, [currentIndex]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (totalCards === 0) return;

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        prevCard();
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        nextCard();
      }
      if (e.key === " ") {
        e.preventDefault();
        flipCurrentCard();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [flipCurrentCard, nextCard, prevCard, totalCards]);

  const getCardPosition = (cardIndex) => {
    if (totalCards === 0) return "hidden";

    const diff = cardIndex - currentIndex;
    const halfTotal = Math.floor(totalCards / 2);
    let normalizedDiff = diff;
    if (Math.abs(diff) > halfTotal) {
      normalizedDiff = diff > 0 ? diff - totalCards : diff + totalCards;
    }
    if (normalizedDiff === 0) return "center";
    if (normalizedDiff === 1) return "right";
    if (normalizedDiff === -1) return "left";
    return "hidden";
  };

  const noCardsMessage = useMemo(() => {
    if (isLoading) return "Loading flashcards...";
    if (isMissingTopic) return "Topic file is missing. Create /public/content/flashcards/<topic-slug>.json";
    return "No cards available for this topic yet.";
  }, [isLoading, isMissingTopic]);
  const currentCategoryLabel = useMemo(() => {
    const fromPayload = String(topicData?.title || "").trim();
    if (fromPayload && fromPayload !== "Control System Flashcards") return fromPayload;
    return normalizedSlug
      .split("-")
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
  }, [normalizedSlug, topicData?.title]);

  return (
    <>
      <div style={{ position: "fixed", top: "20px", left: "20px", zIndex: 1000 }}>
        <Link
          to={backLink.to}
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
            fontFamily: "'Poppins', sans-serif",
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
          {backLink.label}
        </Link>
      </div>

      <div className="title-container">
        <h1 className="main-title">{topicData.title}</h1>
        <p className="topic-domain-line" aria-label="Current flashcard domain">
          <span>{currentCategoryLabel}</span>
        </p>
        <p className="subtitle">{topicData.subtitle}</p>
      </div>

      <div className="carousel-container flashcards-scale">
        {totalCards > 0 && (
          <div className="card-counter">
            Card <span>{currentIndex + 1}</span> of <span>{totalCards}</span>
          </div>
        )}

        {totalCards > 1 && (
          <>
            <button className="navigation nav-left" onClick={prevCard}>
              {"<"}
            </button>
            <button className="navigation nav-right" onClick={nextCard}>
              {">"}
            </button>
          </>
        )}

        <div className="cards-wrapper">
          {totalCards === 0 && <p style={{ color: "white", fontWeight: 600 }}>{noCardsMessage}</p>}

          {flashCardsData.map((cardData, index) => (
            <div key={index} className={`flash-card-container ${getCardPosition(index)}`} data-index={index}>
              <div
                className="flash-card"
                onMouseEnter={() => {
                  const cardFront = document.querySelector(`.flash-card-container[data-index="${index}"] .flash-card-front`);
                  if (cardFront && getCardPosition(index) === "center") {
                    cardFront.classList.add("hovered");
                  }
                }}
                onMouseLeave={() => {
                  const cardFront = document.querySelector(`.flash-card-container[data-index="${index}"] .flash-card-front`);
                  if (cardFront) {
                    cardFront.classList.remove("hovered");
                  }
                }}
                onClick={() => {
                  if (getCardPosition(index) === "center") {
                    flipCurrentCard();
                  }
                }}
              >
                <div className="flash-card-face flash-card-front">
                  <p>{cardData.question}</p>
                </div>
                <div className="flash-card-face flash-card-back">
                  <p>{cardData.answer}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        {totalCards > 1 && (
          <div className="card-indicator">
            {flashCardsData.map((_, index) => (
              <div
                key={index}
                className={`indicator-dot ${index === currentIndex ? "active" : ""}`}
                onClick={() => goToCard(index)}
              ></div>
            ))}
          </div>
        )}
      </div>
    </>
  );
};

export default FlashCardCarousel;
