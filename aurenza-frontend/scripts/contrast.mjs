const pairs = {
  dark: [
    ['text-primary / bg-primary', '#F7F5F0', '#121212'],
    ['text-secondary / bg-primary', '#CFC8B8', '#121212'],
    ['text-muted / bg-primary', '#9A927F', '#121212'],
    ['text-gold / bg-primary', '#C5A059', '#121212'],
  ],
  light: [
    ['text-primary / bg-primary', '#121212', '#F7F5F0'],
    ['text-secondary / bg-primary', '#3A362F', '#F7F5F0'],
    ['text-muted / bg-primary', '#6B6556', '#F7F5F0'],
    ['text-gold / bg-primary', '#8A6A2F', '#F7F5F0'],
  ],
};

const luminance = (hex) => {
  const rgb = hex.slice(1).match(/.{2}/g).map((value) => parseInt(value, 16) / 255);
  const linear = rgb.map((value) => value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
};

for (const [theme, entries] of Object.entries(pairs)) {
  console.log(`\n${theme}`);
  for (const [name, foreground, background] of entries) {
    const l1 = luminance(foreground);
    const l2 = luminance(background);
    const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    console.log(`${name}: ${ratio.toFixed(2)}:1 ${ratio >= 4.5 ? 'PASS' : 'FAIL'}`);
  }
}
