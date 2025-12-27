// frontend/src/components/layout/Home/Home.jsx

import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import CardGrid from "./CardGrid";
import JourneyKey from "./JourneyKey";
import JourneyModal from "./JourneyModal";
import HelpTour from "./HelpTour";
import BottomBar from "./BottomBar/BottomBar";
import useJourney from "./hooks/useJourney";
import useSearch from "./hooks/useSearch";
import useHelpTour from "./hooks/useHelpTour";
import fetchInstance from "../../../api/fetchInstance";
import UserRankDisplay from "../../common/UserRankDisplay";
import NotificationBar from "../Notifications/NotificationBar";
import logoutIcon from "../../../assets/static/logout.png";
import "./style/Home.css";
import "./style/CardsContainer.css";
import "./style/FeedbackIcon.css";
import "./style/HelpIcon.css";
import "./style/HelpTour.css";
import "./style/JourneyIcon.css";
import "./style/LogoutIcon.css";
import "./style/SearchIcon.css";
import "./style/SearchDropdown.css";

const Home = () => {
  const navigate = useNavigate();
  // Guided Journey popup + floating key
  const journey = useJourney();
  // Course search (bottom bar)
  const search = useSearch(navigate);
  // Help tour state (which step, active or not)
  const help = useHelpTour();
  // User score state
  const [userScore, setUserScore] = useState(0);
  const [scoreLoading, setScoreLoading] = useState(true);
  const [username, setUsername] = useState('Player');
  // Track if streak popup is currently open to sequence popups
  const [isStreakPopupOpen, setIsStreakPopupOpen] = useState(false);

  // Fetch user score and username on component mount
  useEffect(() => {
    const fetchUserScore = async () => {
      try {
        const response = await fetchInstance('/api/grade/user-score');
        setUserScore(response.total_score || 0);
        setUsername(response.username || localStorage.getItem('username') || 'Player');
      } catch (error) {
        console.error('Failed to fetch user score:', error);
        setUserScore(0);
        setUsername(localStorage.getItem('username') || 'Player');
      } finally {
        setScoreLoading(false);
      }
    };

    fetchUserScore();
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("token");
    navigate("/login");
  };

  const handleBeginJourney = () => {
    // let the hook update internal state (hide modal, etc.)
    journey.beginJourney();
    // navigate to the guided learning path
    navigate("/learning", { replace: true });
  };

  return (
    <div className={`home-container ${help.active ? 'help-active' : ''}`}>
      {/* User Rank Display - Upper Left Corner */}
      <UserRankDisplay score={userScore} loading={scoreLoading} username={username} />

      {/* Notification Bar - Upper Right Corner */}
      <NotificationBar
        onStreakPopupOpen={() => setIsStreakPopupOpen(true)}
        onStreakPopupClose={() => setIsStreakPopupOpen(false)}
      />

      {/* Floating Guided Journey key (side button) */}
      {journey.showKey && <JourneyKey onStart={handleBeginJourney} />}

      {/* Guided Journey intro popup (shown after streak popup if both exist) */}
      {journey.showModal && !isStreakPopupOpen && (
        <JourneyModal onSkip={journey.skipJourney} onStart={handleBeginJourney} />
      )}

      {/* Main cards (Flash Card / LLM-Agent-Controller / Education) */}
      <CardGrid
        disabled={help.active}
        onFlash={() => navigate("/flashcard")}
        onController={() => navigate("/controller")}
        onEducation={() => navigate("/education")}
      />

      {/* Bottom icons: Help, Search, Feedback */}
      <BottomBar
        startHelp={help.start}
        search={search}
        onFeedback={() => navigate("/feedback")}
      />

      {/* Logout button */}
      <button className="bottom-icon bottom-icon-logout" onClick={handleLogout}>
        <img src={logoutIcon} alt="Logout" className="bottom-icon-img" />
        <span className="hover-text">Logout</span>
      </button>

      {/* Help Tour Tooltip / Overlay */}
      <HelpTour
        active={help.active}
        step={help.step}
        steps={help.steps}
        next={help.next}
        prev={help.prev}
        skip={help.skip}
      />
    </div>
  );
};

export default Home;