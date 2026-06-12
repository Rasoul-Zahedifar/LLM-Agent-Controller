// frontend/src/components/controller/useActiveSessionID.ts
import { useCallback } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ROUTES } from "../../constants/routes.constants";

type UseActiveSessionIDReturn = {
  activeSessionID: string;
  setActiveSessionID: (id: string) => void;
};

type UseActiveSessionIDOptions = {
  drawerMode?: boolean;
  drawerActiveSessionID?: string;
  setDrawerActiveSessionID?: (id: string) => void;
};

export function useActiveSessionID(options: UseActiveSessionIDOptions = {}): UseActiveSessionIDReturn {
  const { 
    drawerMode = false, 
    drawerActiveSessionID = "", 
    setDrawerActiveSessionID 
  } = options;
  
  const params = useParams<{ activeSessionID: string }>();
  const navigate = useNavigate();

  const setActiveSessionID = useCallback((id: string) => {
    if (drawerMode && setDrawerActiveSessionID) {
      // In drawer mode, use shared state from parent
      setDrawerActiveSessionID(id);
    } else if (!drawerMode) {
      // Normal mode, use navigation
      navigate(`${ROUTES.CONTROLLER}/${id}`, { replace: false });
    }
  }, [navigate, drawerMode, setDrawerActiveSessionID]);

  // In drawer mode, use shared state from parent; otherwise use URL params
  const activeSessionID = drawerMode ? drawerActiveSessionID : (params.activeSessionID ?? "");

  return {
    activeSessionID,
    setActiveSessionID,
  };
}
