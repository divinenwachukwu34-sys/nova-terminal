/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        nova: {
          bg: '#0B0D12',
          surface: '#12151D',
          panel: '#191E28',
          line: '#232A37',
          violet: '#8B5CF6',
          cyan: '#22D3EE',
          green: '#22C55E',
          red: '#F43F5E',
          text: '#F1F5F9',
          muted: '#94A3B8',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Geist', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['"JetBrains Mono"', '"SFMono-Regular"', 'Consolas', 'monospace'],
      },
      borderRadius: {
        xl2: '14px',
      },
      boxShadow: {
        panel: '0 1px 0 0 rgba(255,255,255,0.03) inset, 0 12px 32px -16px rgba(0,0,0,0.7)',
        glow: '0 0 0 1px rgba(139,92,246,0.25), 0 8px 30px -12px rgba(139,92,246,0.55)',
      },
      keyframes: {
        ticker: {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' },
        },
        pulseDot: {
          '0%, 100%': { opacity: '1', transform: 'scale(1)' },
          '50%': { opacity: '0.35', transform: 'scale(0.8)' },
        },
        flashUp: {
          '0%': { backgroundColor: 'rgba(34,197,94,0.22)' },
          '100%': { backgroundColor: 'transparent' },
        },
        flashDown: {
          '0%': { backgroundColor: 'rgba(244,63,94,0.22)' },
          '100%': { backgroundColor: 'transparent' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-6px)' },
        },
      },
      animation: {
        ticker: 'ticker 60s linear infinite',
        'pulse-dot': 'pulseDot 2.4s ease-in-out infinite',
        'flash-up': 'flashUp 0.8s ease-out',
        'flash-down': 'flashDown 0.8s ease-out',
        float: 'float 8s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
