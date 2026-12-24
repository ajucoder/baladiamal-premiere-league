/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bpl: {
          navy: '#071426',
          black: '#050914',
          surface: '#0C1B33',
          card: '#0E203D',
          gold: '#D8AC45',
          goldLight: '#F2D078',
          purple: '#7547D8',
          purpleLight: '#9A72F0',
          red: '#E53935',
        },
      },
      fontFamily: {
        display: ['Oswald', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        gold: '0 0 32px -8px rgba(216, 172, 69, 0.45)',
        purple: '0 0 32px -8px rgba(117, 71, 216, 0.45)',
        live: '0 0 24px -6px rgba(229, 57, 53, 0.55)',
      },
    },
  },
  plugins: [],
};
