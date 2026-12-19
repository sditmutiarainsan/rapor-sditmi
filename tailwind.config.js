/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,jsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        // Helix Botanical & Clinical Solid Palette (No gradients)
        navy: {
          700: '#1C352D',
          800: '#111C18',
          900: '#0A1310',
        },
        forest: {
          700: '#164F40',
          800: '#113E32',
          900: '#0B2B22',
        },
        cobalt: {
          50: '#EDF4F8',
          100: '#D9E8F0',
          500: '#2D7399',
          600: '#215B7C',
          700: '#194762',
        },
        primary: {
          50: '#EEF6F0',
          100: '#DCEADF',
          200: '#B8D7C1',
          300: '#83BC96',
          400: '#49986B',
          500: '#1B6B50',
          600: '#165B44',
          700: '#113E32',
          800: '#0D3027',
          900: '#09221B',
        },
        pastel: {
          mint: '#EEF6F0',
          sky: '#EDF4F8',
          seafoam: '#EBF5F3',
          sand: '#F7F3EA',
          cream: '#F6F6F2',
        },
      },
      boxShadow: {
        soft: '0 8px 28px -6px rgba(17, 28, 24, 0.06)',
        card: '0 2px 10px -2px rgba(17, 28, 24, 0.04), 0 1px 2px 0 rgba(17, 28, 24, 0.03)',
      },
    },
  },
  plugins: [],
};
