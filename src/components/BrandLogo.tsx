import { BRAND } from '../config/brand';

interface BrandLogoProps {
  variant?: 'light' | 'dark';
  size?: 'sm' | 'md';
  label?: string;
}

export function BrandLogo({ variant = 'light', size = 'md', label = BRAND.name }: BrandLogoProps) {
  const isDark = variant === 'dark';
  const markSize = size === 'sm' ? 'w-6 h-6' : 'w-7 h-7';
  const textSize = size === 'sm' ? 'text-lg' : 'text-[21px]';

  return (
    <span className="inline-flex items-center gap-2 select-none">
      {/* Minimal flat geometric emblem — zero gradient */}
      <svg
        viewBox="0 0 32 32"
        className={`${markSize} shrink-0`}
        fill="none"
        aria-hidden="true"
      >
        <rect
          width="32"
          height="32"
          rx="8"
          fill="#0057C2"
        />
        <path
          d="M8.5 22.5V14.2L16 8.5L23.5 14.2V22.5"
          stroke="#FFFFFF"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M12.5 22.5V16.8L19.5 22.5V15.5"
          stroke="#F25C05"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      <span
        className={`font-display ${textSize} font-extrabold tracking-[0.08em] leading-none ${
          isDark ? 'text-white' : 'text-[#0B2545]'
        }`}
      >
        {label}
      </span>
    </span>
  );
}
