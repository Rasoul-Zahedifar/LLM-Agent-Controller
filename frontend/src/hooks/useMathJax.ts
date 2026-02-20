// frontend/src/hooks/useMathJax.ts
import { useEffect } from "react";

export function useMathJax(deps: unknown[] = []) {
  useEffect(() => {
    const renderMath = async () => {
      if (
        typeof window !== "undefined" &&
        (window as any).MathJax?.typesetPromise
      ) {
        await new Promise(resolve => setTimeout(resolve, 10));
        try {
          await (window as any).MathJax.typesetPromise();
        } catch (err) {
          console.error("MathJax render error:", err);
        }
      }
    };

    renderMath();
  }, deps);
}
