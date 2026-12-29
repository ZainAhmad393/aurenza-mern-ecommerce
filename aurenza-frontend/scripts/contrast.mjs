const pairs = {
  storefront: [
    ['ink / charcoal bg', '#F2F5F9', '#12161C'],
    ['ink / card surface', '#F2F5F9', '#1A2029'],
    ['ink / midnight blue alt', '#F2F5F9', '#0E1B2E'],
    ['ink-secondary / charcoal bg', '#C8D3E0', '#12161C'],
    ['ink-muted / charcoal bg', '#93A4B8', '#12161C'],
    ['ink-muted / card surface', '#93A4B8', '#1A2029'],
    ['ink-muted / midnight blue alt', '#93A4B8', '#0E1B2E'],
    ['ice-blue accent / charcoal bg', '#8BB8F0', '#12161C'],
    ['ice-blue accent / card surface', '#8BB8F0', '#1A2029'],
    ['ice-blue accent / midnight blue', '#8BB8F0', '#0E1B2E'],
    ['on-primary / dark royal blue', '#F2F5F9', '#14365D'],
    ['on-primary / sapphire hover', '#F2F5F9', '#1D4F87'],
    ['sky-blue / dark royal blue', '#9CC4F4', '#14365D'],
    ['charcoal ink / blue CTA', '#0E1520', '#9CC4F4'],
    ['success / charcoal bg', '#5CB892', '#12161C'],
    ['danger / charcoal bg', '#E06C65', '#12161C'],
    ['danger / midnight blue alt', '#E06C65', '#0E1B2E'],
  ],
  adminDark: [
    ['text-primary / admin charcoal', '#F2F5F9', '#0F1318'],
    ['text-secondary / admin charcoal', '#C8D3E0', '#0F1318'],
    ['sky-blue / admin charcoal', '#9CC4F4', '#0F1318'],
  ],
};

const luminance = (hex) => {
  const rgb = hex.slice(1).match(/.{2}/g).map((value) => parseInt(value, 16) / 255);
  const linear = rgb.map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
};

let failed = false;
for (const [theme, entries] of Object.entries(pairs)) {
  console.log(`\n${theme}`);
  for (const [name, foreground, background] of entries) {
    const l1 = luminance(foreground);
    const l2 = luminance(background);
    const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    const pass = ratio >= 4.5;
    if (!pass) failed = true;
    console.log(`${name}: ${ratio.toFixed(2)}:1 ${pass ? 'PASS' : 'FAIL'}`);
  }
}

if (failed) {
  process.exitCode = 1;
}
