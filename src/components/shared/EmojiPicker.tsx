import React from 'react';
import { Emoji } from './AppleEmoji';

const EMOJIS = [
  '👍', '❤️', '😂', '🎉', '🔥', '🙌', '✅', '🚀',
  '😊', '😍', '🤔', '👏', '💯', '✨', '💜', '☕',
  '😅', '🥹', '😎', '🥳', '😭', '🙏', '👌', '🤝',
  '😉', '🤣', '😁', '😢', '😡', '🤯', '😴', '🫡',
  '📁', '📎', '🗓️', '💡', '🎯', '⚡', '👋', '💪',
  '🙂', '😇', '🤩', '😘', '🥰', '😮', '🤗', '👀',
];

interface EmojiPickerProps {
  onSelect: (emoji: string) => void;
  className?: string;
}

export const EmojiPicker: React.FC<EmojiPickerProps> = ({ onSelect, className = '' }) => (
  <div
    className={`p-2.5 rounded-[18px] bg-[var(--cf-surface)] border border-[var(--cf-border)] shadow-[var(--cf-shadow-soft)] grid grid-cols-8 gap-1 ${className}`}
    role="dialog"
    aria-label="Emoji picker"
  >
    {EMOJIS.map((emoji) => (
      <button
        key={emoji}
        type="button"
        onClick={() => onSelect(emoji)}
        className="w-8 h-8 rounded-[10px] hover:bg-[var(--cf-lavender)] flex items-center justify-center text-lg transition-transform active:scale-90"
        aria-label={`Insert emoji ${emoji}`}
      >
        <Emoji char={emoji} className="!h-[1.35em] !w-[1.35em]" />
      </button>
    ))}
  </div>
);
