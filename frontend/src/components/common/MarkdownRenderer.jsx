// frontend/src/components/common/MarkdownRenderer.jsx
import React from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import rehypeRaw from "rehype-raw";
import "katex/dist/katex.min.css";

const ImageContainer = ({ src, alt }) => {
  return (
    <div className="image-container">
      <img src={src} alt={alt} />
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