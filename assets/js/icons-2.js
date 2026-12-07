// أيقونات SVG (خطوط رفيعة) عشان تظهر على أي جهاز من غير مشاكل خطوط
const P = {
  'بقالة': '<path d="M7 8h10l-1.2 12H8.2L7 8Z"/><path d="M9.5 8V6.2a2.5 2.5 0 0 1 5 0V8"/>',
  'ألبان': '<path d="M9 3h6l1 3.5V21H8V6.5L9 3Z"/><path d="M8 10h8"/>',
  'مخبوزات': '<path d="M4 13c0-3 3.6-5 8-5s8 2 8 5-3.6 5-8 5-8-2-8-5Z"/><path d="M8 11.5c1.2-.6 2.5-.9 4-.9"/>',
  'مشروبات': '<path d="M10 2h4v3l1.5 2.5V22h-7V7.5L10 5V2Z"/><path d="M8.5 12h7"/>',
  'سناكس': '<path d="M7 3h10l1.5 18h-13L7 3Z"/><path d="M8.5 8.5h7"/>',
  'عناية': '<rect x="8" y="8" width="8" height="13" rx="2"/><path d="M11 8V5h2v3"/><path d="M13 5h3.5"/>',
  'مستلزمات': '<rect x="7" y="6" width="8" height="15" rx="2"/><path d="M15 10h2.5v4H15"/>',
  'خضار وفاكهة': '<path d="M12 8c3 0 5 2.2 5 5.5S14.8 21 12 21s-5-4.2-5-7.5S9 8 12 8Z"/><path d="M12 8c0-2 1-3.4 3-4"/>',
  'لحوم': '<path d="M14.5 4a4.5 4.5 0 0 1 0 9c-2.5 0-3.5-1.5-5-1.5S6 13 6 16a4 4 0 0 1-4-4c0-3 2-5 5-5 2 0 3-3 7.5-3Z"/>',
  'default': '<path d="M4 7h16l-1.5 12.5h-13L4 7Z"/><path d="M9 7V5.5a3 3 0 0 1 6 0V7"/>'
};

export function catIcon(cat, size = 34) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${P[cat] || P.default}</svg>`;
}

const N = {
  dashboard: '<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/>',
  pos: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2.5 3.5h3l2.6 11A2 2 0 0 0 10 16h8.2a2 2 0 0 0 2-1.6L21.5 7H6"/>',
  inventory: '<path d="M3 8.5 12 4l9 4.5-9 4.5-9-4.5Z"/><path d="M3 8.5v7L12 20l9-4.5v-7"/><path d="M12 13v7"/>',
  products: '<path d="M20.5 13.5 12 22l-9.5-9.5V3.5H12l8.5 10Z"/><circle cx="7.5" cy="7.5" r="1.4"/>',
  orders: '<path d="M6 2.5h12v19l-3-2-3 2-3-2-3 2v-19Z"/><path d="M9 7h6"/><path d="M9 11h6"/>',
  returns: '<path d="M4 9h11a5 5 0 0 1 0 10H8"/><path d="M8 4.5 3.5 9 8 13.5"/>',
  reports: '<path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-7"/><path d="M22 20H2"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M17 5.5a3 3 0 0 1 0 6"/><path d="M18 14.5a5.5 5.5 0 0 1 3.5 5"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2v.2a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 15a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 4.1V4a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9H22a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>'
};

export function navIcon(id, size = 20) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${N[id] || N.dashboard}</svg>`;
}

export const CART_ICON = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h3l2.6 11.2A2 2 0 0 0 9.6 16h8.2a2 2 0 0 0 2-1.6L21 7H6"/></svg>`;

export const EMPTY_ICON = `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16l-1.5 12.5h-13L4 7Z"/><path d="M9 7V5.5a3 3 0 0 1 6 0V7"/></svg>`;
