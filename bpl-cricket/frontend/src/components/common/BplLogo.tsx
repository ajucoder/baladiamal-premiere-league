import React from 'react';

interface BplLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
}

export const BplLogo: React.FC<BplLogoProps> = ({ size = 'md', showTagline = false }) => {
  const iconSize = size === 'sm' ? 32 : size === 'lg' ? 54 : 40;
  return (
    <div className="flex items-center gap-3 select-none">
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 drop-shadow-[0_0_12px_rgba(216,172,69,0.45)]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="bplGoldGrad" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F5DA8A" />
            <stop offset="50%" stopColor="#D8AC45" />
            <stop offset="100%" stopColor="#A6781E" />
          </linearGradient>
          <linearGradient id="bplBgGrad" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0E203D" />
            <stop offset="100%" stopColor="#050914" />
          </linearGradient>
        </defs>
        <path
          d="M32 4L56 14V31C56 46 45.5 55.8 32 60C18.5 55.8 8 46 8 31V14L32 4Z"
          fill="url(#bplBgGrad)"
          stroke="url(#bplGoldGrad)"
          strokeWidth="2.8"
        />
        <path
          d="M32 9L51 17V31C51 43 42.5 51.2 32 54.8C21.5 51.2 13 43 13 31V17L32 9Z"
          stroke="#7547D8"
          strokeWidth="1.2"
          strokeOpacity="0.8"
        />
        {/* Crown */}
        <path d="M22 23L26 17L32 22L38 17L42 23H22Z" fill="url(#bplGoldGrad)" />
        {/* Cricket stumps */}
        <rect x="25" y="27" width="2.6" height="19" rx="1.3" fill="url(#bplGoldGrad)" />
        <rect x="30.7" y="27" width="2.6" height="19" rx="1.3" fill="url(#bplGoldGrad)" />
        <rect x="36.4" y="27" width="2.6" height="19" rx="1.3" fill="url(#bplGoldGrad)" />
        <rect x="24.5" y="25.8" width="6.5" height="2" rx="1" fill="#F5DA8A" />
        <rect x="33" y="25.8" width="6.5" height="2" rx="1" fill="#F5DA8A" />
        {/* Seam ball accent */}
        <circle cx="43" cy="36" r="5" fill="#E53935" stroke="#F5DA8A" strokeWidth="1.2" />
        <path d="M39.5 33.5C41.5 35.2 44.2 37.2 46.5 38.5" stroke="#FFFFFF" strokeWidth="0.9" strokeDasharray="1.5 1.2" />
      </svg>
      <div className="leading-none">
        <div className={`font-display font-bold tracking-wider text-white ${size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-base' : 'text-lg'}`}>
          <span className="bpl-gold-text">BPL</span>{' '}
          <span className="text-white/90 text-xs font-sans font-semibold tracking-widest uppercase ml-0.5 hidden sm:inline">
            2027
          </span>
        </div>
        {showTagline ? (
          <p className="text-[10px] font-medium tracking-[0.2em] text-amber-200/80 uppercase mt-1">
            The Game. The Glory. The League.
          </p>
        ) : (
          <p className="text-[9px] font-semibold tracking-[0.18em] text-slate-400 uppercase mt-0.5 hidden sm:block">
            Baladiamal Premiere League
          </p>
        )}
      </div>
    </div>
  );
};
