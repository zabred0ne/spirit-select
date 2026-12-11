import { useId } from 'react';

export type CardVariant =
  | 'obsidian'
  | 'glacier'
  | 'cobalt-prism'
  | 'arctic-mist'
  | 'midnight-cyan'
  | 'aurora-ice'
  | 'twilight-chrome'
  | 'frost-white';

interface CardTheme {
  baseBackground: string;
  border: string;
  starOpacity: number;
  starTransform?: string;
  starStops: { offset: string; color: string; opacity?: number }[];
  starGradientMatrix: string;
  sheenOverlay?: string;
}

// Exact Figma Spirit star geometry from reveal-card-a.svg / reveal-card-b.svg (in viewBox 66 12 200 267)
const SPIRIT_STAR_PATH =
  'M385.26 -34.3432L322 -227.986L258.739 -34.3432H258.73L54.0093 -34.3432L219.64 85.3432L156.374 279L322 159.317L487.626 279L424.36 85.3432L589.991 -34.3432L385.27 -34.3432H385.26Z';

const CARD_THEMES: Record<CardVariant, CardTheme> = {
  // Exact Figma Dark Card (reveal-card-b)
  obsidian: {
    baseBackground:
      'linear-gradient(133deg, #0A0D1D 0%, #19203C 50%, #0A0D1D 100%)',
    border: 'rgba(145, 207, 255, 0.22)',
    starOpacity: 1,
    starGradientMatrix: 'matrix(-90 245 -277.797 -147.888 263 13)',
    starStops: [
      { offset: '0%', color: '#131730', opacity: 0 },
      { offset: '54%', color: '#2F3B6C', opacity: 0.5 },
      { offset: '90%', color: '#648AFF', opacity: 1 },
      { offset: '100%', color: '#9ADDFF', opacity: 1 },
    ],
  },

  // Exact Figma Light Ice Card (reveal-card-a)
  glacier: {
    baseBackground:
      'radial-gradient(ellipse 130% 98% at 98% 7%, rgba(70, 123, 255, 0.5) 0%, rgba(70, 123, 255, 0) 72%), linear-gradient(156deg, #A2BFFF 0%, #DAFFFF 88%, #F8F8F8 100%)',
    border: 'rgba(255, 255, 255, 0.45)',
    starOpacity: 0.26,
    starGradientMatrix: 'matrix(-90 245 -277.797 -147.888 263 13)',
    starStops: [
      { offset: '0%', color: '#131730', opacity: 0 },
      { offset: '54%', color: '#2F3B6C', opacity: 0.5 },
      { offset: '90%', color: '#648AFF', opacity: 1 },
      { offset: '100%', color: '#9ADDFF', opacity: 1 },
    ],
  },

  // Deep Electric Cobalt with mirrored icy crystal cut
  'cobalt-prism': {
    baseBackground:
      'radial-gradient(circle at 18% 12%, rgba(154, 221, 255, 0.34) 0%, rgba(70, 123, 255, 0) 58%), linear-gradient(152deg, #131B45 0%, #2C48A6 48%, #567DE9 100%)',
    border: 'rgba(190, 228, 244, 0.32)',
    starOpacity: 0.58,
    starTransform: 'translate(332 0) scale(-1 1)',
    starGradientMatrix: 'matrix(-90 245 -277.797 -147.888 263 13)',
    starStops: [
      { offset: '0%', color: '#131730', opacity: 0 },
      { offset: '48%', color: '#567DE9', opacity: 0.45 },
      { offset: '86%', color: '#BEE4F4', opacity: 0.92 },
      { offset: '100%', color: '#FFFFFF', opacity: 1 },
    ],
  },

  // Frosted Periwinkle Mist with top-flipped crystal gleam
  'arctic-mist': {
    baseBackground:
      'radial-gradient(circle at 14% 92%, rgba(218, 255, 255, 0.72) 0%, rgba(149, 173, 250, 0) 64%), linear-gradient(140deg, #E2ECFF 0%, #9FB8FF 46%, #567DE9 100%)',
    border: 'rgba(255, 255, 255, 0.44)',
    starOpacity: 0.34,
    starTransform: 'translate(0 291) scale(1 -1)',
    starGradientMatrix: 'matrix(-90 245 -277.797 -147.888 263 13)',
    starStops: [
      { offset: '0%', color: '#2F3B6C', opacity: 0 },
      { offset: '55%', color: '#648AFF', opacity: 0.45 },
      { offset: '88%', color: '#DAFFFF', opacity: 0.9 },
      { offset: '100%', color: '#FFFFFF', opacity: 1 },
    ],
  },

  // Abyssal Navy with razor-bright glacial cyan lower shard
  'midnight-cyan': {
    baseBackground:
      'radial-gradient(circle at 82% 88%, rgba(145, 207, 255, 0.24) 0%, rgba(10, 13, 29, 0) 60%), linear-gradient(164deg, #050710 0%, #131730 56%, #24356B 100%)',
    border: 'rgba(154, 221, 255, 0.26)',
    starOpacity: 0.88,
    starTransform: 'translate(332 0) scale(-1 1)',
    starGradientMatrix: 'matrix(-90 245 -277.797 -147.888 263 13)',
    starStops: [
      { offset: '0%', color: '#050710', opacity: 0 },
      { offset: '58%', color: '#2F3B6C', opacity: 0.42 },
      { offset: '88%', color: '#8DAAFF', opacity: 0.95 },
      { offset: '100%', color: '#DAFFFF', opacity: 1 },
    ],
  },

  // Iridescent Select Shimmer (echoes the navbar CTA gradient)
  'aurora-ice': {
    baseBackground:
      'linear-gradient(138deg, #BEE4F4 0%, #8DAAFF 36%, #467BFF 74%, #1B2758 100%)',
    border: 'rgba(218, 255, 255, 0.38)',
    starOpacity: 0.44,
    starGradientMatrix: 'matrix(-90 245 -277.797 -147.888 263 13)',
    starStops: [
      { offset: '0%', color: '#19203C', opacity: 0 },
      { offset: '50%', color: '#95ADFA', opacity: 0.45 },
      { offset: '86%', color: '#DAFFFF', opacity: 0.92 },
      { offset: '100%', color: '#FFFFFF', opacity: 1 },
    ],
  },

  // Twilight Indigo-to-Platinum diagonal sweep with inverted deep facet
  'twilight-chrome': {
    baseBackground:
      'linear-gradient(128deg, #0E1329 0%, #2B3A73 46%, #648AFF 84%, #D3DDF8 100%)',
    border: 'rgba(180, 212, 255, 0.28)',
    starOpacity: 0.62,
    starTransform: 'translate(332 291) scale(-1 -1)',
    starGradientMatrix: 'matrix(-90 245 -277.797 -147.888 263 13)',
    starStops: [
      { offset: '0%', color: '#050710', opacity: 0 },
      { offset: '54%', color: '#131730', opacity: 0.55 },
      { offset: '90%', color: '#467BFF', opacity: 0.85 },
      { offset: '100%', color: '#BEE4F4', opacity: 0.95 },
    ],
  },

  // High-Key Pure Frost Crystal
  'frost-white': {
    baseBackground:
      'radial-gradient(circle at 86% 14%, rgba(138, 170, 255, 0.48) 0%, rgba(138, 170, 255, 0) 64%), linear-gradient(168deg, #F8F8F8 0%, #DAFFFF 34%, #A2BFFF 78%, #567DE9 100%)',
    border: 'rgba(255, 255, 255, 0.58)',
    starOpacity: 0.22,
    starTransform: 'translate(332 0) scale(-1 1)',
    starGradientMatrix: 'matrix(-90 245 -277.797 -147.888 263 13)',
    starStops: [
      { offset: '0%', color: '#19203C', opacity: 0 },
      { offset: '56%', color: '#467BFF', opacity: 0.42 },
      { offset: '90%', color: '#91CFFF', opacity: 0.88 },
      { offset: '100%', color: '#FFFFFF', opacity: 1 },
    ],
  },
};

