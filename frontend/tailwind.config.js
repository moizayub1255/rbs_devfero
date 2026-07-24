/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'media', // follows the OS/device theme automatically — no manual toggle
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Sora"', 'system-ui', 'sans-serif'],
        body: ['"Inter"', 'system-ui', 'sans-serif'],
      },
      colors: {
        royal: {
          50: '#eef1ff',
          100: '#dfe4ff',
          200: '#c1c9ff',
          300: '#9aa5ff',
          400: '#6f78ff',
          500: '#4a52f5',
          600: '#3538d6',
          700: '#2b2bad',
          800: '#242589',
          900: '#1f2170',
          950: '#141438',
        },
        surface: {
          light: '#f6f7fb',
          lightAlt: '#ffffff',
          dark: '#0b0e1a',
          darkAlt: '#12172b',
        },
      },
      boxShadow: {
        card: '0 1px 2px rgba(16, 24, 60, 0.06), 0 8px 24px -12px rgba(16, 24, 60, 0.12)',
        'card-dark': '0 1px 2px rgba(0,0,0,0.4), 0 8px 30px -12px rgba(0,0,0,0.6)',
        glow: '0 0 0 1px rgba(74, 82, 245, 0.35), 0 8px 30px -8px rgba(74, 82, 245, 0.45)',
      },
      borderRadius: {
        xl: '0.875rem',
        '2xl': '1.25rem',
      },
      keyframes: {
        fadeIn: { '0%': { opacity: 0, transform: 'translateY(4px)' }, '100%': { opacity: 1, transform: 'translateY(0)' } },
        popIn: { '0%': { opacity: 0, transform: 'scale(0.96)' }, '100%': { opacity: 1, transform: 'scale(1)' } },
      },
      animation: {
        fadeIn: 'fadeIn 0.18s ease-out',
        popIn: 'popIn 0.15s ease-out',
      },
    },
  },
  plugins: [],
};
