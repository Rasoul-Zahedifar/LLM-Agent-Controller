// frontend/src/components/layout/Home/hooks/useJourney.js

import { useEffect, useState } from "react";
import { STORAGE_KEYS } from "../../../../constants/constants";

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

    const today = new Date().toISOString().slice(0, 10);
    const stored = JSON.parse(localStorage.getItem("journeyPopupMeta") || "{}");

    let meta = { date: today, count: stored.date === today ? stored.count : 0 };

    if (meta.count < 3) {
      setShowModal(true);
      meta.count += 1;
      localStorage.setItem("journeyPopupMeta", JSON.stringify(meta));
    }
  }, []);

  return {
    showKey,
    showModal,
    beginJourney: () => setShowModal(false),
    skipJourney: () => setShowModal(false),
  };
};

export default useJourney;
