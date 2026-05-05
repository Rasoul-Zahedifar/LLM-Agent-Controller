// Renders HTML and runs MathJax on the container after updates (inline \( \), display \[ \]).
import React, { useLayoutEffect, useRef } from "react";
import { typesetMathInElement } from "../../utils/mathJaxDom";

export default function MathHtml({ html, className = "", tag: Tag = "div" }) {
  const ref = useRef(null);
  const htmlStr = html != null ? String(html) : "";

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !htmlStr.trim()) return undefined;
    let cancelled = false;
    typesetMathInElement(el).then(() => {
      if (cancelled) return;
    });
    return () => {
      cancelled = true;
    };
  }, [htmlStr]);

  if (!htmlStr.trim()) return null;

  return <Tag ref={ref} className={className} dangerouslySetInnerHTML={{ __html: htmlStr }} />;
}
