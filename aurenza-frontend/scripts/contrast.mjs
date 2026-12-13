const pairs = {
  storefront: [
    ['ink / ivory bg', '#181816', '#FAF8F4'],
    ['ink-secondary / ivory bg', '#4A4945', '#FAF8F4'],
    ['ink-muted / ivory bg', '#63615B', '#FAF8F4'],
    ['gold-text / ivory bg', '#785D22', '#FAF8F4'],
    ['primary / ivory bg', '#0F3D33', '#FAF8F4'],
    ['ivory / primary green', '#FAF8F4', '#0F3D33'],
    ['gold-on-dark / primary green', '#DFC58B', '#0F3D33'],
    ['danger / ivory bg', '#8C2D2D', '#FAF8F4'],
  ],
  adminDark: [
    ['text-primary / bg-dark', '#FAF8F4', '#101F1B'],
    ['text-secondary / bg-dark', '#D6D3C9', '#101F1B'],
    ['gold-on-dark / bg-dark', '#DFC58B', '#101F1B'],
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
