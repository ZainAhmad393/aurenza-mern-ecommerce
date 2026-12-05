/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    borderRadius: {
      none: '0px',
      sm: '0px',
      DEFAULT: '0px',
      md: '0px',
      lg: '0px',
      xl: '0px',
      '2xl': '0px',
      full: '0px',
    },
    boxShadow: {
      none: 'none',
      sm: 'none',
      DEFAULT: 'none',
      md: 'none',
      lg: 'none',
      xl: 'none',
    },
    fontFamily: {
      display: ['Outfit', 'system-ui', 'sans-serif'],
      sans: ['Plus Jakarta Sans', 'system-ui', 'sans-serif'],
      body: ['Plus Jakarta Sans', 'system-ui', 'sans-serif'],
      hand: ['Plus Jakarta Sans', 'system-ui', 'sans-serif'],
    },
    extend: {},
  },
  plugins: [],
};