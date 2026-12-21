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
      paper: '#FFFFFF',
      ink: '#111111',
      vermilion: {
        DEFAULT: '#D7261E',
        dark: '#B01C15',
        tint: '#FDECEC',
      },
      // Semantic aliases mapped cleanly to Red & White so existing classes stay consistent
      violet: {
        DEFAULT: '#D7261E',
        deep: '#111111',
        light: '#D7261E',
        soft: '#FDECEC',
        tint: '#FDECEC',
      },
      neutral: {
        50: '#F7F7F7',
        100: '#F2F2F2',
        200: '#E5E5E5',
        300: '#D4D4D4',
        500: '#525252',
        700: '#2E2E2E',
      },
      status: {
        success: '#059669',
        warning: '#D97706',
        danger: '#DC2626',
      },
      white: '#FFFFFF',
    },
    fontFamily: {
      display: ['var(--font-inter)', 'system-ui', '-apple-system', 'sans-serif'],
      sans: ['var(--font-inter)', 'system-ui', '-apple-system', 'sans-serif'],
      mono: ['var(--font-jetbrains-mono)', 'ui-monospace', 'monospace'],
    },
    fontSize: {
      xs: ['12px', { lineHeight: '18px' }],
      sm: ['14px', { lineHeight: '21px' }],
      base: ['16px', { lineHeight: '25px' }],
      lg: ['20px', { lineHeight: '29px' }],
      xl: ['28px', { lineHeight: '34px' }],
      '2xl': ['36px', { lineHeight: '42px' }],
      '3xl': ['48px', { lineHeight: '54px' }],
      '4xl': ['64px', { lineHeight: '70px' }],
    },
    borderRadius: {
      none: '0px',
      xs: '8px',
      sm: '12px',
      md: '14px',
      lg: '14px',
      full: '9999px',
    },
    boxShadow: {
      none: 'none',
      glass: 'none',
      glow: 'none',
    },
    transitionDuration: {
      DEFAULT: '200ms',
      fast: '200ms',
      base: '250ms',
      slow: '350ms',
    },
    transitionTimingFunction: {
      editorial: 'cubic-bezier(0.22, 1, 0.36, 1)',
    },
  },
  plugins: [],
};

export default config;
