import type { Config } from 'tailwindcss';

// Token desain persis dari Figma "Hinggo" (halaman Design System #4:3)
const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        yellow: {
          50: '#FFFBEB',
          100: '#FFF3C4',
          200: '#FFE58A',
          500: '#FFC629',
          600: '#E5A800',
        },
        ink: '#1A1A1A',
        gray: {
          100: '#F6F6F4',
          200: '#EBEBEB',
          300: '#D9D9D9',
          500: '#8A8A8A',
          700: '#4B4B4B',
        },
        success: { DEFAULT: '#1F9D55', bg: '#E6F6EC' },
        danger: { DEFAULT: '#D64545', bg: '#FCEBEB' },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Plus Jakarta Sans', 'sans-serif'],
      },
      fontSize: {
        display: ['56px', '64px'],
        h1: ['40px', '48px'],
        h2: ['28px', '36px'],
        h3: ['20px', '28px'],
        'body-l': ['16px', '26px'],
        body: ['14px', '22px'],
        caption: ['12px', '16px'],
      },
      borderRadius: {
        card: '16px',
        tile: '20px',
        hero: '28px',
      },
    },
  },
  plugins: [],
};

export default config;