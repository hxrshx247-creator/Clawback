/** Draws the fictional demo documents as PDFs from fixtures/cases. Run: npm run demos:pdf */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from 'pdf-lib';

const root = path.resolve(import.meta.dirname, '..');
const cases = ['d1', 'd2', 'd3', 'd4', 'd6'];
const width = 595;
const margin = 56;
const ink = rgb(0.1, 0.12, 0.16);
const grey = rgb(0.42, 0.45, 0.5);

function wrap(text: string, font: PDFFont, size: number, room: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && font.widthOfTextAtSize(next, size) > room) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  return [...lines, line];
}

/** Right edges of the amount columns, and where the reason starts. */
const columns = {
  bill: { edges: [width - margin], reason: 0 },
  'insurer-letter': { edges: [285, 350, 415], reason: 427 },
  policy: { edges: [width - margin], reason: 0 },
} as const;

function drawPage(
  page: PDFPage,
  text: string,
  kind: keyof typeof columns,
  regular: PDFFont,
  bold: PDFFont,
  isFirst: boolean,
): void {
  let y = 770;
  const put = (words: string, x: number, size: number, font: PDFFont, color = ink) => {
    page.drawText(words, { x, y, size, font, color });
  };
  text.split('\n').forEach((line, index) => {
    if (line === '') {
      y -= 10;
      return;
    }
    if (isFirst && index === 0) {
      put(line, margin, 15, bold);
      y -= 20;
      return;
    }
    if (line === 'Fictional document for demonstration only') {
      put(line, margin, 9, regular, grey);
      y -= 18;
      return;
    }
    const cells = line.split(/ {2,}/);
    if (cells.length > 1) {
      const isHeader = cells[0] === 'Item';
      const { edges, reason } = columns[kind];
      const font = isHeader || line.startsWith('Total') ? bold : regular;
      const size = kind === 'bill' ? 10.5 : 9;
      const color = isHeader ? grey : ink;
      const top = y;
      const column = (words: string[], x: number) => {
        words.forEach((part, at) => {
          y = top - at * 12;
          put(part, x, size, font, color);
        });
        y = top;
      };
      const label = wrap(cells[0] ?? '', font, size, edges[0] - margin - 50);
      const words = cells[edges.length + 1];
      const reasonLines = words ? wrap(words, font, size, width - margin - reason) : [];
      column(label, margin);
      edges.forEach((edge, at) => {
        const value = cells[at + 1] ?? '';
        put(value, edge - font.widthOfTextAtSize(value, size), size, font, color);
      });
      column(reasonLines, reason);
      y = top - Math.max(label.length, reasonLines.length) * 12 - 8;
      if (isHeader) {
        page.drawLine({
          start: { x: margin, y: y + 12 },
          end: { x: width - margin, y: y + 12 },
          thickness: 0.6,
          color: grey,
        });
        y -= 4;
      }
      return;
    }
    const isHeading = /^[A-Z0-9 :]+$/.test(line);
    for (const part of wrap(line, isHeading ? bold : regular, 10.5, width - margin * 2)) {
      put(part, margin, 10.5, isHeading ? bold : regular);
      y -= 15;
    }
    y -= 3;
  });
}

for (const id of cases) {
  const source = JSON.parse(
    readFileSync(path.join(root, 'fixtures/cases', id, 'documents.json'), 'utf8'),
  ) as Record<keyof typeof columns, string[]>;
  const folder = path.join(root, 'public/demos', id);
  mkdirSync(folder, { recursive: true });
  for (const kind of ['policy', 'bill', 'insurer-letter'] as const) {
    const pdf = await PDFDocument.create();
    // Fixed dates, so the same text always gives the same file.
    pdf.setCreationDate(new Date('2026-12-24T00:00:00Z'));
    pdf.setModificationDate(new Date('2026-12-24T00:00:00Z'));
    pdf.setTitle(`Fictional ${kind.replace('-', ' ')}, demo ${id.toUpperCase()}`);
    const regular = await pdf.embedFont(StandardFonts.Helvetica);
    const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
    source[kind].forEach((text, index) => {
      drawPage(pdf.addPage([width, 842]), text, kind, regular, bold, index === 0);
    });
    writeFileSync(path.join(folder, `${kind}.pdf`), await pdf.save());
  }
}
