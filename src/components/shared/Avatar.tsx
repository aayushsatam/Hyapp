import React, { useState } from 'react';
import type { AvatarStyle } from '../../types';

// Real 3D clay-render studio portraits generated in this workspace
const GENERATED_3D_AVATARS: Partial<Record<AvatarStyle, string>> = {
  alex: '/avatars/base/alex.jpg',
  jane: '/avatars/base/jane.jpg',
  michael: '/avatars/base/michael.jpg',
  emily: '/avatars/base/emily.jpg',
  priya: '/avatars/base/priya.jpg',
  sarah: '/avatars/base/sarah.jpg',
};

interface AvatarProps {
  name: string;
  style?: AvatarStyle;
  color?: string;
  src?: string;
  size?: number;
  rounded?: 'full' | 'xl' | '2xl' | '3xl';
  isOnline?: boolean;
  showStatus?: boolean;
  className?: string;
  hoverZoom?: boolean;
}

interface CharacterConfig {
  bg1: string;
  bg2: string;
  skinLight: string;
  skinDark: string;
  hair1: string;
  hair2: string;
  shirt1: string;
  shirt2: string;
  hairType: 'short' | 'long' | 'bun' | 'curly' | 'wavy' | 'fade' | 'headset';
  glasses?: boolean;
}

const CHARACTER_MAP: Partial<Record<AvatarStyle, CharacterConfig>> = {
  alex: { bg1: '#F4F0FF', bg2: '#DED3FF', skinLight: '#FAD3B3', skinDark: '#E3A782', hair1: '#533A2E', hair2: '#2B1B15', shirt1: '#8D6BF0', shirt2: '#5F3DC4', hairType: 'curly' },
  jane: { bg1: '#F6F0FF', bg2: '#E1D6FC', skinLight: '#F8CEB2', skinDark: '#DE9F80', hair1: '#42332F', hair2: '#221817', shirt1: '#724ED4', shirt2: '#48289C', hairType: 'long' },
  michael: { bg1: '#EDF3FF', bg2: '#CEDBFF', skinLight: '#F1C5A4', skinDark: '#D49873', hair1: '#473D38', hair2: '#211C19', shirt1: '#5D7DF5', shirt2: '#3350BA', hairType: 'short' },
  emily: { bg1: '#FFF0F6', bg2: '#F6D3E4', skinLight: '#FAD4B8', skinDark: '#E2A485', hair1: '#8C5638', hair2: '#542D19', shirt1: '#EA79AA', shirt2: '#BC447A', hairType: 'wavy' },
  priya: { bg1: '#F2ECFF', bg2: '#DDD1FF', skinLight: '#E8B28B', skinDark: '#C4845E', hair1: '#352825', hair2: '#1A1211', shirt1: '#8C69EC', shirt2: '#5C3AB8', hairType: 'long' },
  arjun: { bg1: '#E9FBF2', bg2: '#C2EED9', skinLight: '#DFAA81', skinDark: '#B87B52', hair1: '#312A26', hair2: '#151210', shirt1: '#46C78A', shirt2: '#238255', hairType: 'fade' },
  sarah: { bg1: '#F3EEFF', bg2: '#BDEFF7', skinLight: '#FCD6B9', skinDark: '#E2A784', hair1: '#945D36', hair2: '#59331B', shirt1: '#9977EC', shirt2: '#6441BE', hairType: 'bun' },
  david: { bg1: '#EAF3FF', bg2: '#C7DFFF', skinLight: '#F8CEB1', skinDark: '#D99E7B', hair1: '#3A363B', hair2: '#1B191C', shirt1: '#4C82F7', shirt2: '#2552BA', hairType: 'short', glasses: true },
  maya: { bg1: '#FFF7E5', bg2: '#FBE3B1', skinLight: '#EAB68E', skinDark: '#C4875D', hair1: '#3D2B26', hair2: '#1C1311', shirt1: '#F5AD3D', shirt2: '#C27410', hairType: 'wavy' },
  rohan: { bg1: '#F0ECFD', bg2: '#D7CEF9', skinLight: '#D99D74', skinDark: '#B1714C', hair1: '#332C2A', hair2: '#141110', shirt1: '#7552D4', shirt2: '#462898', hairType: 'short', glasses: true },
  lisa: { bg1: '#FFF0F6', bg2: '#F8CEE0', skinLight: '#FAD3B8', skinDark: '#DE9F82', hair1: '#353139', hair2: '#18161B', shirt1: '#F169A5', shirt2: '#BD3471', hairType: 'long' },
  omar: { bg1: '#E6FAF7', bg2: '#BCECE4', skinLight: '#E5AE85', skinDark: '#BD7E56', hair1: '#3A322C', hair2: '#181513', shirt1: '#2CC2B2', shirt2: '#0B7B71', hairType: 'headset' },
  nina: { bg1: '#F3EFFE', bg2: '#DBCEFC', skinLight: '#ECBA93', skinDark: '#C68A62', hair1: '#423029', hair2: '#1E1512', shirt1: '#956DF0', shirt2: '#5D39BA', hairType: 'bun' },
  kevin: { bg1: '#EDF0FF', bg2: '#CED6FF', skinLight: '#F6CCA9', skinDark: '#D89B75', hair1: '#754C31', hair2: '#402617', shirt1: '#6974EA', shirt2: '#3B45AE', hairType: 'curly' },
  ananya: { bg1: '#F7EFFF', bg2: '#E3CCFF', skinLight: '#E4AA80', skinDark: '#BC7C53', hair1: '#332624', hair2: '#16100F', shirt1: '#B061F5', shirt2: '#7522C4', hairType: 'long' },
  lucas: { bg1: '#E8F6FE', bg2: '#C1E5FA', skinLight: '#F3C5A2', skinDark: '#D2946C', hair1: '#52392B', hair2: '#291A13', shirt1: '#2DA6E8', shirt2: '#0369A1', hairType: 'fade' },
  sophia: { bg1: '#FFF0F3', bg2: '#FAD0D9', skinLight: '#FBD2B4', skinDark: '#DFA181', hair1: '#683E2B', hair2: '#371E14', shirt1: '#F4486A', shirt2: '#B81337', hairType: 'wavy' },
  vikram: { bg1: '#F0F3F8', bg2: '#D4DCE9', skinLight: '#DCA178', skinDark: '#B3734E', hair1: '#353137', hair2: '#17151A', shirt1: '#64748B', shirt2: '#334155', hairType: 'short', glasses: true },
};

