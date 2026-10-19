/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class', // manual toggle
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Montserrat"', 'system-ui', 'sans-serif'],
        body: ['"Montserrat"', 'system-ui', 'sans-serif'],
      },
      colors: {
        royal: {
          50: '#eff6ff',
          100: '#dbeafe',
          200: '#bfdbfe',
          300: '#93c5fd',
          400: '#60a5fa',
          500: '#3b82f6',
          600: '#2563eb',
          700: '#1d4ed8',
          800: '#1e40af',
          900: '#1e3a8a',
          950: '#172554',
        },
        surface: {
          light: '#f1f5f9',
          lightAlt: '#ffffff',
          dark: '#0b1220',
          darkAlt: '#111c32',
        },
      },
      boxShadow: {
        card: '0 1px 2px rgba(16, 24, 60, 0.04), 0 8px 24px -12px rgba(16, 24, 60, 0.09)',
        'card-dark': '0 1px 2px rgba(0,0,0,0.22), 0 8px 30px -12px rgba(0,0,0,0.34)',
        glow: '0 0 0 1px rgba(37, 99, 235, 0.2), 0 8px 24px -8px rgba(37, 99, 235, 0.28)',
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
