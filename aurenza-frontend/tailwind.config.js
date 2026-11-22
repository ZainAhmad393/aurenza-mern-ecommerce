/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      // The code used py-18 / py-22 / pt-26 which Tailwind does not ship by default,
      // so those paddings were silently ignored. Adding them fixes the broken spacing.
      spacing: {
        18: '4.5rem',
        22: '5.5rem',
        26: '6.5rem',
      },
      colors: {
        bg: {
          primary: 'var(--bg-primary)',
          secondary: 'var(--bg-secondary)',
          tertiary: 'var(--bg-tertiary)',
        },
        card: 'var(--card-bg)',
        text: {
          primary: 'var(--text-primary)',
          secondary: 'var(--text-secondary)',
          muted: 'var(--text-muted)',
          gold: 'var(--text-gold)',
        },
        gold: {
          DEFAULT: 'var(--champagne-gold)',
          light: 'var(--champagne-light)',
        },
      },
      fontFamily: {
        display: ['Cormorant Garamond', 'serif'],
        body: ['Outfit', 'sans-serif'],
      },
      boxShadow: {
        gold: 'var(--gold-glow)',
      },
    },
  },
  plugins: [],
};
