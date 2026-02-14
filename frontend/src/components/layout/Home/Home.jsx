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
import LeaderboardTable from "../../common/LeaderboardTable";
import NotificationBar from "../Notifications/NotificationBar";
import DailyQuestion from "../DailyQuestion/DailyQuestion";
import logoutIcon from "../../../assets/static/appUI/logout.png";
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
  const [username, setUsername] = useState(localStorage.getItem('username') || 'Player');
  // Track if streak popup is currently open to sequence popups
  const [isStreakPopupOpen, setIsStreakPopupOpen] = useState(false);
  // Daily question popup state
  const [isDailyQuestionOpen, setIsDailyQuestionOpen] = useState(false);

  // Fetch user score and username on component mount
  useEffect(() => {
    const fetchUserScore = async () => {
      try {
        const response = await fetchInstance('/api/grade/user-score');
        setUserScore(response.total_score || 0);
        const fetchedUsername = response.username || localStorage.getItem('username') || 'Player';
        setUsername(fetchedUsername);
        localStorage.setItem('username', fetchedUsername);

        // Daily question will be shown after streak popup closes (if it exists)
      } catch (error) {
        console.error('Failed to fetch user score:', error);
        setUserScore(0);
        const fallbackUsername = localStorage.getItem('username') || 'Player';
        setUsername(fallbackUsername);
      } finally {
        setScoreLoading(false);
      }
    };

    fetchUserScore();
  }, []);

  // Daily question is now shown immediately after fetching user data

  const handleLogout = () => {
    localStorage.removeItem("token");
    navigate("/login");
  };

  const handleBeginJourney = () => {
    // let the hook update internal state (hide modal, etc.)
    journey.beginJourney();
    // navigate to the guided learning path - go to last unlocked lesson
    navigate("/learning?goto=last", { replace: true });
  };

  return (
    <div className={`home-container ${help.active ? 'help-active' : ''}`}>
      {/* User Rank Display - Upper Left Corner */}
      <UserRankDisplay score={userScore} loading={scoreLoading} username={username} />

      {/* Leaderboard Table - Below User Rank Display */}
      <LeaderboardTable currentUsername={username} loading={scoreLoading} />

      {/* Notification Bar - Upper Right Corner */}
      <NotificationBar
        onStreakPopupOpen={() => setIsStreakPopupOpen(true)}
        onStreakPopupClose={() => {
          setIsStreakPopupOpen(false);
          // Show daily question after streak popup closes if needed
          const today = new Date().toDateString();
          const lastShownDate = localStorage.getItem(`daily_question_shown_${username}`);

          if (lastShownDate !== today) {
            setIsDailyQuestionOpen(true);
            localStorage.setItem(`daily_question_shown_${username}`, today);
          }
        }}
        onDailyQuestionOpen={() => setIsDailyQuestionOpen(true)}
        username={username}
      />


      {/* Guided Journey intro popup (shown after streak popup if both exist) */}
      {journey.showModal && !isStreakPopupOpen && !isDailyQuestionOpen && (
        <JourneyModal onSkip={journey.skipJourney} onStart={handleBeginJourney} />
      )}

      {/* Floating Guided Journey key (side button) */}
      {journey.showKey && <JourneyKey onStart={handleBeginJourney} />}

      {/* Daily Question popup (shown after streak popup for returning users) */}
      <DailyQuestion
        isOpen={isDailyQuestionOpen}
        onClose={() => setIsDailyQuestionOpen(false)}
        username={username}
        onScoreUpdate={async () => {
          // Refresh user score after answering question
          try {
            const response = await fetchInstance('/api/grade/user-score');
            setUserScore(response.total_score || 0);
          } catch (error) {
            console.error('Failed to refresh user score:', error);
          }
        }}
      />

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