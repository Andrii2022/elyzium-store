import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Database,
  Heart,
  Layers,
  Lock,
  Package,
  Search,
  Settings,
  ShoppingBag,
  Sparkles,
  Tag,
  Trash2,
  Truck,
  User,
  Users,
} from 'lucide-react';

const STORAGE_KEY = 'elyzium_state_v1';
const DESIGN_BACKUP_KEY = 'elyzium_design_backup_v1';
const DESIGN_COOKIE_KEY = 'elyzium_design_v1';
const WINDOW_NAME_PREFIX = 'ELYZIUM_DESIGN_BACKUP:';

const readCookieValue = (name) => {
  try {
    if (typeof document === 'undefined' || !document.cookie) return '';
    const parts = document.cookie.split(';');
    for (const part of parts) {
      const trimmed = part.trim();
      if (trimmed.startsWith(`${name}=`)) {
        return decodeURIComponent(trimmed.slice(name.length + 1));
      }
    }
  } catch {
    // Ignore cookie errors
  }
  return '';
};

const writeCookieValue = (name, value) => {
  try {
    if (typeof document === 'undefined') return;
    const encoded = encodeURIComponent(value);
    if (encoded.length > 3500) return;
    document.cookie = `${name}=${encoded}; path=/; max-age=31536000; SameSite=Lax`;
  } catch {
    // Ignore cookie errors
  }
};

const safeParseJson = (raw) => {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
};

const readBackupDesign = () => {
  const candidates = [];

  try {
    candidates.push(safeParseJson(localStorage.getItem(DESIGN_BACKUP_KEY)));
  } catch {
    // Ignore localStorage errors
  }

  try {
    if (typeof sessionStorage !== 'undefined') {
      candidates.push(safeParseJson(sessionStorage.getItem(DESIGN_BACKUP_KEY)));
    }
  } catch {
    // Ignore sessionStorage errors
  }

  try {
    if (typeof window !== 'undefined' && typeof window.name === 'string') {
      const idx = window.name.indexOf(WINDOW_NAME_PREFIX);
      if (idx !== -1) {
        const jsonPart = window.name.slice(idx + WINDOW_NAME_PREFIX.length);
        candidates.push(safeParseJson(jsonPart));
      }
    }
  } catch {
    // Ignore window.name parse errors
  }

  candidates.push(safeParseJson(readCookieValue(DESIGN_COOKIE_KEY)));

  const valid = candidates.filter(Boolean);
  if (valid.length === 0) return null;

  valid.sort((a, b) => (Number(b.savedAt) || 0) - (Number(a.savedAt) || 0));
  return valid[0];
};

const writeBackupDesign = (cms, festiveEnabled, badges) => {
  const backupPayload = {
    cms,
    festiveEnabled: Boolean(festiveEnabled),
    badges: Array.isArray(badges) ? badges : undefined,
    savedAt: Date.now(),
  };
  const serialized = JSON.stringify(backupPayload);

  try {
    localStorage.setItem(DESIGN_BACKUP_KEY, serialized);
  } catch {
    // Ignore storage quota or private mode errors
  }

  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(DESIGN_BACKUP_KEY, serialized);
    }
  } catch {
    // Ignore sessionStorage errors
  }

  try {
    if (typeof window !== 'undefined') {
      window.name = `${WINDOW_NAME_PREFIX}${serialized}`;
    }
  } catch {
    // Ignore window.name errors
  }

  writeCookieValue(DESIGN_COOKIE_KEY, serialized);
};

const DEFAULT_CATEGORIES = [
  { id: 'cat-all', name: 'Усе', children: [] },
  {
    id: 'cat-clothing',
    name: 'Одяг',
    children: [
      { id: 'sub-trenches', name: 'Тренчі', children: [] },
      { id: 'sub-jackets', name: 'Жакети', children: [] },
      { id: 'sub-dresses', name: 'Сукні', children: [] },
    ],
  },
  {
    id: 'cat-bags',
    name: 'Сумки',
    children: [
      { id: 'sub-structured', name: 'Структуровані', children: [] },
      { id: 'sub-clutches', name: 'Клачі', children: [] },
    ],
  },
];

const normalizeCategoryTree = (nodes) => {
  if (!Array.isArray(nodes) || nodes.length === 0) return DEFAULT_CATEGORIES;
  return nodes.map((node, idx) => {
    const rawChildren = Array.isArray(node?.children)
      ? node.children
      : Array.isArray(node?.subcategories)
      ? node.subcategories.map((sub, subIdx) =>
          typeof sub === 'string'
            ? { id: `${node?.id || `cat-${idx}`}-sub-${subIdx}`, name: sub, children: [] }
            : sub
        )
      : [];
    return {
      id: node?.id || `cat-${idx}-${Date.now()}`,
      name: String(node?.name || ''),
      children: normalizeCategoryTreeChildren(rawChildren),
    };
  });
};

const normalizeCategoryTreeChildren = (nodes) => {
  if (!Array.isArray(nodes)) return [];
  return nodes.map((node, idx) => {
    if (typeof node === 'string') {
      return { id: `sub-${idx}-${Math.random().toString(36).slice(2, 7)}`, name: node, children: [] };
    }
    return {
      id: node?.id || `sub-${idx}-${Math.random().toString(36).slice(2, 7)}`,
      name: String(node?.name || ''),
      children: normalizeCategoryTreeChildren(node?.children || []),
    };
  });
};

const findNodePathByName = (nodes, targetName, path = []) => {
  for (const node of nodes || []) {
    const nextPath = [...path, node.name];
    if (node.name === targetName) return nextPath;
    const found = findNodePathByName(node.children || [], targetName, nextPath);
    if (found) return found;
  }
  return null;
};

const collectSubtreeNames = (node) => {
  const names = new Set();
  const walk = (curr) => {
    if (!curr) return;
    if (curr.name) names.add(curr.name);
    (curr.children || []).forEach(walk);
  };
  walk(node);
  return names;
};

const findNodeByName = (nodes, targetName) => {
  for (const node of nodes || []) {
    if (node.name === targetName) return node;
    const found = findNodeByName(node.children || [], targetName);
    if (found) return found;
  }
  return null;
};

const DEFAULT_PALETTE = {
  bg: '#0B0B0D',
  surface: '#121216',
  border: '#2A2A30',
  text: '#F4F1EA',
  muted: '#A8A298',
  accent: '#D4AF7A',
};

const DESIGN_PRESETS = [
  {
    id: 'dark_premium',
    label: 'Темний преміум',
    uiFont: 'Inter',
    baseFontSize: 16,
    palette: {
      bg: '#0B0B0D',
      surface: '#121216',
      border: '#2A2A30',
      text: '#F4F1EA',
      muted: '#A8A298',
      accent: '#D4AF7A',
    },
  },
  {
    id: 'light_minimal',
    label: 'Світлий мінімалізм',
    uiFont: 'Manrope',
    baseFontSize: 16,
    palette: {
      bg: '#F7F5F2',
      surface: '#FFFFFF',
      border: '#E2DDD5',
      text: '#1A1816',
      muted: '#6B655E',
      accent: '#8B6B4A',
    },
  },
  {
    id: 'warm_atlas',
    label: 'Теплий атлас',
    uiFont: 'Playfair Display',
    baseFontSize: 17,
    palette: {
      bg: '#18120E',
      surface: '#241B15',
      border: '#443328',
      text: '#F7EDE2',
      muted: '#C2AD99',
      accent: '#E2A86F',
    },
  },
  {
    id: 'emerald',
    label: 'Смарагдовий',
    uiFont: 'Montserrat',
    baseFontSize: 16,
    palette: {
      bg: '#071412',
      surface: '#0D211E',
      border: '#1E3D37',
      text: '#EFF7F5',
      muted: '#9AB8B2',
      accent: '#5FD1B8',
    },
  },
];

const FESTIVE_THEMES = [
  {
    id: 'none',
    label: 'Без оформлення',
    badge: '',
    bg: '#0B0B0D',
    surface: '#121216',
    border: '#2A2A30',
    accent: '#D4AF7A',
    glow: 'none',
    marqueeBg: '#121216',
    marqueeTextColor: '#D4AF7A',
    marqueeBorderColor: '#2A2A30',
    particle: '',
    particleColor: '#D4AF7A',
  },
  {
    id: 'new_year',
    label: 'Новий рік та Різдво',
    badge: '❄ Winter Atelier · Holiday Edit',
    bg: '#090C12',
    surface: '#101622',
    border: '#243247',
    accent: '#E8CFA2',
    glow: 'radial-gradient(circle at 20% 0%, rgba(168,210,255,0.16), transparent 45%), radial-gradient(circle at 85% 15%, rgba(232,207,162,0.14), transparent 40%)',
    marqueeBg: '#0E1524',
    marqueeTextColor: '#F3DFB8',
    marqueeBorderColor: '#364A66',
    particle: '❄',
    particleColor: '#CFE4FF',
  },
  {
    id: 'valentines',
    label: 'День святого Валентина',
    badge: '♡ Valentine Capsule',
    bg: '#130A0E',
    surface: '#1E1017',
    border: '#472333',
    accent: '#F29CB1',
    glow: 'radial-gradient(circle at 18% 5%, rgba(242,156,177,0.22), transparent 45%), radial-gradient(circle at 82% 10%, rgba(190,45,88,0.18), transparent 45%)',
    marqueeBg: '#230F18',
    marqueeTextColor: '#FFC2D1',
    marqueeBorderColor: '#5C293D',
    particle: '♡',
    particleColor: '#F29CB1',
  },
  {
    id: 'spring_8m',
    label: 'Весна / 8 Березня',
    badge: '✿ Spring Bloom Edit',
    bg: '#0F0B14',
    surface: '#181222',
    border: '#3A2C4E',
    accent: '#E2B4F5',
    glow: 'radial-gradient(circle at 20% 0%, rgba(226,180,245,0.20), transparent 45%), radial-gradient(circle at 80% 15%, rgba(247,198,218,0.16), transparent 42%)',
    marqueeBg: '#1C1428',
    marqueeTextColor: '#F0D6FA',
    marqueeBorderColor: '#4B3966',
    particle: '✿',
    particleColor: '#E2B4F5',
  },
  {
    id: 'easter',
    label: 'Великдень',
    badge: '☼ Easter Light Edition',
    bg: '#11100A',
    surface: '#1B1910',
    border: '#423B24',
    accent: '#EED68A',
    glow: 'radial-gradient(circle at 50% 0%, rgba(238,214,138,0.20), transparent 50%), radial-gradient(circle at 85% 20%, rgba(178,214,160,0.14), transparent 40%)',
    marqueeBg: '#1E1B11',
    marqueeTextColor: '#F7E5A8',
    marqueeBorderColor: '#52492A',
    particle: '✦',
    particleColor: '#EED68A',
  },
  {
    id: 'vyshyvanka',
    label: 'День Вишиванки / України',
    badge: '◈ Heritage Edition',
    bg: '#0A0F14',
    surface: '#111A24',
    border: '#24415E',
    accent: '#F2C94C',
    glow: 'radial-gradient(circle at 15% 0%, rgba(45,122,224,0.24), transparent 48%), radial-gradient(circle at 85% 12%, rgba(242,201,76,0.20), transparent 42%)',
    marqueeBg: '#102033',
    marqueeTextColor: '#FFD866',
    marqueeBorderColor: '#2B517A',
    particle: '◈',
    particleColor: '#F2C94C',
  },
  {
    id: 'summer_drop',
    label: 'Літній сезон / Resort',
    badge: '☀ Summer Resort Drop',
    bg: '#081213',
    surface: '#0F1F21',
    border: '#1F4247',
    accent: '#76E2DA',
    glow: 'radial-gradient(circle at 22% 0%, rgba(118,226,218,0.20), transparent 45%), radial-gradient(circle at 82% 10%, rgba(247,208,124,0.16), transparent 42%)',
    marqueeBg: '#0E2427',
    marqueeTextColor: '#A1F0EA',
    marqueeBorderColor: '#255259',
    particle: '☀',
    particleColor: '#76E2DA',
  },
  {
    id: 'first_september',
    label: 'Перше вересня',
    badge: '❦ Back to Atelier · September Edit',
    bg: '#0E0D09',
    surface: '#18150E',
    border: '#4A3E24',
    accent: '#E3B868',
    glow: 'radial-gradient(circle at 15% 0%, rgba(227,184,104,0.26), transparent 48%), radial-gradient(circle at 85% 18%, rgba(164,96,52,0.22), transparent 46%)',
    marqueeBg: '#1C170D',
    marqueeTextColor: '#F5D89A',
    marqueeBorderColor: '#614F2A',
    particle: '❦',
    particleColor: '#E3B868',
  },
  {
    id: 'halloween',
    label: 'Хелловін',
    badge: '☾ Midnight Halloween',
    bg: '#110B07',
    surface: '#1B110B',
    border: '#4A2814',
    accent: '#FF8A3D',
    glow: 'radial-gradient(circle at 18% 0%, rgba(255,138,61,0.22), transparent 45%), radial-gradient(circle at 82% 15%, rgba(140,62,255,0.16), transparent 42%)',
    marqueeBg: '#1F120A',
    marqueeTextColor: '#FFB078',
    marqueeBorderColor: '#633519',
    particle: '☾',
    particleColor: '#FF8A3D',
  },
  {
    id: 'autumn_sale',
    label: 'Осінній сезон / Black Friday',
    badge: '◆ Black Friday Exclusive',
    bg: '#0D0908',
    surface: '#18110F',
    border: '#4D2C20',
    accent: '#E08E5A',
    glow: 'radial-gradient(circle at 25% 0%, rgba(224,142,90,0.22), transparent 46%), radial-gradient(circle at 80% 10%, rgba(181,72,56,0.18), transparent 44%)',
    marqueeBg: '#1D120E',
    marqueeTextColor: '#F2AE80',
    marqueeBorderColor: '#663827',
    particle: '◆',
    particleColor: '#E08E5A',
  },
  {
    id: 'cyber_monday',
    label: 'Cyber Monday',
    badge: '⚡ Cyber Edit',
    bg: '#070912',
    surface: '#0F1324',
    border: '#253161',
    accent: '#7C9CFF',
    glow: 'radial-gradient(circle at 20% 0%, rgba(124,156,255,0.24), transparent 45%), radial-gradient(circle at 85% 15%, rgba(168,85,247,0.18), transparent 42%)',
    marqueeBg: '#0E142B',
    marqueeTextColor: '#A8BFFF',
    marqueeBorderColor: '#324385',
    particle: '⚡',
    particleColor: '#7C9CFF',
  },
];

