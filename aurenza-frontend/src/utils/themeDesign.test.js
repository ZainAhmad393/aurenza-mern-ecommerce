import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_DESIGN_CONFIG,
  DESIGN_PRESETS,
  sanitizeDesignConfig,
  contrastRatio,
  buildDesignCssVars,
  buildGoogleFontsUrl,
} from './themeDesign.js';

test('sanitizeDesignConfig validates hex colors, allowlisted fonts/enums, and clamps numeric values', () => {
  const dirty = {
    colorPrimary: 'javascript:alert(1)',
    headerBg: '#1a2b3c',
    fontDisplay: 'Comic Sans MS',
    fontSans: 'DM Sans',
    headerStyle: 'invalid-style',
    headerHeight: 999,
    baseFontSize: 6,
    headingScale: 4.5,
    headingWeight: 700,
    radiusCard: -5,
    radiusButton: 12,
    productGridCols: 9,
  };
  const clean = sanitizeDesignConfig(dirty);
  assert.equal(clean.colorPrimary, DEFAULT_DESIGN_CONFIG.colorPrimary);
  assert.equal(clean.headerBg, '#1A2B3C');
  assert.equal(clean.fontDisplay, DEFAULT_DESIGN_CONFIG.fontDisplay);
  assert.equal(clean.fontSans, 'DM Sans');
  assert.equal(clean.headerStyle, DEFAULT_DESIGN_CONFIG.headerStyle);
  assert.equal(clean.headerHeight, 96);
  assert.equal(clean.baseFontSize, 14);
  assert.equal(clean.headingScale, 1.25);
  assert.equal(clean.headingWeight, 700);
  assert.equal(clean.radiusCard, 0);
  assert.equal(clean.radiusButton, 12);
  assert.equal(clean.productGridCols, 4);
});

test('all built-in design presets satisfy WCAG AA contrast for primary text, buttons, header, and footer', () => {
  assert.ok(DESIGN_PRESETS.length >= 4);
  for (const preset of DESIGN_PRESETS) {
    const v = sanitizeDesignConfig(preset.values);
    assert.ok(contrastRatio(v.colorInk, v.colorBg) >= 4.5, `${preset.id} ink/bg`);
    assert.ok(contrastRatio(v.colorOnPrimary, v.colorPrimary) >= 4.5, `${preset.id} onPrimary/primary`);
    assert.ok(contrastRatio(v.headerText, v.headerBg) >= 4.5, `${preset.id} headerText/headerBg`);
    assert.ok(contrastRatio(v.headerAnnouncementText, v.headerAnnouncementBg) >= 4.5, `${preset.id} annText/annBg`);
    assert.ok(contrastRatio(v.footerText, v.footerBg) >= 4.5, `${preset.id} footerText/footerBg`);
  }
});

test('buildDesignCssVars maps header, footer, typography, and layout tokens safely', () => {
  const vars = buildDesignCssVars({
    headerBg: '#0E1B2E',
    headerStyle: 'bordered',
    headerHeight: 84,
    footerBg: '#10141A',
    footerText: '#FFFFFF',
    fontDisplay: 'Cinzel',
    fontSans: 'Outfit',
    radiusButton: 8,
    productGridCols: 3,
  });
  assert.equal(vars['--header-bg'], '#0E1B2E');
  assert.equal(vars['--header-blur'], '0px');
  assert.equal(vars['--header-height'], '84px');
  assert.equal(vars['--nav-h'], undefined);
  assert.equal(vars['--footer-bg'], '#10141A');
  assert.equal(vars['--radius-btn'], '8px');
  assert.equal(vars['--product-grid-cols'], '3');
  assert.ok(vars['--font-display'].includes('Cinzel'));
  assert.ok(vars['--font-sans'].includes('Outfit'));

  const url = buildGoogleFontsUrl({ fontDisplay: 'Cinzel', fontSans: 'Outfit' });
  assert.ok(url.includes('Cinzel') && url.includes('Outfit'));
});
