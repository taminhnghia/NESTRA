import { useEffect, useRef, useState, type ReactNode } from 'react';

interface RevealOnScrollProps {
  children: ReactNode;
  className?: string;
  delayMs?: number;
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
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return true;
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
            className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden"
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
