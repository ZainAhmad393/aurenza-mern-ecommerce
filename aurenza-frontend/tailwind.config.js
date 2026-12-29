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
      display: ['Playfair Display', 'Georgia', 'serif'],
      sans: ['DM Sans', 'system-ui', 'sans-serif'],
      body: ['DM Sans', 'system-ui', 'sans-serif'],
      hand: ['Playfair Display', 'Georgia', 'serif'],
    },
    extend: {
      maxWidth: {
        container: '1280px',
      },
      borderRadius: {
        DEFAULT: '12px',
        sm: '12px',
        md: '12px',
        lg: '12px',
        xl: '12px',
      },
      colors: {
        ivory: '#12161C',
        stone: '#0E1B2E',
        emerald: '#14365D',
        gold: '#4A8FE7',
        'gold-text': '#8BB8F0',
        ink: '#F2F5F9',
        muted: '#93A4B8',
      },
    },
  },
  plugins: [],
};