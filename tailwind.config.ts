import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'Avenir', 'Helvetica', 'Arial', 'sans-serif'],
      },
      fontSize: {
        'display': ['40px', { lineHeight: '1.1', fontWeight: '700' }],
        'h1': ['32px', { lineHeight: '1.15', fontWeight: '700' }],
        'h2': ['28px', { lineHeight: '1.2', fontWeight: '700' }],
        'h3': ['24px', { lineHeight: '1.25', fontWeight: '600' }],
        'stat': ['22px', { lineHeight: '1.1', fontWeight: '700' }],
        'h4': ['18px', { lineHeight: '1.3', fontWeight: '600' }],
        'h5': ['15px', { lineHeight: '1.4', fontWeight: '600' }],
        'body': ['14px', { lineHeight: '1.5', fontWeight: '400' }],
        'h6': ['13px', { lineHeight: '1.4', fontWeight: '600' }],
        'body-sm': ['13px', { lineHeight: '1.5', fontWeight: '400' }],
        'body-xs': ['12px', { lineHeight: '1.4', fontWeight: '400' }],
        'label': ['11px', { lineHeight: '1.4', fontWeight: '500' }],
        'meta': ['10px', { lineHeight: '1.4', fontWeight: '500' }],
      },
      colors: {
        primary: {
          50: '#eef2ff',
          100: '#e0e7ff',
          200: '#c7d2fe',
          300: '#a5b4fc',
          400: '#818cf8',
          500: '#6366f1',
          600: '#4f46e5',
          700: '#4338ca',
          800: '#3730a3',
          900: '#312e81',
          950: '#1e1b4b',
        },
        ink: {
          strong: '#111827',
          DEFAULT: '#374151',
          muted: '#6b7280',
          subtle: '#9ca3af',
        },
      },
    },
  },
  plugins: [],
};

export default config;
