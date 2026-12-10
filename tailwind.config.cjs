/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: '#7545C8',
        darkPurple: '#4C268A',
        lightPurple: '#F3EDFF',
        canvas: '#FAF9FF',
        ink: '#25213A',
      },
      fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'] },
      boxShadow: { soft: '0 12px 40px rgba(76, 38, 138, 0.10)' },
    },
  },
  plugins: [],
};
