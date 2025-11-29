// frontend/src/components/layout/Home/Home.jsx

import React from "react";
import { useNavigate } from "react-router-dom";
import CardGrid from "./CardGrid";
import JourneyKey from "./JourneyKey";
import JourneyModal from "./JourneyModal";
import HelpTour from "./HelpTour";
import BottomBar from "./BottomBar/BottomBar";
import useJourney from "./hooks/useJourney";
import useSearch from "./hooks/useSearch";
import useHelpTour from "./hooks/useHelpTour";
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
      {/* Floating Guided Journey key (side button) */}
      {journey.showKey && <JourneyKey onStart={handleBeginJourney} />}
      
      {/* Guided Journey intro popup */}
      {journey.showModal && (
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