import { Children, useEffect, useRef, useState, type ReactNode } from 'react';
import { Check } from 'lucide-react';

interface RevealOnScrollProps {
  children: ReactNode;
  className?: string;
  delayMs?: number;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return true;
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

/**
 * Lightweight IntersectionObserver scroll reveal (triggers once).
 * Respects reduced motion and falls back gracefully when IO is unavailable.
 */
export function RevealOnScroll({
  children,
  className = '',
  delayMs = 0,
}: RevealOnScrollProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(() => {
    if (typeof window === 'undefined') return true;
    if (prefersReducedMotion()) return true;
    if (!('IntersectionObserver' in window)) return true;
    return false;
  });

  useEffect(() => {
    if (visible || !ref.current) return;
    const node = ref.current;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '0px 0px -40px 0px', threshold: 0.06 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [visible]);

  return (
    <div
      ref={ref}
      className={`nestra-reveal ${visible ? 'is-visible' : ''} ${className}`}
      style={delayMs > 0 ? { transitionDelay: `${delayMs}ms` } : undefined}
    >
      {children}
    </div>
  );
}

/**
 * Pure opacity fade entrance (GPU compositor only).
 */
export function FadeIn({
  children,
  className = '',
  delayMs = 0,
  durationMs = 280,
}: {
  children: ReactNode;
  className?: string;
  delayMs?: number;
  durationMs?: number;
}) {
  return (
    <div
      className={`nestra-fade-in ${className}`}
      style={{
        animationDelay: delayMs > 0 ? `${delayMs}ms` : undefined,
        animationDuration: `${durationMs}ms`,
      }}
    >
      {children}
    </div>
  );
}

/**
 * Directional slide entrance (transform + opacity only).
 */
export function SlideIn({
  children,
  direction = 'up',
  className = '',
  delayMs = 0,
}: {
  children: ReactNode;
  direction?: 'up' | 'down' | 'left' | 'right';
  className?: string;
  delayMs?: number;
}) {
  const animClass =
    direction === 'down'
      ? 'nestra-slide-down'
      : direction === 'left'
        ? 'nestra-slide-left'
        : direction === 'right'
          ? 'nestra-slide-right'
          : 'nestra-slide-up';

  return (
    <div
      className={`${animClass} ${className}`}
      style={delayMs > 0 ? { animationDelay: `${delayMs}ms` } : undefined}
    >
      {children}
    </div>
  );
}

/**
 * Staggered entrance wrapper for small lists/grids.
 */
export function StaggerList({
  children,
  className = '',
  stepMs = 45,
  maxDelayMs = 270,
}: {
  children: ReactNode;
  className?: string;
  stepMs?: number;
  maxDelayMs?: number;
}) {
  const items = Children.toArray(children);
  return (
    <div className={className}>
      {items.map((child, idx) => (
        <div
          key={idx}
          className="nestra-slide-up"
          style={{ animationDelay: `${Math.min(idx * stepMs, maxDelayMs)}ms` }}
        >
          {child}
        </div>
      ))}
    </div>
  );
}

/**
 * Presence gate that mounts children with clean enter/exit opacity+transform transitions.
 */
export function AnimatedPresence({
  show,
  children,
  className = '',
  durationMs = 220,
}: {
  show: boolean;
  children: ReactNode;
  className?: string;
  durationMs?: number;
}) {
  const [rendered, setRendered] = useState(show);

  useEffect(() => {
    if (show) {
      setRendered(true);
      return;
    }
    const timer = window.setTimeout(() => setRendered(false), prefersReducedMotion() ? 0 : durationMs);
    return () => window.clearTimeout(timer);
  }, [show, durationMs]);

  if (!rendered) return null;

  return (
    <div
      className={`transition-all ease-out ${
        show ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-1.5 scale-[0.99]'
      } ${className}`}
      style={{ transitionDuration: `${durationMs}ms` }}
    >
      {children}
    </div>
  );
}

/**
 * Subtle route/page entrance transition.
 */
export function PageTransition({
  transitionKey,
  children,
  className = '',
}: {
  transitionKey: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div key={transitionKey} className={`nestra-page-transition ${className}`}>
      {children}
    </div>
  );
}

/**
 * Smooth tabular-nums counter transition for real calculated totals/metrics.
 */
export function AnimatedNumber({
  value,
  durationMs = 360,
  formatter = (v: number) => Math.round(v).toLocaleString('vi-VN'),
  className = '',
}: {
  value: number;
  durationMs?: number;
  formatter?: (val: number) => string;
  className?: string;
}) {
  const [displayValue, setDisplayValue] = useState(value);
  const previousRef = useRef(value);

  useEffect(() => {
    const startVal = previousRef.current;
    previousRef.current = value;
    if (startVal === value || prefersReducedMotion() || typeof requestAnimationFrame === 'undefined') {
      setDisplayValue(value);
      return;
    }

    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(startVal + (value - startVal) * eased);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setDisplayValue(value);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value, durationMs]);

  return <span className={`tabular-nums ${className}`}>{formatter(displayValue)}</span>;
}

/**
 * Micro tactile press feedback container (scale transform only).
 */
export function PressFeedback({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`transition-transform duration-150 ease-out active:scale-[0.97] hover:scale-[1.01] ${className}`}
    >
      {children}
    </div>
  );
}

/**
 * Clean confirmation feedback badge with subtle pop entrance.
 */
export function SuccessFeedback({
  label,
  className = '',
}: {
  label: string;
  className?: string;
}) {
  return (
    <span
      role="status"
      aria-live="polite"
      className={`nestra-success-pop inline-flex items-center gap-1.5 rounded-full bg-[#E4EEE9] text-[#123D35] border border-[#20A47B]/30 px-3 py-1 text-xs font-semibold ${className}`}
    >
      <Check className="w-3.5 h-3.5 text-[#20A47B]" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

/**
 * Crossfades between skeleton loading placeholder and ready content.
 */
export function SkeletonReveal({
  loading,
  skeleton,
  children,
  className = '',
}: {
  loading: boolean;
  skeleton: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  if (loading) {
    return <div className={className} aria-busy="true">{skeleton}</div>;
  }
  return <div className={`nestra-fade-in ${className}`}>{children}</div>;
}

/**
 * Accessible mobile bottom-sheet transition with backdrop scrim.
 */
export function BottomSheetTransition({
  isOpen,
  onClose,
  title,
  children,
}: {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}) {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div
        className="absolute inset-0 bg-[#123D35]/50 backdrop-blur-[2px] nestra-fade-in"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative z-10 w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-white border border-[#E2E0D8] shadow-2xl nestra-sheet-up max-h-[88vh] overflow-y-auto pb-safe"
      >
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-[#E2E0D8] sm:hidden" aria-hidden="true" />
        {children}
      </div>
    </div>
  );
}

export function ListingGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6" aria-busy="true">
      <div className="h-44 sm:h-52 rounded-3xl nestra-shimmer" />
      <div className="flex flex-wrap gap-3">
        <div className="h-9 w-28 rounded-xl nestra-shimmer" />
        <div className="h-9 w-36 rounded-xl nestra-shimmer" />
        <div className="h-9 w-32 rounded-xl nestra-shimmer" />
        <div className="h-9 w-24 rounded-xl nestra-shimmer hidden sm:block" />
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: count }).map((_, i) => (
          <div
            key={i}
            className="rounded-2xl border border-[#E2E0D8] bg-white overflow-hidden"
          >
            <div className="aspect-[4/3] nestra-shimmer" />
            <div className="p-4 space-y-2.5">
              <div className="h-4 w-3/4 rounded-md nestra-shimmer" />
              <div className="h-3.5 w-1/2 rounded-md nestra-shimmer" />
              <div className="h-3 w-2/3 rounded-md nestra-shimmer" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function RouteLoadingSkeleton() {
  return (
    <>
      <div className="nestra-top-progress" aria-hidden="true" />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-5" aria-busy="true">
        <div className="h-32 rounded-2xl nestra-shimmer" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="h-44 rounded-2xl nestra-shimmer" />
          <div className="h-44 rounded-2xl nestra-shimmer" />
          <div className="h-44 rounded-2xl nestra-shimmer" />
        </div>
        <div className="h-24 rounded-2xl nestra-shimmer" />
      </div>
    </>
  );
}
