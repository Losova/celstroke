import { criteria, levels } from './critique.js';
import { jsPDF } from 'jspdf';
import { formatTimestampMs, sortAnnotations } from './time.js';

function clean(value) {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
}

export function downloadProjectReport({
  annotations,
  notes,
  project,
  cards = [],
  brief
}) {
  const doc = new jsPDF({ format: 'letter', unit: 'pt' });
  const title = clean(project?.title) || 'Untitled review';
  doc.setProperties({ title, creator: 'Celstroke' });
  let y = 0;
  function page() {
    if (y) doc.addPage();
    doc.setFillColor(205, 245, 123).rect(48, 36, 13, 13, 'F');
    doc.setFont('helvetica', 'bold').setFontSize(11).setTextColor(29, 34, 30);
    doc.text('CELSTROKE    /    REVIEW NOTES', 70, 47);
    doc.setFont('helvetica', 'normal').setFontSize(10);
    doc.text(
      new Date().toLocaleDateString('en-US', { dateStyle: 'medium' }),
      564,
      47,
      { align: 'right' }
    );
    doc.setDrawColor(192, 198, 190).line(48, 63, 564, 63);
    y = 94;
  }
  function space(height) {
    if (y + height > 732) page();
  }
  function write(text, size = 11, bold = false, indent = 0) {
    const font = () =>
      doc.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(size);
    for (const line of font().splitTextToSize(text, 514 - indent)) {
      space(size + 5);
      font().text(line, 48 + indent, y);
      y += size + 5;
    }
  }
  page();
  write(title, 22, true);
  write(
    notes.length +
      (notes.length === 1 ? ' note' : ' notes') +
      '    /    ' +
      annotations.length +
      (annotations.length === 1 ? ' drawing' : ' drawings')
  );
  y += 14;
  if (brief) write('Brief    ' + clean(brief), 12, true);
  for (const card of cards) {
    space(110);
    y += 12;
    write('Shot rubric    /    ' + clean(card.author), 13, true);
    criteria.forEach(([label], i) =>
      write(label + '    ' + levels[card.scores[i]], 11, false, 12)
    );
    if (card.next) write('Next pass    ' + clean(card.next), 11, true);
  }
  y += 15;
  for (const note of [...notes].sort(
    (a, b) => a.timestampSeconds - b.timestampSeconds
  )) {
    space(60);
    doc.line(48, y - 8, 564, y - 8);
    y += 12;
    write(
      formatTimestampMs(Math.round(note.timestampSeconds * 1000)) +
        '    ' +
        (clean(note.author) || 'Reviewer') +
        (note.kind && note.kind !== 'Note' ? '    /    ' + note.kind : '') +
        (note.resolved ? '    /    Resolved' : ''),
      10,
      true
    );
    write(clean(note.noteText) || 'No text');
    const direction = note.aiTranslation;
    if (clean(direction?.summary))
      write('Direction    ' + clean(direction.summary), 11, true);
    if (Array.isArray(direction?.actions))
      for (const action of direction.actions)
        write('- ' + clean(action), 11, false, 12);
    y += 18;
  }
  if (annotations.length) {
    space(56);
    write('Drawing timestamps', 13, true);
    for (const mark of sortAnnotations(annotations))
      write(
        formatTimestampMs(mark.timestampMs) +
          '    ' +
          clean(mark.annotationType)
      );
  }
  const count = doc.getNumberOfPages();
  for (let i = 1; i <= count; i++) {
    doc.setPage(i).setFontSize(9).setFont('helvetica', 'normal');
    doc.text('Duat Realm Studio', 48, 752);
    doc.text(i + ' / ' + count, 564, 752, { align: 'right' });
  }
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
  doc.save((slug || 'celstroke') + '-notes.pdf');
}
