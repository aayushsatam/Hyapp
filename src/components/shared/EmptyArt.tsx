import React, { useId } from 'react';

interface EmptyArtProps {
  size?: number;
  className?: string;
}

/** Clean layered chat-bubble illustration in the brand teal. */
export const EmptyArt: React.FC<EmptyArtProps> = ({ size = 160, className = '' }) => {
  const id = useId().replace(/:/g, '');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 160 160"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}a`} x1="20" y1="20" x2="120" y2="120" gradientUnits="userSpaceOnUse">
          <stop stopColor="#18C8E0" />
          <stop offset="1" stopColor="#067A8F" />
        </linearGradient>
        <linearGradient id={`${id}b`} x1="60" y1="60" x2="150" y2="150" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#D6F6FB" />
        </linearGradient>
        <filter id={`${id}s`} x="-20%" y="-20%" width="140%" height="150%">
          <feDropShadow dx="0" dy="10" stdDeviation="9" floodColor="#067A8F" floodOpacity="0.28" />
        </filter>
      </defs>

      {/* soft ground ring */}
      <ellipse cx="80" cy="140" rx="46" ry="7" fill="#067A8F" opacity="0.12" />

      {/* back bubble */}
      <g filter={`url(#${id}s)`}>
        <path
          d="M30 34c0-8.3 6.7-15 15-15h58c8.3 0 15 6.7 15 15v36c0 8.3-6.7 15-15 15H62l-17 14V85c-8.3 0-15-6.7-15-15V34Z"
          fill={`url(#${id}a)`}
        />
      </g>
      <circle cx="56" cy="52" r="5" fill="#fff" opacity="0.95" />
      <circle cx="74" cy="52" r="5" fill="#fff" opacity="0.8" />
      <circle cx="92" cy="52" r="5" fill="#fff" opacity="0.6" />

      {/* front bubble */}
      <g filter={`url(#${id}s)`}>
        <path
          d="M58 82c0-8.3 6.7-15 15-15h46c8.3 0 15 6.7 15 15v28c0 8.3-6.7 15-15 15h-6v13l-14-13H73c-8.3 0-15-6.7-15-15V82Z"
          fill={`url(#${id}b)`}
        />
      </g>
      <rect x="74" y="86" width="48" height="6" rx="3" fill="#0BA9C4" opacity="0.85" />
      <rect x="74" y="99" width="32" height="6" rx="3" fill="#0BA9C4" opacity="0.4" />

      {/* sparkles */}
      <path d="M134 30l2.4 6.6 6.6 2.4-6.6 2.4-2.4 6.6-2.4-6.6-6.6-2.4 6.6-2.4 2.4-6.6Z" fill="#3DDBF0" />
      <circle cx="22" cy="100" r="3.5" fill="#3DDBF0" opacity="0.7" />
      <circle cx="140" cy="84" r="2.5" fill="#0BA9C4" opacity="0.6" />
    </svg>
  );
};
