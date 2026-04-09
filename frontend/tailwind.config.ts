import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        'deep-forest': 'var(--deep-forest)',
        'dark-canopy': 'var(--dark-canopy)',
        'forest-floor': 'var(--forest-floor)',
        'moss-green': 'var(--moss-green)',
        'light-moss': 'var(--light-moss)',
        'dappled-gold': 'var(--dappled-gold)',
        'bark-brown': 'var(--bark-brown)',
        'white': 'var(--white)',
        'glass-bg': 'var(--glass-bg)',
        'glass-border': 'var(--glass-border)',
      },
      backgroundImage: {
        'grad-gold': 'var(--grad-gold)',
        'grad-green': 'var(--grad-green)',
        'hero-bg': "url('/images/hero-bg.png')",
        'hero-gradient': "linear-gradient(rgba(10, 26, 15, 0.65), rgba(10, 26, 15, 0.75)), url('/images/hero-bg.png')",
        'glass-gradient': 'linear-gradient(145deg, rgba(20,50,25,0.97), rgba(10,30,15,0.98))',
      },
      boxShadow: {
        'soft': 'var(--shadow-soft)',
        'glow': 'var(--shadow-glow)',
      },
      borderRadius: {
        'sm': 'var(--radius-sm)',
        'md': 'var(--radius-md)',
        'lg': 'var(--radius-lg)',
        'xl': 'var(--radius-xl)',
      },
      keyframes: {
        pulseActive: {
          '0%': { boxShadow: '0 0 0 0 rgba(139, 195, 74, 0.4)' },
          '70%': { boxShadow: '0 0 0 10px rgba(139, 195, 74, 0)' },
          '100%': { boxShadow: '0 0 0 0 rgba(139, 195, 74, 0)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        fadeInUp: {
          'from': { opacity: '0', transform: 'translateY(20px)' },
          'to': { opacity: '1', transform: 'translateY(0)' },
        },
        slideIn: {
          'from': { transform: 'translateX(100%)', opacity: '0' },
          'to': { transform: 'translateX(0)', opacity: '1' },
        },
        fadeOut: {
          'from': { opacity: '1' },
          'to': { opacity: '0', transform: 'translateX(50px)' },
        },
        fadeInModal: {
          'from': { opacity: '0' },
          'to': { opacity: '1' },
        },
        spin: {
          '0%': { transform: 'rotate(0deg)' },
          '100%': { transform: 'rotate(360deg)' },
        },
        searchDropDown: {
          'from': { opacity: '0', transform: 'translateY(-8px)' },
          'to': { opacity: '1', transform: 'translateY(0)' },
        },
        bellPulse: {
          '0%, 100%': { transform: 'scale(1)' },
          '50%': { transform: 'scale(1.2)' },
        }
      },
      animation: {
        'pulse-active': 'pulseActive 2s infinite',
        'shimmer': 'shimmer 1.5s infinite',
        'fade-in-up': 'fadeInUp 0.8s ease-out forwards',
        'slide-in': 'slideIn 0.3s ease',
        'fade-out': 'fadeOut 0.3s ease 2.7s forwards',
        'fade-in-modal': 'fadeInModal 0.3s ease',
        'spin': 'spin 1s linear infinite',
        'search-dropdown': 'searchDropDown 0.2s ease-out',
        'bell-pulse': 'bellPulse 2s infinite',
      }
    },
  },
  plugins: [],
};

export default config;
