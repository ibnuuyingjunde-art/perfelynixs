import React from 'react';
import { ThinkingOrb as ParticleThinkingOrb, type OrbSize, type OrbState } from 'thinking-orbs';
import type { ThinkingOrbActivityState } from '../lib/perplexity-utils';

export interface ThinkingOrbProps {
  state?: ThinkingOrbActivityState | OrbState;
  size?: OrbSize | number;
  paused?: boolean;
  color?: string;
  className?: string;
}

function normalizeOrbSize(size?: number): OrbSize {
  if (!size) return 20;
  if (size >= 48) return 64;
  if (size >= 28) return 32;
  return 20;
}

export function ThinkingOrb({
  state = 'working',
  size = 20,
  paused,
  color = '#C96442',
  className = '',
}: ThinkingOrbProps) {
  const normalizedSize = normalizeOrbSize(size);
  const isPaused = paused ?? state === 'breathing';

  return (
    <span
      data-slot="thinking-orb"
      data-state={state}
      className={`inline-flex items-center justify-center shrink-0 select-none ${className}`}
      style={{ width: normalizedSize, height: normalizedSize }}
    >
      <ParticleThinkingOrb
        state={state as OrbState}
        size={normalizedSize}
        theme="auto"
        color={color}
        paused={isPaused}
        aria-label={`AI status: ${state}`}
      />
    </span>
  );
}

export default ThinkingOrb;
