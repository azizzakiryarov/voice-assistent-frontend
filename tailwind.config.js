/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        accent: { DEFAULT: '#b93c0a', dark: '#9a3208' },
        rest: '#15492a',
      },
      keyframes: {
        'slide-in': {
          from: { transform: 'translateX(var(--slide-from, 100%))', opacity: '0' },
        },
      },
      animation: {
        'slide-in': 'slide-in 0.3s ease-out',
      },
    },
  },
  plugins: [],
}
