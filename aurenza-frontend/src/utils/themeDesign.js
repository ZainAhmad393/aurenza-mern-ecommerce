// Pure theme & design customization schema, presets, sanitization, WCAG contrast helper,
// Google Fonts loader, and DOM CSS variable applier for the Admin Design Studio.

export const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export const DISPLAY_FONT_OPTIONS = [
  { id: 'Playfair Display', label: 'Playfair Display', stack: "'Playfair Display', Georgia, serif", google: 'Playfair+Display:ital,wght@0,400;0,500;0,600;0,700;1,500' },
  { id: 'Cormorant Garamond', label: 'Cormorant Garamond', stack: "'Cormorant Garamond', Georgia, serif", google: 'Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,500' },
  { id: 'Cinzel', label: 'Cinzel', stack: "'Cinzel', Georgia, serif", google: 'Cinzel:wght@400;500;600;700' },
  { id: 'Lora', label: 'Lora', stack: "'Lora', Georgia, serif", google: 'Lora:ital,wght@0,400;0,500;0,600;0,700;1,500' },
  { id: 'Outfit', label: 'Outfit (Modern Sans)', stack: "'Outfit', system-ui, sans-serif", google: 'Outfit:wght@400;500;600;700' },
  { id: 'Georgia', label: 'Georgia (Classic)', stack: 'Georgia, serif', google: null },
];

export const BODY_FONT_OPTIONS = [
  { id: 'Jost', label: 'Jost', stack: "'Jost', system-ui, -apple-system, sans-serif", google: 'Jost:wght@400;500;600;700' },
  { id: 'DM Sans', label: 'DM Sans', stack: "'DM Sans', system-ui, -apple-system, sans-serif", google: 'DM+Sans:wght@400;500;600;700' },
  { id: 'Plus Jakarta Sans', label: 'Plus Jakarta Sans', stack: "'Plus Jakarta Sans', system-ui, sans-serif", google: 'Plus+Jakarta+Sans:wght@400;500;600;700' },
  { id: 'Manrope', label: 'Manrope', stack: "'Manrope', system-ui, sans-serif", google: 'Manrope:wght@400;500;600;700' },
  { id: 'Outfit', label: 'Outfit', stack: "'Outfit', system-ui, sans-serif", google: 'Outfit:wght@400;500;600;700' },
  { id: 'system-ui', label: 'System Sans', stack: 'system-ui, -apple-system, sans-serif', google: null },
];

export const HEADER_STYLE_OPTIONS = [
  { id: 'glass', label: 'Blurred Glass', description: 'Semi-transparent sticky bar with subtle blur behind scrolled content' },
  { id: 'solid', label: 'Solid Color', description: 'Opaque solid bar matching the Header Background color' },
  { id: 'bordered', label: 'Solid + Accent Line', description: 'Opaque bar with a crisp accent hairline underneath' },
];

export const SECTION_PADDING_OPTIONS = [
  { id: 'compact', label: 'Compact', pxDesktop: 72, pxTablet: 56, pxMobile: 40 },
  { id: 'balanced', label: 'Balanced', pxDesktop: 96, pxTablet: 72, pxMobile: 52 },
  { id: 'spacious', label: 'Spacious', pxDesktop: 128, pxTablet: 96, pxMobile: 64 },
];

export const SHADOW_OPTIONS = [
  { id: 'none', label: 'Flat (No Shadow)', value: 'none' },
  { id: 'soft', label: 'Soft Elevation', value: '0 10px 32px rgba(4, 10, 20, 0.28)' },
  { id: 'deep', label: 'Deep Floating', value: '0 18px 46px rgba(2, 6, 14, 0.48)' },
];

export const BUTTON_RADIUS_OPTIONS = [
  { id: 0, label: 'Sharp Square (0px)' },
  { id: 8, label: 'Soft Rectangle (8px)' },
  { id: 12, label: 'Rounded (12px)' },
  { id: 999, label: 'Full Pill (999px)' },
];

