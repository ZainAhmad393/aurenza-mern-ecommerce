import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    path.join(__dirname, 'index.html'),
    path.join(__dirname, 'src/**/*.{js,jsx}'),
  ],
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