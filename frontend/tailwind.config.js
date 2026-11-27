/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: {
          50: '#eef5f0',
          100: '#d5e7db',
          200: '#aed0ba',
          500: '#2d6a4f',
          600: '#1f513b',
          700: '#163e2d',
          800: '#113023',
          900: '#0c241a',
        },
        cream: {
          50: '#fbf9f3',
          100: '#f5efe2',
          200: '#e8dec8',
          300: '#d6c7a9',
        },
      },
    },
  },
  plugins: [],
}
