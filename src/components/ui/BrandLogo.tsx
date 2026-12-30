import React from 'react';
import edusyncLogo from '../../assets/edusync-logo.png';

export type BrandLogoSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const SIZE_CLASSES: Record<BrandLogoSize, string> = {
  xs: 'h-7 w-7',
  sm: 'h-8 w-8',
  md: 'h-10 w-10',
  lg: 'h-14 w-14',
  xl: 'h-16 w-16',
};

const WORDMARK_CLASSES: Record<BrandLogoSize, string> = {
  xs: 'text-[17px]',
  sm: 'text-[20px]',
  md: 'text-[22px]',
  lg: 'text-[28px] sm:text-[32px]',
  xl: 'text-[32px]',
};

export interface BrandLogoProps {
  size?: BrandLogoSize;
  showWordmark?: boolean;
  className?: string;
  wordmarkClassName?: string;
}

/**
 * Reusable EduSync AI Shield Vertex emblem with consistent sizing,
 * object-contain rendering, transparent backing, and accessible alt text.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'sm',
  showWordmark = false,
  className = '',
  wordmarkClassName = '',
}) => {
  const icon = (
    <img
      src={edusyncLogo}
      alt="EduSync AI"
      draggable={false}
      className={`${SIZE_CLASSES[size]} shrink-0 object-contain select-none`}
    />
  );

  if (!showWordmark) {
    return (
      <span className={`inline-flex items-center justify-center shrink-0 ${className}`}>
        {icon}
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center gap-2.5 shrink-0 ${className}`}>
      {icon}
      <span
        className={`font-display font-semibold tracking-tight text-[#344E41] whitespace-nowrap leading-none ${WORDMARK_CLASSES[size]} ${wordmarkClassName}`}
      >
        EduSync AI
      </span>
    </span>
  );
};
