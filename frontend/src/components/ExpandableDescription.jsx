import { useState, useEffect, useRef } from 'react';
import './ExpandableDescription.css';

/**
 * Reusable expandable description block with 3-line CSS clamp and automatic
 * overflow detection so "Read more" appears only when text exceeds max lines.
 */
export default function ExpandableDescription({
  text,
  resetKey,
  className = '',
  wrapperClassName = '',
  buttonClassName = '',
  lines = 3,
}) {
  const [expanded, setExpanded] = useState(false);
  const [isOverflowing, setIsOverflowing] = useState(false);
  const [lastResetKey, setLastResetKey] = useState(resetKey);
  const textRef = useRef(null);

  if (resetKey !== lastResetKey) {
    setLastResetKey(resetKey);
    if (expanded) setExpanded(false);
  }

  useEffect(() => {
    const measure = () => {
      const el = textRef.current;
      if (!el || expanded) return;
      setIsOverflowing(el.scrollHeight > el.clientHeight + 2);
    };
    const rafId = requestAnimationFrame(measure);
    window.addEventListener('resize', measure);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', measure);
    };
  }, [text, resetKey, expanded]);

  if (!text) return null;

  return (
    <div className={`expandable-desc-wrap ${wrapperClassName}`.trim()}>
      <p
        ref={textRef}
        className={`${className} ${!expanded ? 'expandable-desc--clamped' : ''}`.trim()}
        style={!expanded ? { '--desc-lines': lines } : undefined}
      >
        {text}
      </p>
      {(isOverflowing || expanded) && (
        <button
          type="button"
          className={`expandable-desc-btn ${buttonClassName}`.trim()}
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
        >
          {expanded ? 'Read less' : 'Read more'}
        </button>
      )}
    </div>
  );
}
