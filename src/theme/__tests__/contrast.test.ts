import { contrastRatio } from '../contrast';
import { bundledThemes } from '../registry';
import { a11y } from '../tokens';

const pairs = [
  ['text', 'background'],
  ['text', 'surface'],
  ['text', 'surfaceAlt'],
  ['textMuted', 'background'],
  ['textMuted', 'surface'],
  ['onPrimary', 'primary'],
  ['onDanger', 'danger'],
  ['primary', 'background'],
  ['danger', 'surface'],
] as const;

describe('theme contrast (WCAG AA)', () => {
  for (const theme of bundledThemes) {
    for (const scheme of ['light', 'dark'] as const) {
      const colors = theme.palettes[scheme];
      it.each(pairs)(`${theme.id}/${scheme}: %s on %s`, (fg, bg) => {
        expect(contrastRatio(colors[fg], colors[bg])).toBeGreaterThanOrEqual(a11y.minContrast);
      });
    }
  }
});

describe('contrastRatio', () => {
  it('matches known values', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 1);
    expect(contrastRatio('#777777', '#FFFFFF')).toBeCloseTo(4.48, 1);
  });
});
