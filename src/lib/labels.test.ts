import { describe, expect, it } from 'vitest';
import { DEFAULT_LABELS, loadLabels, saveLabels } from './labels';

const fake = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe('loadLabels', () => {
  it('defaults when missing, not JSON, or not an array', () => {
    expect(loadLabels(fake())).toEqual(DEFAULT_LABELS);
    for (const v of ['not json', '{"a":1}', '[]', '[1,null,""]']) {
      const s = fake(); s.setItem('travocket-labels', v);
      expect(loadLabels(s)).toEqual(DEFAULT_LABELS);
    }
  });
  it('keeps strings only, cleaned', () => {
    const s = fake(); s.setItem('travocket-labels', JSON.stringify([' Ann ', 5, 'ann', 'Bo']));
    expect(loadLabels(s)).toEqual(['Ann', 'Bo']);
  });
  it('survives a huge value and a throwing storage', () => {
    const s = fake(); s.setItem('travocket-labels', JSON.stringify(Array.from({ length: 5000 }, (_, i) => 'L' + i)));
    expect(loadLabels(s)).toHaveLength(12);
    expect(loadLabels({ getItem: () => { throw new Error('denied'); } })).toEqual(DEFAULT_LABELS);
  });
});

describe('saveLabels', () => {
  it('cleans, returns and persists', () => {
    const s = fake();
    const out = saveLabels([' Adult ', 'adult', '', 'X'.repeat(30)], s);
    expect(out).toEqual(['Adult', 'X'.repeat(24)]);
    expect(loadLabels(s)).toEqual(out);
  });
  it('caps the list at 12', () => {
    expect(saveLabels(Array.from({ length: 20 }, (_, i) => 'L' + i), fake())).toHaveLength(12);
  });
  it('does not throw when storage fails', () => {
    expect(saveLabels(['A'], { setItem: () => { throw new Error('full'); } })).toEqual(['A']);
  });
});
