// frontend/src/components/layout/Home/Home.jsx

import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import CardGrid from "./CardGrid";
import HomeCenterSearch from "./HomeCenterSearch";
import JourneyKey from "./JourneyKey";
import JourneyModal from "./JourneyModal";
import LogoutConfirmModal from "./LogoutConfirmModal";
import HelpTour from "./HelpTour";
import useJourney from "./hooks/useJourney";
import useSearch from "./hooks/useSearch";
import useHelpTour from "./hooks/useHelpTour";
import fetchInstance from "../../../api/fetchInstance";
import UserRankDisplay from "../../common/UserRankDisplay";
import LeaderboardTable from "../../common/LeaderboardTable";
import NotificationBar from "../Notifications/NotificationBar";
import ForumCreation from "../Notifications/ForumCreation";
import DailyQuestion from "../DailyQuestion/DailyQuestion";
import FloatingChatBot from "../FloatingChatBot/FloatingChatBot";
import SearchMenu from "./BottomBar/SearchMenu";
import HelpButton from "./BottomBar/HelpButton";
import FeedbackButton from "./BottomBar/FeedbackButton";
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
import { STORAGE_KEYS } from "../../../constants/storage.constants";

import dailyQuestionIcon from "../../../assets/static/appUI/daily-question.png";
import contentIcon from "../../../assets/static/appUI/content-creation.png";
import coursesIcon from "../../../assets/static/appUI/courses.png";
import teacherCoursesIcon from "../../../assets/static/appUI/teacher-courses.png";
import createDiscussionIcon from "../../../assets/static/appUI/forums.png";
import myDiscussionsIcon from "../../../assets/static/appUI/my-dissusion.png";
import browseDiscussionsIcon from "../../../assets/static/appUI/browse-dissusion.png";

const MOBILE_SIDEBAR_BREAKPOINT = 1000;