const IllustratedPerson: React.FC<{ cfg: CharacterConfig; uid: string; size: number }> = ({
  cfg,
  uid,
  size,
}) => (
  <svg width={size} height={size} viewBox="0 0 80 80" fill="none" aria-hidden="true">
    <defs>
      <radialGradient id={`bg-${uid}`} cx="35%" cy="22%" r="85%">
        <stop offset="0%" stopColor={cfg.bg1} />
        <stop offset="100%" stopColor={cfg.bg2} />
      </radialGradient>
      <radialGradient id={`skin-${uid}`} cx="38%" cy="32%" r="72%">
        <stop offset="0%" stopColor={cfg.skinLight} />
        <stop offset="100%" stopColor={cfg.skinDark} />
      </radialGradient>
      <linearGradient id={`hair-${uid}`} x1="0" y1="0" x2="0.8" y2="1">
        <stop offset="0%" stopColor={cfg.hair1} />
        <stop offset="100%" stopColor={cfg.hair2} />
      </linearGradient>
      <linearGradient id={`shirt-${uid}`} x1="0.2" y1="0" x2="0.8" y2="1">
        <stop offset="0%" stopColor={cfg.shirt1} />
        <stop offset="100%" stopColor={cfg.shirt2} />
      </linearGradient>
    </defs>

    <rect width="80" height="80" fill={`url(#bg-${uid})`} />
    {/* Soft studio glow halo behind head */}
    <circle cx="40" cy="36" r="24" fill="#FFFFFF" opacity="0.32" />

    {/* Back hair */}
    {(cfg.hairType === 'long' || cfg.hairType === 'wavy') && (
      <path
        d="M18 42 C18 18, 62 18, 62 42 L64 63 C64 68, 54 70, 40 70 C26 70, 16 68, 16 63 Z"
        fill={`url(#hair-${uid})`}
      />
    )}
    {cfg.hairType === 'bun' && (
      <>
        <circle cx="40" cy="13" r="9.5" fill={`url(#hair-${uid})`} />
        <ellipse cx="37" cy="10" rx="4" ry="2.2" fill="#FFFFFF" opacity="0.16" />
      </>
    )}

    {/* Soft shaded shoulders/hoodie */}
    <path d="M11 82 C12 61, 23 54, 40 54 C57 54, 68 61, 69 82 Z" fill={`url(#shirt-${uid})`} />
    <path d="M26 55 Q40 66 54 55" fill="#000000" opacity="0.14" />
    <path d="M30 55 Q40 63 50 55" fill="#FFFFFF" opacity="0.28" />
    {/* Hoodie drawstrings */}
    <line x1="34" y1="61" x2="34" y2="71" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" opacity="0.55" />
    <line x1="46" y1="61" x2="46" y2="71" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" opacity="0.55" />

    {/* Neck + soft chin shadow */}
    <rect x="34" y="47" width="12" height="11" rx="5.5" fill={`url(#skin-${uid})`} />
    <ellipse cx="40" cy="51.5" rx="6" ry="2.6" fill="#000000" opacity="0.12" />

    {/* Ears */}
    <circle cx="22.8" cy="39" r="4.3" fill={cfg.skinDark} />
    <circle cx="57.2" cy="39" r="4.3" fill={cfg.skinDark} />

    {/* 3D soft rounded head */}
    <rect x="23" y="19" width="34" height="34" rx="16" fill={`url(#skin-${uid})`} />
    {/* Specular forehead highlight */}
    <ellipse cx="35" cy="26" rx="7" ry="3.5" fill="#FFFFFF" opacity="0.22" />

    {/* Front hair with sheen */}
    {cfg.hairType === 'curly' && (
      <>
        <path
          d="M21 33 C19 19, 28 11, 40 11 C52 11, 61 19, 59 33 C56 25, 48 24, 40 25 C31 26, 24 25, 21 33 Z"
          fill={`url(#hair-${uid})`}
        />
        <circle cx="31" cy="18" r="4.5" fill={`url(#hair-${uid})`} />
        <circle cx="40" cy="15" r="5" fill={`url(#hair-${uid})`} />
        <circle cx="49" cy="18" r="4.5" fill={`url(#hair-${uid})`} />
      </>
    )}
    {(cfg.hairType === 'short' || cfg.hairType === 'fade' || cfg.hairType === 'headset') && (
      <path
        d="M22 32 C22 18, 30 13, 41 13 C53 13, 58 19, 58 32 C55 24, 47 21, 39 21 C31 21, 25 25, 22 32 Z"
        fill={`url(#hair-${uid})`}
      />
    )}
    {(cfg.hairType === 'long' || cfg.hairType === 'wavy' || cfg.hairType === 'bun') && (
      <path
        d="M22 34 C23 18, 32 14, 40 14 C48 14, 57 18, 58 34 C54 25, 47 23, 40 23 C33 23, 26 25, 22 34 Z"
        fill={`url(#hair-${uid})`}
      />
    )}
    <path d="M29 19 Q40 14 50 20" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" opacity="0.18" />

    {/* Eyebrows */}
    <path d="M29.5 32.5 Q33.5 30.8 36.8 32.3" stroke={cfg.hair2} strokeWidth="1.7" strokeLinecap="round" opacity="0.82" />
    <path d="M43.2 32.3 Q46.5 30.8 50.5 32.5" stroke={cfg.hair2} strokeWidth="1.7" strokeLinecap="round" opacity="0.82" />

    {/* Glossy expressive eyes */}
    <ellipse cx="33.5" cy="38.2" rx="3.1" ry="3.4" fill="#FFFFFF" />
    <ellipse cx="46.5" cy="38.2" rx="3.1" ry="3.4" fill="#FFFFFF" />
    <circle cx="33.7" cy="38.4" r="2.2" fill="#0B2A32" />
    <circle cx="46.7" cy="38.4" r="2.2" fill="#0B2A32" />
    <circle cx="34.5" cy="37.4" r="0.85" fill="#FFFFFF" />
    <circle cx="47.5" cy="37.4" r="0.85" fill="#FFFFFF" />

    {/* Subtle nose highlight */}
    <ellipse cx="40" cy="41.6" rx="1.8" ry="1.3" fill={cfg.skinDark} opacity="0.45" />

    {/* Warm blush */}
    <ellipse cx="28.8" cy="43.2" rx="3.4" ry="1.8" fill="#F07B93" opacity="0.32" />
    <ellipse cx="51.2" cy="43.2" rx="3.4" ry="1.8" fill="#F07B93" opacity="0.32" />

    {/* Warm smile */}
    <path d="M35.2 45.2 Q40 49.4 44.8 45.2" stroke="#6E3B30" strokeWidth="2" strokeLinecap="round" fill="none" />

    {cfg.glasses && (
      <g stroke="#12303A" strokeWidth="1.8" fill="rgba(255,255,255,0.2)">
        <rect x="28" y="34" width="11" height="8.5" rx="3.2" />
        <rect x="41" y="34" width="11" height="8.5" rx="3.2" />
        <line x1="39" y1="38.2" x2="41" y2="38.2" />
      </g>
    )}

    {cfg.hairType === 'headset' && (
      <g>
        <path d="M20 37 C20 18, 60 18, 60 37" stroke="#12303A" strokeWidth="3" fill="none" />
        <rect x="17" y="34" width="6" height="10.5" rx="3" fill="#12303A" />
        <rect x="57" y="34" width="6" height="10.5" rx="3" fill="#12303A" />
        <path d="M59 44 Q55 50 45 48" stroke="#12303A" strokeWidth="2" fill="none" strokeLinecap="round" />
      </g>
    )}
  </svg>
);

