import { describe, it, expect } from 'vitest';
import { readPack, mergeNew, matchesNote, hasCard } from './critique.js';
const note = {
  id: 'n1',
  timestampSeconds: 1.5,
  author: 'Peer',
  noteText: 'Hold the pose',
  kind: 'Suggestion',
  resolved: false
};
const card = {
  id: 'r1',
  author: 'Peer',
  scores: [0, 1, 2, 4],
  next: 'Watch the arc'
};
const pack = {
  format: 'celstroke-notes-1',
  notes: [note],
  cards: [card],
  clip: 'shot',
  brief: 'Timing'
};
describe('Critique exchange', () => {
  it('round trips a peer review', () =>
    expect(readPack(pack, 'shot', 2)).toEqual({
      notes: [note],
      cards: [card],
      brief: 'Timing'
    }));
  it('drops unrelated fields', () =>
    expect(
      readPack(
        { ...pack, notes: [{ ...note, mine: true, aiTranslation: {} }] },
        'shot',
        2
      ).notes
    ).toEqual([note]));
  it('rejects another clip', () =>
    expect(() => readPack(pack, 'other', 2)).toThrow(/different clip/));
  it('checks timestamps', () =>
    expect(() => readPack(pack, 'shot', 1)).toThrow());
  it('rejects oversized batches', () =>
    expect(() =>
      readPack({ ...pack, notes: Array(501).fill(note) }, 'shot', 2)
    ).toThrow());
  it('validates rating boundaries', () =>
    expect(() =>
      readPack(
        { ...pack, cards: [{ ...card, scores: [0, 5, 0, 0] }] },
        'shot',
        2
      )
    ).toThrow());
  it('does not duplicate notes or overwrite a revision decision', () =>
    expect(mergeNew([{ ...note, resolved: true }], [note, note])).toEqual([
      { ...note, resolved: true }
    ]));
  it('combines keyword and status filters', () => {
    expect(matchesNote(note, 'Open', 'POSE')).toBe(true);
    expect(matchesNote(note, 'Resolved', 'pose')).toBe(false);
    expect(matchesNote(note, 'Suggestion', 'peer')).toBe(true);
  });
  it('omits unused scorecards', () =>
    expect(hasCard({ scores: [0, 0, 0, 0], next: ' ' })).toBe(false));
});
