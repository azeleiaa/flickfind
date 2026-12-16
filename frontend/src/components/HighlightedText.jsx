import { useMemo } from "react";
import { buildHighlightSegments } from "../lib/text";

export default function HighlightedText({ text, query }) {
  const segments = useMemo(() => buildHighlightSegments(text, query), [text, query]);

  return segments.map((segment, index) =>
    segment.highlight ? (
      <mark key={index} className="y2k-mark">
        {segment.text}
      </mark>
    ) : (
      <span key={index}>{segment.text}</span>
    )
  );
}
