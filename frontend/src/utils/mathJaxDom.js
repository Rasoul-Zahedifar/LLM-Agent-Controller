/** Wait until MathJax (from index.html) is ready to typeset. */
export function waitForMathJax(timeoutMs = 15000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      if (window.MathJax?.typesetPromise) {
        resolve();
        return;
      }
      if (Date.now() - start > timeoutMs) {
        reject(new Error("MathJax load timeout"));
        return;
      }
      setTimeout(check, 40);
    };
    check();
  });
}

/**
 * Typeset math inside a DOM node after innerHTML updates.
 * Clears previous MathJax output on that node when supported.
 */
export async function typesetMathInElement(element) {
  if (!element) return;
  try {
    await waitForMathJax();
  } catch (e) {
    console.warn("MathJax not available:", e);
    return;
  }
  try {
    if (typeof window.MathJax.typesetClear === "function") {
      window.MathJax.typesetClear([element]);
    }
    await window.MathJax.typesetPromise([element]);
  } catch (e) {
    console.error("MathJax typeset error:", e);
  }
}

/** Typeset entire document (use sparingly). */
export async function typesetMathDocument() {
  try {
    await waitForMathJax();
    await window.MathJax.typesetPromise();
  } catch (e) {
    console.error("MathJax typeset error:", e);
  }
}
