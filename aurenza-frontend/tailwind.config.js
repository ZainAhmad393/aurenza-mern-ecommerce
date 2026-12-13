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
        ivory: '#FAF8F4',
        stone: '#F2EFE8',
        emerald: '#0F3D33',
        gold: '#C4A259',
        'gold-text': '#785D22',
        ink: '#181816',
        muted: '#63615B',
      },
    },
  },
  plugins: [],
};