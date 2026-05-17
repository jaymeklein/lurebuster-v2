/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ['class'],
  content: ['./src/renderer/src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Rajdhani', 'sans-serif'],
        mono: ['"Share Tech Mono"', '"JetBrains Mono"', 'monospace'],
        display: ['Rajdhani', 'sans-serif'],
      },
      colors: {
        // Phosphor amber design system
        phosphor: {
          50:  '#fffbeb',
          100: '#fef3c7',
          200: '#fde68a',
          300: '#fcd34d',
          400: '#fbbf24',
          500: '#f59e0b',
          600: '#d97706',
          700: '#b45309',
          800: '#92400e',
          900: '#78350f',
        },
        surface: {
          base:    '#07080d',
          panel:   '#0c0e18',
          card:    '#10121f',
          raised:  '#141828',
          border:  '#1a1c2e',
          'border-bright': '#2a2d45',
        },
        ink: {
          primary:  '#e8e6d8',
          secondary:'#9fa3b8',
          muted:    '#4a4d65',
          dim:      '#2a2d45',
        },
        danger: {
          DEFAULT: '#dc2626',
          bright:  '#ef4444',
          dim:     'rgba(220,38,38,0.15)',
        },
        success: {
          DEFAULT: '#16a34a',
          bright:  '#22c55e',
          dim:     'rgba(22,163,74,0.15)',
        },
        warn: {
          DEFAULT: '#ca8a04',
          bright:  '#eab308',
          dim:     'rgba(202,138,4,0.15)',
        },
      },
      backgroundImage: {
        'dot-grid': 'radial-gradient(circle, rgba(26,28,46,0.8) 1px, transparent 1px)',
        'amber-glow': 'radial-gradient(ellipse at top, rgba(217,119,6,0.08) 0%, transparent 60%)',
      },
      backgroundSize: {
        'dot-grid': '24px 24px',
      },
      boxShadow: {
        'amber-glow': '0 0 12px rgba(217,119,6,0.25), 0 0 24px rgba(217,119,6,0.1)',
        'amber-glow-sm': '0 0 6px rgba(217,119,6,0.2)',
        'danger-glow': '0 0 12px rgba(220,38,38,0.3)',
        'inner-border': 'inset 0 0 0 1px rgba(217,119,6,0.2)',
      },
      animation: {
        'cursor-blink': 'cursor-blink 1.2s step-end infinite',
        'pulse-amber': 'pulse-amber 2s ease-in-out infinite',
        'scanline': 'scanline 8s linear infinite',
        'slide-in': 'slide-in 0.2s ease-out',
        'fade-in': 'fade-in 0.15s ease-out',
      },
      keyframes: {
        'cursor-blink': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0' },
        },
        'pulse-amber': {
          '0%, 100%': { boxShadow: '0 0 6px rgba(217,119,6,0.2)' },
          '50%': { boxShadow: '0 0 16px rgba(217,119,6,0.5), 0 0 32px rgba(217,119,6,0.2)' },
        },
        'scanline': {
          '0%': { transform: 'translateY(-100%)' },
          '100%': { transform: 'translateY(100vh)' },
        },
        'slide-in': {
          '0%': { transform: 'translateY(-4px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
      },
      borderRadius: {
        DEFAULT: '2px',
        sm: '1px',
        md: '3px',
        lg: '4px',
      },
    },
  },
  plugins: [],
}