export const DEFAULT_DESIGN_CONFIG = {
  presetId: 'midnight-blue-charcoal',
  // Brand & Surface Colors
  colorBg: '#12161C',
  colorSurface: '#1A2029',
  colorSurfaceSubtle: '#0E1B2E',
  colorPrimary: '#14365D',
  colorPrimaryHover: '#1D4F87',
  colorPrimaryText: '#8BB8F0',
  colorOnPrimary: '#F2F5F9',
  colorAccent: '#4A8FE7',
  colorAccentText: '#8BB8F0',
  colorAccentOnDark: '#9CC4F4',
  colorInk: '#F2F5F9',
  colorInkSecondary: '#C8D3E0',
  colorInkMuted: '#93A4B8',
  colorBorder: '#283342',
  colorBorderStrong: '#3C4D63',
  colorSuccess: '#5CB892',
  colorDanger: '#E06C65',

  // Header & Announcement Bar
  headerBg: '#12161C',
  headerText: '#F2F5F9',
  headerWordmarkColor: '#8BB8F0',
  headerAnnouncementBg: '#14365D',
  headerAnnouncementText: '#9CC4F4',
  headerHeight: 72,
  headerStyle: 'glass',

  // Footer
  footerBg: '#14365D',
  footerText: '#F2F5F9',
  footerAccent: '#9CC4F4',

  // Typography
  fontDisplay: 'Playfair Display',
  fontSans: 'Jost',
  baseFontSize: 16,
  headingScale: 1,
  headingWeight: 500,

  // Layout, Shape & Spacing
  containerMaxWidth: 1280,
  sectionPaddingY: 'spacious',
  radiusCard: 12,
  radiusButton: 999,
  radiusImage: 16,
  productGridCols: 4,
  shadowStrength: 'soft',
};

export const DESIGN_PRESETS = [
  {
    id: 'midnight-blue-charcoal',
    name: 'Midnight Blue & Charcoal',
    description: 'Deep charcoal canvas, dark royal blue accents, ice-blue highlights.',
    swatches: ['#12161C', '#0E1B2E', '#14365D', '#4A8FE7', '#F2F5F9'],
    values: { ...DEFAULT_DESIGN_CONFIG },
  },
  {
    id: 'quiet-emerald-ivory',
    name: 'Quiet Emerald & Ivory',
    description: 'Warm ivory paper, deep emerald green controls, champagne & rose-gold.',
    swatches: ['#FBF8F3', '#F6EBE5', '#123A2E', '#C98B6B', '#1E1B18'],
    values: {
      ...DEFAULT_DESIGN_CONFIG,
      presetId: 'quiet-emerald-ivory',
      colorBg: '#FBF8F3',
      colorSurface: '#FFFFFF',
      colorSurfaceSubtle: '#F6EBE5',
      colorPrimary: '#123A2E',
      colorPrimaryHover: '#0D2B22',
      colorPrimaryText: '#123A2E',
      colorOnPrimary: '#FBF8F3',
      colorAccent: '#C98B6B',
      colorAccentText: '#8A4E32',
      colorAccentOnDark: '#E8D3B0',
      colorInk: '#1E1B18',
      colorInkSecondary: '#4B453F',
      colorInkMuted: '#6F675F',
      colorBorder: '#E9E1D8',
      colorBorderStrong: '#D6CBC0',
      colorSuccess: '#2F7D5B',
      colorDanger: '#B4423A',
      headerBg: '#FBF8F3',
      headerText: '#1E1B18',
      headerWordmarkColor: '#123A2E',
      headerAnnouncementBg: '#123A2E',
      headerAnnouncementText: '#E8D3B0',
      footerBg: '#123A2E',
      footerText: '#FBF8F3',
      footerAccent: '#E8D3B0',
      shadowStrength: 'soft',
    },
  },
  {
    id: 'obsidian-champagne',
    name: 'Obsidian Noir & Champagne',
    description: 'Ultra-dark obsidian charcoal paired with brushed champagne gold.',
    swatches: ['#0E0F12', '#17181D', '#2A2318', '#D6B67A', '#F7F3EB'],
    values: {
      ...DEFAULT_DESIGN_CONFIG,
      presetId: 'obsidian-champagne',
      colorBg: '#0E0F12',
      colorSurface: '#17181D',
      colorSurfaceSubtle: '#1D1A16',
      colorPrimary: '#3A2F1D',
      colorPrimaryHover: '#524228',
      colorPrimaryText: '#E4C891',
      colorOnPrimary: '#FAF6EE',
      colorAccent: '#D6B67A',
      colorAccentText: '#E4C891',
      colorAccentOnDark: '#E8D3A8',
      colorInk: '#F7F3EB',
      colorInkSecondary: '#D6D0C5',
      colorInkMuted: '#9B9488',
      colorBorder: '#2C2A26',
      colorBorderStrong: '#474036',
      colorSuccess: '#68B894',
      colorDanger: '#E0706A',
      headerBg: '#0E0F12',
      headerText: '#F7F3EB',
      headerWordmarkColor: '#E4C891',
      headerAnnouncementBg: '#2A2318',
      headerAnnouncementText: '#E8D3A8',
      footerBg: '#141310',
      footerText: '#F7F3EB',
      footerAccent: '#E8D3A8',
      fontDisplay: 'Cormorant Garamond',
      fontSans: 'Jost',
      shadowStrength: 'deep',
    },
  },
  {
    id: 'pearl-slate-navy',
    name: 'Pearl Ivory & Slate Navy',
    description: 'Bright airy white-pearl background with crisp navy blue buttons & header.',
    swatches: ['#F6F8FB', '#E8EEF5', '#163254', '#2F6FB0', '#141B24'],
    values: {
      ...DEFAULT_DESIGN_CONFIG,
      presetId: 'pearl-slate-navy',
      colorBg: '#F6F8FB',
      colorSurface: '#FFFFFF',
      colorSurfaceSubtle: '#EBF0F6',
      colorPrimary: '#163254',
      colorPrimaryHover: '#1F4775',
      colorPrimaryText: '#163254',
      colorOnPrimary: '#FFFFFF',
      colorAccent: '#2F6FB0',
      colorAccentText: '#1E5288',
      colorAccentOnDark: '#B8D4F5',
      colorInk: '#141B24',
      colorInkSecondary: '#3E4C5E',
      colorInkMuted: '#5E6E82',
      colorBorder: '#D8E1EC',
      colorBorderStrong: '#BCC9DA',
      colorSuccess: '#247555',
      colorDanger: '#B43E3A',
      headerBg: '#FFFFFF',
      headerText: '#141B24',
      headerWordmarkColor: '#163254',
      headerAnnouncementBg: '#163254',
      headerAnnouncementText: '#D6E6F9',
      footerBg: '#10243D',
      footerText: '#F2F6FB',
      footerAccent: '#B8D4F5',
      fontDisplay: 'Playfair Display',
      fontSans: 'Plus Jakarta Sans',
      shadowStrength: 'soft',
    },
  },
];

