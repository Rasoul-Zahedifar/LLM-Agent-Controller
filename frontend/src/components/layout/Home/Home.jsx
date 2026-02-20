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
import { STORAGE_KEYS } from "../../../constants/constants";

function hasTeacherCourseAccess() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.USER_PROFILE);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed?.is_teacher === true;
  } catch {
    return false;
  }
}

const Home = () => {
  const navigate = useNavigate();
  const journey = useJourney();
  const search = useSearch(navigate);

  const [userScore, setUserScore] = useState(0);
  const [scoreLoading, setScoreLoading] = useState(true);
  const [username, setUsername] = useState(localStorage.getItem("username") || "Player");
  const [canAccessTeacherCourses, setCanAccessTeacherCourses] = useState(
    hasTeacherCourseAccess()
  );
  const help = useHelpTour(canAccessTeacherCourses);

  const [isStreakPopupOpen, setIsStreakPopupOpen] = useState(false);
  const [isDailyQuestionOpen, setIsDailyQuestionOpen] = useState(false);

  useEffect(() => {
    const fetchUserScore = async () => {
      try {
        const response = await fetchInstance("/api/grade/user-score");
        setUserScore(response.total_score || 0);
        const fetchedUsername = response.username || localStorage.getItem("username") || "Player";
        setUsername(fetchedUsername);
        localStorage.setItem("username", fetchedUsername);
      } catch (error) {
        console.error("Failed to fetch user score:", error);
        setUserScore(0);
        const fallbackUsername = localStorage.getItem("username") || "Player";
        setUsername(fallbackUsername);
      } finally {
        setScoreLoading(false);
      }
    };

    fetchUserScore();
  }, []);

  useEffect(() => {
    let mounted = true;
    const refreshProfile = async () => {
      try {
        const profile = await fetchInstance("/api/user/profile");
        if (!mounted) return;
        localStorage.setItem(STORAGE_KEYS.USER_PROFILE, JSON.stringify(profile));
        setCanAccessTeacherCourses(profile?.is_teacher === true);
      } catch {
        if (!mounted) return;
        setCanAccessTeacherCourses(false);
      }
    };

    refreshProfile();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const refreshAccess = () => setCanAccessTeacherCourses(hasTeacherCourseAccess());
    refreshAccess();

    const onStorage = () => refreshAccess();
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [username]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    navigate("/login");
  };

  const handleBeginJourney = () => {
    journey.beginJourney();
    navigate("/learning?goto=last", { replace: true });
  };

  return (
    <div className={`home-container ${help.active ? "help-active" : ""}`}>
      <UserRankDisplay score={userScore} loading={scoreLoading} username={username} />

      <LeaderboardTable currentUsername={username} loading={scoreLoading} />

      <NotificationBar
        onStreakPopupOpen={() => setIsStreakPopupOpen(true)}
        onStreakPopupClose={() => {
          setIsStreakPopupOpen(false);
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

      {journey.showModal && !isStreakPopupOpen && !isDailyQuestionOpen && (
        <JourneyModal onSkip={journey.skipJourney} onStart={handleBeginJourney} />
      )}

      {journey.showKey && <JourneyKey onStart={handleBeginJourney} />}

      <DailyQuestion
        isOpen={isDailyQuestionOpen}
        onClose={() => setIsDailyQuestionOpen(false)}
        username={username}
        onScoreUpdate={async () => {
          try {
            const response = await fetchInstance("/api/grade/user-score");
            setUserScore(response.total_score || 0);
          } catch (error) {
            console.error("Failed to refresh user score:", error);
          }
        }}
      />

      <CardGrid
        disabled={help.active}
        onFlash={() => navigate("/flashcard")}
        onController={() => navigate("/controller")}
        onEducation={() => navigate("/education")}
        showTeacherCourses={canAccessTeacherCourses}
        onTeacherCourses={() => navigate("/teacher-courses")}
      />

      <BottomBar
        startHelp={help.start}
        search={search}
        onFeedback={() => navigate("/feedback")}
      />

      <button className="bottom-icon bottom-icon-logout" onClick={handleLogout}>
        <img src={logoutIcon} alt="Logout" className="bottom-icon-img" />
        <span className="hover-text">Logout</span>
      </button>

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
