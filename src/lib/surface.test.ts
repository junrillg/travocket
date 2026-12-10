import { describe, expect, it } from 'vitest';
import { chooseSurface } from './surface';

describe('chooseSurface', () => {
  it('shows the landing page on a wide browser window', () => {
    expect(chooseSurface({ width: 1280, standalone: false })).toBe('landing');
  });
  it('shows the app at 768px and narrower', () => {
    expect(chooseSurface({ width: 768, standalone: false })).toBe('app');
  });
  it('shows the landing page from 769px', () => {
    expect(chooseSurface({ width: 769, standalone: false })).toBe('landing');
  });
  it('always shows the app when installed to the Home Screen', () => {
    expect(chooseSurface({ width: 1280, standalone: true })).toBe('app');
  });
});
