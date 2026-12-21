import React from 'react';

export function StaticVinylDisc({
  size = 240,
  side = 'A',
  className = '',
}: {
  size?: number;
  side?: 'A' | 'B';
  className?: string;
}) {
  const isA = side === 'A';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 240 240"
      aria-hidden="true"
      className={className}
    >
      <circle cx="120" cy="120" r="118" fill="#111111" />
      <circle cx="120" cy="120" r="106" fill="none" stroke="#2A2A2A" strokeWidth="1" />
      <circle cx="120" cy="120" r="94" fill="none" stroke="#222222" strokeWidth="1" />
      <circle cx="120" cy="120" r="82" fill="none" stroke="#2A2A2A" strokeWidth="1" />
      <circle cx="120" cy="120" r="70" fill="none" stroke="#222222" strokeWidth="1" />
      <circle cx="120" cy="120" r="56" fill="none" stroke="#2A2A2A" strokeWidth="1" />
      <circle
        cx="120"
        cy="120"
        r="43"
        fill={isA ? '#D7261E' : '#FFFFFF'}
        stroke={isA ? '#FFFFFF' : '#111111'}
        strokeWidth="1.5"
      />
      <text
        x="120"
        y="108"
        textAnchor="middle"
        fill={isA ? '#FFFFFF' : '#111111'}
        fontSize="10"
        fontWeight="700"
        letterSpacing="1"
        fontFamily="sans-serif"
      >
        SEVEN TRUTH
      </text>
      <text
        x="120"
        y="138"
        textAnchor="middle"
        fill={isA ? '#FFFFFF' : '#111111'}
        fontSize="7.5"
        fontFamily="monospace"
      >
        {isA ? 'FACE A · THIES' : 'FACE B · 33T'}
      </text>
      <circle cx="120" cy="120" r="6" fill="#111111" />
    </svg>
  );
}
