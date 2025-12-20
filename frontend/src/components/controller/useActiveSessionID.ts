import { useCallback, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ROUTES } from "../../constants/constants";

type UseActiveSessionIDReturn = {
  activeSessionID: string;
  setActiveSessionID: (id: string) => void;
};

export function useActiveSessionID(drawerMode: boolean = false): UseActiveSessionIDReturn {
  const params = useParams<{ activeSessionID: string }>();
  const navigate = useNavigate();
  const [localSessionID, setLocalSessionID] = useState<string>("");

  const setActiveSessionID = useCallback((id: string) => {
    if (drawerMode) {
      // In drawer mode, use local state instead of navigation
      setLocalSessionID(id);
    } else {
      // Normal mode, use navigation
      navigate(`${ROUTES.CONTROLLER}/${id}`, { replace: false });
    }
  }, [navigate, drawerMode]);

  // In drawer mode, completely ignore URL params
  const activeSessionID = drawerMode ? localSessionID : (params.activeSessionID ?? "");

  return {
    activeSessionID,
    setActiveSessionID,
  };
}
