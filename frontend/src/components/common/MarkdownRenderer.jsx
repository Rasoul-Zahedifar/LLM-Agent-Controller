// frontend/src/components/common/MarkdownRenderer.jsx
import React from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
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

export const MarkdownRenderer = ({ content }) => {
    const text = content ?? '';
    if (!text.trim()) return null;

    // Split by newlines - each \n creates a segment, so multiple \n = empty segments = multiple <br>
    const segments = text.split('\n');

    return (
        <>
            {segments.map((segment, i) => (
                <React.Fragment key={i}>
                    {i > 0 && <br />}
                    <Markdown
                        remarkPlugins={[remarkGfm, remarkMath]}
                        rehypePlugins={[rehypeRaw, rehypeKatex]}
                        components={{ img: ImageContainer }}
                    >
                        {segment}
                    </Markdown>
                </React.Fragment>
            ))}
        </>
    );
};