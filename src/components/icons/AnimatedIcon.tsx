'use client';

import { cn } from '@/utils/cn';
import type { Variants } from 'motion/react';
import {
  LazyMotion,
  domMin,
  m,
  useAnimation,
  useReducedMotion,
} from 'motion/react';
import {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useRef,
  type HTMLAttributes,
  type ReactNode,
} from 'react';

export interface AnimatedIconHandle {
  startAnimation: () => void;
  stopAnimation: () => void;
}

interface AnimatedIconProps
  extends Omit<
    HTMLAttributes<HTMLDivElement>,
    | 'color'
    | 'onDrag'
    | 'onDragStart'
    | 'onDragEnd'
    | 'onAnimationStart'
    | 'onAnimationEnd'
    | 'onAnimationIteration'
  > {
  /** The icon itself — any inline SVG. */
  children: ReactNode;
  duration?: number;
  isAnimated?: boolean;
}

/**
 * Wraps any inline SVG so it reacts on hover, giving every sidebar item the
 * same life the Dashboard and Reports icons already had.
 *
 * Written as a wrapper rather than one bespoke component per icon: the
 * hand-built ones animate their internal paths individually, which is lovely
 * but needs a file each. This animates the icon as a whole, so ~20 existing
 * SVGs gain motion without being rewritten — and a bespoke component can still
 * be dropped in later where a specific gesture is worth the effort.
 *
 * Honours `prefers-reduced-motion`: the animation is simply skipped, and the
 * icon renders and colours exactly as before.
 */
const AnimatedIcon = forwardRef<AnimatedIconHandle, AnimatedIconProps>(
  (
    {
      children,
      onMouseEnter,
      onMouseLeave,
      className,
      duration = 0.6,
      isAnimated = true,
      ...props
    },
    ref,
  ) => {
    const controls = useAnimation();
    const reduced = useReducedMotion();
    const isControlled = useRef(false);

    useImperativeHandle(ref, () => {
      isControlled.current = true;
      return {
        startAnimation: () =>
          reduced ? controls.start('normal') : controls.start('animate'),
        stopAnimation: () => controls.start('normal'),
      };
    });

    const handleEnter = useCallback(
      (e?: React.MouseEvent<HTMLDivElement>) => {
        if (!isAnimated || reduced) return;
        if (!isControlled.current) controls.start('animate');
        else if (e) onMouseEnter?.(e);
      },
      [controls, reduced, isAnimated, onMouseEnter],
    );

    const handleLeave = useCallback(
      (e?: React.MouseEvent<HTMLDivElement>) => {
        if (!isControlled.current) controls.start('normal');
        else if (e) onMouseLeave?.(e);
      },
      [controls, onMouseLeave],
    );

    // A small lift-and-settle rather than a spin: the sidebar shows a dozen of
    // these at once, so the gesture has to read as responsive without pulling
    // the eye away from whatever the user is actually doing.
    const iconVariants: Variants = {
      normal: { scale: 1, rotate: 0, y: 0 },
      animate: {
        scale: [1, 1.12, 0.97, 1],
        rotate: [0, -4, 4, 0],
        y: [0, -1.5, 0.5, 0],
        transition: { duration: 1.1 * duration, ease: 'easeInOut' },
      },
    };

    return (
      <LazyMotion features={domMin} strict>
        <m.div
          className={cn('inline-flex items-center justify-center', className)}
          onMouseEnter={handleEnter}
          onMouseLeave={handleLeave}
          animate={controls}
          initial="normal"
          variants={iconVariants}
          {...props}
        >
          {children}
        </m.div>
      </LazyMotion>
    );
  },
);

AnimatedIcon.displayName = 'AnimatedIcon';
export { AnimatedIcon };
