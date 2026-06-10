/** @type {import('tailwindcss').Config} */
module.exports = {
  presets: [require("nativewind/preset")],
  content: [
    "./app/**/*.{js,jsx,ts,tsx}",
    "./components/**/*.{js,jsx,ts,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        'deep-forest': '#0a1a0f',
        'dark-canopy': '#0f2415',
        'forest-floor': '#132a18',
        'moss-green': '#1a3a1f',
        'light-moss': '#8bc34a',
        'dappled-gold': '#d4a017',
        'bark-brown': '#5d4037',
        'white': '#f1f1f1',
        'glass-bg': 'rgba(15, 36, 21, 0.7)',
        'glass-border': 'rgba(139, 195, 74, 0.15)',
      }
    },
  },
  plugins: [],
}
