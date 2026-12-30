import { ReactNode, useCallback, useEffect, useLayoutEffect, useRef } from 'react';

export interface LiquidGlassOption {
  id: string;
  label: ReactNode;
  ariaLabel?: string;
  accentColor?: string;
}

interface LiquidGlassSegmentedProps {
  items: LiquidGlassOption[];
  value: string;
  onChange: (id: string) => void;
  variant?: 'dark' | 'light';
  size?: 'md' | 'sm' | 'icon';
  trailing?: ReactNode;
  ariaLabel?: string;
  className?: string;
  fullWidthScroll?: boolean;
}

interface EdgeSpring {
  pos: number;
  vel: number;
}

/**
 * Steps a critically-damped-leaning spring forward by dt (seconds).
 * Uses sub-stepping when dt is large to stay rock-solid at any refresh rate.
 */
function stepSpring(edge: EdgeSpring, target: number, stiffness: number, damping: number, dt: number) {
  const steps = dt > 0.02 ? Math.ceil(dt / 0.016) : 1;
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    const force = (target - edge.pos) * stiffness;
    const damp = -edge.vel * damping;
    edge.vel += (force + damp) * h;
    edge.pos += edge.vel * h;
  }
}

export function LiquidGlassSegmented({
  items,
  value,
  onChange,
  variant = 'light',
  size = 'sm',
  trailing,
  ariaLabel,
  className = '',
  fullWidthScroll = false,
}: LiquidGlassSegmentedProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const thumbRef = useRef<HTMLSpanElement | null>(null);
  const itemRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  // Dual-edge liquid spring state (left & right edges walk independently so the glass stretches organically)
  const leftEdgeRef = useRef<EdgeSpring>({ pos: 0, vel: 0 });
  const rightEdgeRef = useRef<EdgeSpring>({ pos: 0, vel: 0 });
  const targetRef = useRef<{ left: number; right: number; top: number; height: number } | null>(null);
  const initializedRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);

  const applyThumbStyle = useCallback((left: number, right: number, top: number, height: number) => {
    const thumb = thumbRef.current;
    if (!thumb) return;
    const safeWidth = Math.max(0, right - left);
    thumb.style.transform = `translate3d(${left.toFixed(2)}px, ${top.toFixed(2)}px, 0)`;
    thumb.style.width = `${safeWidth.toFixed(2)}px`;
    thumb.style.height = `${height.toFixed(2)}px`;
    thumb.style.opacity = safeWidth > 0 ? '1' : '0';
  }, []);

  const stopAnimation = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const runAnimation = useCallback(() => {
    stopAnimation();
    lastTimeRef.current = performance.now();

    const tick = (now: number) => {
      const target = targetRef.current;
      if (!target) {
        rafRef.current = null;
        return;
      }

      const rawDt = (now - lastTimeRef.current) / 1000;
      lastTimeRef.current = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      const leftEdge = leftEdgeRef.current;
      const rightEdge = rightEdgeRef.current;
      const movingRight = target.left + target.right >= leftEdge.pos + rightEdge.pos;

      // Leading edge glides smoothly ahead; trailing edge follows gently behind.
      // High damping relative to stiffness ensures a calm, silky, natural walk with no jarring jump or overshoot.
      const leadStiffness = 190;
      const leadDamping = 26;
      const trailStiffness = 118;
      const trailDamping = 22;

      if (movingRight) {
        stepSpring(rightEdge, target.right, leadStiffness, leadDamping, dt);
        stepSpring(leftEdge, target.left, trailStiffness, trailDamping, dt);
      } else {
        stepSpring(leftEdge, target.left, leadStiffness, leadDamping, dt);
        stepSpring(rightEdge, target.right, trailStiffness, trailDamping, dt);
      }

      // Prevent edges from ever collapsing/crossing under extreme rapid clicks
      const minGap = 18;
      if (rightEdge.pos - leftEdge.pos < minGap) {
        const mid = (leftEdge.pos + rightEdge.pos) / 2;
        leftEdge.pos = mid - minGap / 2;
        rightEdge.pos = mid + minGap / 2;
      }

      applyThumbStyle(leftEdge.pos, rightEdge.pos, target.top, target.height);

      const settled =
        Math.abs(target.left - leftEdge.pos) < 0.15 &&
        Math.abs(target.right - rightEdge.pos) < 0.15 &&
        Math.abs(leftEdge.vel) < 0.5 &&
        Math.abs(rightEdge.vel) < 0.5;

      if (settled) {
        leftEdge.pos = target.left;
        leftEdge.vel = 0;
        rightEdge.pos = target.right;
        rightEdge.vel = 0;
        applyThumbStyle(target.left, target.right, target.top, target.height);
        rafRef.current = null;
        return;
      }

      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
  }, [applyThumbStyle, stopAnimation]);

  const scrollIntoViewIfClipped = useCallback((el: HTMLButtonElement) => {
    const container = scrollContainerRef.current;
    if (!container) return;
    if (container.scrollWidth <= container.clientWidth + 1) return;

    const elLeft = el.offsetLeft;
    const elRight = elLeft + el.offsetWidth;
    const viewLeft = container.scrollLeft;
    const viewRight = viewLeft + container.clientWidth;
    const pad = 20;

    if (elLeft < viewLeft + pad) {
      container.scrollTo({ left: Math.max(0, elLeft - pad), behavior: 'smooth' });
    } else if (elRight > viewRight - pad) {
      container.scrollTo({ left: elRight - container.clientWidth + pad, behavior: 'smooth' });
    }
  }, []);

  const syncToActive = useCallback(
    (instant: boolean) => {
      const activeEl = itemRefs.current.get(value);
      if (!activeEl) {
        targetRef.current = null;
        if (thumbRef.current) thumbRef.current.style.opacity = '0';
        return;
      }

      const nextLeft = activeEl.offsetLeft;
      const nextRight = nextLeft + activeEl.offsetWidth;
      const nextTop = activeEl.offsetTop;
      const nextHeight = activeEl.offsetHeight;

      targetRef.current = {
        left: nextLeft,
        right: nextRight,
        top: nextTop,
        height: nextHeight,
      };

      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (instant || !initializedRef.current || prefersReduced) {
        stopAnimation();
        initializedRef.current = true;
        leftEdgeRef.current = { pos: nextLeft, vel: 0 };
        rightEdgeRef.current = { pos: nextRight, vel: 0 };
        applyThumbStyle(nextLeft, nextRight, nextTop, nextHeight);
      } else {
        scrollIntoViewIfClipped(activeEl);
        runAnimation();
      }
    },
    [value, applyThumbStyle, runAnimation, stopAnimation, scrollIntoViewIfClipped]
  );

  const valueRef = useRef(value);
  const syncToActiveRef = useRef(syncToActive);
  valueRef.current = value;
  syncToActiveRef.current = syncToActive;

  // Animate smoothly whenever `value` changes (initial mount snaps immediately without flying in)
  useLayoutEffect(() => {
    syncToActive(!initializedRef.current);
  }, [syncToActive]);

  // Keep aligned without jarring jumps when container resizes or fonts finish loading
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    let firstCallback = true;
    const handleResize = () => {
      if (firstCallback) {
        firstCallback = false;
        return;
      }
      if (rafRef.current === null) {
        syncToActiveRef.current(true);
      } else {
        const activeEl = itemRefs.current.get(valueRef.current);
        if (activeEl) {
          targetRef.current = {
            left: activeEl.offsetLeft,
            right: activeEl.offsetLeft + activeEl.offsetWidth,
            top: activeEl.offsetTop,
            height: activeEl.offsetHeight,
          };
        }
      }
    };

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(handleResize);
      observer.observe(track);
      itemRefs.current.forEach((el) => observer?.observe(el));
    }
    const handleWindowResize = () => {
      firstCallback = false;
      handleResize();
    };
    window.addEventListener('resize', handleWindowResize);
    if (document.fonts?.ready) {
      void document.fonts.ready.then(handleWindowResize);
    }

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', handleWindowResize);
    };
  }, [items.length]);

  useEffect(() => () => stopAnimation(), [stopAnimation]);

  const isDark = variant === 'dark';
  const trackClasses = isDark
    ? 'liquid-glass-track rounded-2xl p-1.5'
    : 'liquid-glass-track-compact rounded-xl p-1';
  const thumbRadius = isDark ? 'rounded-xl' : 'rounded-lg';

  const buttonPadding =
    size === 'md'
      ? 'px-3.5 py-2 text-sm rounded-xl'
      : size === 'icon'
      ? 'p-1.5 rounded-lg'
      : 'px-3 py-1.5 text-xs rounded-lg';

  return (
    <div
      ref={scrollContainerRef}
      className={`${trackClasses} overflow-x-auto max-w-full ${
        fullWidthScroll ? 'w-full' : ''
      } ${className}`}
      role="tablist"
      aria-label={ariaLabel}
    >
      <div
        ref={trackRef}
        className={`relative flex items-center gap-1 ${fullWidthScroll ? 'min-w-max w-full' : 'w-max'}`}
      >
        <span
          ref={thumbRef}
          aria-hidden="true"
          style={{ opacity: 0 }}
          className={`${
            isDark ? 'liquid-glass-thumb-dark' : 'liquid-glass-thumb-light'
          } ${thumbRadius}`}
        />

        {items.map((item) => {
          const active = item.id === value;
          return (
            <button
              key={item.id}
              ref={(el) => {
                if (el) {
                  itemRefs.current.set(item.id, el);
                } else {
                  itemRefs.current.delete(item.id);
                }
              }}
              type="button"
              role="tab"
              aria-selected={active}
              aria-label={item.ariaLabel}
              onClick={() => onChange(item.id)}
              className={`relative z-10 inline-flex items-center justify-center gap-1.5 font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-300 ease-out active:scale-[0.98] ${buttonPadding} ${
                isDark
                  ? active
                    ? 'text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.28)]'
                    : 'text-slate-600 hover:text-slate-900'
                  : active
                  ? 'text-slate-900'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.accentColor && (
                <span
                  aria-hidden="true"
                  className={`inline-block w-1.5 h-1.5 rounded-full shrink-0 transition-transform duration-300 ease-out ${
                    active ? 'scale-110 ring-2 ring-white/80 shadow-xs' : 'opacity-75'
                  }`}
                  style={{ backgroundColor: item.accentColor }}
                />
              )}
              {item.label}
            </button>
          );
        })}

        {trailing && (
          <div className="relative z-10 ml-auto pl-3 pr-2 shrink-0">{trailing}</div>
        )}
      </div>
    </div>
  );
}
