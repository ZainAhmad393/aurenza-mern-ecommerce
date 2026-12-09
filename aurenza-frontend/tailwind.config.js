/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    fontFamily: {
      display: ['Playfair Display', 'Cormorant Garamond', 'Georgia', 'serif'],
      sans: ['Jost', 'system-ui', 'sans-serif'],
      body: ['Jost', 'system-ui', 'sans-serif'],
      hand: ['Playfair Display', 'Georgia', 'serif'],
    },
    extend: {
      colors: {
        ivory: '#FBF7F2',
        blush: '#F4E4DE',
        emerald: '#0F3D33',
        rosegold: '#C98B7B',
        champagne: '#E8D5B0',
        espresso: '#231B17',
      },
    },
  },
  plugins: [],
};