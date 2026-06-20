// frontend/src/components/common/MarkdownRenderer.jsx
import React from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import remarkBreaks from "remark-breaks";
import rehypeKatex from "rehype-katex";
import rehypeRaw from "rehype-raw";
import "katex/dist/katex.min.css";

/** Rewrite legacy absolute plot URLs (e.g. http://localhost:8000/static/...) to same-origin paths. */
const normalizeMediaSrc = (src) => {
  if (!src || typeof src !== "string") return src;
  if (/^https?:\/\//i.test(src)) {
    const staticPath = src.match(/\/static\/user_images\/[^\s)"']+/);
    if (staticPath) return staticPath[0];
  }
  return src;
};

const ImageContainer = ({ src, alt }) => {
  const normalizedSrc = normalizeMediaSrc(src);
  return (
    <div className="image-container">
      <img src={normalizedSrc} alt={alt} />
    </div>
  );
};

const normalizeMathDelimiters = (text) => {
  // Convert \[ ... \] to $$ ... $$ (display math)
  text = text.replace(/\\\[([\s\S]*?)\\\]/g, '\n$$\n$1\n$$\n');
  // Convert \( ... \) to $ ... $ (inline math)
  text = text.replace(/\\\((.*?)\\\)/g, ' $$$1$$ ');
  return text;
};

export const MarkdownRenderer = ({ content }) => {
    const text = content ?? '';
    if (!text.trim()) return null;

    const processed = normalizeMathDelimiters(text);

    return (
        <Markdown
            remarkPlugins={[remarkGfm, remarkMath, remarkBreaks]}
            rehypePlugins={[rehypeRaw, rehypeKatex]}
            components={{ img: ImageContainer }}
        >
            {processed}
        </Markdown>
    );
};