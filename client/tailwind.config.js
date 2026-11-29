/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['Manrope', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        sans: ['Manrope', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      /* Design tokens: near-black navy surfaces, electric-blue accent, cyan highlight.
         Warm colours are reserved for AQI severity (see utils/aqi.js). */
      colors: {
        ink: { 950: '#02050b', 900: '#04070f', 850: '#060b16', 800: '#09111f', 700: '#0f1a31', 600: '#172640' },
        accent: '#5b9dff',
        sky: { glow: '#3fd2ff' },
        aqi: { good: '#4ade80', moderate: '#facc15', poor: '#fb923c', veryPoor: '#ef4444', severe: '#a855f7' },
      },
      borderRadius: { panel: '14px' },
      boxShadow: {
        glow: '0 0 60px -12px rgba(63,210,255,0.35)',
        panel: '0 18px 50px -28px rgba(0,0,0,0.9)',
      },
      keyframes: {
        shimmer: { '100%': { transform: 'translateX(100%)' } },
        pulseRing: { '0%': { transform: 'scale(0.8)', opacity: 0.7 }, '100%': { transform: 'scale(2.2)', opacity: 0 } },
        floaty: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-4px)' } },
      },
      animation: { shimmer: 'shimmer 1.6s infinite', pulseRing: 'pulseRing 2.2s ease-out infinite', floaty: 'floaty 5s ease-in-out infinite' },
    },
  },
  plugins: [],
};