export const DESIGN_COLOR_GROUPS = [
  {
    title: 'Primary & Button Colors',
    description: 'Controls main action buttons, active filter tabs, sale badges, and interactive focus accents.',
    fields: [
      { key: 'colorPrimary', label: 'Primary Color', appliesTo: 'Primary buttons, active filter tabs, sale badges, announcement/sidebar fills', contrastAgainst: 'colorOnPrimary' },
      { key: 'colorPrimaryHover', label: 'Primary Hover Color', appliesTo: 'Hover & pressed state on primary buttons and main actions', contrastAgainst: 'colorOnPrimary' },
      { key: 'colorOnPrimary', label: 'Text on Primary Buttons', appliesTo: 'Button labels, active tab text, and sale badge text on Primary fill', contrastAgainst: 'colorPrimary' },
      { key: 'colorPrimaryText', label: 'Brand Text & Links', appliesTo: 'Highlighted prices, inline text links, icons, and hover accents on page surfaces', contrastAgainst: 'colorBg' },
      { key: 'colorAccent', label: 'Accent Highlight', appliesTo: 'Keyboard focus rings, active tab borders, star ratings, and subtle outlines', contrastAgainst: null },
      { key: 'colorAccentText', label: 'Accent Label Text', appliesTo: 'Eyebrow labels, hero kickers, promo captions, and highlighted micro-text', contrastAgainst: 'colorBg' },
    ],
  },
  {
    title: 'Backgrounds, Cards & Borders',
    description: 'Controls the canvas background behind every page, card surfaces, and hairline dividers.',
    fields: [
      { key: 'colorBg', label: 'Overall Page Background', appliesTo: 'Main body canvas across storefront, collections, PDP, checkout & account', contrastAgainst: 'colorInk' },
      { key: 'colorSurface', label: 'Card & Panel Surface', appliesTo: 'Product cards, modals, search overlays, drawers, filter bars & form boxes', contrastAgainst: 'colorInk' },
      { key: 'colorSurfaceSubtle', label: 'Alternate Section Background', appliesTo: 'Alternating homepage bands, spotlights, table headers & subtle callouts', contrastAgainst: 'colorInk' },
      { key: 'colorBorder', label: 'Hairline Borders', appliesTo: 'Card borders, horizontal dividers, and subtle separators', contrastAgainst: null },
      { key: 'colorBorderStrong', label: 'Strong Borders', appliesTo: 'Input outlines, secondary buttons, and hover card borders', contrastAgainst: null },
    ],
  },
  {
    title: 'Headings & Body Text',
    description: 'Controls typography readability across titles, descriptions, labels, and helper captions.',
    fields: [
      { key: 'colorInk', label: 'Headings & Main Text', appliesTo: 'H1–H4 headings, product titles, prices, and primary body copy', contrastAgainst: 'colorBg' },
      { key: 'colorInkSecondary', label: 'Secondary Text', appliesTo: 'Product descriptions, nav links, specs, and card subtitles', contrastAgainst: 'colorBg' },
      { key: 'colorInkMuted', label: 'Muted Helper Text', appliesTo: 'Breadcrumbs, input placeholders, timestamps, and review metadata', contrastAgainst: 'colorBg' },
    ],
  },
  {
    title: 'Semantic Status Colors',
    description: 'Feedback colors used strictly alongside text labels for order, stock, and validation states.',
    fields: [
      { key: 'colorSuccess', label: 'Success Color', appliesTo: 'In-stock status, delivered orders, and tracking lock indicators', contrastAgainst: 'colorBg' },
      { key: 'colorDanger', label: 'Error / Alert Color', appliesTo: 'Form validation errors, low-stock warnings, and destructive delete buttons', contrastAgainst: 'colorBg' },
    ],
  },
];

