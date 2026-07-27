/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#F2F2F0',
        panel: '#FFFFFF',
        ink: '#141413',
        muted: '#6B6B66',
        faint: '#9A9A94',
        hairline: '#E1E0DC',
        rule: '#CFCEC8',
        // Colour-checker patches, used for pipeline state only.
        patch: {
          neutral: '#8C8C88',
          amber: '#A8730A',
          blue: '#2F5D8C',
          green: '#3F6B4A',
          red: '#9B3B2E',
        },
      },
      fontFamily: {
        display: ['Archivo', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      borderRadius: { DEFAULT: '4px', sm: '2px', md: '4px', lg: '6px' },
      fontSize: {
        eyebrow: ['0.6875rem', { lineHeight: '1', letterSpacing: '0.12em' }],
        meta: ['0.75rem', { lineHeight: '1.4' }],
      },
      transitionDuration: { DEFAULT: '150ms' },
    },
  },
  plugins: [],
}
