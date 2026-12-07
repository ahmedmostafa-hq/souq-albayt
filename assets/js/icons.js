// أيقونات الأقسام (SVG عشان تظهر على أي جهاز من غير مشاكل خطوط)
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

export const CART_ICON = `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h3l2.6 11.2A2 2 0 0 0 9.6 16h8.2a2 2 0 0 0 2-1.6L21 7H6"/></svg>`;