const MiniTile: React.FC<{ style: AvatarStyle; size: number; uid: string }> = ({
  style,
  size,
  uid,
}) => {
  const realUrl = GENERATED_3D_AVATARS[style];
  if (realUrl) {
    return (
      <img
        src={realUrl}
        alt=""
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover"
      />
    );
  }
  return <IllustratedPerson cfg={CHARACTER_MAP[style] ?? CHARACTER_MAP.alex!} uid={uid} size={size} />;
};

const GroupMosaicAvatar: React.FC<{ style: AvatarStyle; size: number; uid: string }> = ({
  style,
  size,
  uid,
}) => {
  if (style === 'rocket') {
    return (
      <svg width={size} height={size} viewBox="0 0 80 80" fill="none" aria-hidden="true">
        <defs>
          <radialGradient id={`rbg-${uid}`} cx="30%" cy="20%" r="85%">
            <stop offset="0%" stopColor="#F5F1FF" />
            <stop offset="100%" stopColor="#BDEFF7" />
          </radialGradient>
          <linearGradient id={`rbody-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#E4DCF8" />
          </linearGradient>
        </defs>
        <rect width="80" height="80" fill={`url(#rbg-${uid})`} />
        <circle cx="58" cy="20" r="3" fill="#FFFFFF" opacity="0.8" />
        <circle cx="18" cy="60" r="2.2" fill="#FFFFFF" opacity="0.7" />
        <g transform="rotate(-28 40 40)">
          <path
            d="M40 15 C49 24, 53 38, 49.5 53 L30.5 53 C27 38, 31 24, 40 15 Z"
            fill={`url(#rbody-${uid})`}
            stroke="#0BA9C4"
            strokeWidth="2.2"
          />
          <path d="M40 15 C44.5 20, 47.5 26, 48.5 30 L31.5 30 C32.5 26, 35.5 20, 40 15 Z" fill="#EF5B6E" />
          <circle cx="40" cy="39" r="5.5" fill="#0BA9C4" />
          <circle cx="38.2" cy="37.2" r="1.8" fill="#FFFFFF" opacity="0.65" />
          <path d="M30.5 44 L22 54 L30.5 54 Z" fill="#0BA9C4" />
          <path d="M49.5 44 L58 54 L49.5 54 Z" fill="#0BA9C4" />
          <path d="M35.5 53 L40 66 L44.5 53 Z" fill="#F59E0B" />
        </g>
      </svg>
    );
  }

  const members: AvatarStyle[] =
    style === 'marketing-group'
      ? ['emily', 'lisa', 'jane', 'sarah']
      : style === 'support-group'
      ? ['omar', 'michael', 'alex', 'priya']
      : ['alex', 'sarah', 'priya', 'jane'];

  const half = size / 2;
  return (
    <div
      className="grid grid-cols-2 grid-rows-2 overflow-hidden gap-[1px] bg-white/60"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {members.map((m, i) => (
        <div key={m} className="overflow-hidden">
          <MiniTile style={m} size={half} uid={`${uid}-${i}`} />
        </div>
      ))}
    </div>
  );
};

export const Avatar: React.FC<AvatarProps> = ({
  name,
  style = 'alex',
  color = '#0BA9C4',
  src,
  size = 44,
  rounded = '2xl',
  isOnline = false,
  showStatus = false,
  className = '',
  hoverZoom = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const radiusClass =
    rounded === 'full'
      ? 'rounded-full'
      : rounded === '3xl'
      ? 'rounded-[26px]'
      : rounded === 'xl'
      ? 'rounded-[13px]'
      : 'rounded-[16px]';

  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const dotSize = Math.min(16, Math.max(9, Math.round(size * 0.18)));
  const isGroupMosaic =
    style === 'design-group' ||
    style === 'marketing-group' ||
    style === 'support-group' ||
    style === 'rocket';

  const resolvedImgSrc = src || (!isGroupMosaic ? GENERATED_3D_AVATARS[style] : undefined);
  const uid = `${style}-${name.replace(/\W+/g, '').slice(0, 6)}-${size}`;

  return (
    <div
      className={`relative shrink-0 select-none ${hoverZoom ? 'cf-avatar-hover' : ''} ${className}`}
      style={{ width: size, height: size }}
    >
      <div
        className={`w-full h-full overflow-hidden flex items-center justify-center ring-1 ring-white/70 dark:ring-white/10 shadow-[0_6px_16px_-6px_rgba(5,70,85,0.22)] ${radiusClass}`}
        style={{ backgroundColor: resolvedImgSrc && !imgFailed ? '#E0F7FB' : color }}
      >
        {resolvedImgSrc && !imgFailed ? (
          <img
            src={resolvedImgSrc}
            alt={name}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : isGroupMosaic ? (
          <GroupMosaicAvatar style={style} size={size} uid={uid} />
        ) : CHARACTER_MAP[style] ? (
          <IllustratedPerson cfg={CHARACTER_MAP[style]!} uid={uid} size={size} />
        ) : (
          <span
            className="font-display font-bold text-white"
            style={{ fontSize: Math.max(12, Math.round(size * 0.36)) }}
          >
            {initials || '?'}
          </span>
        )}
      </div>
      {showStatus && isOnline && (
        <span
          className="absolute bottom-0.5 right-0.5 rounded-full bg-[var(--cf-online)] ring-2 ring-[var(--cf-surface)] cf-online-pulse"
          style={{ width: dotSize, height: dotSize }}
          title="Online"
        />
      )}
    </div>
  );
};
