// frontend/src/components/layout/Home/hooks/useJourney.js

import { useEffect, useState } from "react";
import { STORAGE_KEYS } from "../../../../constants/storage.constants";
import fetchInstance from "../../../../api/fetchInstance";

const useJourney = () => {
  const [showKey, setShowKey] = useState(false);
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem(STORAGE_KEYS.TOKEN);

    if (!token) {
      setShowKey(false);
      setShowModal(false);
      return;
    }

    setShowKey(true);

    const checkJourney = async () => {
      try {
        // Ask backend if we should show journey popup for this user today
        const response = await fetchInstance("/api/journey/check", "POST");
        if (response.show) {
          setShowModal(true);
        }
      } catch (error) {
        console.error("Failed to check journey popup:", error);
      }
    };

    checkJourney();
  }, []);

  return {
    showKey,
    showModal,
    beginJourney: () => setShowModal(false),
    skipJourney: () => setShowModal(false),
  };
};

export default useJourney;
