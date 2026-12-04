/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        background: '#09090b',
        surface: {
          DEFAULT: '#111114',
          card: '#16161a',
          glass: 'rgba(20, 20, 24, 0.9)',
          border: 'rgba(255, 255, 255, 0.08)'
        },
        brand: {
          cyan: '#3b82f6',
          emerald: '#10b981',
          rose: '#f43f5e',
          amber: '#f59e0b',
          violet: '#8b5cf6',
          indigo: '#6366f1'
        }
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'glow-cyan': '0 4px 20px -8px rgba(0, 0, 0, 0.65)',
        'glow-emerald': '0 4px 20px -8px rgba(0, 0, 0, 0.65)',
        'glow-rose': '0 4px 20px -8px rgba(0, 0, 0, 0.65)',
        'glow-violet': '0 4px 20px -8px rgba(0, 0, 0, 0.65)',
      }
    },
  },
  plugins: [],
}
