// frontend/src/hooks/useMathJax.ts
import { useEffect } from "react";
import { typesetMathDocument } from "../utils/mathJaxDom";

export function useMathJax(deps: unknown[] = []) {
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      void typesetMathDocument();
    });
    return () => window.cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
