import defaultTheme from 'tailwindcss/defaultTheme';

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  darkMode: 'class', // Future-proof dark mode support
  theme: {
    extend: {
      colors: {
        // Brand & Surface Colors (Supports opacity modifiers like bg-urban-card/80)
        urban: {
          bg: 'rgb(var(--color-urban-bg) / <alpha-value>)',
          sidebar: 'rgb(var(--color-urban-sidebar) / <alpha-value>)',
          card: 'rgb(var(--color-urban-card) / <alpha-value>)',
          surface: 'rgb(var(--color-urban-surface) / <alpha-value>)',
          border: 'rgb(var(--color-urban-border) / <alpha-value>)',
        },
        tealpilot: {
          DEFAULT: 'rgb(var(--color-teal-default) / <alpha-value>)',
          hover: 'rgb(var(--color-teal-hover) / <alpha-value>)',
          muted: 'rgb(var(--color-teal-muted) / <alpha-value>)',
        },
        goldpilot: {
          DEFAULT: 'rgb(var(--color-gold-default) / <alpha-value>)',
          hover: 'rgb(var(--color-gold-hover) / <alpha-value>)',
          muted: 'rgb(var(--color-gold-muted) / <alpha-value>)',
        },
        ink: {
          primary: 'rgb(var(--color-ink-primary) / <alpha-value>)',
          secondary: 'rgb(var(--color-ink-secondary) / <alpha-value>)',
        },
      },
      fontFamily: {
        // Automatically includes all fallback system fonts
        sans: ['Inter', ...defaultTheme.fontFamily.sans],
        mono: ['JetBrains Mono', ...defaultTheme.fontFamily.mono],
      },
      borderRadius: {
        card: '0.875rem', // 14px in rem (better for accessibility & zoom scaling)
      },
      boxShadow: {
        // Custom subtle shadows matching your dark theme
        card: '0 4px 20px -2px rgba(0, 0, 0, 0.4)',
        glow: '0 0 15px rgba(35, 180, 172, 0.25)',
      },
    },
  },
  plugins: [],
};
