import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
  ],
  theme: {
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
      paper: '#FAF7F0',
      ink: '#111111',
      vermilion: {
        DEFAULT: '#D7261E',
        dark: '#B01C15',
        tint: '#F9E6E5',
      },
      neutral: {
        50: '#F5F1E6',
        100: '#ECE6D8',
        200: '#DDD6C5',
        300: '#C6BEB0',
        500: '#5C584F', // 6.4:1 contrast on #FAF7F0 (WCAG AA+)
        700: '#36332E', // 11.2:1 contrast on #FAF7F0 (WCAG AAA)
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
      base: ['16px', { lineHeight: '25px' }],
      lg: ['20px', { lineHeight: '29px' }],
      xl: ['28px', { lineHeight: '34px' }],
      '2xl': ['40px', { lineHeight: '46px' }],
      '3xl': ['64px', { lineHeight: '72px' }],
      '4xl': ['96px', { lineHeight: '104px' }],
    },
    extend: {
      spacing: {
        18: '72px',
        88: '352px',
      },
    },
    borderRadius: {
      none: '0px',
      xs: '2px',
      sm: '2px',
      md: '2px',
      full: '9999px',
    },
    boxShadow: {
      none: 'none',
      rule: '0 1px 0 0 #111111',
      offset: '4px 4px 0 0 #111111',
    },
    transitionDuration: {
      DEFAULT: '240ms',
      fast: '200ms',
      base: '320ms',
      slow: '520ms',
    },
    transitionTimingFunction: {
      editorial: 'cubic-bezier(0.22, 1, 0.36, 1)',
    },
  },
  plugins: [],
};

export default config;
