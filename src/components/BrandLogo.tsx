import { BRAND } from '../config/brand';

interface BrandLogoProps {
  variant?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  label?: string;
  showText?: boolean;
}

/**
 * Balanced geometric NESTRA mark (64x64 viewBox, mirrored symmetrically around x=32).
 * Uniform airy stroke weight (3.8) across roof, walls, and centered Emerald N monogram.
 */
export function BrandMark({
  className = 'w-8 h-8',
  inverted = false,
}: {
  className?: string;
  inverted?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={`${className} shrink-0`}
      fill="none"
      aria-hidden="true"
    >
      <rect
        width="64"
        height="64"
        rx="16"
        fill={inverted ? '#FFFFFF' : '#102A43'}
      />
      <path
        d="M12.5 30.5L32 14.5L51.5 30.5"
        stroke={inverted ? '#102A43' : '#FFFFFF'}
        strokeWidth="3.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M17.5 26.8V47M46.5 26.8V47"
        stroke={inverted ? '#102A43' : '#FFFFFF'}
        strokeWidth="3.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M25 47V30L39 47V30"
        stroke="#00A982"
        strokeWidth="3.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function BrandLogo({
  variant = 'light',
  size = 'md',
  label = BRAND.name,
  showText = true,
}: BrandLogoProps) {
  const isDark = variant === 'dark';
  const markSize = size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-10 h-10' : 'w-8 h-8';
  const textSize = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-[21px]';

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <BrandMark className={markSize} inverted={isDark} />
      {showText && (
        <span
          className={`font-display ${textSize} font-extrabold tracking-[0.09em] leading-none ${
            isDark ? 'text-white' : 'text-[#102A43]'
          }`}
        >
          {label}
        </span>
      )}
    </span>
  );
}