const INITIAL_STATE = {
  cms: {
    brandName: 'ELYZIUM',
    logoText: 'ELYZIUM',
    logoUrl: '',
    logoStyle: {
      fontFamily: "'Bodoni Moda', 'Didot', 'Playfair Display', Georgia, serif",
      fontSize: 36,
      color: '',
      fontWeight: '400',
      fontStyle: 'normal',
      letterSpacing: '0.34em',
    },
    marqueeEnabled: true,
    marqueeText:
      'ELYZIUM ATELIER · Повна оплата — безкоштовна доставка Новою Поштою · Накладений платіж — завдаток 150 грн · Нові капсули жіночого одягу та сумок',
    marqueeItems: [
      'ELYZIUM ATELIER · Повна оплата — безкоштовна доставка Новою Поштою',
      'Накладений платіж — завдаток 150 грн',
      'Нові капсули жіночого одягу та сумок',
    ],
    marqueeBg: '#121216',
    marqueeTextColor: '#D4AF7A',
    marqueeBorderColor: '#2A2A30',
    themePalette: { ...DEFAULT_PALETTE },
    typography: {
      logoTracking: '0.34em',
      uiFont: 'Inter',
      baseFontSize: 16,
    },
    footerSocialLinks: [
      { id: 'soc-ig', label: 'Instagram', url: 'https://instagram.com' },
      { id: 'soc-tt', label: 'TikTok', url: 'https://tiktok.com' },
      { id: 'soc-tg', label: 'Telegram', url: 'https://t.me' },
    ],
    footerInfoLinks: [
      { id: 'inf-1', label: 'Оплата та доставка', pageSlug: 'payment' },
      { id: 'inf-2', label: 'Обмін і повернення', pageSlug: 'returns' },
      { id: 'inf-3', label: 'Контакти', pageSlug: 'contacts' },
      { id: 'inf-4', label: 'Публічна оферта', pageSlug: 'offer' },
      { id: 'inf-5', label: 'Політика конфіденційності', pageSlug: 'privacy' },
    ],
    accentColor: '#D4AF7A',
    pageSize: 12,
    festiveTheme: 'new_year',
    heroKicker: 'ELYZIUM · Ательє',
    heroTitle: 'Тиха розкіш у кожній лінії.',
    heroSubtitle:
      'Кураторська селекція жіночого одягу та сумок з прямою доставкою від перевірених ательє.',
    heroBannerUrl: '',
    heroStyle: {
      fontFamily: "'Bodoni Moda', 'Didot', 'Playfair Display', Georgia, serif",
      fontSize: 60,
      fontStyle: 'normal',
      fontWeight: '400',
      textAlign: 'left',
    },
    categories: DEFAULT_CATEGORIES,
    sections: {
      heroVisible: true,
      editorialBannerVisible: true,
      footerSocialVisible: true,
      extraBlocks: [],
    },
  },
  badges: [
    { id: 'b-new', label: 'Новинка', bg: '#D4AF7A', color: '#0B0B0D' },
    { id: 'b-hit', label: 'Хіт', bg: '#2A2A30', color: '#F4F1EA' },
  ],
  products: [
    {
      id: 'p-1',
      name: 'Тренч Atelier Noir',
      category: 'Одяг',
      subcategory: 'Тренчі',
      price: 4850,
      badgeId: 'b-new',
      colors: ['#0B0B0D', '#D4AF7A', '#6E665F'],
      inStock: true,
    },
    {
      id: 'p-2',
      name: 'Сумка Sculpted Champagne',
      category: 'Сумки',
      subcategory: 'Структуровані',
      price: 3400,
      badgeId: 'b-hit',
      colors: ['#D4AF7A', '#18181D'],
      inStock: true,
    },
    {
      id: 'p-3',
      name: 'Жакет Silk Contour',
      category: 'Одяг',
      subcategory: 'Жакети',
      price: 2950,
      badgeId: 'b-new',
      colors: ['#F4F1EA', '#0B0B0D'],
      inStock: true,
    },
    {
      id: 'p-4',
      name: 'Клатч Velvet Vault',
      category: 'Сумки',
      subcategory: 'Клачі',
      price: 2100,
      badgeId: 'b-hit',
      colors: ['#0B0B0D'],
      inStock: false,
    },
  ],
  orders: [
    { id: 'EZ-1041', customer: 'Олена К.', total: 4850, status: 'Виконано', supplier: 'Atelier Kyiv' },
    { id: 'EZ-1042', customer: 'Марія С.', total: 3400, status: 'Нове', supplier: 'Maison Lviv' },
  ],
  cart: [],
};

const formatPrice = (value) =>
  `${Math.round(Number(value) || 0)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} грн`;

const createEditorialPhotoDataUrl = (title, accentHex, tag) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000" viewBox="0 0 800 1000">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#17171C"/>
        <stop offset="55%" stop-color="#0D0D10"/>
        <stop offset="100%" stop-color="#1E1A14"/>
      </linearGradient>
      <radialGradient id="glow" cx="50%" cy="38%" r="48%">
        <stop offset="0%" stop-color="${accentHex}" stop-opacity="0.28"/>
        <stop offset="100%" stop-color="#0B0B0D" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="800" height="1000" fill="url(#bg)"/>
    <rect width="800" height="1000" fill="url(#glow)"/>
    <rect x="44" y="44" width="712" height="912" fill="none" stroke="${accentHex}" stroke-opacity="0.35" stroke-width="1.5"/>
    <text x="400" y="130" text-anchor="middle" fill="${accentHex}" font-family="Georgia, serif" font-size="22" letter-spacing="10">ELYZIUM</text>
    <path d="M400 250 C475 250 515 320 522 420 L575 730 L225 730 L278 420 C285 320 325 250 400 250 Z" fill="none" stroke="#F4F1EA" stroke-opacity="0.65" stroke-width="2.5"/>
    <line x1="400" y1="250" x2="400" y2="730" stroke="${accentHex}" stroke-opacity="0.4" stroke-width="1.2"/>
    <text x="400" y="825" text-anchor="middle" fill="#F4F1EA" font-family="Georgia, serif" font-size="30" letter-spacing="3">${title}</text>
    <text x="400" y="870" text-anchor="middle" fill="#A8A298" font-family="Inter, sans-serif" font-size="16" letter-spacing="6">${tag}</text>
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
};

const PRODUCT_PHOTOS = {
  'p-1': createEditorialPhotoDataUrl('Atelier Noir', '#D4AF7A', 'COAT ARCHIVE'),
  'p-2': createEditorialPhotoDataUrl('Sculpted Bag', '#D4AF7A', 'LEATHER EDIT'),
  'p-3': createEditorialPhotoDataUrl('Silk Contour', '#E5C99B', 'ATELIER 01'),
  'p-4': createEditorialPhotoDataUrl('Velvet Vault', '#C5A065', 'EVENING CAPSULE'),
};

const createHeroBannerDataUrl = (accentHex = '#D4AF7A') => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="720" viewBox="0 0 1600 720">
    <defs>
      <linearGradient id="hbg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#171614"/>
        <stop offset="50%" stop-color="#0D0E12"/>
        <stop offset="100%" stop-color="#1E1812"/>
      </linearGradient>
      <radialGradient id="hglow1" cx="78%" cy="38%" r="45%">
        <stop offset="0%" stop-color="${accentHex}" stop-opacity="0.28"/>
        <stop offset="100%" stop-color="#0B0B0D" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="1600" height="720" fill="url(#hbg)"/>
    <rect width="1600" height="720" fill="url(#hglow1)"/>

    <g opacity="0.92">
      <rect x="820" y="54" width="220" height="612" rx="18" fill="#141312" stroke="${accentHex}" stroke-opacity="0.26"/>
      <circle cx="930" cy="185" r="24" fill="${accentHex}" fill-opacity="0.22" stroke="${accentHex}" stroke-opacity="0.65" stroke-width="1.5"/>
      <path d="M908 228 Q930 218 952 228 L982 360 L962 366 L972 565 L888 565 L898 366 L878 360 Z" fill="${accentHex}" fill-opacity="0.16" stroke="#F4F1EA" stroke-opacity="0.7" stroke-width="2"/>
      <line x1="896" y1="362" x2="964" y2="362" stroke="${accentHex}" stroke-width="2" stroke-opacity="0.8"/>
      <line x1="930" y1="226" x2="930" y2="565" stroke="${accentHex}" stroke-opacity="0.4" stroke-width="1.2"/>

      <rect x="1062" y="34" width="230" height="652" rx="18" fill="#181513" stroke="${accentHex}" stroke-opacity="0.42"/>
      <circle cx="1177" cy="172" r="26" fill="${accentHex}" fill-opacity="0.28" stroke="${accentHex}" stroke-opacity="0.8" stroke-width="1.5"/>
      <path d="M1148 214 L1206 214 L1224 345 L1194 352 L1194 388 L1160 388 L1160 352 L1130 345 Z" fill="#F4F1EA" fill-opacity="0.14" stroke="#F4F1EA" stroke-opacity="0.82" stroke-width="2"/>
      <path d="M1156 388 L1198 388 L1206 608 L1182 608 L1177 458 L1172 608 L1148 608 Z" fill="${accentHex}" fill-opacity="0.2" stroke="${accentHex}" stroke-opacity="0.72" stroke-width="1.8"/>

      <rect x="1314" y="64" width="220" height="592" rx="18" fill="#121114" stroke="${accentHex}" stroke-opacity="0.26"/>
      <circle cx="1424" cy="195" r="24" fill="${accentHex}" fill-opacity="0.22" stroke="${accentHex}" stroke-opacity="0.65" stroke-width="1.5"/>
      <path d="M1402 238 L1446 238 L1440 345 L1494 590 L1354 590 L1408 345 Z" fill="${accentHex}" fill-opacity="0.18" stroke="#F4F1EA" stroke-opacity="0.7" stroke-width="2"/>
      <line x1="1408" y1="345" x2="1440" y2="345" stroke="${accentHex}" stroke-opacity="0.65" stroke-width="1.5"/>
    </g>
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
};

const DEFAULT_HERO_BANNER = createHeroBannerDataUrl('#D4AF7A');

