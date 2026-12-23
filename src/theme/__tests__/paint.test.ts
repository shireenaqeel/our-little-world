import { contrastRatio } from '../contrast';
import { derivePaint, mix } from '../paint';
import { bundledThemes } from '../registry';
import { a11y } from '../tokens';

describe('mix', () => {
  it('blends two colours', () => {
    expect(mix('#FFFFFF', '#000000', 0.5)).toBe('#808080');
    expect(mix('#FF0000', '#0000FF', 1)).toBe('#FF0000');
    expect(mix('#FF0000', '#0000FF', 0)).toBe('#0000FF');
  });
});

describe('derived theme colours stay readable', () => {
  for (const theme of bundledThemes) {
    for (const scheme of ['light', 'dark'] as const) {
      const colors = theme.palettes[scheme];
      const paint = derivePaint(colors, scheme);
      for (const [name, tint] of Object.entries(paint.tints)) {
        it(`${theme.id}/${scheme}: text on the ${name} tint`, () => {
          expect(contrastRatio(colors.text, tint)).toBeGreaterThanOrEqual(a11y.minContrast);
          expect(contrastRatio(colors.textMuted, tint)).toBeGreaterThanOrEqual(a11y.minContrast);
          expect(contrastRatio(colors.primary, tint)).toBeGreaterThanOrEqual(a11y.minContrast);
        });
      }
      it(`${theme.id}/${scheme}: the key edge reads as a separate edge`, () => {
        expect(contrastRatio(paint.keyEdge, colors.primary)).toBeGreaterThanOrEqual(1.4);
      });
    }
  }
});
