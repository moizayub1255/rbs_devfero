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
          50: '#f5f5ff',
          100: '#e9eafe',
          200: '#cfd1f8',
          300: '#aaacf2',
          400: '#8185ec',
          500: '#5055e8',
          600: '#3538d6',
          700: '#2f32b3',
          800: '#24266f',
          900: '#1b1d55',
          950: '#12143b',
        },
        surface: {
          light: '#e4e7ed',
          lightAlt: '#f5f6f8',
          dark: '#252a35',
          darkAlt: '#303744',
        },
      },
      boxShadow: {
        card: '0 1px 2px rgba(16, 24, 60, 0.04), 0 8px 24px -12px rgba(16, 24, 60, 0.09)',
        'card-dark': '0 1px 2px rgba(0,0,0,0.22), 0 8px 30px -12px rgba(0,0,0,0.34)',
        glow: '0 0 0 1px rgba(53, 56, 214, 0.25), 0 8px 30px -8px rgba(53, 56, 214, 0.38)',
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
