'use client';

import React, { useEffect } from 'react';
import { MotionConfig } from 'motion/react';

/**
 * Wraps pages with MotionConfig (strictly honoring prefers-reduced-motion).
 * Content renders immediately with no loading fade or skeleton delay.
 */
export function PageFadeShell({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

/**
 * Synchronizes Lenis smooth scrolling with GSAP ScrollTrigger on desktop.
 * Deferred post-paint and skipped on mobile/reduced-motion so mobile touch scroll
 * stays native and initial Total Blocking Time stays minimal.
 */
export function LenisScrollSync() {
  useEffect(() => {
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (reduced || window.innerWidth < 1024) {
      return;
    }

    let cleanup: (() => void) | undefined;
    let cancelled = false;

    const setup = async () => {
      const [{ default: Lenis }, { default: gsap }, { ScrollTrigger }] =
        await Promise.all([
          import('lenis'),
          import('gsap'),
          import('gsap/ScrollTrigger'),
        ]);
      if (cancelled) return;

      gsap.registerPlugin(ScrollTrigger);

      const lenis = new Lenis({
        duration: 1.0,
        smoothWheel: true,
        syncTouch: false,
        autoRaf: false,
      });

      lenis.on('scroll', ScrollTrigger.update);

      const updateTicker = (timeSeconds: number) => {
        lenis.raf(timeSeconds * 1000);
      };

      gsap.ticker.add(updateTicker);
      gsap.ticker.lagSmoothing(0);

      cleanup = () => {
        gsap.ticker.remove(updateTicker);
        lenis.destroy();
      };
    };

    const timer = window.setTimeout(setup, 450);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      cleanup?.();
    };
  }, []);

  return null;
}
