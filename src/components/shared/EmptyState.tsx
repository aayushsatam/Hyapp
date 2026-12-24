import React from 'react';
import { LucideIcon } from 'lucide-react';
import { EmptyArt } from './EmptyArt';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  compact?: boolean;
  art?: boolean;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
  compact = false,
  art = false,
}) => (
  <div
    className={`flex flex-col items-center justify-center text-center ${
      compact ? 'px-4 py-8' : 'px-6 py-14'
    }`}
  >
    {art ? (
      <EmptyArt size={compact ? 112 : 168} className={compact ? 'mb-2' : 'mb-3'} />
    ) : (
      <div
        className={`${
          compact ? 'w-11 h-11 mb-3' : 'w-14 h-14 mb-4'
        } rounded-[18px] bg-[var(--cf-lavender)] text-[var(--cf-primary)] flex items-center justify-center`}
      >
        <Icon className={compact ? 'w-5 h-5' : 'w-6 h-6'} />
      </div>
    )}
    <h3
      className={`font-display font-semibold text-[var(--cf-text)] ${
        compact ? 'text-[15px]' : 'text-xl'
      }`}
    >
      {title}
    </h3>
    {description && (
      <p
        className={`text-[var(--cf-text-muted)] max-w-xs mt-1.5 ${
          compact ? 'text-[13px]' : 'text-[15px]'
        }`}
      >
        {description}
      </p>
    )}
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-5 px-5 py-2.5 rounded-[14px] bg-gradient-to-r from-[var(--cf-primary-deep)] to-[#18C8E0] text-white text-sm font-semibold transition-colors shadow-[var(--cf-shadow-btn)]"
      >
        {actionLabel}
      </button>
    )}
  </div>
);