export const HEADER_COLOR_FIELDS = [
  { key: 'headerBg', label: 'Header Background Color', appliesTo: 'Sticky top navigation bar across every storefront page', contrastAgainst: 'headerText' },
  { key: 'headerText', label: 'Header Links & Icons Color', appliesTo: 'Center nav links (Collections, Bridal, Gift Box, Track Order) & Search/Wishlist/Account/Bag icons', contrastAgainst: 'headerBg' },
  { key: 'headerWordmarkColor', label: 'Header Brand Wordmark', appliesTo: 'AURENZA logo text in the top-left of the navigation bar', contrastAgainst: 'headerBg' },
  { key: 'headerAnnouncementBg', label: 'Announcement Bar Background', appliesTo: 'Slim promotional banner directly above the header', contrastAgainst: 'headerAnnouncementText' },
  { key: 'headerAnnouncementText', label: 'Announcement Bar Text', appliesTo: 'Free delivery & announcement message text inside the top strip', contrastAgainst: 'headerAnnouncementBg' },
];

export const FOOTER_COLOR_FIELDS = [
  { key: 'footerBg', label: 'Footer Background Color', appliesTo: 'Full-width newsletter & 4-column footer band at the bottom of the site', contrastAgainst: 'footerText' },
  { key: 'footerText', label: 'Footer Text & Links Color', appliesTo: 'Footer descriptions, nav links, payment list & copyright text', contrastAgainst: 'footerBg' },
  { key: 'footerAccent', label: 'Footer Accent Color', appliesTo: 'Footer column headings, newsletter CTA button, wordmark & hover highlights', contrastAgainst: 'footerBg' },
];

