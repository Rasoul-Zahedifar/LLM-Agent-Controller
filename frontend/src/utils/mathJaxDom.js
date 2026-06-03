/** Shared promise so MathJax startup is awaited once. */
let mathJaxReadyPromise = null;

/** Wait until MathJax (from index.html) is ready to typeset. */
export function waitForMathJax(timeoutMs = 20000) {
  if (mathJaxReadyPromise) return mathJaxReadyPromise;

  mathJaxReadyPromise = new Promise((resolve, reject) => {
    const start = Date.now();

    const finish = () => resolve();
    const fail = (err) => {
      mathJaxReadyPromise = null;
      reject(err ?? new Error("MathJax load timeout"));
    };

    const attach = (mj) => {
      if (mj.startup?.promise) {
        mj.startup.promise.then(finish).catch(fail);
      } else {
        finish();
      }
    };

    const check = () => {
      const mj = window.MathJax;
      if (mj?.typesetPromise) {
        attach(mj);
        return;
      }
      if (Date.now() - start > timeoutMs) {
        fail(new Error("MathJax load timeout"));
        return;
      }
      setTimeout(check, 50);
    };

    check();
  });

  return mathJaxReadyPromise;
}

let typesetChain = Promise.resolve();

function enqueueTypeset(task) {
  const run = typesetChain.then(task, task);
  typesetChain = run.catch(() => {});
  return run;
}

/** True when HTML still has TeX delimiters but no MathJax output nodes. */
export function elementNeedsTypeset(element) {
  if (!element?.isConnected) return false;
  const source = element.textContent || "";
  const html = element.innerHTML || "";
  const hasTex =
    /\\\(|\\\[/.test(html) ||
    /\$\$[\s\S]+?\$\$/.test(html) ||
    /(^|[^\$])\$[^\$\n]+\$/.test(source);
  if (!hasTex) return false;
  return !element.querySelector("mjx-container, mjx-math, .MathJax");
}

/**
 * Typeset math inside a DOM node.
 * @param {HTMLElement} element
 * @param {{ resetHtml?: string }} [options] - When set, replaces innerHTML before typesetting.
 */
export async function typesetMathInElement(element, options = {}) {
  if (!element) return;

  const { resetHtml } = options;

  return enqueueTypeset(async () => {
    if (!element.isConnected) return;

    // Always paint HTML first so content is visible even when MathJax is slow or blocked
    // (common on mobile networks); typesetting is best-effort on top.
    if (resetHtml != null) {
      element.innerHTML = resetHtml;
    }

    try {
      await waitForMathJax();
    } catch (e) {
      console.warn("MathJax not available:", e);
      return;
    }

    if (!element.isConnected) return;

    try {
      await window.MathJax.typesetPromise([element]);
    } catch (e) {
      console.error("MathJax typeset error:", e);
    }
  });
}

/** Typeset entire document (use sparingly). */
export async function typesetMathDocument() {
  return enqueueTypeset(async () => {
    try {
      await waitForMathJax();
      await window.MathJax.typesetPromise();
    } catch (e) {
      console.error("MathJax typeset error:", e);
    }
  });
}
