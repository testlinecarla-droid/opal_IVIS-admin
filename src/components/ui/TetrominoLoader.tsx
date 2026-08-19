'use client';

import React from 'react';

/**
 * Brandon Mathis's "Compose" loader, ported verbatim from the original SCSS.
 *
 * The block is an isometric CUBE — a dark hexagon with a white top face — not
 * a flat rhombus, which is what makes the four pieces read as stacking rather
 * than tiling. It stays a background image with the artwork's own colours
 * because the white face is doing real work: it reads as the lit top of the
 * cube, and recolouring it to `currentColor` collapses the illusion.
 */
const BLOCK_IMAGE =
  "url('data:image/svg+xml;utf-8,%3Csvg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 612 684\"%3E%3Cpath fill=\"%23010101\" d=\"M305.7 0L0 170.9v342.3L305.7 684 612 513.2V170.9L305.7 0z\"/%3E%3Cpath fill=\"%23fff\" d=\"M305.7 80.1l-233.6 131 233.6 131 234.2-131-234.2-131\"/%3E%3C/svg%3E')";

/**
 * Static class names, not `ivis-tetromino-${n}`.
 *
 * Written out in full so the literal strings exist in the source for any tool
 * that scans it, and so the link between component and stylesheet is
 * greppable. The animations themselves live in globals.css — see the comment
 * there for why they cannot be inline styles.
 */
const ANIMATION_CLASS = [
  'ivis-tetromino-1',
  'ivis-tetromino-2',
  'ivis-tetromino-3',
  'ivis-tetromino-4',
] as const;

const BLOCK_W = 90;
const BLOCK_H = 112;

/**
 * True bounding box of the whole loop, not of one block.
 *
 * The keyframes carry a block as far as x=144 and y=54, and `tetromino1`
 * swings to y=-27 on its hop — so the animation reaches 27px ABOVE its own
 * origin. Sizing the wrapper to a single block (or to the blocks' resting
 * positions) is what let the cubes escape the modal: the overshoot had nowhere
 * to live. TOP_OVERSHOOT pushes the origin down by exactly that much so the
 * highest frame still lands inside.
 */
const TOP_OVERSHOOT = 27;
const BOX_W = 144 + BLOCK_W;
const BOX_H = 54 + BLOCK_H + TOP_OVERSHOOT;

/**
 * The keyframe offsets are fixed pixel values from the source, so the assembly
 * is drawn at those coordinates and scaled down as one piece. Re-deriving the
 * offsets for a smaller block instead would drift the pieces apart.
 */
const SCALE = 0.75;

export const TetrominoLoader: React.FC<{ className?: string }> = ({
  className,
}) => (
  /*
   * Centred by absolute positioning, not by flex.
   *
   * Two previous attempts — `margin: 0 auto`, then a `justify-content: center`
   * row — both left the assembly flush against the content's left edge. The
   * blocks are absolutely positioned, so they contribute no width to any flex
   * or block sizing above them, and every centring method that reasons about
   * content width therefore had nothing to measure. Pinning `left: 50%` and
   * pulling back by half the box's own width sidesteps that: the offset is
   * computed from the box's declared width, which is known regardless of what
   * its children do.
   */
  <div
    className={className}
    role="status"
    aria-label="Sync in progress"
    style={{ position: 'relative', width: '100%', height: BOX_H * SCALE }}
  >
    <div
      style={{
        position: 'absolute',
        top: 0,
        left: '50%',
        width: BOX_W,
        height: BOX_H,
        // One transform, applied in order: scale about the top-centre, then
        // shift left by half the (unscaled) width. Splitting these across two
        // elements is what made the earlier version fragile.
        transform: `translateX(-50%) scale(${SCALE})`,
        transformOrigin: 'top center',
      }}
    >
      <div style={{ position: 'absolute', top: TOP_OVERSHOOT, left: 0 }}>
        {ANIMATION_CLASS.map((animationClass, i) => (
          <div
            key={animationClass}
            className={`ivis-tetromino ${animationClass}`}
            style={{
              width: BLOCK_W,
              height: BLOCK_H,
              position: 'absolute',
              backgroundImage: BLOCK_IMAGE,
              backgroundRepeat: 'no-repeat',
              backgroundPosition: 'top center',
              // The SVG carries a viewBox but no width/height, so it has no
              // intrinsic size — left to itself the browser picks a default
              // (300px wide in most engines) and `top center` then centres
              // that oversized image on the block, which both inflates the
              // cubes and drags the assembly off its box. Pinning the size
              // makes one block render at exactly BLOCK_W.
              backgroundSize: `${BLOCK_W}px auto`,
              transition: 'all ease .3s',
              // Straight from the source: box3 passes in front mid-tumble.
              ...(i === 2 ? { zIndex: 2 } : {}),
            }}
          />
        ))}
      </div>
    </div>
  </div>
);

export default TetrominoLoader;
