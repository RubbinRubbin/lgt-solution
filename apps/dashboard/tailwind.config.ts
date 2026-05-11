import type { Config } from 'tailwindcss';
import animate from 'tailwindcss-animate';

const config: Config = {
  darkMode: 'class',
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Brand: midnight teal-blue, fiducia + competenza tecnica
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
        // Paper: bianchi caldi tipografici (no flat-white-AI-saas)
        paper: {
          DEFAULT: '#FAF7F2',
          50: '#FDFBF7',
          100: '#FAF7F2',
          200: '#F2EDE2',
          300: '#E8DFCE',
          400: '#C9BFAB',
        },
        // Ink: neri caldi, mai puri
        ink: {
          50: '#F5F4F0',
          100: '#E8E5DC',
          200: '#C7C2B6',
          300: '#8E897C',
          400: '#5C5848',
          500: '#3D3A2E',
          600: '#2A2820',
          700: '#1F1D17',
          800: '#16140F',
          900: '#0E0D09',
        },
        // Sun: l'accento "energia" — usato con parsimonia
        sun: {
          50: '#fff8eb',
          100: '#ffefcc',
          200: '#ffdb88',
          300: '#ffc145',
          400: '#ffab1b',
          500: '#f59e0b',
          600: '#d97706',
          700: '#b45309',
          800: '#92400e',
          900: '#78350f',
        },
        // Status colors (semantici, sobri)
        success: { 100: '#dcf3e3', 600: '#15803d', 800: '#166534' },
        danger: { 100: '#fde2e2', 600: '#dc2626', 800: '#991b1b' },
        warn: { 100: '#fef3c7', 600: '#d97706', 800: '#92400e' },
      },
      fontFamily: {
        // sans geometrico tecnico per display / numeri grandi (Space Grotesk)
        display: ['var(--font-display)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        // ui pulita (Inter)
        sans: ['var(--font-sans)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        // codici tecnici (POD, PDR, ID) e dati densi (JetBrains Mono)
        mono: ['var(--font-mono)', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      letterSpacing: {
        eyebrow: '0.18em',
      },
      maxWidth: {
        'page': '88rem',
        'reading': '42rem',
      },
      boxShadow: {
        'soft': '0 1px 0 rgba(22, 38, 57, 0.04), 0 0 0 1px rgba(22, 38, 57, 0.06)',
        'crisp': '0 0 0 1px rgba(22, 38, 57, 0.10)',
        'lift': '0 1px 2px rgba(22, 38, 57, 0.06), 0 8px 24px -8px rgba(22, 38, 57, 0.10)',
      },
      backgroundImage: {
        // griglia sottile tipo schema elettrico, solo in dev / debug
        'grid-fine':
          'linear-gradient(rgba(22, 38, 57, 0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(22, 38, 57, 0.03) 1px, transparent 1px)',
        // texture grain sottile per profondità
        'grain':
          "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0.09 0 0 0 0 0.15 0 0 0 0 0.22 0 0 0 0.05 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
      },
      animation: {
        'fade-up': 'fadeUp 600ms cubic-bezier(0.16, 1, 0.3, 1) both',
        'fade-in': 'fadeIn 400ms ease-out both',
      },
      keyframes: {
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
      },
    },
  },
  plugins: [animate],
};

export default config;
