// frontend/src/components/layout/ContentCreation/TextBlockEditor.jsx

import React, { useRef } from 'react';
import './style/TextBlockEditor.css';

/**
 * Text block editor with formatting toolbar.
 * Uses Markdown syntax: **bold**, *italic*, $formula$, # heading
 */
const TextBlockEditor = ({ value, onChange, placeholder = 'Enter text content...' }) => {
  const textareaRef = useRef(null);

  const wrapSelection = (before, after, placeholderText = '') => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const scrollTop = textarea.scrollTop;
    const text = value || '';
    const selectedText = text.substring(start, end);

    let newText, newCursorStart, newCursorEnd;
    if (selectedText) {
      newText = text.substring(0, start) + before + selectedText + after + text.substring(end);
      newCursorStart = start + before.length;
      newCursorEnd = end + before.length;
    } else {
      const insertText = placeholderText || '';
      newText = text.substring(0, start) + before + insertText + after + text.substring(end);
      newCursorStart = start + before.length;
      newCursorEnd = newCursorStart + insertText.length;
    }

    onChange(newText);
    setTimeout(() => {
      requestAnimationFrame(() => {
        textarea.focus();
        textarea.setSelectionRange(newCursorStart, newCursorEnd);
        textarea.scrollTop = scrollTop;
      });
    }, 0);
  };

  const insertAtStart = (prefix) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const text = value || '';
    const cursorPos = textarea.selectionStart;
    const scrollTop = textarea.scrollTop;
    const newText = text.substring(0, cursorPos) + prefix + text.substring(cursorPos);
    onChange(newText);
    setTimeout(() => {
      requestAnimationFrame(() => {
        textarea.focus();
        textarea.setSelectionRange(cursorPos + prefix.length, cursorPos + prefix.length);
        textarea.scrollTop = scrollTop;
      });
    }, 0);
  };

  const formatAction = (type) => {
    switch (type) {
      case 'bold':
        wrapSelection('**', '**', 'bold text');
        break;
      case 'italic':
        wrapSelection('*', '*', 'italic text');
        break;
      case 'underline':
        wrapSelection('<u>', '</u>', 'underline');
        break;
      case 'formula-inline':
        wrapSelection('$', '$', 'x^2');
        break;
      case 'formula-block':
        wrapSelection('$$', '$$', '\\frac{a}{b}');
        break;
      case 'h1':
        wrapSelection('# ', '', 'Heading 1');
        break;
      case 'h2':
        wrapSelection('## ', '', 'Heading 2');
        break;
      case 'h3':
        wrapSelection('### ', '', 'Heading 3');
        break;
      case 'link':
        wrapSelection('[', '](url)', 'link text');
        break;
      case 'code':
        wrapSelection('`', '`', 'code');
        break;
      default:
        break;
    }
  };

  return (
    <div className="cc-text-block-editor">
      <div className="cc-text-editor-toolbar">
        <button type="button" onMouseDown={(e) => { e.preventDefault(); formatAction('bold'); }} onClick={(e) => e.preventDefault()} title="Bold (Ctrl+B)">
          <strong>B</strong>
        </button>
        <button type="button" onMouseDown={(e) => { e.preventDefault(); formatAction('italic'); }} onClick={(e) => e.preventDefault()} title="Italic (Ctrl+I)">
          <em>I</em>
        </button>
        <button type="button" onMouseDown={(e) => { e.preventDefault(); formatAction('underline'); }} onClick={(e) => e.preventDefault()} title="Underline">
          <u>U</u>
        </button>
        <span className="cc-toolbar-separator" />
        <button type="button" onMouseDown={(e) => { e.preventDefault(); formatAction('h1'); }} onClick={(e) => e.preventDefault()} title="Heading 1">
          H1
        </button>
        <button type="button" onMouseDown={(e) => { e.preventDefault(); formatAction('h2'); }} onClick={(e) => e.preventDefault()} title="Heading 2">
          H2
        </button>
        <button type="button" onMouseDown={(e) => { e.preventDefault(); formatAction('h3'); }} onClick={(e) => e.preventDefault()} title="Heading 3">
          H3
        </button>
        <span className="cc-toolbar-separator" />
        <button type="button" onMouseDown={(e) => { e.preventDefault(); formatAction('formula-inline'); }} onClick={(e) => e.preventDefault()} title="Inline formula (e.g. $x^2$)">
          ∑
        </button>
        <button type="button" onMouseDown={(e) => { e.preventDefault(); formatAction('formula-block'); }} onClick={(e) => e.preventDefault()} title="Block formula (e.g. $$\\frac{a}{b}$$)">
          ∑²
        </button>
        <span className="cc-toolbar-separator" />
        <button type="button" onMouseDown={(e) => { e.preventDefault(); formatAction('code'); }} onClick={(e) => e.preventDefault()} title="Code">
          {'</>'}
        </button>
        <button type="button" onMouseDown={(e) => { e.preventDefault(); formatAction('link'); }} onClick={(e) => e.preventDefault()} title="Link">
          🔗
        </button>
      </div>
      <textarea
        ref={textareaRef}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="cc-text-editor-textarea"
      />
    </div>
  );
};

export default TextBlockEditor;
