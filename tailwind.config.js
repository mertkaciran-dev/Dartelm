/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,jsx}', './components/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#F4F5F7',
        surface: '#FFFFFF',
        ink: '#0F172A',
        steel: '#526071',
        line: '#DDE2EA',
        heat: '#E3A72F',
        'heat-dark': '#C48A18',
      },
      fontFamily: {
        sans: ['var(--font-main)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        soft: '0 2px 10px rgba(15, 23, 42, 0.04), 0 1px 2px rgba(15, 23, 42, 0.06)',
        elevated: '0 12px 32px -4px rgba(15, 23, 42, 0.1), 0 4px 12px -2px rgba(15, 23, 42, 0.05)',
        glow: '0 0 0 3px rgba(227, 167, 47, 0.25)',
      },
    },
  },
  plugins: [],
}