interface CollectibleCardProps {
  variant: CardVariant;
}

export function CollectibleCard({ variant }: CollectibleCardProps) {
  const gradId = useId();
  const theme = CARD_THEMES[variant];

  return (
    <div
      className="collectible-card relative h-full w-full overflow-hidden rounded-[14px]"
      style={{
        backgroundImage: theme.baseBackground,
        boxShadow: `inset 0 0 0 1px ${theme.border}, 0 9px 21px rgba(2, 2, 8, 0.33), 0 37px 37px rgba(2, 2, 8, 0.28), 0 84px 51px rgba(2, 2, 8, 0.16)`,
      }}
    >
      <svg
        viewBox="66 12 200 267"
        width={200}
        height={267}
        fill="none"
        aria-hidden="true"
        className="pointer-events-none block h-full w-full"
      >
        <g transform={theme.starTransform}>
          <path
            d={SPIRIT_STAR_PATH}
            opacity={theme.starOpacity}
            fill={`url(#${gradId})`}
          />
        </g>
        <defs>
          <radialGradient
            id={gradId}
            cx="0"
            cy="0"
            r="1"
            gradientUnits="userSpaceOnUse"
            gradientTransform={theme.starGradientMatrix}
          >
            {theme.starStops.map((stop) => (
              <stop
                key={stop.offset}
                offset={stop.offset}
                stopColor={stop.color}
                stopOpacity={stop.opacity ?? 1}
              />
            ))}
          </radialGradient>
        </defs>
      </svg>
    </div>
  );
}
