export const DEFAULT_THEME_COLORS = {
  sidebarBg: '#14261C',
  accentColor: '#8CE000',
  canvasBg: '#EFF4EE',
};

export const THEME_PRESETS = [
  {
    id: 'green-valley',
    name: 'Green Valley (Sesuai Gambar)',
    colors: { sidebarBg: '#14261C', accentColor: '#8CE000', canvasBg: '#EFF4EE' },
  },
  {
    id: 'sdit-pine',
    name: 'SDIT Mutiara Insan',
    colors: { sidebarBg: '#113E32', accentColor: '#1B6B50', canvasBg: '#F6F6F2' },
  },
  {
    id: 'cobalt-slate',
    name: 'Cobalt Profesional',
    colors: { sidebarBg: '#152538', accentColor: '#2D7399', canvasBg: '#EFF5FB' },
  },
  {
    id: 'charcoal-emerald',
    name: 'Charcoal Emerald',
    colors: { sidebarBg: '#18241E', accentColor: '#3AA655', canvasBg: '#F3F6F2' },
  },
];

function normalizeHex(hex, fallback) {
  if (typeof hex !== 'string') return fallback;
  const clean = hex.trim();
  return /^#[0-9A-Fa-f]{6}$/.test(clean) ? clean : fallback;
}

export function getContrastTextColor(hex) {
  const clean = normalizeHex(hex, '#8CE000');
  const r = parseInt(clean.slice(1, 3), 16);
  const g = parseInt(clean.slice(3, 5), 16);
  const b = parseInt(clean.slice(5, 7), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.58 ? '#111C18' : '#FFFFFF';
}

export function applyThemeCssVars(themeColors = {}) {
  if (typeof document === 'undefined') return;
  const sidebarBg = normalizeHex(themeColors?.sidebarBg, DEFAULT_THEME_COLORS.sidebarBg);
  const accentColor = normalizeHex(themeColors?.accentColor, DEFAULT_THEME_COLORS.accentColor);
  const canvasBg = normalizeHex(themeColors?.canvasBg, DEFAULT_THEME_COLORS.canvasBg);
  const accentFg = getContrastTextColor(accentColor);
  const sidebarFg = getContrastTextColor(sidebarBg);

  const root = document.documentElement;
  root.style.setProperty('--theme-sidebar', sidebarBg);
  root.style.setProperty('--theme-sidebar-fg', sidebarFg);
  root.style.setProperty('--theme-accent', accentColor);
  root.style.setProperty('--theme-accent-fg', accentFg);
  root.style.setProperty('--theme-canvas', canvasBg);
}