function getStoredArray(key) {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function getDailyUnansweredCount(username) {
  if (!username) return 0;

  const today = new Date().toDateString();
  const dailyQuestions = getStoredArray(`daily_questions_${username}_${today}`);
  if (!dailyQuestions.length) return 0;

  const answeredSet = new Set(
    getStoredArray(`answered_questions_${username}`).map((id) => String(id))
  );

  return dailyQuestions.reduce((count, question) => {
    if (!question || question.id === undefined || question.id === null) {
      return count;
    }
    return answeredSet.has(String(question.id)) ? count : count + 1;
  }, 0);
}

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

  const [userScore, setUserScore] = useState(0);
  const [scoreLoading, setScoreLoading] = useState(true);
  const [username, setUsername] = useState(localStorage.getItem("username") || "Player");
  const [canAccessTeacherCourses, setCanAccessTeacherCourses] = useState(
    hasTeacherCourseAccess()
  );
  const [isStreakPopupOpen, setIsStreakPopupOpen] = useState(false);
  const [isDailyQuestionOpen, setIsDailyQuestionOpen] = useState(false);
  const [isForumCreationOpen, setIsForumCreationOpen] = useState(false);
  const [isLogoutConfirmOpen, setIsLogoutConfirmOpen] = useState(false);
  const [avatarEditorRequest, setAvatarEditorRequest] = useState(0);
  const [isCompactMobile, setIsCompactMobile] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia(`(max-width: ${MOBILE_SIDEBAR_BREAKPOINT}px)`).matches
  );
  const [isLeftSidebarOpen, setIsLeftSidebarOpen] = useState(false);
  const [isRightSidebarOpen, setIsRightSidebarOpen] = useState(false);
  const leftSidebarRef = useRef(null);
  const rightSidebarRef = useRef(null);
  const mobileTogglesRef = useRef(null);
  const sidebarStateBeforeHelpRef = useRef(null);
  const [dailyUnansweredCount, setDailyUnansweredCount] = useState(() =>
    getDailyUnansweredCount(localStorage.getItem("username") || "Player")
  );

  const closeCompactSidebars = () => {
    setIsLeftSidebarOpen(false);
    setIsRightSidebarOpen(false);
  };

  const openLeftSidebar = () => {
    setIsLeftSidebarOpen(true);
    setIsRightSidebarOpen(false);
  };

  const openRightSidebar = () => {
    setIsRightSidebarOpen(true);
    setIsLeftSidebarOpen(false);
  };

  const handleHelpTourStart = () => {
    if (!isCompactMobile) {
      sidebarStateBeforeHelpRef.current = null;
      return;
    }

    sidebarStateBeforeHelpRef.current = {
      left: isLeftSidebarOpen,
      right: isRightSidebarOpen,
    };
  };

  const handleHelpTourEnd = () => {
    if (!isCompactMobile) {
      sidebarStateBeforeHelpRef.current = null;
      return;
    }

    const previous = sidebarStateBeforeHelpRef.current;
    if (!previous) {
      closeCompactSidebars();
      return;
    }

    if (previous.left) {
      openLeftSidebar();
    } else if (previous.right) {
      openRightSidebar();
    } else {
      closeCompactSidebars();
    }

    sidebarStateBeforeHelpRef.current = null;
  };

  const help = useHelpTour({
    showTeacherCourses: canAccessTeacherCourses,
    isCompactMobile,
    openLeftSidebar,
    openRightSidebar,
    closeCompactSidebars,
    onTourStart: handleHelpTourStart,
    onTourEnd: handleHelpTourEnd,
  });

  const search = useSearch(navigate, {
    canAccessTeacherCourses,
    onOpenDailyQuestion: () => {
      closeCompactSidebars();
      setIsDailyQuestionOpen(true);
    },
    onOpenHelpTour: () => help.start(),
    onOpenNotifications: () => {
      if (isCompactMobile) {
        openRightSidebar();
      }
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("notifications:open-panel"));
      }
    },
    onOpenNotificationSettings: () => {
      if (isCompactMobile) {
        openRightSidebar();
      }
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("notifications:open-settings"));
      }
    },
    onOpenChangePicture: () => {
      if (isCompactMobile) {
        openLeftSidebar();
      }
      setAvatarEditorRequest((prev) => prev + 1);
    },
    onOpenLogout: () => {
      if (isCompactMobile) {
        openRightSidebar();
      }
      setIsLogoutConfirmOpen(true);
    },
    onOpenChatBot: () => {
      if (isCompactMobile) {
        openRightSidebar();
      }
    },
    onClearChatBot: () => {
      if (isCompactMobile) {
        openRightSidebar();
      }
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("floating-chatbot:clear"));
      }
    },
  });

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

  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    const mediaQuery = window.matchMedia(`(max-width: ${MOBILE_SIDEBAR_BREAKPOINT}px)`);
    let wasCompact = mediaQuery.matches;

    const applyCompactMode = (matches) => {
      setIsCompactMobile(matches);
      if (!matches) {
        setIsLeftSidebarOpen(false);
        setIsRightSidebarOpen(false);
        if (wasCompact) {
          window.requestAnimationFrame(() => {
            window.scrollTo({ top: 0, left: 0, behavior: "auto" });
          });
        }
      }
      wasCompact = matches;
    };

    applyCompactMode(mediaQuery.matches);

    const handleChange = (event) => applyCompactMode(event.matches);
    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", handleChange);
      return () => mediaQuery.removeEventListener("change", handleChange);
    }

    mediaQuery.addListener(handleChange);
    return () => mediaQuery.removeListener(handleChange);
  }, []);

  useEffect(() => {
    if (!isCompactMobile) return undefined;

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        closeCompactSidebars();
      }
    };

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [isCompactMobile]);

  useEffect(() => {
    if (!isCompactMobile || (!isLeftSidebarOpen && !isRightSidebarOpen)) {
      return undefined;
    }

    const handleOutsidePointer = (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;

      // While help tour is open on compact layouts, allow tooltip controls
      // to receive touch/click without collapsing sidebars first.
      if (target.closest(".help-tooltip")) {
        return;
      }

      if (
        leftSidebarRef.current?.contains(target) ||
        rightSidebarRef.current?.contains(target) ||
        mobileTogglesRef.current?.contains(target)
      ) {
        return;
      }
      closeCompactSidebars();
    };

    document.addEventListener("mousedown", handleOutsidePointer);
    document.addEventListener("touchstart", handleOutsidePointer, { passive: true });
    return () => {
      document.removeEventListener("mousedown", handleOutsidePointer);
      document.removeEventListener("touchstart", handleOutsidePointer);
    };
  }, [isCompactMobile, isLeftSidebarOpen, isRightSidebarOpen]);

  useEffect(() => {
    if (!isCompactMobile) return;
    if (isDailyQuestionOpen || isForumCreationOpen || isLogoutConfirmOpen) {
      closeCompactSidebars();
    }
  }, [isCompactMobile, isDailyQuestionOpen, isForumCreationOpen, isLogoutConfirmOpen]);

  useEffect(() => {
    const refreshDailyCount = () => {
      setDailyUnansweredCount(getDailyUnansweredCount(username));
    };

    refreshDailyCount();

    const onDailyQuestionUpdate = () => refreshDailyCount();
    const onStorage = (event) => {
      const key = event?.key || "";
      if (!key || key.includes(`_${username}`)) {
        refreshDailyCount();
      }
    };
    const onFocus = () => refreshDailyCount();
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        refreshDailyCount();
      }
    };

    window.addEventListener("dailyQuestionAnswered", onDailyQuestionUpdate);
    window.addEventListener("dailyQuestionClosed", onDailyQuestionUpdate);
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.removeEventListener("dailyQuestionAnswered", onDailyQuestionUpdate);
      window.removeEventListener("dailyQuestionClosed", onDailyQuestionUpdate);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [username]);

  const handleLogout = () => {
    setIsLogoutConfirmOpen(true);
  };

  const confirmLogout = () => {
    setIsLogoutConfirmOpen(false);
    localStorage.removeItem("token");
    navigate("/login");
  };

  const handleBeginJourney = () => {
    journey.beginJourney();
    navigate("/learning?goto=last", { replace: true });
  };

  return (
    <div
      className={`home-container home-dashboard ${help.active ? "help-active" : ""} ${
        isCompactMobile ? "is-compact-mobile" : ""
      } ${isLeftSidebarOpen ? "left-sidebar-open" : ""} ${isRightSidebarOpen ? "right-sidebar-open" : ""}`}
      data-root="home"
    >
      <div className="home-galaxy-layer home-galaxy-nebula" />
      <div className="home-galaxy-layer home-starfield home-starfield-far" />
      <div className="home-galaxy-layer home-starfield home-starfield-near" />
      <div className="home-galaxy-layer home-starfield home-starfield-spark" />
      <div className="home-galaxy-layer home-aurora-wave" />
      <div className="home-galaxy-layer home-shooting-stars" />

      {isCompactMobile ? (
        <div className="home-mobile-sidebars-toggle" aria-label="Sidebar toggles" ref={mobileTogglesRef}>
          {!isLeftSidebarOpen ? (
            <button
              type="button"
              className="home-mobile-sidebars-toggle-btn home-mobile-sidebars-toggle-btn--left"
              onClick={openLeftSidebar}
            >
              Leaderboard
            </button>
          ) : null}
          {!isRightSidebarOpen ? (
            <button
              type="button"
              className="home-mobile-sidebars-toggle-btn home-mobile-sidebars-toggle-btn--right"
              onClick={openRightSidebar}
            >
              Actions
            </button>
          ) : null}
        </div>
      ) : null}

      <main className="home-main-grid">
        <aside className={`home-left-sidebar ${isLeftSidebarOpen ? "is-open" : ""}`} ref={leftSidebarRef}>
          <div className="home-sidebar-panel">
            {isCompactMobile ? (
              <button
                type="button"
                className="home-mobile-sidebar-close"
                aria-label="Close leaderboard panel"
                onClick={closeCompactSidebars}
              >
                ×
              </button>
            ) : null}
            <UserRankDisplay
              score={userScore}
              loading={scoreLoading}
              username={username}
              openAvatarEditorRequest={avatarEditorRequest}
            />
            <div
              className="home-left-coming-soon"
              aria-label="Coming soon: community question creation"
            >
              <span className="home-left-coming-soon-kicker">Update</span>
              <span className="home-left-coming-soon-title">Coming Soon</span>
              <p className="home-left-coming-soon-desc">
                We&apos;re planning a <strong>question creation</strong> space where you can propose and
                craft items for our bank—so learners help grow the library with us.
              </p>
            </div>
            <LeaderboardTable currentUsername={username} loading={scoreLoading} />
          </div>
        </aside>

        <section className="home-center-stage">
          <HomeCenterSearch
            onSearch={search.smartSearch}
            onPickSuggestion={search.executeSuggestion}
            getSuggestions={search.getSuggestions}
            isSearching={search.isSearching}
          />

          {journey.showModal && !isStreakPopupOpen && !isDailyQuestionOpen && (
            <JourneyModal onSkip={journey.skipJourney} onStart={handleBeginJourney} />
          )}

          <CardGrid
            disabled={help.active}
            onFlash={() => navigate("/flashcard")}
            onEducation={() => navigate("/education")}
            onController={() => navigate("/controller")}
          />

          {journey.showKey ? <JourneyKey onStart={handleBeginJourney} /> : null}
        </section>

        <aside className={`home-right-sidebar ${isRightSidebarOpen ? "is-open" : ""}`} ref={rightSidebarRef}>
          <div className="home-sidebar-panel">
            {isCompactMobile ? (
              <button
                type="button"
                className="home-mobile-sidebar-close"
                aria-label="Close actions panel"
                onClick={closeCompactSidebars}
              >
                ×
              </button>
            ) : null}
            <div className="home-header-right-controls">
              <div className="home-header-action-group">
                <div className="home-header-actions">
                  <button className="bottom-icon bottom-icon-logout home-header-logout" onClick={handleLogout}>
                    <img src={logoutIcon} alt="Logout" className="bottom-icon-img" />
                    <span className="hover-text">Logout</span>
                  </button>
                  <SearchMenu {...search} />
                  <FeedbackButton onClick={() => navigate("/feedback")} />
                  <HelpButton onClick={help.start} />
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
                  />
                </div>
              </div>
            </div>
            <div className="home-sidebar-scroll">
              <div className="home-sidebar-section home-quick-actions-section">
                <div className="home-sidebar-section-title">Quick Actions</div>

                <div className="home-quick-actions-grid">
                  <button
                    className="home-side-action home-side-action--tile daily-question-action"
                    onClick={() => setIsDailyQuestionOpen(true)}
                    aria-label="Daily Question"
                  >
                    {dailyUnansweredCount > 0 ? (
                      <span
                        className="home-daily-question-badge"
                        aria-label={`${dailyUnansweredCount} unanswered daily questions`}
                      >
                        {dailyUnansweredCount > 99 ? "99+" : dailyUnansweredCount}
                      </span>
                    ) : null}
                    <span className="home-tile-media">
                      <img src={dailyQuestionIcon} alt="" className="home-tile-glyph" aria-hidden="true" />
                    </span>
                    <span className="home-tile-title">Daily Question</span>
                  </button>

                  <button
                    className="home-side-action home-side-action--tile content-action"
                    onClick={() => navigate("/content-creation")}
                    aria-label="Content Creation"
                  >
                    <span className="home-tile-media">
                      <img src={contentIcon} alt="" className="home-tile-glyph" aria-hidden="true" />
                    </span>
                    <span className="home-tile-title">Content Creation</span>
                  </button>

                  <button
                    className="home-side-action home-side-action--tile courses-action communication-action"
                    onClick={() => navigate("/courses")}
                    aria-label="Courses"
                  >
                    <span className="home-tile-media">
                      <img src={coursesIcon} alt="" className="home-tile-glyph" aria-hidden="true" />
                    </span>
                    <span className="home-tile-title">Courses</span>
                  </button>

                  {canAccessTeacherCourses ? (
                    <button
                      className="home-side-action home-side-action--tile teacher-courses-action"
                      onClick={() => navigate("/teacher-courses")}
                      aria-label="Teacher Courses"
                    >
                      <span className="home-tile-media">
                        <img src={teacherCoursesIcon} alt="" className="home-tile-glyph" aria-hidden="true" />
                      </span>
                      <span className="home-tile-title">Teacher Courses</span>
                    </button>
                  ) : null}
                </div>
              </div>

              <div className="home-forum-section home-sidebar-section">
                <div className="home-sidebar-section-title">Community</div>

                <div className="home-community-grid">
                  <button
                    className="home-side-action home-side-action--tile forum-create-action"
                    onClick={() => setIsForumCreationOpen(true)}
                    aria-label="Create Discussion"
                  >
                    <span className="home-tile-media">
                      <img src={createDiscussionIcon} alt="" className="home-tile-glyph" aria-hidden="true" />
                    </span>
                    <span className="home-tile-title">Create Discussion</span>
                  </button>

                  <button
                    className="home-side-action home-side-action--tile forum-manage-action"
                    onClick={() => navigate("/forum?view=mine")}
                    aria-label="My Discussions"
                  >
                    <span className="home-tile-media">
                      <img src={myDiscussionsIcon} alt="" className="home-tile-glyph" aria-hidden="true" />
                    </span>
                    <span className="home-tile-title">My Discussions</span>
                  </button>

                  <button
                    className="home-side-action home-side-action--tile home-community-wide forum-browse-action"
                    onClick={() => navigate("/forum")}
                    aria-label="Browse Forums"
                  >
                    <span className="home-tile-media">
                      <img src={browseDiscussionsIcon} alt="" className="home-tile-glyph" aria-hidden="true" />
                    </span>
                    <span className="home-tile-title">Browse Forums</span>
                  </button>
                </div>
              </div>
            </div>
            <div className="home-chatbot-dock-shell" aria-label="Floating bot dock">
              <FloatingChatBot mode="home-sidebar" />
            </div>

          </div>
        </aside>
      </main>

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

      <ForumCreation
        isOpen={isForumCreationOpen}
        onClose={() => setIsForumCreationOpen(false)}
        onForumCreated={() => {
          setIsForumCreationOpen(false);
          navigate("/forum?view=mine");
        }}
      />

      <LogoutConfirmModal
        isOpen={isLogoutConfirmOpen}
        onCancel={() => setIsLogoutConfirmOpen(false)}
        onConfirm={confirmLogout}
      />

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

