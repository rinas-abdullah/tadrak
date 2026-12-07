import type { Config } from 'tailwindcss';
import brand from './lib/brand.json';

// كل الألوان من الشعار (lib/brand.json يُولَّد بـ npm run brand) أو ألوان الحالات
const v = (name: string) => `rgb(var(--${name}-rgb) / <alpha-value>)`;
const names = Object.keys(brand.palette);
const colors: Record<string, string> = { transparent: 'transparent', current: 'currentColor' };
for (const n of names) colors[n.replace(/^brand-/, '').replace(/^state-/, '')] = v(n);

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    colors,
    extend: {
      fontFamily: { sans: ['var(--font-alexandria)', 'system-ui', 'sans-serif'], mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'] },
      borderRadius: { card: '22px' },
    },
  },
  plugins: [],
};
export default config;
