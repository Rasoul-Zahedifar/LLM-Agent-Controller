// Renders HTML and runs MathJax on the container (inline \( \), display \[ \]).
// innerHTML is applied in useLayoutEffect only so parent re-renders do not wipe MathJax output.
import React, { useLayoutEffect, useRef } from "react";
import {
  elementNeedsTypeset,
  typesetMathInElement,
} from "../../utils/mathJaxDom";

export default function MathHtml({
  html,
  className = "",
  tag: Tag = "div",
  typesetDeps = [],
}) {
  const ref = useRef(null);
  const htmlStr = html != null ? String(html) : "";

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;

    if (!htmlStr.trim()) {
      el.innerHTML = "";
      return undefined;
    }

    // Paint immediately so question/answer text is visible before MathJax loads.
    el.innerHTML = htmlStr;

    let cancelled = false;
    let observer = null;

    const runTypeset = () => {
      if (cancelled || !el.isConnected) return;
      void typesetMathInElement(el, { resetHtml: htmlStr });
    };

    runTypeset();

    if (typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            if (elementNeedsTypeset(el)) runTypeset();
          }
        },
        { threshold: 0.01, rootMargin: "48px" },
      );
      observer.observe(el);
    }

    return () => {
      cancelled = true;
      observer?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [htmlStr, ...typesetDeps]);

  if (!htmlStr.trim()) return null;

  return <Tag ref={ref} className={className} />;
}
