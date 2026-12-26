import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  className?: string;
  tone?: 'default' | 'light';
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  showText = true,
  className = '',
  tone = 'default',
}) => {
  const iconDim = size === 'sm' ? 32 : size === 'lg' ? 52 : 38;
  const textClass =
    size === 'sm' ? 'text-[15px]' : size === 'lg' ? 'text-2xl' : 'text-[18px]';

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <img
        src="/logo-mark.png"
        alt=""
        aria-hidden="true"
        draggable={false}
        className="shrink-0 shadow-[0_8px_18px_-6px_rgba(59,100,240,0.55)]"
        style={{ width: iconDim, height: iconDim, borderRadius: iconDim * 0.23 }}
      />
      {showText && (
        <span
          className={`font-display font-extrabold tracking-tight whitespace-nowrap leading-none ${textClass}`}
        >
          <span className={tone === 'light' ? 'text-white' : 'text-[var(--cf-text)]'}>Hy</span>
          <span className={tone === 'light' ? 'text-[#5CE6F8]' : 'text-[var(--cf-primary)]'}>App</span>
        </span>
      )}
    </div>
  );
};