function clampNum(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function validHex(value, fallback) {
  const s = typeof value === 'string' ? value.trim().toUpperCase() : '';
  return HEX_COLOR_RE.test(s) ? s : fallback;
}

export function sanitizeDesignConfig(raw = {}) {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_DESIGN_CONFIG };
  const out = { ...DEFAULT_DESIGN_CONFIG };

  const hexKeys = Object.keys(DEFAULT_DESIGN_CONFIG).filter(
    (k) => typeof DEFAULT_DESIGN_CONFIG[k] === 'string' && HEX_COLOR_RE.test(DEFAULT_DESIGN_CONFIG[k])
  );
  for (const key of hexKeys) {
    if (raw[key] !== undefined) out[key] = validHex(raw[key], DEFAULT_DESIGN_CONFIG[key]);
  }

  if (typeof raw.presetId === 'string' && raw.presetId.trim()) {
    out.presetId = raw.presetId.trim().slice(0, 64);
  }

  const displayIds = DISPLAY_FONT_OPTIONS.map((f) => f.id);
  if (displayIds.includes(raw.fontDisplay)) out.fontDisplay = raw.fontDisplay;

  const bodyIds = BODY_FONT_OPTIONS.map((f) => f.id);
  if (bodyIds.includes(raw.fontSans)) out.fontSans = raw.fontSans;

  const headerStyles = HEADER_STYLE_OPTIONS.map((s) => s.id);
  if (headerStyles.includes(raw.headerStyle)) out.headerStyle = raw.headerStyle;

  const padIds = SECTION_PADDING_OPTIONS.map((p) => p.id);
  if (padIds.includes(raw.sectionPaddingY)) out.sectionPaddingY = raw.sectionPaddingY;

  const shadowIds = SHADOW_OPTIONS.map((s) => s.id);
  if (shadowIds.includes(raw.shadowStrength)) out.shadowStrength = raw.shadowStrength;

  if (raw.headerHeight !== undefined) out.headerHeight = Math.round(clampNum(raw.headerHeight, 60, 96, 72));
  if (raw.baseFontSize !== undefined) out.baseFontSize = Math.round(clampNum(raw.baseFontSize, 14, 18, 16));
  if (raw.headingScale !== undefined) out.headingScale = Number(clampNum(raw.headingScale, 0.85, 1.25, 1).toFixed(2));
  if (raw.headingWeight !== undefined) {
    const allowedWeights = [400, 500, 600, 700];
    const w = Math.round(Number(raw.headingWeight));
    out.headingWeight = allowedWeights.includes(w) ? w : 500;
  }
  if (raw.containerMaxWidth !== undefined) {
    out.containerMaxWidth = Math.round(clampNum(raw.containerMaxWidth, 1080, 1560, 1280));
  }
  if (raw.radiusCard !== undefined) out.radiusCard = Math.round(clampNum(raw.radiusCard, 0, 24, 12));
  if (raw.radiusImage !== undefined) out.radiusImage = Math.round(clampNum(raw.radiusImage, 0, 28, 16));
  if (raw.radiusButton !== undefined) {
    const b = Math.round(Number(raw.radiusButton));
    out.radiusButton = [0, 8, 12, 999].includes(b) ? b : clampNum(b, 0, 999, 999);
  }
  if (raw.productGridCols !== undefined) {
    out.productGridCols = Number(raw.productGridCols) === 3 ? 3 : 4;
  }

  return out;
}

