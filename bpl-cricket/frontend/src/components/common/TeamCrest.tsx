import React from 'react';

interface TeamCrestProps {
  shortName: string;
  primaryColor?: string;
  secondaryColor?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
}

const SIZE_MAP = {
  xs: 'w-7 h-7 text-[10px]',
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-14 h-14 text-base',
  xl: 'w-20 h-20 text-2xl',
};

export const TeamCrest: React.FC<TeamCrestProps> = ({
  shortName,
  primaryColor = '#0B2447',
  secondaryColor = '#D8AC45',
  size = 'md',
}) => {
  return (
    <div
      className={`relative shrink-0 rounded-xl flex items-center justify-center font-display font-bold tracking-wider text-white border shadow-md select-none ${SIZE_MAP[size]}`}
      style={{
        background: `linear-gradient(135deg, ${primaryColor} 0%, #050914 110%)`,
        borderColor: `${secondaryColor}99`,
        boxShadow: `0 4px 16px -6px ${secondaryColor}66`,
      }}
      aria-label={`${shortName} team crest`}
    >
      <span
        className="absolute inset-0 rounded-xl opacity-20"
        style={{
          background: `radial-gradient(circle at 25% 20%, ${secondaryColor}, transparent 70%)`,
        }}
      />
      <span className="relative z-10">{shortName}</span>
    </div>
  );
};
