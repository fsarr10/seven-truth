'use client';

import React from 'react';
import { MotionConfig, motion } from 'motion/react';

export const EASE_EDITORIAL: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function MotionRoot({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

/**
 * Instant section wrapper (zero artificial fade delay on route transitions).
 */
export function PageReveal({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={className}>{children}</div>;
}

/**
 * Snappy staggered card entrance (20ms stagger, 180ms duration).
 */
export function StaggerGroup({
  children,
  className = '',
  stagger = 0.02,
}: {
  children: React.ReactNode;
  className?: string;
  stagger?: number;
}) {
  return (
    <motion.div
      initial="hidden"
      animate="show"
      variants={{
        hidden: {},
        show: {
          transition: {
            staggerChildren: stagger,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerCard({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 4 },
        show: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.18, ease: EASE_EDITORIAL },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function AnimatedProgressBar({
  percent,
  color = 'var(--accent)',
}: {
  percent: number;
  color?: string;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <div
      className="h-2.5 w-full overflow-hidden rounded-full border border-neutral-300"
      style={{ backgroundColor: '#F7F7F7' }}
    >
      <motion.div
        className="h-full origin-left rounded-full"
        initial={{ scaleX: 0 }}
        animate={{ scaleX: clamped / 100 }}
        transition={{ duration: 0.25, ease: EASE_EDITORIAL }}
        style={{ backgroundColor: color, width: '100%' }}
      />
    </div>
  );
}