export function hexToRgba(hex, alpha = 1) {
  const safe = validHex(hex, '#12161C');
  const r = parseInt(safe.slice(1, 3), 16);
  const g = parseInt(safe.slice(3, 5), 16);
  const b = parseInt(safe.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function relativeLuminance(hex) {
  const safe = validHex(hex, '#000000');
  const rgb = safe
    .slice(1)
    .match(/.{2}/g)
    .map((v) => parseInt(v, 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

export function contrastRatio(fgHex, bgHex) {
  if (!HEX_COLOR_RE.test(String(fgHex || '')) || !HEX_COLOR_RE.test(String(bgHex || ''))) return null;
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  return Number(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)).toFixed(2));
}

export function buildDesignCssVars(rawConfig) {
  const d = sanitizeDesignConfig(rawConfig);
  const displayMeta = DISPLAY_FONT_OPTIONS.find((f) => f.id === d.fontDisplay) || DISPLAY_FONT_OPTIONS[0];
  const bodyMeta = BODY_FONT_OPTIONS.find((f) => f.id === d.fontSans) || BODY_FONT_OPTIONS[0];
  const padMeta = SECTION_PADDING_OPTIONS.find((p) => p.id === d.sectionPaddingY) || SECTION_PADDING_OPTIONS[2];
  const shadowMeta = SHADOW_OPTIONS.find((s) => s.id === d.shadowStrength) || SHADOW_OPTIONS[1];

  const headerBgRendered =
    d.headerStyle === 'glass' ? hexToRgba(d.headerBg, 0.92) : d.headerBg;
  const headerBgScrolled =
    d.headerStyle === 'glass' ? hexToRgba(d.headerBg, 0.97) : d.headerBg;
  const footerInkIsDark = relativeLuminance(d.footerAccent) > 0.42;

  return {
    '--color-bg': d.colorBg,
    '--color-surface': d.colorSurface,
    '--color-surface-subtle': d.colorSurfaceSubtle,
    '--color-primary': d.colorPrimary,
    '--color-primary-hover': d.colorPrimaryHover,
    '--color-primary-text': d.colorPrimaryText,
    '--color-on-primary': d.colorOnPrimary,
    '--color-accent': d.colorAccent,
    '--color-accent-text': d.colorAccentText,
    '--color-accent-on-dark': d.colorAccentOnDark,
    '--color-ink': d.colorInk,
    '--color-ink-secondary': d.colorInkSecondary,
    '--color-ink-muted': d.colorInkMuted,
    '--color-border': d.colorBorder,
    '--color-border-strong': d.colorBorderStrong,
    '--color-success': d.colorSuccess,
    '--color-danger': d.colorDanger,

    // Header & Announcement Bar
    '--header-bg': headerBgRendered,
    '--header-bg-scrolled': headerBgScrolled,
    '--header-text': d.headerText,
    '--header-wordmark': d.headerWordmarkColor,
    '--header-border': d.headerStyle === 'bordered' ? d.colorAccent : d.colorBorder,
    '--header-blur': d.headerStyle === 'glass' ? '12px' : '0px',
    '--announcement-bg': d.headerAnnouncementBg,
    '--announcement-text': d.headerAnnouncementText,
    '--header-height': `${d.headerHeight}px`,

    // Footer
    '--footer-bg': d.footerBg,
    '--footer-text': d.footerText,
    '--footer-text-soft': hexToRgba(d.footerText, 0.84),
    '--footer-accent': d.footerAccent,
    '--footer-cta-ink': footerInkIsDark ? '#0E1520' : '#F2F5F9',
    '--footer-border': hexToRgba(d.footerAccent, 0.22),

    // Typography
    '--font-display': displayMeta.stack,
    '--font-sans': bodyMeta.stack,
    '--base-font-size': `${d.baseFontSize}px`,
    '--heading-scale': String(d.headingScale),
    '--heading-weight': String(d.headingWeight),
    '--text-h1': `calc(clamp(2.25rem, 5vw + 1rem, 4.5rem) * ${d.headingScale})`,
    '--text-h2': `calc(clamp(1.75rem, 3vw + 1rem, 3rem) * ${d.headingScale})`,

    // Layout, Shape & Spacing
    '--container-max': `${d.containerMaxWidth}px`,
    '--container-cap': `${Math.max(d.containerMaxWidth + 160, 1440)}px`,
    '--section-py-mobile': `${padMeta.pxMobile}px`,
    '--section-py-tablet': `${padMeta.pxTablet}px`,
    '--section-py-desktop': `${padMeta.pxDesktop}px`,
    '--radius-card': `${d.radiusCard}px`,
    '--radius-btn': `${d.radiusButton}px`,
    '--radius-image': `${d.radiusImage}px`,
    '--radius': `${d.radiusCard}px`,
    '--product-grid-cols': String(d.productGridCols),
    '--shadow-elevated': shadowMeta.value,
  };
}

export function buildGoogleFontsUrl(rawConfig) {
  const d = sanitizeDesignConfig(rawConfig);
  const families = [];
  const dFont = DISPLAY_FONT_OPTIONS.find((f) => f.id === d.fontDisplay);
  const bFont = BODY_FONT_OPTIONS.find((f) => f.id === d.fontSans);
  if (dFont?.google) families.push(`family=${dFont.google}`);
  if (bFont?.google && bFont.google !== dFont?.google) families.push(`family=${bFont.google}`);
  if (!families.length) return '';
  return `https://fonts.googleapis.com/css2?${families.join('&')}&display=swap`;
}

export function applyDesignToDocument(rawConfig) {
  if (typeof document === 'undefined') return;
  const vars = buildDesignCssVars(rawConfig);
  const root = document.documentElement;
  for (const [key, val] of Object.entries(vars)) {
    root.style.setProperty(key, val);
  }
  const d = sanitizeDesignConfig(rawConfig);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', d.headerAnnouncementBg || d.colorPrimary);
  }
  const fontUrl = buildGoogleFontsUrl(d);
  if (fontUrl) {
    let link = document.getElementById('aurenza-dynamic-fonts');
    if (!link) {
      link = document.createElement('link');
      link.id = 'aurenza-dynamic-fonts';
      link.rel = 'stylesheet';
      document.head.appendChild(link);
    }
    if (link.getAttribute('href') !== fontUrl) {
      link.setAttribute('href', fontUrl);
    }
  }
}
