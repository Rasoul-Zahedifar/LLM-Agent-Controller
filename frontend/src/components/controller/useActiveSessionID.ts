import { useCallback } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ROUTES } from "../../constants/constants";

type UseActiveSessionIDReturn = {
  activeSessionID: string;
  setActiveSessionID: (id: string) => void;
};

export function useActiveSessionID(): UseActiveSessionIDReturn {
  const { activeSessionID } = useParams<{ activeSessionID: string }>();
  const navigate = useNavigate();

  const setActiveSessionID = useCallback((id: string) => {
      navigate(`${ROUTES.CONTROLLER}/${id}`, { replace: false });
    }, [navigate]);

  return {
    activeSessionID: activeSessionID ?? "",
    setActiveSessionID,
  };
}