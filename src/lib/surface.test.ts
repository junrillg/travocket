import { describe, expect, it } from 'vitest';
import { chooseSurface } from './surface';

describe('chooseSurface', () => {
  it('shows the landing page on a wide browser window', () => {
    expect(chooseSurface({ width: 1280, standalone: false, coarse: false })).toBe('landing');
  });
  it('shows the app at 768px and narrower', () => {
    expect(chooseSurface({ width: 768, standalone: false, coarse: false })).toBe('app');
  });
  it('shows the landing page from 769px', () => {
    expect(chooseSurface({ width: 769, standalone: false, coarse: false })).toBe('landing');
  });
  it('always shows the app when installed to the Home Screen', () => {
    expect(chooseSurface({ width: 1280, standalone: true, coarse: false })).toBe('app');
  });
  it('shows the app on a touch phone in landscape (width 932)', () => {
    expect(chooseSurface({ width: 932, standalone: false, coarse: true })).toBe('app');
  });
});
