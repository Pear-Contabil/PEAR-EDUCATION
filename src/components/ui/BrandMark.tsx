import React from 'react';

interface BrandMarkProps {
  inverted?: boolean;
  className?: string;
}

export const BrandMark: React.FC<BrandMarkProps> = ({ inverted = false, className = '' }) => {
  return (
    <span
      className={`inline-flex items-baseline gap-1.5 whitespace-nowrap shrink-0 select-none ${className}`}
      style={{ fontFamily: 'var(--font-display)' }}
    >
      <span
        className={`text-lg font-extrabold tracking-tight leading-none ${
          inverted ? 'text-white' : 'text-slate-900 dark:text-white'
        }`}
      >
        PEAR<span className={inverted ? 'text-blue-400' : 'text-blue-700 dark:text-blue-400'}>.</span>
      </span>
      <span
        className={`text-sm font-semibold tracking-[0.14em] leading-none uppercase ${
          inverted ? 'text-slate-200' : 'text-slate-700 dark:text-slate-200'
        }`}
      >
        EDUCATION
      </span>
    </span>
  );
};
