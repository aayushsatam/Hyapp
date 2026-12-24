import React, { useState } from 'react';

/**
 * iPhone-style (Apple) emoji. Windows/Android render their own emoji fonts, so emoji are
 * drawn as images instead. If an image can't load (offline, unknown glyph) the native
 * character is shown, so nothing is ever lost.
 */
const CDN = 'https://cdn.jsdelivr.net/npm/emoji-datasource-apple@15.1.2/img/apple/64/';

const EMOJI_RE = /\p{Extended_Pictographic}|\p{Regional_Indicator}|^[0-9#*]\uFE0F?\u20E3/u;
const segmenter =
  typeof Intl !== 'undefined' && 'Segmenter' in Intl
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null;

const codeOf = (ch: string, keepVS: boolean) =>
  Array.from(ch)
    .map((c) => c.codePointAt(0)!)
    .filter((cp) => keepVS || cp !== 0xfe0f)
    .map((cp) => cp.toString(16))
    .join('-');

export const Emoji: React.FC<{ char: string; className?: string }> = ({ char, className = '' }) => {
  const [stage, setStage] = useState<0 | 1 | 2>(0); // 0: with VS16, 1: without, 2: native
  if (stage === 2) return <span className={className}>{char}</span>;
  return (
    <img
      src={`${CDN}${codeOf(char, stage === 0)}.png`}
      alt={char}
      draggable={false}
      loading="lazy"
      decoding="async"
      onError={() => setStage((s) => (s === 0 ? 1 : 2))}
      className={`cf-emoji ${className}`}
    />
  );
};

/** Renders text with every emoji swapped for its Apple image. */
export const EmojiText: React.FC<{ text: string }> = React.memo(({ text }) => {
  if (!segmenter || !EMOJI_RE.test(text)) return <>{text}</>;
  const out: React.ReactNode[] = [];
  let buf = '';
  let i = 0;
  for (const { segment } of segmenter.segment(text)) {
    if (EMOJI_RE.test(segment)) {
      if (buf) out.push(buf);
      buf = '';
      out.push(<Emoji key={i++} char={segment} />);
    } else buf += segment;
  }
  if (buf) out.push(buf);
  return <>{out}</>;
});
EmojiText.displayName = 'EmojiText';
