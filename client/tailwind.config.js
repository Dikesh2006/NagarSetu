/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        urban: {
          bg: '#060809',
          sidebar: '#101719',
          card: '#172124',
          surface: '#2C4348',
          border: '#303A3D',
        },
        tealpilot: {
          DEFAULT: '#23B4AC',
          hover: '#1D9B94',
          muted: '#193538',
        },
        goldpilot: {
          DEFAULT: '#C9A146',
          hover: '#B58F39',
          muted: '#2C2617',
        },
        ink: {
          primary: '#EDEEEF',
          secondary: '#A5A8A9',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      borderRadius: {
        card: '14px',
      },
    },
  },
  plugins: [],
};
