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
      <div
        className="relative flex items-center justify-center shrink-0 overflow-hidden shadow-[0_8px_18px_-6px_rgba(11,169,196,0.6)]"
        style={{
          width: iconDim,
          height: iconDim,
          borderRadius: iconDim * 0.3,
          background: 'linear-gradient(150deg, #04323B 0%, #0A8FA8 55%, #18DDF2 100%)',
        }}
        aria-hidden="true"
      >
        <img
          src="/logo-mark.png"
          alt=""
          draggable={false}
          style={{ width: iconDim * 0.74, height: iconDim * 0.74 }}
        />
      </div>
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
