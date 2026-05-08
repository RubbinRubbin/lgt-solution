import type { Config } from 'tailwindcss';
import animate from 'tailwindcss-animate';

const config: Config = {
  darkMode: 'class',
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // LGT brand palette — placeholder. Sostituibile facilmente dal design system.
        brand: {
          50: '#f3f7fb',
          100: '#e6eef7',
          200: '#c9dcec',
          300: '#9bbfdb',
          400: '#669cc6',
          500: '#3d7eb0',
          600: '#2c6595',
          700: '#26527a',
          800: '#234666',
          900: '#213c57',
          950: '#162639',
        },
        accent: {
          500: '#f59e0b',
          600: '#d97706',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [animate],
};

export default config;
