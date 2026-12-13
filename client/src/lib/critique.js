export const prompts = {
  Strength: 'What works here? Point to something specific.',
  Question: 'What did you expect to happen here?',
  Suggestion: 'What change would you try, and why?'
};
export const criteria = [
  ['Staging', 'Is the focal point clear?'],
  ['Timing', 'Do the holds and transitions feel intentional?'],
  ['Motion', 'Do the poses convey weight and direction?'],
  ['Story', 'Can you read the beat without an explanation?']
];
export const levels = [
  'Not rated',
  'Starting',
  'Developing',
  'Clear',
  'Polished'
];
export const blankCard = () => ({
  id: crypto.randomUUID(),
  scores: [0, 0, 0, 0],
  next: ''
});
export const hasCard = (card) =>
  card.scores.some(Boolean) || !!card.next.trim();

export async function clipKey(file) {
  if (!file) return 'last-car-v1';
  // A lightweight mix-up check, not proof of authorship or file integrity.
  const bytes = await new Blob([
    file.slice(0, 65536),
    file.slice(-65536)
  ]).arrayBuffer();
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return (
    file.size +
    '-' +
    Array.from(new Uint8Array(hash), (x) =>
      x.toString(16).padStart(2, '0')
    ).join('')
  );
}

function requireValid(test) {
  if (!test)
    throw new Error(
      'Invalid feedback file. Choose an unmodified Celstroke notes file.'
    );
}
function string(value, limit, optional = false) {
  requireValid(
    typeof value === 'string' &&
      value.length <= limit &&
      (optional || value.trim())
  );
  return value.trim();
}
function entry(item) {
  requireValid(
    item &&
      typeof item === 'object' &&
      /^[a-zA-Z0-9-]{1,64}$/.test(string(item.id, 64)) &&
      item.id === item.id.trim()
  );
  return { id: item.id, author: string(item.author, 32) };
}

export function readPack(data, clip, duration) {
  requireValid(
    data?.format === 'celstroke-notes-1' &&
      Array.isArray(data.notes) &&
      data.notes.length <= 500 &&
      Array.isArray(data.cards) &&
      data.cards.length <= 100
  );
  if (data.clip !== clip)
    throw new Error(
      'This feedback belongs to a different clip. Open the same MP4 first.'
    );
  const notes = data.notes.map((item) => {
    const base = entry(item);
    const { timestampSeconds, kind } = item;
    requireValid(
      Number.isFinite(timestampSeconds) &&
        timestampSeconds >= 0 &&
        timestampSeconds <= duration + 0.01
    );
    requireValid(
      kind === 'Note' ||
        (typeof kind === 'string' && Object.hasOwn(prompts, kind))
    );
    return {
      ...base,
      noteText: string(item.noteText, 2000),
      timestampSeconds,
      kind,
      resolved: item.resolved === true
    };
  });
  const cards = data.cards.map((item) => {
    const base = entry(item);
    requireValid(
      Array.isArray(item.scores) &&
        item.scores.length === criteria.length &&
        item.scores.every(
          (n) => Number.isInteger(n) && n >= 0 && n < levels.length
        )
    );
    return { ...base, scores: item.scores, next: string(item.next, 600, true) };
  });
  return { notes, cards, brief: string(data.brief, 180, true) };
}

export function mergeNew(current, incoming) {
  const map = new Map(current.map((item) => [item.id, item]));
  for (const item of incoming) if (!map.has(item.id)) map.set(item.id, item);
  return [...map.values()];
}
export function matchesNote(note, filter, query) {
  return (
    (filter === 'All' ||
      (filter === 'Open' && !note.resolved) ||
      (filter === 'Resolved' && note.resolved) ||
      filter === note.kind) &&
    [note.noteText, note.author, note.kind]
      .join(' ')
      .toLowerCase()
      .includes(query.trim().toLowerCase())
  );
}
