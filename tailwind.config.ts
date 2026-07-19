import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        // Calm clinical palette — teal accent reads "medical" without being sterile.
        bg: {
          DEFAULT: '#0b1120',
          soft: '#0f172a',
          panel: '#131c31',
        },
        accent: {
          DEFAULT: '#2dd4bf',
          muted: '#0f766e',
          soft: '#134e4a',
        },
        line: 'rgba(148, 163, 184, 0.12)',
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'monospace'],
      },
      keyframes: {
        'pulse-dot': {
          '0%, 100%': { opacity: '0.4', transform: 'scale(0.85)' },
          '50%': { opacity: '1', transform: 'scale(1)' },
        },
      },
      animation: {
        'pulse-dot': 'pulse-dot 1.2s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};

export default config;
