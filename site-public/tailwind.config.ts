import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './content/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
  ],
  theme: {
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
      paper: '#FFFFFF',
      ink: '#111111',
      vermilion: {
        DEFAULT: '#D7261E',
        dark: '#B01C15',
        tint: '#FDECEC',
      },
      neutral: {
        50: '#F7F7F7',
        100: '#EBEBEB',
        200: '#D4D4D4',
        300: '#B8B8B8',
        400: '#8F8F8F',
        500: '#525252', // > 7:1 contrast on #FFFFFF
        700: '#2E2E2E',
        800: '#1A1A1A',
      },
      white: '#FFFFFF',
    },
    fontFamily: {
      display: ['var(--font-anton)', 'Impact', 'sans-serif'],
      sans: ['var(--font-inter)', 'system-ui', '-apple-system', 'sans-serif'],
      mono: ['var(--font-jetbrains-mono)', 'ui-monospace', 'monospace'],
    },
    fontSize: {
      xs: ['12px', { lineHeight: '18px' }],
      sm: ['14px', { lineHeight: '21px' }],
      base: ['16px', { lineHeight: '26px' }],
      lg: ['20px', { lineHeight: '30px' }],
      xl: ['28px', { lineHeight: '34px' }],
      '2xl': ['40px', { lineHeight: '44px' }],
      '3xl': ['64px', { lineHeight: '68px' }],
      '4xl': ['96px', { lineHeight: '100px' }],
      '5xl': ['128px', { lineHeight: '132px' }],
    },
    borderRadius: {
      none: '0px',
      sm: '8px',
      card: '14px',
      full: '9999px',
    },
    boxShadow: {
      none: 'none',
    },
    extend: {
      transitionDuration: {
        fast: '200ms',
        page: '300ms',
        base: '420ms',
      },
      transitionTimingFunction: {
        editorial: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [],
};

export default config;