function App() {
  const [state, setState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      const parsed = safeParseJson(saved);
      const sessionSaved =
        typeof sessionStorage !== 'undefined' ? safeParseJson(sessionStorage.getItem(STORAGE_KEY)) : null;
      const backup = readBackupDesign();
      const baseSource = parsed || sessionSaved || backup || {};
      const mergedCmsSource = {
        ...(backup?.cms || {}),
        ...(sessionSaved?.cms || {}),
        ...(parsed?.cms || {}),
      };

      if (!parsed && !sessionSaved && !backup) return INITIAL_STATE;

      const savedFontSize =
        mergedCmsSource?.typography?.baseFontSize ??
        mergedCmsSource?.baseFontSize ??
        INITIAL_STATE.cms.typography.baseFontSize;
      const resolvedFestiveEnabled =
        typeof mergedCmsSource?.festiveEnabled === 'boolean'
          ? mergedCmsSource.festiveEnabled
          : typeof backup?.festiveEnabled === 'boolean'
          ? backup.festiveEnabled
          : mergedCmsSource?.festiveTheme !== undefined
          ? Boolean(mergedCmsSource.festiveTheme && mergedCmsSource.festiveTheme !== 'none')
          : true;
      const resolvedFestiveTheme = resolvedFestiveEnabled
        ? mergedCmsSource?.festiveTheme && mergedCmsSource.festiveTheme !== 'none'
          ? mergedCmsSource.festiveTheme
          : INITIAL_STATE.cms.festiveTheme
        : 'none';

      return {
        ...INITIAL_STATE,
        ...baseSource,
        badges: Array.isArray(parsed?.badges)
          ? parsed.badges
          : Array.isArray(sessionSaved?.badges)
          ? sessionSaved.badges
          : Array.isArray(backup?.badges)
          ? backup.badges
          : INITIAL_STATE.badges,
        cms: {
          ...INITIAL_STATE.cms,
          ...mergedCmsSource,
          festiveEnabled: resolvedFestiveEnabled,
          festiveTheme: resolvedFestiveTheme,
          categories: normalizeCategoryTree(mergedCmsSource?.categories),
          themePalette: {
            ...DEFAULT_PALETTE,
            ...(backup?.cms?.themePalette || {}),
            ...(sessionSaved?.cms?.themePalette || {}),
            ...(parsed?.cms?.themePalette || {}),
          },
          typography: {
            ...INITIAL_STATE.cms.typography,
            ...(backup?.cms?.typography || {}),
            ...(sessionSaved?.cms?.typography || {}),
            ...(parsed?.cms?.typography || {}),
            baseFontSize: Number(savedFontSize) || INITIAL_STATE.cms.typography.baseFontSize,
          },
          logoStyle: {
            ...INITIAL_STATE.cms.logoStyle,
            ...(backup?.cms?.logoStyle || {}),
            ...(sessionSaved?.cms?.logoStyle || {}),
            ...(parsed?.cms?.logoStyle || {}),
          },
          heroStyle: {
            ...INITIAL_STATE.cms.heroStyle,
            ...(backup?.cms?.heroStyle || {}),
            ...(sessionSaved?.cms?.heroStyle || {}),
            ...(parsed?.cms?.heroStyle || {}),
          },
          sections: {
            ...INITIAL_STATE.cms.sections,
            ...(backup?.cms?.sections || {}),
            ...(sessionSaved?.cms?.sections || {}),
            ...(parsed?.cms?.sections || {}),
          },
        },
      };
    } catch {
      return INITIAL_STATE;
    }
  });

  const [mode, setMode] = useState('storefront');
  const [adminTab, setAdminTab] = useState('design');
  const [category, setCategory] = useState('Усе');
  const [subcategory, setSubcategory] = useState('');
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const [expandedCategoryIds, setExpandedCategoryIds] = useState({});
  const categoryMenuRef = useRef(null);
  const [newRootCategoryName, setNewRootCategoryName] = useState('');
  const [newChildInputs, setNewChildInputs] = useState({});
  const [editingCategoryId, setEditingCategoryId] = useState('');
  const [editingCategoryName, setEditingCategoryName] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState('');
  const [newMarqueePhrase, setNewMarqueePhrase] = useState('');
  const [editingBadgeId, setEditingBadgeId] = useState('');
  const catalogGridRef = useRef(null);
  const [catalogOffset, setCatalogOffset] = useState(0);
  const [newBadge, setNewBadge] = useState({ label: '', bg: '#D4AF7A', color: '#0B0B0D' });
  const [newExtraSection, setNewExtraSection] = useState({ title: '', subtitle: '' });
  const [newSocialLink, setNewSocialLink] = useState({ label: '', url: '' });
  const [newFooterInfoLink, setNewFooterInfoLink] = useState({ label: '', pageSlug: 'payment' });
  const [festiveEnabled, setFestiveEnabled] = useState(() => {
    try {
      const saved = safeParseJson(localStorage.getItem(STORAGE_KEY));
      const sessionSaved =
        typeof sessionStorage !== 'undefined' ? safeParseJson(sessionStorage.getItem(STORAGE_KEY)) : null;
      const backup = readBackupDesign();
      const cmsSource = saved?.cms || sessionSaved?.cms || backup?.cms;
      if (typeof cmsSource?.festiveEnabled === 'boolean') {
        return cmsSource.festiveEnabled;
      }
      if (typeof backup?.festiveEnabled === 'boolean') {
        return backup.festiveEnabled;
      }
      if (cmsSource?.festiveTheme !== undefined) {
        return Boolean(cmsSource.festiveTheme && cmsSource.festiveTheme !== 'none');
      }
      return true;
    } catch {
      return true;
    }
  });

  useEffect(() => {
    try {
      const payload = {
        ...state,
        cms: {
          ...state.cms,
          festiveEnabled,
        },
      };
      const serialized = JSON.stringify(payload);
      localStorage.setItem(STORAGE_KEY, serialized);
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(STORAGE_KEY, serialized);
      }
      writeBackupDesign(payload.cms, festiveEnabled, state.badges);
    } catch {
      // Ignore storage quota or private mode errors
    }
  }, [state, festiveEnabled]);

  useEffect(() => {
    document.documentElement.style.fontSize = '16px';
  }, []);

  useEffect(() => {
    if (!categoryMenuOpen) return;
    const handleOutsideClick = (event) => {
      if (categoryMenuRef.current && !categoryMenuRef.current.contains(event.target)) {
        setCategoryMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [categoryMenuOpen]);

  const updateCategoryTree = (updater) => {
    setState((prev) => {
      const currentTree = normalizeCategoryTree(prev.cms.categories);
      const nextTree = normalizeCategoryTree(updater(currentTree));
      return {
        ...prev,
        cms: {
          ...prev.cms,
          categories: nextTree,
        },
      };
    });
  };

  const handleSaveAllDesign = () => {
    const normalizedBaseFontSize =
      Number(state.cms.typography?.baseFontSize) || INITIAL_STATE.cms.typography.baseFontSize;
    const nextState = {
      ...state,
      badges: Array.isArray(state.badges) ? state.badges : INITIAL_STATE.badges,
      cms: {
        ...INITIAL_STATE.cms,
        ...state.cms,
        festiveEnabled,
        festiveTheme: festiveEnabled ? state.cms.festiveTheme || 'none' : 'none',
        categories: normalizeCategoryTree(state.cms.categories),
        themePalette: {
          ...DEFAULT_PALETTE,
          ...(state.cms.themePalette || {}),
        },
        typography: {
          ...INITIAL_STATE.cms.typography,
          ...(state.cms.typography || {}),
          baseFontSize: normalizedBaseFontSize,
        },
        logoStyle: {
          ...INITIAL_STATE.cms.logoStyle,
          ...(state.cms.logoStyle || {}),
        },
        heroStyle: {
          ...INITIAL_STATE.cms.heroStyle,
          ...(state.cms.heroStyle || {}),
        },
        sections: {
          ...INITIAL_STATE.cms.sections,
          ...(state.cms.sections || {}),
        },
      },
    };
    setState(nextState);
    try {
      const serialized = JSON.stringify(nextState);
      localStorage.setItem(STORAGE_KEY, serialized);
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(STORAGE_KEY, serialized);
      }
      writeBackupDesign(nextState.cms, nextState.cms.festiveEnabled, nextState.badges);
    } catch {
      // Ignore storage quota or private mode errors
    }
    showToast('Усі зміни дизайну збережено та застосовано!');
  };

  const festiveActive = Boolean(
    festiveEnabled && state.cms.festiveTheme && state.cms.festiveTheme !== 'none'
  );

  const activeHoliday = useMemo(
    () => FESTIVE_THEMES.find((t) => t.id === (state.cms.festiveTheme || 'none')) || FESTIVE_THEMES[0],
    [state.cms.festiveTheme]
  );

  const palette = useMemo(
    () => ({
      bg: festiveActive ? activeHoliday.bg : state.cms.themePalette?.bg || DEFAULT_PALETTE.bg,
      surface: festiveActive
        ? activeHoliday.surface
        : state.cms.themePalette?.surface || DEFAULT_PALETTE.surface,
      border: festiveActive
        ? activeHoliday.border
        : state.cms.themePalette?.border || DEFAULT_PALETTE.border,
      text: state.cms.themePalette?.text || DEFAULT_PALETTE.text,
      muted: state.cms.themePalette?.muted || DEFAULT_PALETTE.muted,
      accent: festiveActive
        ? activeHoliday.accent
        : state.cms.themePalette?.accent || state.cms.accentColor || DEFAULT_PALETTE.accent,
    }),
    [state.cms.themePalette, state.cms.accentColor, festiveActive, activeHoliday]
  );

  const setHolidayTheme = (themeId) => {
    const preset = FESTIVE_THEMES.find((t) => t.id === themeId) || FESTIVE_THEMES[0];
    setFestiveEnabled(themeId !== 'none');
    setState((prev) => ({
      ...prev,
      cms: {
        ...prev.cms,
        festiveTheme: preset.id,
        accentColor: themeId === 'none' ? DEFAULT_PALETTE.accent : preset.accent,
        marqueeBg: themeId === 'none' ? '#121216' : preset.marqueeBg,
        marqueeTextColor: themeId === 'none' ? '#D4AF7A' : preset.marqueeTextColor,
        marqueeBorderColor: themeId === 'none' ? '#2A2A30' : preset.marqueeBorderColor,
      },
    }));
  };

  const applyDesignPreset = (preset) => {
    setFestiveEnabled(false);
    setState((prev) => ({
      ...prev,
      cms: {
        ...prev.cms,
        festiveTheme: 'none',
        accentColor: preset.palette.accent,
        themePalette: { ...preset.palette },
        typography: {
          ...(prev.cms.typography || {}),
          uiFont: preset.uiFont,
          baseFontSize: preset.baseFontSize,
        },
      },
    }));
    showToast(`Застосовано стиль: ${preset.label}`);
  };

  const marqueeDisplayText = useMemo(() => {
    if (Array.isArray(state.cms.marqueeItems) && state.cms.marqueeItems.length > 0) {
      return state.cms.marqueeItems.join(' · ');
    }
    return (
      state.cms.marqueeText ||
      'ELYZIUM ATELIER · Повна оплата — безкоштовна доставка Новою Поштою'
    );
  }, [state.cms.marqueeItems, state.cms.marqueeText]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const tree = normalizeCategoryTree(state.cms.categories);
    const activeNodeName = subcategory || category;
    const activeNode = findNodeByName(tree, activeNodeName);
    const allowedNames = activeNode ? collectSubtreeNames(activeNode) : null;

    const list = state.products.filter((p) => {
      const catOk = q
        ? true
        : category === 'Усе' ||
          (allowedNames
            ? allowedNames.has(p.category) || allowedNames.has(p.subcategory)
            : p.category === category && (!subcategory || p.subcategory === subcategory));
      const qOk =
        !q ||
        (p.name || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q) ||
        (p.subcategory || '').toLowerCase().includes(q) ||
        (p.sku || p.id || '').toLowerCase().includes(q);
      return catOk && qOk;
    });
    return [...list].sort((a, b) => Number(b.inStock) - Number(a.inStock));
  }, [state.products, state.cms.categories, category, subcategory, searchQuery]);

  const randomizedCatalogProducts = useMemo(() => {
    const badgePool = (state.badges || []).filter(
      (b) => b.id === 'b-new' || b.id === 'b-hit' || b.label === 'Новинка' || b.label === 'Хіт'
    );
    const pool = badgePool.length > 0 ? badgePool : state.badges || [];
    const shuffled = [...filteredProducts];
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const decorated = shuffled.map((product) => {
      if (pool.length === 0) return product;
      const randomBadge = pool[Math.floor(Math.random() * pool.length)];
      return {
        ...product,
        badgeId: randomBadge.id,
      };
    });
    if (decorated.length === 0) return [];
    const len = decorated.length;
    const normalizedOffset = ((catalogOffset % len) + len) % len;
    return decorated.map((_, idx) => {
      const item = decorated[(idx + normalizedOffset) % len];
      return {
        ...item,
        _carouselKey: `${item.id}-${normalizedOffset}-${idx}`,
      };
    });
  }, [filteredProducts, state.badges, catalogOffset]);

  const moveNodeInTree = (nodes, targetId, direction) => {
    const idx = nodes.findIndex((n) => n.id === targetId);
    if (idx !== -1) {
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= nodes.length) return nodes;
      const copy = [...nodes];
      [copy[idx], copy[swapIdx]] = [copy[swapIdx], copy[idx]];
      return copy;
    }
    return nodes.map((n) => ({
      ...n,
      children: moveNodeInTree(n.children || [], targetId, direction),
    }));
  };

  const renameNodeInTree = (nodes, targetId, nextName) =>
    nodes.map((n) =>
      n.id === targetId
        ? { ...n, name: nextName }
        : { ...n, children: renameNodeInTree(n.children || [], targetId, nextName) }
    );

  const deleteNodeInTree = (nodes, targetId) =>
    nodes
      .filter((n) => n.id !== targetId)
      .map((n) => ({
        ...n,
        children: deleteNodeInTree(n.children || [], targetId),
      }));

  const addChildToNodeInTree = (nodes, parentId, childName) =>
    nodes.map((n) =>
      n.id === parentId
        ? {
            ...n,
            children: [
              ...(n.children || []),
              {
                id: `cat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                name: childName,
                children: [],
              },
            ],
          }
        : { ...n, children: addChildToNodeInTree(n.children || [], parentId, childName) }
    );

  const renderStorefrontMenuNodes = (nodes, depth = 0) =>
    (nodes || []).map((node) => {
      const children = node.children || [];
      const hasChildren = children.length > 0;
      const isExpanded = Boolean(expandedCategoryIds[node.id]);
      const isSelected =
        node.name === 'Усе'
          ? category === 'Усе' && !subcategory
          : (subcategory && subcategory === node.name) || (!subcategory && category === node.name);

      return (
        <div key={node.id} className="space-y-0.5">
          <div className="flex items-center justify-between gap-1">
            <button
              type="button"
              onClick={() => {
                if (node.name === 'Усе') {
                  setCategory('Усе');
                  setSubcategory('');
                } else if (depth === 0) {
                  setCategory(node.name);
                  setSubcategory('');
                } else {
                  const fullPath = findNodePathByName(
                    normalizeCategoryTree(state.cms.categories),
                    node.name
                  );
                  setCategory(fullPath?.[0] || category);
                  setSubcategory(node.name);
                }
                setSearchQuery('');
                setCategoryMenuOpen(false);
              }}
              className="flex-1 text-left px-3 py-1.5 rounded-xl text-xs transition cursor-pointer"
              style={{
                backgroundColor: isSelected ? palette.accent : 'transparent',
                color: isSelected ? '#0B0B0D' : depth === 0 ? palette.text : palette.muted,
                fontWeight: isSelected ? 600 : depth === 0 ? 500 : 400,
              }}
            >
              {node.name}
            </button>
            {hasChildren && (
              <button
                type="button"
                aria-label={`Підкатегорії ${node.name}`}
                onClick={() =>
                  setExpandedCategoryIds((prev) => ({
                    ...prev,
                    [node.id]: !prev[node.id],
                  }))
                }
                className="p-1.5 rounded-xl transition cursor-pointer hover:opacity-80"
                style={{ color: palette.muted }}
              >
                <ChevronRight
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    isExpanded ? 'rotate-90' : ''
                  }`}
                />
              </button>
            )}
          </div>

          {hasChildren && isExpanded && (
            <div
              className="ml-3 pl-2.5 border-l space-y-0.5"
              style={{ borderColor: palette.border }}
            >
              {renderStorefrontMenuNodes(children, depth + 1)}
            </div>
          )}
        </div>
      );
    });

  const renderAdminCategoryNodes = (nodes, depth = 0) =>
    (nodes || []).map((node, index, arr) => {
      const children = node.children || [];
      const isEditing = editingCategoryId === node.id;
      const childInputVal = newChildInputs[node.id] || '';
      const levelLabel =
        depth === 0
          ? 'Категорія'
          : depth === 1
          ? 'Підкатегорія'
          : depth === 2
          ? 'Підпідкатегорія'
          : `Рівень ${depth + 1}`;

      return (
        <div
          key={node.id}
          className="rounded-xl border p-3 space-y-2.5"
          style={{
            backgroundColor: depth === 0 ? palette.bg : `${palette.surface}99`,
            borderColor: palette.border,
            marginLeft: depth > 0 ? '14px' : '0px',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-1 min-w-[180px]">
              <span
                className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-md shrink-0"
                style={{ backgroundColor: `${palette.accent}22`, color: palette.accent }}
              >
                {levelLabel}
              </span>
              {isEditing ? (
                <input
                  type="text"
                  value={editingCategoryName}
                  onChange={(e) => setEditingCategoryName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && editingCategoryName.trim()) {
                      updateCategoryTree((tree) =>
                        renameNodeInTree(tree, node.id, editingCategoryName.trim())
                      );
                      setEditingCategoryId('');
                    }
                  }}
                  className="flex-1 px-2.5 py-1 rounded-lg border text-xs outline-none"
                  style={{ backgroundColor: palette.surface, borderColor: palette.accent, color: palette.text }}
                />
              ) : (
                <span className="text-xs sm:text-sm font-medium">{node.name}</span>
              )}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={index === 0}
                onClick={() => updateCategoryTree((tree) => moveNodeInTree(tree, node.id, 'up'))}
                className="px-2 py-1 rounded-lg border text-xs disabled:opacity-35 cursor-pointer"
                style={{ borderColor: palette.border }}
                title="Вгору"
              >
                ↑
              </button>
              <button
                type="button"
                disabled={index === arr.length - 1}
                onClick={() => updateCategoryTree((tree) => moveNodeInTree(tree, node.id, 'down'))}
                className="px-2 py-1 rounded-lg border text-xs disabled:opacity-35 cursor-pointer"
                style={{ borderColor: palette.border }}
                title="Вниз"
              >
                ↓
              </button>
              {isEditing ? (
                <button
                  type="button"
                  onClick={() => {
                    if (!editingCategoryName.trim()) return;
                    updateCategoryTree((tree) =>
                      renameNodeInTree(tree, node.id, editingCategoryName.trim())
                    );
                    setEditingCategoryId('');
                  }}
                  className="px-2.5 py-1 rounded-lg text-xs font-semibold text-[#0B0B0D] cursor-pointer"
                  style={{ backgroundColor: palette.accent }}
                >
                  OK
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setEditingCategoryId(node.id);
                    setEditingCategoryName(node.name);
                  }}
                  className="px-2.5 py-1 rounded-lg border text-xs cursor-pointer"
                  style={{ borderColor: palette.border, color: palette.muted }}
                >
                  Змінити
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  updateCategoryTree((tree) => deleteNodeInTree(tree, node.id));
                  if (category === node.name) {
                    setCategory('Усе');
                    setSubcategory('');
                  } else if (subcategory === node.name) {
                    setSubcategory('');
                  }
                }}
                className="p-1.5 rounded-lg border border-[#7F2A24] text-[#E06C62] cursor-pointer"
                title="Видалити"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={childInputVal}
              onChange={(e) =>
                setNewChildInputs((prev) => ({ ...prev, [node.id]: e.target.value }))
              }
              placeholder={`Додати вкладений пункт у «${node.name}»...`}
              className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-lg border text-xs outline-none"
              style={{ backgroundColor: palette.surface, borderColor: palette.border, color: palette.text }}
            />
            <button
              type="button"
              onClick={() => {
                const clean = childInputVal.trim();
                if (!clean) return;
                updateCategoryTree((tree) => addChildToNodeInTree(tree, node.id, clean));
                setExpandedCategoryIds((prev) => ({ ...prev, [node.id]: true }));
                setNewChildInputs((prev) => ({ ...prev, [node.id]: '' }));
              }}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-[#0B0B0D] cursor-pointer"
              style={{ backgroundColor: palette.accent }}
            >
              + Додати
            </button>
          </div>

          {children.length > 0 && (
            <div className="space-y-2 pt-1">{renderAdminCategoryNodes(children, depth + 1)}</div>
          )}
        </div>
      );
    });

  const showToast = (msg) => {
    setToast(msg);
    window.clearTimeout(window.__elyziumToastTimer);
    window.__elyziumToastTimer = window.setTimeout(() => setToast(''), 2400);
  };

  const addToCart = (product) => {
    if (!product.inStock) return;
    setState((prev) => {
      const existing = prev.cart.find((item) => item.id === product.id);
      const nextCart = existing
        ? prev.cart.map((item) =>
            item.id === product.id ? { ...item, qty: item.qty + 1 } : item
          )
        : [...prev.cart, { id: product.id, name: product.name, price: product.price, qty: 1 }];
      return { ...prev, cart: nextCart };
    });
    showToast(`Додано до кошика: ${product.name}`);
  };

  const cartCount = state.cart.reduce((sum, item) => sum + item.qty, 0);

  const scrollCatalog = (direction) => {
    const len = filteredProducts.length;
    if (len > 0) {
      setCatalogOffset((prev) => (direction === 'left' ? prev - 1 : prev + 1));
    }
    const el = catalogGridRef.current;
    if (!el) return;
    const step = Math.max(260, Math.round(el.clientWidth * 0.5));
    el.scrollBy({
      left: direction === 'left' ? -step : step,
      behavior: 'smooth',
    });
  };

  const tabs = [
    { id: 'design', label: 'Дизайн', icon: Sparkles },
    { id: 'analytics', label: 'Аналітика', icon: BarChart3 },
    { id: 'orders', label: 'Замовлення', icon: Package },
    { id: 'waitlist', label: 'Очікують', icon: Clock },
    { id: 'products', label: 'Товари', icon: Tag },
    { id: 'customers', label: 'Клієнти', icon: Users },
    { id: 'suppliers', label: 'Постачальники', icon: Truck },
    { id: 'promos', label: 'Промокоди', icon: Layers },
    { id: 'cms', label: 'CMS і тема', icon: Settings },
    { id: 'team', label: 'Команда й права', icon: Lock },
    { id: 'trash', label: 'Видалені', icon: Trash2 },
    { id: 'backup', label: 'Бекап і сервіс', icon: Database },
  ];

  return (
    <div
      className="elyzium-app min-h-screen flex flex-col relative selection:bg-[#D4AF7A]/25 transition-colors duration-500"
      style={{
        backgroundColor: palette.bg,
        backgroundImage: festiveActive ? activeHoliday.glow : 'none',
        color: palette.text,
        fontSize: `${Number(state.cms.typography?.baseFontSize) || 16}px`,
        fontFamily: `'${state.cms.typography?.uiFont || 'Inter'}', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`,
        '--accent': palette.accent,
        '--font-scale': (Number(state.cms.typography?.baseFontSize) || 16) / 16,
      }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Bodoni+Moda:opsz,wght@6..96,400;6..96,500&family=DM+Sans:wght@400;500;600&family=Inter:wght@300;400;500;600&family=Manrope:wght@300;400;500;600&family=Montserrat:wght@400;500;600&family=Playfair+Display:wght@400;500;600&family=Roboto:wght@400;500;700&display=swap');
        .elyzium-app .text-xs { font-size: calc(0.75rem * var(--font-scale, 1)); }
        .elyzium-app .text-sm { font-size: calc(0.875rem * var(--font-scale, 1)); }
        .elyzium-app .text-base { font-size: calc(1rem * var(--font-scale, 1)); }
        .elyzium-app .text-lg { font-size: calc(1.125rem * var(--font-scale, 1)); }
        .elyzium-app .text-xl { font-size: calc(1.25rem * var(--font-scale, 1)); }
        .elyzium-app .text-2xl { font-size: calc(1.5rem * var(--font-scale, 1)); }
        .elyzium-app .text-3xl { font-size: calc(1.875rem * var(--font-scale, 1)); }
        .elyzium-app .text-4xl { font-size: calc(2.25rem * var(--font-scale, 1)); }
        .elyzium-app .text-6xl { font-size: calc(3.75rem * var(--font-scale, 1)); }
        .elyzium-app .elyzium-banner-fixed.text-2xl { font-size: 24px; }
        .elyzium-app .elyzium-banner-fixed-kicker { font-size: 11px; }
        .elyzium-app .elyzium-banner-fixed-title { font-size: 36px; }
        .elyzium-app .elyzium-banner-fixed-subtitle { font-size: 14px; }
        @media (min-width: 640px) {
          .elyzium-app .elyzium-banner-fixed.text-2xl { font-size: 30px; }
          .elyzium-app .elyzium-banner-fixed-title { font-size: 60px; }
          .elyzium-app .elyzium-banner-fixed-subtitle { font-size: 16px; }
        }
        @media (min-width: 1024px) {
          .elyzium-app .elyzium-banner-fixed.text-2xl { font-size: 36px; }
        }
        .elyzium-vogue-logo {
          font-family: 'Bodoni Moda', 'Didot', 'Playfair Display', Georgia, serif;
          font-weight: 400;
          letter-spacing: ${state.cms.typography?.logoTracking || '0.34em'};
          font-variant-ligatures: discretionary-ligatures;
        }
        body {
          font-family: '${state.cms.typography?.uiFont || 'Inter'}', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
          margin: 0;
        }
        .elyzium-marquee-track {
          display: flex;
          width: max-content;
          animation: elyziumMarquee 28s linear infinite;
        }
        .elyzium-marquee:hover .elyzium-marquee-track {
          animation-play-state: paused;
        }
        @keyframes elyziumMarquee {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        @keyframes elyziumFloat {
          0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(0.95); opacity: 0.18; }
          50% { transform: translate3d(18px, -28px, 0) rotate(12deg) scale(1.12); opacity: 0.55; }
          100% { transform: translate3d(-10px, -56px, 0) rotate(-8deg) scale(0.9); opacity: 0.12; }
        }
        @keyframes elyziumAura {
          0%, 100% { transform: translate3d(0, 0, 0) scale(1); opacity: 0.5; }
          50% { transform: translate3d(32px, 18px, 0) scale(1.15); opacity: 0.85; }
        }
        @keyframes elyziumShimmer {
          0% { background-position: -200% center; }
          100% { background-position: 200% center; }
        }
        @keyframes elyziumSnowfall {
          0% { transform: translate3d(0, -8vh, 0) rotate(0deg); opacity: 0; }
          10% { opacity: 0.85; }
          50% { transform: translate3d(24px, 50vh, 0) rotate(180deg); opacity: 0.7; }
          90% { opacity: 0.6; }
          100% { transform: translate3d(-18px, 108vh, 0) rotate(360deg); opacity: 0; }
        }
        @keyframes elyziumTwinkle {
          0%, 100% { opacity: 0.35; transform: scale(0.9); }
          50% { opacity: 1; transform: scale(1.25); }
        }
        .elyzium-festive-particle {
          animation-name: elyziumFloat;
          animation-timing-function: ease-in-out;
          animation-iteration-count: infinite;
        }
        .elyzium-snowflake {
          animation-name: elyziumSnowfall;
          animation-timing-function: linear;
          animation-iteration-count: infinite;
        }
        .elyzium-bulb {
          animation-name: elyziumTwinkle;
          animation-timing-function: ease-in-out;
          animation-iteration-count: infinite;
        }
        .elyzium-festive-aura {
          animation: elyziumAura 12s ease-in-out infinite;
        }
        .elyzium-festive-badge {
          background-size: 200% auto;
          animation: elyziumShimmer 6s linear infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .elyzium-marquee-track,
          .elyzium-festive-particle,
          .elyzium-snowflake,
          .elyzium-bulb,
          .elyzium-festive-aura,
          .elyzium-festive-badge { animation: none; }
        }
      `}</style>

      {/* Thin top announcement marquee bar */}
      {state.cms.marqueeEnabled !== false && (
        <div
          role="region"
          aria-label="Оголошення"
          className="elyzium-marquee border-b text-[11px] tracking-[0.22em] uppercase overflow-hidden"
          style={{
            backgroundColor: festiveActive ? activeHoliday.marqueeBg : state.cms.marqueeBg || palette.surface,
            color: palette.text,
            borderColor: festiveActive ? activeHoliday.marqueeBorderColor : state.cms.marqueeBorderColor || palette.border,
          }}
        >
          <div className="elyzium-marquee-track py-1.5">
            {[0, 1].map((dup) => (
              <div key={dup} className="flex items-center shrink-0">
                <span
                  className="px-6"
                  style={{
                    color: festiveActive ? activeHoliday.marqueeTextColor : state.cms.marqueeTextColor || palette.accent,
                  }}
                >
                  {festiveActive && activeHoliday.badge ? `${activeHoliday.badge} · ` : ''}
                  {marqueeDisplayText}
                </span>
                <span
                  className="px-6"
                  style={{
                    color: festiveActive ? activeHoliday.marqueeTextColor : state.cms.marqueeTextColor || palette.accent,
                  }}
                >
                  {festiveActive && activeHoliday.particle ? activeHoliday.particle : '✦'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Subtle holiday overlay */}
      {festiveActive && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-20 overflow-hidden select-none"
        >
          <div
            className="elyzium-festive-aura absolute -top-32 -left-24 w-[420px] h-[420px] rounded-full blur-[110px]"
            style={{ backgroundColor: activeHoliday.accent }}
          />
          <div
            className="elyzium-festive-aura absolute top-1/3 -right-28 w-[380px] h-[380px] rounded-full blur-[120px]"
            style={{
              backgroundColor: activeHoliday.particleColor || activeHoliday.accent,
              animationDelay: '-4s',
              opacity: 0.35,
            }}
          />

          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23].map((i) => {
            const colorMap = {
              new_year: ['#E8CFA2', '#CFE4FF'],
              valentines: ['#F29CB1', '#FF5C8A'],
              spring_8m: ['#E2B4F5', '#F7C6DA'],
              easter: ['#EED68A', '#B2D6A0'],
              vyshyvanka: ['#F2C94C', '#4DA3FF'],
              summer_drop: ['#76E2DA', '#F7D07C'],
              first_september: ['#E3B868', '#D47B46'],
              halloween: ['#FF8A3D', '#A855F7'],
              autumn_sale: ['#E08E5A', '#C95A49'],
              cyber_monday: ['#7C9CFF', '#A855F7'],
            };
            const pair = colorMap[activeHoliday.id] || [activeHoliday.accent, activeHoliday.particleColor || activeHoliday.accent];
            const itemColor = i % 2 === 0 ? pair[0] : pair[1];
            return (
              <span
                key={i}
                className="elyzium-snowflake fixed top-0"
                style={{
                  left: `${(i * 4.3 + 2) % 98}%`,
                  fontSize: `${10 + (i % 4) * 5}px`,
                  color: itemColor,
                  textShadow: `0 0 12px ${itemColor}`,
                  animationDuration: `${8 + (i % 7) * 2}s`,
                  animationDelay: `${-(i * 1.1)}s`,
                }}
              >
                {activeHoliday.particle || '✦'}
              </span>
            );
          })}
        </div>
      )}

      {/* Header */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          backgroundColor: `${palette.bg}E6`,
          borderColor: palette.border,
        }}
      >
        {festiveActive && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-0 right-0 h-5 flex items-start justify-around overflow-hidden px-2"
          >
            <svg
              viewBox="0 0 1200 22"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-5"
            >
              <path
                d="M0,4 Q150,20 300,6 T600,6 T900,6 T1200,4"
                fill="none"
                stroke={activeHoliday.border || '#3B4F6B'}
                strokeWidth="1.5"
              />
            </svg>
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17].map((i) => {
              const garlandMap = {
                new_year: ['#E8CFA2', '#CFE4FF', '#F29CB1', '#76E2DA'],
                valentines: ['#F29CB1', '#FF5C8A', '#FFD1DC', '#D4AF7A'],
                spring_8m: ['#E2B4F5', '#F7C6DA', '#C8E6C9', '#FFF1C1'],
                easter: ['#EED68A', '#B2D6A0', '#F7C6DA', '#CFE4FF'],
                vyshyvanka: ['#F2C94C', '#4DA3FF', '#FFD866', '#2D7AE0'],
                summer_drop: ['#76E2DA', '#F7D07C', '#FF9F68', '#A1F0EA'],
                first_september: ['#E3B868', '#D47B46', '#F5D89A', '#A8C686'],
                halloween: ['#FF8A3D', '#A855F7', '#F2C94C', '#FF5C3D'],
                autumn_sale: ['#E08E5A', '#C95A49', '#F2AE80', '#D4AF7A'],
                cyber_monday: ['#7C9CFF', '#A855F7', '#38BDF8', '#E879F9'],
              };
              const colors = garlandMap[activeHoliday.id] || ['#E8CFA2', '#CFE4FF', '#F29CB1', '#76E2DA'];
              const bulbColor = colors[i % colors.length];
              return (
                <span
                  key={i}
                  className="elyzium-bulb relative mt-1.5 w-2 h-2 rounded-full"
                  style={{
                    backgroundColor: bulbColor,
                    boxShadow: `0 0 10px ${bulbColor}, 0 0 18px ${bulbColor}`,
                    animationDuration: `${1.4 + (i % 4) * 0.5}s`,
                    animationDelay: `${-(i * 0.3)}s`,
                  }}
                />
              );
            })}
          </div>
        )}

        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            onClick={() => setMode('storefront')}
            className="elyzium-vogue-logo elyzium-banner-fixed text-2xl sm:text-3xl lg:text-4xl uppercase text-left relative inline-flex items-center"
            style={{
              fontFamily: state.cms.logoStyle?.fontFamily || "'Bodoni Moda', 'Didot', 'Playfair Display', Georgia, serif",
              fontSize: state.cms.logoStyle?.fontSize ? `${state.cms.logoStyle.fontSize}px` : undefined,
              color: state.cms.logoStyle?.color || palette.text,
              fontWeight: state.cms.logoStyle?.fontWeight || '400',
              fontStyle: state.cms.logoStyle?.fontStyle || 'normal',
              letterSpacing: state.cms.logoStyle?.letterSpacing || state.cms.typography?.logoTracking || '0.34em',
            }}
          >
            {festiveActive ? (
              <>
                <span className="relative inline-block">
                  {activeHoliday.id === 'new_year' && (
                    <svg
                      viewBox="0 0 40 28"
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-2.5 -left-2.5 w-8 h-6 -rotate-12"
                    >
                      <path
                        d="M6 21 C10 6, 26 2, 34 10 C31 14, 27 16, 24 21 Z"
                        fill="#B91C2C"
                      />
                      <rect x="4" y="19" width="22" height="5" rx="2.5" fill="#F4F1EA" />
                      <circle cx="34" cy="11" r="3.5" fill="#F4F1EA" />
                    </svg>
                  )}
                  {activeHoliday.id === 'halloween' && (
                    <svg
                      viewBox="0 0 40 28"
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-3 -left-2.5 w-8 h-6 -rotate-12"
                    >
                      <path d="M2 23 Q20 18 38 23 Q20 26 2 23 Z" fill="#1F120A" stroke="#FF8A3D" strokeWidth="1" />
                      <path d="M12 21 L20 2 L28 21 Z" fill="#2A1636" stroke="#FF8A3D" strokeWidth="1" />
                    </svg>
                  )}
                  {activeHoliday.id !== 'new_year' && activeHoliday.id !== 'halloween' && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-2.5 -left-2 text-base sm:text-lg -rotate-12"
                      style={{
                        color: activeHoliday.particleColor || activeHoliday.accent,
                        textShadow: `0 0 10px ${activeHoliday.particleColor || activeHoliday.accent}`,
                      }}
                    >
                      {activeHoliday.particle || '✦'}
                    </span>
                  )}
                  {(state.cms.logoText || state.cms.brandName).charAt(0)}
                </span>
                <span>{(state.cms.logoText || state.cms.brandName).slice(1)}</span>
              </>
            ) : (
              state.cms.logoText || state.cms.brandName
            )}
          </button>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={() => setMode(mode === 'admin' ? 'storefront' : 'admin')}
              className="px-3.5 py-1.5 rounded-full text-xs border transition"
              style={{
                borderColor: mode === 'admin' ? palette.accent : palette.border,
                color: mode === 'admin' ? palette.accent : palette.muted,
              }}
            >
              {mode === 'admin' ? 'Вітрина' : 'Адмінка'}
            </button>
            <button
              onClick={() => setMode('auth')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs border transition"
              style={{
                borderColor: mode === 'auth' ? palette.accent : palette.border,
                color: mode === 'auth' ? palette.accent : palette.muted,
              }}
            >
              <User className="w-3.5 h-3.5" />
              <span>Вхід/Реєстрація</span>
            </button>
            <button
              onClick={() => setMode('favorites')}
              aria-label="Обране"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs border transition"
              style={{
                borderColor: mode === 'favorites' ? palette.accent : palette.border,
                color: mode === 'favorites' ? palette.accent : palette.muted,
              }}
            >
              <Heart className="w-3.5 h-3.5" />
              <span>Обране</span>
            </button>
            <button
              onClick={() => setMode('cart')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs border transition"
              style={{
                borderColor: mode === 'cart' ? palette.accent : palette.border,
                color: palette.accent,
              }}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Корзина</span>
              <span>{cartCount}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 relative">
        <div className="relative z-10">
        {mode === 'storefront' ? (
          <>
            {state.cms.sections?.heroVisible && (
              <section
                className="relative overflow-hidden rounded-3xl px-6 py-12 sm:px-10 sm:py-16 mb-8 border"
                style={{ borderColor: palette.border, backgroundColor: palette.surface }}
              >
                <img
                  src={state.cms.heroBannerUrl || DEFAULT_HERO_BANNER}
                  alt="Hero banner"
                  className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-55"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      (state.cms.heroStyle?.textAlign || 'left') === 'center'
                        ? `radial-gradient(circle at 50% 50%, ${palette.bg}D8 0%, ${palette.bg}88 70%, ${palette.bg}55 100%)`
                        : (state.cms.heroStyle?.textAlign || 'left') === 'right'
                        ? `linear-gradient(270deg, ${palette.bg}F0 0%, ${palette.bg}BA 55%, ${palette.bg}66 100%)`
                        : `linear-gradient(90deg, ${palette.bg}F0 0%, ${palette.bg}BA 55%, ${palette.bg}66 100%)`,
                  }}
                />
                <div
                  className={`relative z-10 ${
                    (state.cms.heroStyle?.textAlign || 'left') === 'center'
                      ? 'text-center mx-auto flex flex-col items-center'
                      : (state.cms.heroStyle?.textAlign || 'left') === 'right'
                      ? 'text-right ml-auto flex flex-col items-end'
                      : 'text-left'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-3 mb-3">
                    {(state.cms.heroKicker ?? `${state.cms.brandName} · Ательє`) && (
                      <p
                        className="elyzium-banner-fixed-kicker text-[11px] uppercase tracking-[0.35em]"
                        style={{ color: palette.accent }}
                      >
                        {state.cms.heroKicker ?? `${state.cms.brandName} · Ательє`}
                      </p>
                    )}
                  </div>
                  {state.cms.heroTitle && (
                    <h1
                      className="leading-tight max-w-4xl"
                      style={{
                        fontFamily:
                          state.cms.heroStyle?.fontFamily ||
                          "'Bodoni Moda', 'Didot', 'Playfair Display', Georgia, serif",
                        fontSize: `${Number(state.cms.heroStyle?.fontSize) || 60}px`,
                        fontStyle: state.cms.heroStyle?.fontStyle || 'normal',
                        fontWeight: state.cms.heroStyle?.fontWeight || '400',
                        textAlign: state.cms.heroStyle?.textAlign || 'left',
                      }}
                    >
                      {state.cms.heroTitle}
                    </h1>
                  )}
                  {state.cms.heroSubtitle && (
                    <p
                      className="elyzium-banner-fixed-subtitle mt-4 text-sm sm:text-base max-w-2xl leading-relaxed"
                      style={{
                        color: palette.muted,
                        fontFamily:
                          state.cms.heroStyle?.fontFamily ||
                          "'Bodoni Moda', 'Didot', 'Playfair Display', Georgia, serif",
                        fontStyle: state.cms.heroStyle?.fontStyle || 'normal',
                        textAlign: state.cms.heroStyle?.textAlign || 'left',
                      }}
                    >
                      {state.cms.heroSubtitle}
                    </p>
                  )}
                </div>
              </section>
            )}

            {/* Catalog controls */}
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
              <div ref={categoryMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setCategoryMenuOpen((prev) => !prev)}
                  aria-expanded={categoryMenuOpen}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs border transition cursor-pointer"
                  style={{
                    backgroundColor: palette.surface,
                    color: palette.text,
                    borderColor: categoryMenuOpen ? palette.accent : palette.border,
                  }}
                >
                  <span className="font-medium" style={{ color: palette.text }}>
                    Меню
                  </span>
                  {(category !== 'Усе' || subcategory) && (
                    <span style={{ color: palette.accent }}>
                      · {subcategory ? `${category} › ${subcategory}` : category}
                    </span>
                  )}
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${
                      categoryMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {categoryMenuOpen && (
                  <div
                    className="absolute left-0 mt-2 w-72 max-h-96 overflow-y-auto rounded-2xl border p-2 z-40 shadow-2xl space-y-1"
                    style={{
                      backgroundColor: palette.surface,
                      borderColor: palette.border,
                    }}
                  >
                    {renderStorefrontMenuNodes(normalizeCategoryTree(state.cms.categories), 0)}
                  </div>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setSearchQuery(searchInput);
                }}
                className="flex items-center rounded-full border overflow-hidden focus-within:border-[var(--accent)] transition"
                style={{
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                }}
              >
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => {
                    setSearchInput(e.target.value);
                    setSearchQuery(e.target.value);
                  }}
                  placeholder=""
                  className="bg-transparent pl-4 pr-2 py-1.5 text-xs outline-none w-56 sm:w-64"
                  style={{
                    color: palette.text,
                  }}
                />
                <button
                  type="submit"
                  aria-label="Шукати"
                  className="pr-3.5 pl-2 py-1.5 flex items-center justify-center transition hover:opacity-80"
                  style={{ color: palette.accent }}
                >
                  <Search className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>

            {/* Catalog grid */}
            <div className="relative">
              <button
                type="button"
                aria-label="Гортати ліворуч"
                onClick={() => scrollCatalog('left')}
                className="hidden sm:flex items-center justify-center w-10 h-10 rounded-full border absolute -left-5 top-1/2 -translate-y-1/2 z-20 shadow-lg backdrop-blur-md transition hover:scale-105 cursor-pointer"
                style={{
                  backgroundColor: `${palette.surface}E6`,
                  borderColor: palette.border,
                  color: palette.accent,
                }}
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <div
                ref={catalogGridRef}
                className="flex gap-5 overflow-x-auto scroll-smooth pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {randomizedCatalogProducts.map((product) => {
                  const badge = state.badges.find((b) => b.id === product.badgeId);
                  const photoSrc = product.image || PRODUCT_PHOTOS[product.id];
                  return (
                    <article
                      key={product._carouselKey || product.id}
                      className="rounded-2xl border p-4 flex flex-col justify-between gap-4 overflow-hidden shrink-0 w-[82vw] sm:w-[calc(50%-0.625rem)] lg:w-[calc(25%-0.9375rem)]"
                      style={{
                        backgroundColor: palette.surface,
                        borderColor: palette.border,
                      }}
                    >
                      <div className="space-y-3">
                        <div
                          className="aspect-[4/5] w-full rounded-xl overflow-hidden border"
                          style={{ borderColor: palette.border, backgroundColor: palette.bg }}
                        >
                          <img
                            src={photoSrc}
                            alt={product.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] uppercase tracking-widest" style={{ color: palette.muted }}>
                            {product.category}
                          </span>
                          {badge && (
                            <span
                              className="px-2.5 py-0.5 rounded-full text-[10px] font-medium"
                              style={{ backgroundColor: badge.bg, color: badge.color }}
                            >
                              {badge.label}
                            </span>
                          )}
                        </div>
                        <h2 className="text-base font-medium">{product.name}</h2>
                        <div className="flex items-center gap-1.5">
                          {(product.colors || []).map((hex) => (
                            <span
                              key={hex}
                              className="w-3.5 h-3.5 rounded-full border border-white/20"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-3 border-t" style={{ borderColor: palette.border }}>
                        <span className="text-sm font-medium" style={{ color: palette.accent }}>
                          {formatPrice(product.price)}
                        </span>
                        <button
                          disabled={!product.inStock}
                          onClick={() => addToCart(product)}
                          className="px-3.5 py-1.5 rounded-full text-xs font-medium disabled:opacity-40"
                          style={{
                            backgroundColor: product.inStock ? palette.accent : palette.border,
                            color: '#0B0B0D',
                          }}
                        >
                          {product.inStock ? 'У кошик' : 'Немає'}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>

              <button
                type="button"
                aria-label="Гортати праворуч"
                onClick={() => scrollCatalog('right')}
                className="hidden sm:flex items-center justify-center w-10 h-10 rounded-full border absolute -right-5 top-1/2 -translate-y-1/2 z-20 shadow-lg backdrop-blur-md transition hover:scale-105 cursor-pointer"
                style={{
                  backgroundColor: `${palette.surface}E6`,
                  borderColor: palette.border,
                  color: palette.accent,
                }}
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            {/* Custom CMS extra blocks */}
            {(state.cms.sections?.extraBlocks || []).map((blk) => (
              <section
                key={blk.id}
                className="mt-10 pt-8 border-t"
                style={{ borderColor: palette.border }}
              >
                <h2 className="elyzium-vogue-logo text-2xl sm:text-3xl">{blk.title}</h2>
                {blk.subtitle && (
                  <p className="mt-2 text-sm max-w-2xl" style={{ color: palette.muted }}>
                    {blk.subtitle}
                  </p>
                )}
              </section>
            ))}
          </>
        ) : mode === 'auth' ? (
          <div
            className="max-w-md mx-auto rounded-2xl border p-6 space-y-4"
            style={{ backgroundColor: palette.surface, borderColor: palette.border }}
          >
            <div className="flex items-center justify-between">
              <h1 className="elyzium-vogue-logo text-2xl">Вхід / Реєстрація</h1>
            </div>
            <input
              type="email"
              placeholder="Email"
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none"
              style={{ backgroundColor: palette.bg, borderColor: palette.border, color: palette.text }}
            />
            <input
              type="password"
              placeholder="Пароль"
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none"
              style={{ backgroundColor: palette.bg, borderColor: palette.border, color: palette.text }}
            />
            <button
              onClick={() => showToast('Вхід виконано')}
              className="w-full py-2.5 rounded-xl text-xs font-semibold text-[#0B0B0D]"
              style={{ backgroundColor: palette.accent }}
            >
              Увійти
            </button>
          </div>
        ) : mode === 'favorites' ? (
          <div
            className="rounded-2xl border p-6 space-y-4"
            style={{ backgroundColor: palette.surface, borderColor: palette.border }}
          >
            <div className="flex items-center justify-between">
              <h1 className="elyzium-vogue-logo text-2xl">Обране</h1>
            </div>
            <p className="text-sm" style={{ color: palette.muted }}>
              Список обраних товарів поки порожній.
            </p>
          </div>
        ) : mode === 'cart' ? (
          <div
            className="rounded-2xl border p-6 space-y-4"
            style={{ backgroundColor: palette.surface, borderColor: palette.border }}
          >
            <div className="flex items-center justify-between">
              <h1 className="elyzium-vogue-logo text-2xl">Корзина</h1>
            </div>
            {state.cart.length === 0 ? (
              <p className="text-sm" style={{ color: palette.muted }}>
                Корзина порожня.
              </p>
            ) : (
              <div className="space-y-3">
                {state.cart.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between p-3 rounded-xl border text-sm"
                    style={{ backgroundColor: palette.bg, borderColor: palette.border }}
                  >
                    <span>
                      {item.name} × {item.qty}
                    </span>
                    <span style={{ color: palette.accent }}>{formatPrice(item.price * item.qty)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {/* Admin tabs */}
            <div className="flex flex-wrap gap-2">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const active = adminTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setAdminTab(tab.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs border transition"
                    style={{
                      backgroundColor: active ? palette.accent : palette.surface,
                      color: active ? '#0B0B0D' : palette.text,
                      borderColor: active ? palette.accent : palette.border,
                    }}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* DESIGN TAB */}
            {adminTab === 'design' && (
              <div className="space-y-6">
                {/* Окремий блок: Hero-банер та текст */}
                <div
                  className="rounded-2xl border p-6 space-y-4"
                  style={{ backgroundColor: palette.surface, borderColor: palette.border }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-xl font-medium" style={{ color: palette.accent }}>
                      Hero-банер та текст
                    </h2>
                    <button
                      onClick={() =>
                        setState((prev) => ({
                          ...prev,
                          cms: {
                            ...prev.cms,
                            heroKicker: `${prev.cms.brandName} · Ательє`,
                            heroTitle: 'Тиха розкіш у кожній лінії.',
                            heroSubtitle:
                              'Кураторська селекція жіночого одягу та сумок з прямою доставкою від перевірених ательє.',
                            heroBannerUrl: '',
                            heroStyle: { ...INITIAL_STATE.cms.heroStyle },
                          },
                        }))
                      }
                      className="px-3.5 py-1.5 rounded-full border text-xs"
                      style={{ borderColor: palette.border, color: palette.muted }}
                    >
                      Відновити за замовчуванням
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-3 text-xs">
                    <label className="block">
                      <span style={{ color: palette.muted }}>Верхній підпис (над заголовком)</span>
                      <input
                        type="text"
                        value={state.cms.heroKicker ?? `${state.cms.brandName} · Ательє`}
                        onChange={(e) =>
                          setState((prev) => ({
                            ...prev,
                            cms: { ...prev.cms, heroKicker: e.target.value },
                          }))
                        }
                        placeholder="Наприклад: ELYZIUM · Ательє"
                        className="mt-1 w-full px-3 py-2 rounded-xl border text-sm"
                        style={{ backgroundColor: palette.bg, borderColor: palette.border, color: palette.text }}
                      />
                    </label>

                    <label className="block">
                      <span style={{ color: palette.muted }}>Головний заголовок</span>
                      <input
                        type="text"
                        value={state.cms.heroTitle ?? ''}
                        onChange={(e) =>
                          setState((prev) => ({
                            ...prev,
                            cms: { ...prev.cms, heroTitle: e.target.value },
                          }))
                        }
                        placeholder="Введіть заголовок Hero-блоку..."
                        className="mt-1 w-full px-3 py-2 rounded-xl border text-sm"
                        style={{ backgroundColor: palette.bg, borderColor: palette.border, color: palette.text }}
                      />
                    </label>

                    <label className="block">
                      <span style={{ color: palette.muted }}>Опис під заголовком</span>
                      <textarea
                        rows={3}
                        value={state.cms.heroSubtitle ?? ''}
                        onChange={(e) =>
                          setState((prev) => ({
                            ...prev,
                            cms: { ...prev.cms, heroSubtitle: e.target.value },
                          }))
                        }
                        placeholder="Введіть опис..."
                        className="mt-1 w-full px-3 py-2 rounded-xl border text-sm resize-y"
                        style={{ backgroundColor: palette.bg, borderColor: palette.border, color: palette.text }}
                      />
                    </label>

                    {/* Стилізація тексту виключно Hero-банера */}
                    <div
                      className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t"
                      style={{ borderColor: palette.border }}
                    >
                      <label className="block space-y-1">
                        <span style={{ color: palette.muted }}>Шрифт банера</span>
                        <select
                          value={
                            state.cms.heroStyle?.fontFamily ||
                            "'Bodoni Moda', 'Didot', 'Playfair Display', Georgia, serif"
                          }
                          onChange={(e) =>
                            setState((prev) => ({
                              ...prev,
                              cms: {
                                ...prev.cms,
                                heroStyle: {
                                  ...(prev.cms.heroStyle || INITIAL_STATE.cms.heroStyle),
                                  fontFamily: e.target.value,
                                },
                              },
                            }))
                          }
                          className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                          style={{ backgroundColor: palette.bg, borderColor: palette.border, color: palette.text }}
                        >
                          <option value="'Bodoni Moda', 'Didot', 'Playfair Display', Georgia, serif">
                            Bodoni Moda (Vogue Serif)
                          </option>
                          <option value="'Playfair Display', Georgia, serif">Playfair Display</option>
                          <option value="'Inter', sans-serif">Inter</option>
                          <option value="'Manrope', sans-serif">Manrope</option>
                          <option value="'Montserrat', sans-serif">Montserrat</option>
                          <option value="Georgia, serif">Georgia</option>
                        </select>
                      </label>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span style={{ color: palette.muted }}>Розмір заголовка банера</span>
                          <span style={{ color: palette.accent }}>
                            {Number(state.cms.heroStyle?.fontSize) || 60}px
                          </span>
                        </div>
                        <input
                          type="range"
                          min="24"
                          max="84"
                          step="1"
                          value={Number(state.cms.heroStyle?.fontSize) || 60}
                          onChange={(e) =>
                            setState((prev) => ({
                              ...prev,
                              cms: {
                                ...prev.cms,
                                heroStyle: {
                                  ...(prev.cms.heroStyle || INITIAL_STATE.cms.heroStyle),
                                  fontSize: Number(e.target.value),
                                },
                              },
                            }))
                          }
                          className="w-full mt-2 cursor-pointer"
                          style={{ accentColor: palette.accent }}
                        />
                      </div>

                      <label className="block space-y-1">
                        <span style={{ color: palette.muted }}>Стиль тексту банера</span>
                        <select
                          value={`${state.cms.heroStyle?.fontStyle || 'normal'}:${
                            state.cms.heroStyle?.fontWeight || '400'
                          }`}
                          onChange={(e) => {
                            const [fontStyle, fontWeight] = e.target.value.split(':');
                            setState((prev) => ({
                              ...prev,
                              cms: {
                                ...prev.cms,
                                heroStyle: {
                                  ...(prev.cms.heroStyle || INITIAL_STATE.cms.heroStyle),
                                  fontStyle,
                                  fontWeight,
                                },
                              },
                            }));
                          }}
                          className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                          style={{ backgroundColor: palette.bg, borderColor: palette.border, color: palette.text }}
                        >
                          <option value="normal:400">Звичайний</option>
                          <option value="normal:600">Напівжирний</option>
                          <option value="italic:400">Курсив</option>
                          <option value="italic:600">Курсив напівжирний</option>
                        </select>
                      </label>

                      <div className="space-y-1">
                        <span className="block" style={{ color: palette.muted }}>
                          Розміщення тексту банера
                        </span>
                        <div className="grid grid-cols-3 gap-1.5">
                          {[
                            ['left', 'Зліва'],
                            ['center', 'В центрі'],
                            ['right', 'Справа'],
                          ].map(([align, label]) => {
                            const active = (state.cms.heroStyle?.textAlign || 'left') === align;
                            return (
                              <button
                                key={align}
                                type="button"
                                onClick={() =>
                                  setState((prev) => ({
                                    ...prev,
                                    cms: {
                                      ...prev.cms,
                                      heroStyle: {
                                        ...(prev.cms.heroStyle || INITIAL_STATE.cms.heroStyle),
                                        textAlign: align,
                                      },
                                    },
                                  }))
                                }
                                className="py-2 rounded-xl border text-xs font-medium cursor-pointer transition"
                                style={{
                                  backgroundColor: active ? palette.accent : palette.bg,
                                  color: active ? '#0B0B0D' : palette.text,
                                  borderColor: active ? palette.accent : palette.border,
                                }}
                              >
                                {label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2 pt-2 border-t" style={{ borderColor: palette.border }}>
                      <span style={{ color: palette.muted }}>Фотобанер на фоні (URL або файл з пристрою)</span>
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="text"
                          value={state.cms.heroBannerUrl ?? ''}
                          onChange={(e) =>
                            setState((prev) => ({
                              ...prev,
                              cms: { ...prev.cms, heroBannerUrl: e.target.value },
                            }))
                          }
                          placeholder="https://... (або завантажте фото кнопкою праворуч)"
                          className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border text-sm"
                          style={{ backgroundColor: palette.bg, borderColor: palette.border, color: palette.text }}
                        />
                        <label
                          className="cursor-pointer inline-flex items-center px-4 py-2 rounded-xl text-xs font-semibold text-[#0B0B0D]"
                          style={{ backgroundColor: palette.accent }}
                        >
                          Завантажити фото
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              const reader = new FileReader();
                              reader.onload = () => {
                                setState((prev) => ({
                                  ...prev,
                                  cms: { ...prev.cms, heroBannerUrl: String(reader.result || '') },
                                }));
                              };
                              reader.readAsDataURL(file);
                            }}
                          />
                        </label>
                        {state.cms.heroBannerUrl && (
                          <button
                            onClick={() =>
                              setState((prev) => ({
                                ...prev,
                                cms: { ...prev.cms, heroBannerUrl: '' },
                              }))
                            }
                            className="px-3.5 py-2 rounded-xl border text-xs border-[#7F2A24]"
                          >
                            Скинути фото
                          </button>
                        )}
                      </div>
                      <div
                        className="mt-2 h-28 w-full rounded-xl overflow-hidden border"
                        style={{ borderColor: palette.border, backgroundColor: palette.bg }}
                      >
                        <img
                          src={state.cms.heroBannerUrl || DEFAULT_HERO_BANNER}
                          alt="Прев'ю банера"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Окремий блок: Налаштування логотипа */}
                <div
                  className="rounded-2xl border p-6 space-y-5"
                  style={{ backgroundColor: palette.surface, borderColor: palette.border }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-medium" style={{ color: palette.accent }}>
                        Налаштування логотипа
                      </h2>
                      <p className="text-xs mt-1" style={{ color: palette.muted }}>
                        Змінює виключно вигляд логотипа ELYZIUM у шапці сайту
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        setState((prev) => ({
                          ...prev,
                          cms: {
                            ...prev.cms,
                            logoStyle: {
                              fontFamily: "'Bodoni Moda', 'Didot', 'Playfair Display', Georgia, serif",
                              fontSize: 36,
                              color: '',
                              fontWeight: '400',
                              fontStyle: 'normal',
                              letterSpacing: '0.34em',
                            },
                          },
                        }));
                        showToast('Логотип скинуто до стандартного стилю');
                      }}
                      className="px-3.5 py-1.5 rounded-full border text-xs transition"
                      style={{ borderColor: palette.border, color: palette.muted }}
                    >
                      Скинути логотип
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    {/* 1. Шрифт логотипа */}
                    <label className="block space-y-1.5">
                      <span style={{ color: palette.muted }}>Шрифт логотипа</span>
                      <select
                        value={state.cms.logoStyle?.fontFamily || "'Bodoni Moda', 'Didot', 'Playfair Display', Georgia, serif"}
                        onChange={(e) =>
                          setState((prev) => ({
                            ...prev,
                            cms: {
                              ...prev.cms,
                              logoStyle: { ...(prev.cms.logoStyle || {}), fontFamily: e.target.value },
                            },
                          }))
                        }
                        className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none"
                        style={{ backgroundColor: palette.bg, borderColor: palette.border, color: palette.text }}
                      >
                        <option value="'Bodoni Moda', 'Didot', 'Playfair Display', Georgia, serif">Bodoni Moda (Vogue Serif)</option>
                        <option value="'Playfair Display', Georgia, serif">Playfair Display</option>
                        <option value="'Didot', 'Bodoni Moda', Georgia, serif">Didot</option>
                        <option value="Georgia, serif">Georgia</option>
                        <option value="'Inter', sans-serif">Inter</option>
                        <option value="'Montserrat', sans-serif">Montserrat</option>
                      </select>
                    </label>

                    {/* 2. Розмір логотипа */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span style={{ color: palette.muted }}>Розмір логотипа</span>
                        <span
                          className="px-2 py-0.5 rounded-md font-semibold"
                          style={{ backgroundColor: `${palette.accent}22`, color: palette.accent }}
                        >
                          {Number(state.cms.logoStyle?.fontSize) || 36}px
                        </span>
                      </div>
                      <input
                        type="range"
                        min="18"
                        max="56"
                        step="1"
                        value={Number(state.cms.logoStyle?.fontSize) || 36}
                        onChange={(e) =>
                          setState((prev) => ({
                            ...prev,
                            cms: {
                              ...prev.cms,
                              logoStyle: { ...(prev.cms.logoStyle || {}), fontSize: Number(e.target.value) },
                            },
                          }))
                        }
                        className="w-full mt-2 cursor-pointer"
                        style={{ accentColor: palette.accent }}
                      />
                      <div className="flex justify-between text-[10px]" style={{ color: palette.muted }}>
                        <span>18px</span>
                        <span>36px</span>
                        <span>56px</span>
                      </div>
                    </div>

                    {/* 3. Колір логотипа */}
                    <label
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border cursor-pointer"
                      style={{ backgroundColor: palette.bg, borderColor: palette.border }}
                    >
                      <span>Колір логотипа</span>
                      <div className="flex items-center gap-2">
                        {state.cms.logoStyle?.color && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              setState((prev) => ({
                                ...prev,
                                cms: {
                                  ...prev.cms,
                                  logoStyle: { ...(prev.cms.logoStyle || {}), color: '' },
                                },
                              }));
                            }}
                            className="text-[10px] underline"
                            style={{ color: palette.muted }}
                          >
                            авто
                          </button>
                        )}
                        <input
                          type="color"
                          value={state.cms.logoStyle?.color || palette.text}
                          onChange={(e) =>
                            setState((prev) => ({
                              ...prev,
                              cms: {
                                ...prev.cms,
                                logoStyle: { ...(prev.cms.logoStyle || {}), color: e.target.value },
                              },
                            }))
                          }
                          className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent"
                        />
                      </div>
                    </label>

                    {/* 4. Трекінг / міжлітерний інтервал */}
                    <label className="block space-y-1.5">
                      <span style={{ color: palette.muted }}>Трекінг (міжлітерний інтервал)</span>
                      <input
                        type="text"
                        value={state.cms.logoStyle?.letterSpacing || '0.34em'}
                        onChange={(e) =>
                          setState((prev) => ({
                            ...prev,
                            cms: {
                              ...prev.cms,
                              logoStyle: { ...(prev.cms.logoStyle || {}), letterSpacing: e.target.value },
                            },
                          }))
                        }
                        placeholder="0.34em"
                        className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                        style={{ backgroundColor: palette.bg, borderColor: palette.border, color: palette.text }}
                      />
                    </label>

                    {/* Товщина шрифту */}
                    <label className="block space-y-1.5">
                      <span style={{ color: palette.muted }}>Товщина шрифту</span>
                      <select
                        value={state.cms.logoStyle?.fontWeight || '400'}
                        onChange={(e) =>
                          setState((prev) => ({
                            ...prev,
                            cms: {
                              ...prev.cms,
                              logoStyle: { ...(prev.cms.logoStyle || {}), fontWeight: e.target.value },
                            },
                          }))
                        }
                        className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none"
                        style={{ backgroundColor: palette.bg, borderColor: palette.border, color: palette.text }}
                      >
                        <option value="400">400 (Звичайний)</option>
                        <option value="500">500 (Середній)</option>
                        <option value="600">600 (Напівжирний)</option>
                        <option value="700">700 (Жирний)</option>
                      </select>
                    </label>

                    {/* Стиль накреслення */}
                    <label className="block space-y-1.5">
                      <span style={{ color: palette.muted }}>Стиль накреслення</span>
                      <select
                        value={state.cms.logoStyle?.fontStyle || 'normal'}
                        onChange={(e) =>
                          setState((prev) => ({
                            ...prev,
                            cms: {
                              ...prev.cms,
                              logoStyle: { ...(prev.cms.logoStyle || {}), fontStyle: e.target.value },
                            },
                          }))
                        }
                        className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none"
                        style={{ backgroundColor: palette.bg, borderColor: palette.border, color: palette.text }}
                      >
                        <option value="normal">Звичайний (normal)</option>
                        <option value="italic">Курсив (italic)</option>
                      </select>
                    </label>
                  </div>
                </div>

                {/* НОВИЙ ОКРЕМИЙ БЛОК: Шрифт, розмір, колір та дизайн сайту */}
                <div
                  className="rounded-2xl border p-6 space-y-5"
                  style={{ backgroundColor: palette.surface, borderColor: palette.border }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-medium" style={{ color: palette.accent }}>
                        Шрифт, розмір, колір та дизайн сайту
                      </h2>
                      <p className="text-xs mt-1" style={{ color: palette.muted }}>
                        Миттєва зміна типографіки, кольорової палітри та стилю оформлення
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        setFestiveEnabled(false);
                        setState((prev) => ({
                          ...prev,
                          cms: {
                            ...prev.cms,
                            festiveTheme: 'none',
                            accentColor: DEFAULT_PALETTE.accent,
                            themePalette: { ...DEFAULT_PALETTE },
                            typography: {
                              ...(prev.cms.typography || {}),
                              uiFont: 'Inter',
                              baseFontSize: 16,
                            },
                          },
                        }));
                        showToast('Налаштування скинуто до стандартного');
                      }}
                      className="px-3.5 py-1.5 rounded-full border text-xs transition"
                      style={{ borderColor: palette.border, color: palette.muted }}
                    >
                      Скинути до стандартного
                    </button>
                  </div>

                  {/* 1. Шрифт і 2. Базовий розмір */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <label className="block space-y-1.5">
                      <span style={{ color: palette.muted }}>Шрифт сайту</span>
                      <select
                        value={state.cms.typography?.uiFont || 'Inter'}
                        onChange={(e) =>
                          setState((prev) => ({
                            ...prev,
                            cms: {
                              ...prev.cms,
                              typography: { ...(prev.cms.typography || {}), uiFont: e.target.value },
                            },
                          }))
                        }
                        className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none"
                        style={{ backgroundColor: palette.bg, borderColor: palette.border, color: palette.text }}
                      >
                        <option value="Inter">Inter</option>
                        <option value="Manrope">Manrope</option>
                        <option value="DM Sans">DM Sans</option>
                        <option value="Playfair Display">Playfair Display</option>
                        <option value="Bodoni Moda">Bodoni Moda</option>
                        <option value="Montserrat">Montserrat</option>
                        <option value="Roboto">Roboto</option>
                      </select>
                    </label>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span style={{ color: palette.muted }}>Базовий розмір шрифту</span>
                        <span
                          className="px-2 py-0.5 rounded-md font-semibold"
                          style={{ backgroundColor: `${palette.accent}22`, color: palette.accent }}
                        >
                          {state.cms.typography?.baseFontSize ?? INITIAL_STATE.cms.typography.baseFontSize}px
                        </span>
                      </div>
                      <input
                        type="range"
                        min="13"
                        max="24"
                        step="1"
                        value={state.cms.typography?.baseFontSize ?? INITIAL_STATE.cms.typography.baseFontSize}
                        onChange={(e) => {
                          const nextFontSize = Number(e.target.value);
                          setState((prev) => ({
                            ...prev,
                            cms: {
                              ...prev.cms,
                              typography: {
                                ...(prev.cms.typography || {}),
                                baseFontSize: nextFontSize,
                              },
                            },
                          }));
                        }}
                        className="w-full mt-2 cursor-pointer"
                        style={{ accentColor: palette.accent }}
                      />
                      <div className="flex justify-between text-[10px]" style={{ color: palette.muted }}>
                        <span>13px</span>
                        <span>18px</span>
                        <span>24px</span>
                      </div>
                    </div>
                  </div>

                  {/* 3. Кольори сайту */}
                  <div className="space-y-2 pt-2 border-t" style={{ borderColor: palette.border }}>
                    <span className="text-xs block" style={{ color: palette.muted }}>
                      Кольори сайту
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs">
                      {[
                        ['bg', 'Фон'],
                        ['surface', 'Поверхня'],
                        ['text', 'Текст'],
                        ['accent', 'Акцент'],
                        ['border', 'Межі'],
                      ].map(([key, label]) => (
                        <label
                          key={key}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border cursor-pointer"
                          style={{ backgroundColor: palette.bg, borderColor: palette.border }}
                        >
                          <span>{label}</span>
                          <input
                            type="color"
                            value={state.cms.themePalette?.[key] || DEFAULT_PALETTE[key]}
                            onChange={(e) => {
                              const nextColor = e.target.value;
                              if (festiveEnabled) setFestiveEnabled(false);
                              setState((prev) => ({
                                ...prev,
                                cms: {
                                  ...prev.cms,
                                  festiveTheme: 'none',
                                  accentColor: key === 'accent' ? nextColor : prev.cms.accentColor,
                                  themePalette: { ...(prev.cms.themePalette || {}), [key]: nextColor },
                                },
                              }));
                            }}
                            className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent"
                          />
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* 4. Дизайн / стиль оформлення */}
                  <div className="space-y-2 pt-2 border-t" style={{ borderColor: palette.border }}>
                    <span className="text-xs block" style={{ color: palette.muted }}>
                      Дизайн / стиль оформлення
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      {DESIGN_PRESETS.map((preset) => {
                        const isActive =
                          !festiveActive &&
                          state.cms.themePalette?.bg === preset.palette.bg &&
                          state.cms.themePalette?.accent === preset.palette.accent;
                        return (
                          <button
                            key={preset.id}
                            onClick={() => applyDesignPreset(preset)}
                            className="flex items-center justify-between px-4 py-3 rounded-xl border text-left text-xs font-medium transition"
                            style={{
                              backgroundColor: preset.palette.surface,
                              borderColor: isActive ? preset.palette.accent : preset.palette.border,
                              color: preset.palette.text,
                            }}
                          >
                            <span>{preset.label}</span>
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-white/20 shrink-0"
                              style={{ backgroundColor: preset.palette.accent }}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Окремий блок: Святкове оформлення */}
                <div
                  className="rounded-2xl border p-6 space-y-4"
                  style={{ backgroundColor: palette.surface, borderColor: palette.border }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-medium" style={{ color: palette.accent }}>
                        Святкове оформлення
                      </h2>
                      <p className="text-xs mt-1" style={{ color: palette.muted }}>
                        Активне свято: {festiveActive ? activeHoliday.label : 'Вимкнено'}
                      </p>
                    </div>
                    <button
                      onClick={() => setHolidayTheme('none')}
                      className="px-4 py-2 rounded-full border text-xs transition"
                      style={{
                        borderColor: palette.border,
                        color: !festiveActive ? palette.muted : palette.text,
                      }}
                    >
                      Виключити оформлення
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {FESTIVE_THEMES.filter((t) => t.id !== 'none').map((theme) => {
                      const isSelected = festiveActive && state.cms.festiveTheme === theme.id;
                      return (
                        <button
                          key={theme.id}
                          onClick={() => setHolidayTheme(theme.id)}
                          className="flex items-center justify-between px-4 py-3 rounded-xl border text-left text-sm transition"
                          style={{
                            backgroundColor: palette.bg,
                            borderColor: isSelected ? theme.accent : palette.border,
                            color: isSelected ? theme.accent : palette.text,
                          }}
                        >
                          <span>{theme.label}</span>
                          <span className="text-xs opacity-80">{theme.particle}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Окремий блок: Категорії та вкладені підкатегорії */}
                <div
                  className="rounded-2xl border p-6 space-y-4"
                  style={{ backgroundColor: palette.surface, borderColor: palette.border }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-medium" style={{ color: palette.accent }}>
                        Категорії та вкладені підкатегорії
                      </h2>
                      <p className="text-xs mt-1" style={{ color: palette.muted }}>
                        Створюйте, редагуйте, видаляйте та міняйте місцями категорії, підкатегорії, підпідкатегорії й глибше
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        updateCategoryTree(() => DEFAULT_CATEGORIES);
                        setCategory('Усе');
                        setSubcategory('');
                        showToast('Дерево категорій відновлено');
                      }}
                      className="px-3.5 py-1.5 rounded-full border text-xs cursor-pointer"
                      style={{ borderColor: palette.border, color: palette.muted }}
                    >
                      Скинути дерево
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={newRootCategoryName}
                      onChange={(e) => setNewRootCategoryName(e.target.value)}
                      placeholder="Нова головна категорія..."
                      className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border text-sm outline-none"
                      style={{ backgroundColor: palette.bg, borderColor: palette.border, color: palette.text }}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const clean = newRootCategoryName.trim();
                        if (!clean) return;
                        updateCategoryTree((tree) => [
                          ...tree,
                          { id: `cat-${Date.now()}`, name: clean, children: [] },
                        ]);
                        setNewRootCategoryName('');
                      }}
                      className="px-4 py-2 rounded-xl text-xs font-semibold text-[#0B0B0D] cursor-pointer"
                      style={{ backgroundColor: palette.accent }}
                    >
                      Додати категорію
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {renderAdminCategoryNodes(normalizeCategoryTree(state.cms.categories), 0)}
                  </div>
                </div>

                {/* 1. Стрічка оголошень */}
                <div
                  className="rounded-2xl border p-6 space-y-4"
                  style={{ backgroundColor: palette.surface, borderColor: palette.border }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-xl font-medium" style={{ color: palette.accent }}>
                      Стрічка оголошень
                    </h2>
                    <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={state.cms.marqueeEnabled !== false}
                        onChange={(e) =>
                          setState((prev) => ({
                            ...prev,
                            cms: { ...prev.cms, marqueeEnabled: e.target.checked },
                          }))
                        }
                      />
                      <span>Показувати стрічку вгорі сайту</span>
                    </label>
                  </div>

                  <input
                    type="text"
                    value={state.cms.marqueeText ?? ''}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        cms: { ...prev.cms, marqueeText: e.target.value },
                      }))
                    }
                    placeholder="Базовий текст бігучої строки"
                    className="w-full px-3 py-2 rounded-xl border text-sm"
                    style={{ backgroundColor: palette.bg, borderColor: palette.border, color: palette.text }}
                  />

                  <div className="space-y-2">
                    {(state.cms.marqueeItems || []).map((phrase, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={phrase}
                          onChange={(e) => {
                            const next = [...(state.cms.marqueeItems || [])];
                            next[idx] = e.target.value;
                            setState((prev) => ({
                              ...prev,
                              cms: { ...prev.cms, marqueeItems: next, marqueeText: next.join(' · ') },
                            }));
                          }}
                          className="flex-1 px-3 py-2 rounded-xl border text-sm"
                          style={{ backgroundColor: palette.bg, borderColor: palette.border, color: palette.text }}
                        />
                        <button
                          onClick={() => {
                            const next = (state.cms.marqueeItems || []).filter((_, i) => i !== idx);
                            setState((prev) => ({
                              ...prev,
                              cms: { ...prev.cms, marqueeItems: next, marqueeText: next.join(' · ') },
                            }));
                          }}
                          className="p-2 rounded-xl border border-[#7F2A24]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}

                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newMarqueePhrase}
                        onChange={(e) => setNewMarqueePhrase(e.target.value)}
                        placeholder="Додати фразу у стрічку..."
                        className="flex-1 px-3 py-2 rounded-xl border text-sm"
                        style={{ backgroundColor: palette.bg, borderColor: palette.border, color: palette.text }}
                      />
                      <button
                        onClick={() => {
                          if (!newMarqueePhrase.trim()) return;
                          const base =
                            state.cms.marqueeItems && state.cms.marqueeItems.length > 0
                              ? state.cms.marqueeItems
                              : state.cms.marqueeText
                              ? [state.cms.marqueeText]
                              : [];
                          const next = [...base, newMarqueePhrase.trim()];
                          setState((prev) => ({
                            ...prev,
                            cms: { ...prev.cms, marqueeItems: next, marqueeText: next.join(' · ') },
                          }));
                          setNewMarqueePhrase('');
                        }}
                        className="px-4 py-2 rounded-xl text-xs font-semibold text-[#0B0B0D]"
                        style={{ backgroundColor: palette.accent }}
                      >
                        Додати фразу
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <label
                      className="flex items-center justify-between px-3 py-2 rounded-xl border"
                      style={{ backgroundColor: palette.bg, borderColor: palette.border }}
                    >
                      <span>Фон стрічки</span>
                      <input
                        type="color"
                        value={state.cms.marqueeBg || '#121216'}
                        onChange={(e) =>
                          setState((prev) => ({ ...prev, cms: { ...prev.cms, marqueeBg: e.target.value } }))
                        }
                      />
                    </label>
                    <label
                      className="flex items-center justify-between px-3 py-2 rounded-xl border"
                      style={{ backgroundColor: palette.bg, borderColor: palette.border }}
                    >
                      <span>Колір тексту</span>
                      <input
                        type="color"
                        value={state.cms.marqueeTextColor || '#D4AF7A'}
                        onChange={(e) =>
                          setState((prev) => ({
                            ...prev,
                            cms: { ...prev.cms, marqueeTextColor: e.target.value },
                          }))
                        }
                      />
                    </label>
                    <label
                      className="flex items-center justify-between px-3 py-2 rounded-xl border"
                      style={{ backgroundColor: palette.bg, borderColor: palette.border }}
                    >
                      <span>Колір межі</span>
                      <input
                        type="color"
                        value={state.cms.marqueeBorderColor || '#2A2A30'}
                        onChange={(e) =>
                          setState((prev) => ({
                            ...prev,
                            cms: { ...prev.cms, marqueeBorderColor: e.target.value },
                          }))
                        }
                      />
                    </label>
                  </div>
                </div>

                {/* 2. Палітра та акценти */}
                <div
                  className="rounded-2xl border p-6 space-y-4"
                  style={{ backgroundColor: palette.surface, borderColor: palette.border }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-xl font-medium" style={{ color: palette.accent }}>
                      Палітра та акценти
                    </h2>
                    <button
                      onClick={() =>
                        setState((prev) => ({
                          ...prev,
                          cms: {
                            ...prev.cms,
                            accentColor: DEFAULT_PALETTE.accent,
                            themePalette: { ...DEFAULT_PALETTE },
                          },
                        }))
                      }
                      className="px-3.5 py-1.5 rounded-full border text-xs"
                      style={{ borderColor: palette.accent, color: palette.accent }}
                    >
                      Скинути до темного преміум-пресету
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                    {[
                      ['bg', 'Фон'],
                      ['surface', 'Картки / Поверхня'],
                      ['border', 'Межі'],
                      ['text', 'Основний текст'],
                      ['muted', 'Приглушений текст'],
                      ['accent', 'Акцент (шампань/золото)'],
                    ].map(([key, label]) => (
                      <label
                        key={key}
                        className="flex items-center justify-between px-3 py-2 rounded-xl border"
                        style={{ backgroundColor: palette.bg, borderColor: palette.border }}
                      >
                        <span>{label}</span>
                        <input
                          type="color"
                          value={state.cms.themePalette?.[key] || DEFAULT_PALETTE[key]}
                          onChange={(e) =>
                            setState((prev) => ({
                              ...prev,
                              cms: {
                                ...prev.cms,
                                accentColor: key === 'accent' ? e.target.value : prev.cms.accentColor,
                                themePalette: { ...(prev.cms.themePalette || {}), [key]: e.target.value },
                              },
                            }))
                          }
                        />
                      </label>
                    ))}
                  </div>
                </div>

                {/* 3. Типографіка та логотип */}
                <div
                  className="rounded-2xl border p-6 space-y-4"
                  style={{ backgroundColor: palette.surface, borderColor: palette.border }}
                >
                  <h2 className="text-xl font-medium" style={{ color: palette.accent }}>
                    Типографіка та логотип
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <label className="block">
                      <span style={{ color: palette.muted }}>Текст логотипа (Vogue)</span>
                      <input
                        type="text"
                        value={state.cms.logoText || ''}
                        onChange={(e) =>
                          setState((prev) => ({ ...prev, cms: { ...prev.cms, logoText: e.target.value } }))
                        }
                        className="mt-1 w-full px-3 py-2 rounded-xl border text-sm"
                        style={{ backgroundColor: palette.bg, borderColor: palette.border, color: palette.text }}
                      />
                    </label>
                    <label className="block">
                      <span style={{ color: palette.muted }}>Трекінг логотипа</span>
                      <input
                        type="text"
                        value={state.cms.typography?.logoTracking || '0.34em'}
                        onChange={(e) =>
                          setState((prev) => ({
                            ...prev,
                            cms: {
                              ...prev.cms,
                              typography: { ...(prev.cms.typography || {}), logoTracking: e.target.value },
                            },
                          }))
                        }
                        className="mt-1 w-full px-3 py-2 rounded-xl border text-sm"
                        style={{ backgroundColor: palette.bg, borderColor: palette.border, color: palette.text }}
                      />
                    </label>
                    <label className="block">
                      <span style={{ color: palette.muted }}>Шрифт інтерфейсу</span>
                      <select
                        value={state.cms.typography?.uiFont || 'Inter'}
                        onChange={(e) =>
                          setState((prev) => ({
                            ...prev,
                            cms: {
                              ...prev.cms,
                              typography: { ...(prev.cms.typography || {}), uiFont: e.target.value },
                            },
                          }))
                        }
                        className="mt-1 w-full px-3 py-2 rounded-xl border text-sm"
                        style={{ backgroundColor: palette.bg, borderColor: palette.border, color: palette.text }}
                      >
                        <option value="Inter">Inter</option>
                        <option value="Manrope">Manrope</option>
                        <option value="DM Sans">DM Sans</option>
                      </select>
                    </label>
                    <label className="block">
                      <span style={{ color: palette.muted }}>Базовий розмір шрифту (px)</span>
                      <input
                        type="number"
                        min="13"
                        max="24"
                        value={state.cms.typography?.baseFontSize ?? INITIAL_STATE.cms.typography.baseFontSize}
                        onChange={(e) => {
                          const parsedVal = Number(e.target.value);
                          setState((prev) => ({
                            ...prev,
                            cms: {
                              ...prev.cms,
                              typography: {
                                ...(prev.cms.typography || {}),
                                baseFontSize: Number.isFinite(parsedVal) && parsedVal > 0 ? parsedVal : prev.cms.typography?.baseFontSize ?? INITIAL_STATE.cms.typography.baseFontSize,
                              },
                            },
                          }));
                        }}
                        className="mt-1 w-full px-3 py-2 rounded-xl border text-sm"
                        style={{ backgroundColor: palette.bg, borderColor: palette.border, color: palette.text }}
                      />
                    </label>
                  </div>
                </div>

                {/* 4. Бейджі товарів */}
                <div
                  className="rounded-2xl border p-6 space-y-4"
                  style={{ backgroundColor: palette.surface, borderColor: palette.border }}
                >
                  <h2 className="text-xl font-medium" style={{ color: palette.accent }}>
                    Бейджі товарів
                  </h2>
                  <div className="space-y-2">
                    {state.badges.map((b) => (
                      <div
                        key={b.id}
                        className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl border"
                        style={{ backgroundColor: palette.bg, borderColor: palette.border }}
                      >
                        {editingBadgeId === b.id ? (
                          <>
                            <input
                              type="text"
                              value={b.label}
                              onChange={(e) =>
                                setState((prev) => ({
                                  ...prev,
                                  badges: prev.badges.map((x) =>
                                    x.id === b.id ? { ...x, label: e.target.value } : x
                                  ),
                                }))
                              }
                              className="px-2.5 py-1 rounded-lg border text-xs"
                              style={{ backgroundColor: palette.surface, borderColor: palette.border, color: palette.text }}
                            />
                            <input
                              type="color"
                              value={b.bg}
                              onChange={(e) =>
                                setState((prev) => ({
                                  ...prev,
                                  badges: prev.badges.map((x) =>
                                    x.id === b.id ? { ...x, bg: e.target.value } : x
                                  ),
                                }))
                              }
                            />
                            <input
                              type="color"
                              value={b.color}
                              onChange={(e) =>
                                setState((prev) => ({
                                  ...prev,
                                  badges: prev.badges.map((x) =>
                                    x.id === b.id ? { ...x, color: e.target.value } : x
                                  ),
                                }))
                              }
                            />
                            <button
                              onClick={() => setEditingBadgeId('')}
                              className="px-3 py-1 rounded-full text-xs font-medium text-[#0B0B0D]"
                              style={{ backgroundColor: palette.accent }}
                            >
                              Зберегти
                            </button>
                          </>
                        ) : (
                          <>
                            <span
                              className="px-3 py-1 rounded-full text-xs font-medium"
                              style={{ backgroundColor: b.bg, color: b.color }}
                            >
                              {b.label}
                            </span>
                            <button
                              onClick={() => setEditingBadgeId(b.id)}
                              className="text-xs"
                              style={{ color: palette.muted }}
                            >
                              Редагувати
                            </button>
                            <button
                              onClick={() =>
                                setState((prev) => ({
                                  ...prev,
                                  badges: prev.badges.filter((x) => x.id !== b.id),
                                }))
                              }
                              className="text-xs text-[#7F2A24] hover:underline ml-auto"
                            >
                              Видалити
                            </button>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={newBadge.label}
                      onChange={(e) => setNewBadge((b) => ({ ...b, label: e.target.value }))}
                      placeholder="Новий бейдж"
                      className="px-3 py-2 rounded-xl border text-sm"
                      style={{ backgroundColor: palette.bg, borderColor: palette.border, color: palette.text }}
                    />
                    <input
                      type="color"
                      value={newBadge.bg}
                      onChange={(e) => setNewBadge((b) => ({ ...b, bg: e.target.value }))}
                      className="h-10 w-12 rounded-lg border"
                      style={{ backgroundColor: palette.bg, borderColor: palette.border }}
                    />
                    <input
                      type="color"
                      value={newBadge.color}
                      onChange={(e) => setNewBadge((b) => ({ ...b, color: e.target.value }))}
                      className="h-10 w-12 rounded-lg border"
                      style={{ backgroundColor: palette.bg, borderColor: palette.border }}
                    />
                    <button
                      onClick={() => {
                        if (!newBadge.label.trim()) return;
                        setState((prev) => ({
                          ...prev,
                          badges: [...prev.badges, { id: `b-${Date.now()}`, ...newBadge }],
                        }));
                        setNewBadge({ label: '', bg: '#D4AF7A', color: '#0B0B0D' });
                      }}
                      className="px-4 py-2 rounded-xl text-xs font-semibold text-[#0B0B0D]"
                      style={{ backgroundColor: palette.accent }}
                    >
                      Додати бейдж
                    </button>
                  </div>
                </div>

                {/* 5. Секції та макет */}
                <div
                  className="rounded-2xl border p-6 space-y-4"
                  style={{ backgroundColor: palette.surface, borderColor: palette.border }}
                >
                  <h2 className="text-xl font-medium" style={{ color: palette.accent }}>
                    Секції та макет
                  </h2>
                  <div className="flex flex-wrap gap-4 text-sm">
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={!!state.cms.sections?.heroVisible}
                        onChange={(e) =>
                          setState((prev) => ({
                            ...prev,
                            cms: {
                              ...prev.cms,
                              sections: { ...(prev.cms.sections || {}), heroVisible: e.target.checked },
                            },
                          }))
                        }
                      />
                      <span>Hero-блок</span>
                    </label>
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={!!state.cms.sections?.footerSocialVisible}
                        onChange={(e) =>
                          setState((prev) => ({
                            ...prev,
                            cms: {
                              ...prev.cms,
                              sections: { ...(prev.cms.sections || {}), footerSocialVisible: e.target.checked },
                            },
                          }))
                        }
                      />
                      <span>Соцмережі у футері</span>
                    </label>
                  </div>

                  <div className="space-y-2">
                    {(state.cms.sections?.extraBlocks || []).map((blk, idx) => (
                      <div
                        key={blk.id}
                        className="flex items-center justify-between p-3 rounded-xl border text-sm"
                        style={{ backgroundColor: palette.bg, borderColor: palette.border }}
                      >
                        <div>
                          <p className="font-medium">{blk.title}</p>
                          <p className="text-xs" style={{ color: palette.muted }}>
                            {blk.subtitle}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            disabled={idx === 0}
                            onClick={() => {
                              const arr = [...(state.cms.sections?.extraBlocks || [])];
                              [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
                              setState((prev) => ({
                                ...prev,
                                cms: { ...prev.cms, sections: { ...prev.cms.sections, extraBlocks: arr } },
                              }));
                            }}
                            className="px-2 py-1 rounded border text-xs disabled:opacity-40"
                            style={{ borderColor: palette.border }}
                          >
                            ↑
                          </button>
                          <button
                            onClick={() => {
                              const arr = (state.cms.sections?.extraBlocks || []).filter((x) => x.id !== blk.id);
                              setState((prev) => ({
                                ...prev,
                                cms: { ...prev.cms, sections: { ...prev.cms.sections, extraBlocks: arr } },
                              }));
                            }}
                            className="text-[#7F2A24]"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        value={newExtraSection.title}
                        onChange={(e) => setNewExtraSection((s) => ({ ...s, title: e.target.value }))}
                        placeholder="Назва кастомного блоку"
                        className="px-3 py-2 rounded-xl border text-sm"
                        style={{ backgroundColor: palette.bg, borderColor: palette.border, color: palette.text }}
                      />
                      <input
                        type="text"
                        value={newExtraSection.subtitle}
                        onChange={(e) => setNewExtraSection((s) => ({ ...s, subtitle: e.target.value }))}
                        placeholder="Опис"
                        className="flex-1 px-3 py-2 rounded-xl border text-sm"
                        style={{ backgroundColor: palette.bg, borderColor: palette.border, color: palette.text }}
                      />
                      <button
                        onClick={() => {
                          if (!newExtraSection.title.trim()) return;
                          const arr = [
                            ...(state.cms.sections?.extraBlocks || []),
                            { id: `blk-${Date.now()}`, ...newExtraSection },
                          ];
                          setState((prev) => ({
                            ...prev,
                            cms: { ...prev.cms, sections: { ...prev.cms.sections, extraBlocks: arr } },
                          }));
                          setNewExtraSection({ title: '', subtitle: '' });
                        }}
                        className="px-4 py-2 rounded-xl text-xs font-semibold text-[#0B0B0D]"
                        style={{ backgroundColor: palette.accent }}
                      >
                        Додати блок
                      </button>
                    </div>
                  </div>
                </div>

                {/* 6. Футер та соцмережі */}
                <div
                  className="rounded-2xl border p-6 space-y-4"
                  style={{ backgroundColor: palette.surface, borderColor: palette.border }}
                >
                  <h2 className="text-xl font-medium" style={{ color: palette.accent }}>
                    Футер та соцмережі
                  </h2>
                  <div className="space-y-2">
                    {(state.cms.footerSocialLinks || []).map((link) => (
                      <div
                        key={link.id}
                        className="flex items-center gap-2 p-2.5 rounded-xl border"
                        style={{ backgroundColor: palette.bg, borderColor: palette.border }}
                      >
                        <input
                          type="text"
                          value={link.label}
                          onChange={(e) =>
                            setState((prev) => ({
                              ...prev,
                              cms: {
                                ...prev.cms,
                                footerSocialLinks: (prev.cms.footerSocialLinks || []).map((x) =>
                                  x.id === link.id ? { ...x, label: e.target.value } : x
                                ),
                              },
                            }))
                          }
                          className="w-36 px-2.5 py-1.5 rounded-lg border text-xs"
                          style={{ backgroundColor: palette.surface, borderColor: palette.border, color: palette.text }}
                        />
                        <input
                          type="text"
                          value={link.url}
                          onChange={(e) =>
                            setState((prev) => ({
                              ...prev,
                              cms: {
                                ...prev.cms,
                                footerSocialLinks: (prev.cms.footerSocialLinks || []).map((x) =>
                                  x.id === link.id ? { ...x, url: e.target.value } : x
                                ),
                              },
                            }))
                          }
                          className="flex-1 px-2.5 py-1.5 rounded-lg border text-xs"
                          style={{ backgroundColor: palette.surface, borderColor: palette.border, color: palette.text }}
                        />
                        <button
                          onClick={() =>
                            setState((prev) => ({
                              ...prev,
                              cms: {
                                ...prev.cms,
                                footerSocialLinks: (prev.cms.footerSocialLinks || []).filter(
                                  (x) => x.id !== link.id
                                ),
                              },
                            }))
                          }
                          className="text-[#7F2A24]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        value={newSocialLink.label}
                        onChange={(e) => setNewSocialLink((s) => ({ ...s, label: e.target.value }))}
                        placeholder="Назва соцмережі"
                        className="w-40 px-3 py-2 rounded-xl border text-sm"
                        style={{ backgroundColor: palette.bg, borderColor: palette.border, color: palette.text }}
                      />
                      <input
                        type="text"
                        value={newSocialLink.url}
                        onChange={(e) => setNewSocialLink((s) => ({ ...s, url: e.target.value }))}
                        placeholder="https://..."
                        className="flex-1 px-3 py-2 rounded-xl border text-sm"
                        style={{ backgroundColor: palette.bg, borderColor: palette.border, color: palette.text }}
                      />
                      <button
                        onClick={() => {
                          if (!newSocialLink.label.trim() || !newSocialLink.url.trim()) return;
                          setState((prev) => ({
                            ...prev,
                            cms: {
                              ...prev.cms,
                              footerSocialLinks: [
                                ...(prev.cms.footerSocialLinks || []),
                                { id: `soc-${Date.now()}`, ...newSocialLink },
                              ],
                            },
                          }));
                          setNewSocialLink({ label: '', url: '' });
                        }}
                        className="px-4 py-2 rounded-xl text-xs font-semibold text-[#0B0B0D]"
                        style={{ backgroundColor: palette.accent }}
                      >
                        Додати посилання
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2 pt-2 border-t" style={{ borderColor: palette.border }}>
                    {(state.cms.footerInfoLinks || []).map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center gap-2 p-2.5 rounded-xl border"
                        style={{ backgroundColor: palette.bg, borderColor: palette.border }}
                      >
                        <input
                          type="text"
                          value={item.label}
                          onChange={(e) =>
                            setState((prev) => ({
                              ...prev,
                              cms: {
                                ...prev.cms,
                                footerInfoLinks: (prev.cms.footerInfoLinks || []).map((x) =>
                                  x.id === item.id ? { ...x, label: e.target.value } : x
                                ),
                              },
                            }))
                          }
                          className="flex-1 px-2.5 py-1.5 rounded-lg border text-xs"
                          style={{ backgroundColor: palette.surface, borderColor: palette.border, color: palette.text }}
                        />
                        <button
                          onClick={() =>
                            setState((prev) => ({
                              ...prev,
                              cms: {
                                ...prev.cms,
                                footerInfoLinks: (prev.cms.footerInfoLinks || []).filter(
                                  (x) => x.id !== item.id
                                ),
                              },
                            }))
                          }
                          className="text-[#7F2A24]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        value={newFooterInfoLink.label}
                        onChange={(e) => setNewFooterInfoLink((s) => ({ ...s, label: e.target.value }))}
                        placeholder="Назва пункту футера"
                        className="flex-1 px-3 py-2 rounded-xl border text-sm"
                        style={{ backgroundColor: palette.bg, borderColor: palette.border, color: palette.text }}
                      />
                      <select
                        value={newFooterInfoLink.pageSlug}
                        onChange={(e) => setNewFooterInfoLink((s) => ({ ...s, pageSlug: e.target.value }))}
                        className="px-3 py-2 rounded-xl border text-sm"
                        style={{ backgroundColor: palette.bg, borderColor: palette.border, color: palette.text }}
                      >
                        <option value="payment">payment</option>
                        <option value="returns">returns</option>
                        <option value="contacts">contacts</option>
                        <option value="offer">offer</option>
                        <option value="privacy">privacy</option>
                      </select>
                      <button
                        onClick={() => {
                          if (!newFooterInfoLink.label.trim()) return;
                          setState((prev) => ({
                            ...prev,
                            cms: {
                              ...prev.cms,
                              footerInfoLinks: [
                                ...(prev.cms.footerInfoLinks || []),
                                { id: `inf-${Date.now()}`, ...newFooterInfoLink },
                              ],
                            },
                          }));
                          setNewFooterInfoLink({ label: '', pageSlug: 'payment' });
                        }}
                        className="px-4 py-2 rounded-xl text-xs font-semibold text-[#0B0B0D]"
                        style={{ backgroundColor: palette.accent }}
                      >
                        Додати пункт
                      </button>
                    </div>
                  </div>
                </div>

                {/* Загальна кнопка збереження змін розділу «Дизайн» */}
                <div
                  className="rounded-2xl border p-5 flex flex-wrap items-center justify-between gap-4"
                  style={{ backgroundColor: palette.surface, borderColor: palette.accent }}
                >
                  <div>
                    <p className="text-sm font-medium" style={{ color: palette.text }}>
                      Зберегти всі зміни дизайну
                    </p>
                    <p className="text-xs mt-0.5" style={{ color: palette.muted }}>
                      Застосувати та зберегти налаштування з усіх блоків розділу «Дизайн»
                    </p>
                  </div>
                  <button
                    onClick={handleSaveAllDesign}
                    className="px-6 py-2.5 rounded-full text-xs sm:text-sm font-semibold text-[#0B0B0D] transition hover:opacity-90"
                    style={{ backgroundColor: palette.accent }}
                  >
                    Зберегти зміни
                  </button>
                </div>
              </div>
            )}

            {adminTab !== 'design' && (
              <div
                className="rounded-2xl border p-6 text-sm"
                style={{ backgroundColor: palette.surface, borderColor: palette.border, color: palette.muted }}
              >
                Вкладка «{tabs.find((t) => t.id === adminTab)?.label}» готова. Замовлень у базі: {state.orders.length}.
              </div>
            )}
          </div>
        )}
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t py-8 px-4 sm:px-6 text-xs" style={{ borderColor: palette.border, color: palette.muted }}>
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-4">
            {(state.cms.footerInfoLinks || []).map((item) => (
              <span key={item.id}>{item.label}</span>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {state.cms.sections?.footerSocialVisible &&
              (state.cms.footerSocialLinks || []).map((link) => (
                <a
                  key={link.id}
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:underline"
                  style={{ color: palette.text }}
                >
                  {link.label}
                </a>
              ))}
            <button
              onClick={() => setHolidayTheme(festiveActive ? 'none' : 'new_year')}
              className="px-3 py-1 rounded-full border"
              style={{ borderColor: palette.border, color: festiveActive ? palette.accent : palette.muted }}
            >
              {festiveActive ? `Свято: ${activeHoliday.label}` : 'Свято: вимк.'}
            </button>
          </div>
        </div>
      </footer>

      {toast && (
        <div
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-full text-xs font-medium text-[#0B0B0D] shadow-lg"
          style={{ backgroundColor: palette.accent }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;