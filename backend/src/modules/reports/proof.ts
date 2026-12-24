import PDFDocument from 'pdfkit';
import type { ChecklistItem, Room } from '../../entities';
import { toCsv } from '../../lib/csv';
import { formatMoment, localClock, TIME_ZONE } from '../../lib/time';
import { CLEANING_STATES, countStates, type PlannedState } from '../../../../shared/cleaning';
import { plural } from '../../../../shared/text';
import type { AuditVerifyDto, ScanReview } from '../audit/schemas';

export interface ProofRow {
  day: string;
  windowStart: Date | null;
  windowEnd: Date | null;
  staffName: string;
  /** `extra`: a scan that completed no planned window. */
  state: PlannedState | 'extra';
  scannedAt: Date | null;
  syncedAt: Date | null;
  checklist: ChecklistItem[] | null;
  hasPhoto: boolean;
  auditHash: string | null;
  /** Set when an admin marked the scan as not trusted. */
  distrust: ScanReview | null;
  /** Set when an admin accepted the scan although its record is broken. */
  trust: ScanReview | null;
}

export interface ProofReport {
  room: Room;
  from: string;
  to: string;
  rows: ProofRow[];
  chain: AuditVerifyDto;
}

const statusLabel = (r: ProofRow) => (r.distrust ? 'not trusted' : CLEANING_STATES[r.state].label.toLowerCase());
/** What an admin decided about a broken record, and why. */
const reviewNote = ({ distrust, trust }: ProofRow) => {
  const review = distrust ?? trust;
  return (
    review &&
    `${distrust ? 'Not trusted' : 'Record changed, accepted'}: ${review.reason} (${review.markedBy}, ${formatMoment(review.markedAt)})`
  );
};
const windowLabel = (r: ProofRow) =>
  r.windowStart && r.windowEnd ? `${localClock(r.windowStart)}-${localClock(r.windowEnd)}` : '';
const checklistLabel = (r: ProofRow) =>
  r.checklist?.length ? `${r.checklist.filter((i) => i.done).length}/${r.checklist.length}` : '';

export function proofToCsv({ room, rows }: ProofReport): string {
  return toCsv(
    ['Room', 'Floor', 'Day', 'Window', 'Staff', 'Status', 'Scanned at', 'Synced at', 'Checklist', 'Photo', 'Audit hash', 'Review'],
    rows.map((r) => [
      room.name,
      room.floor,
      r.day,
      windowLabel(r),
      r.staffName,
      statusLabel(r),
      r.scannedAt?.toISOString() ?? null,
      r.syncedAt?.toISOString() ?? null,
      r.checklist?.map((i) => `${i.label}: ${i.done ? 'yes' : 'no'}`).join('; ') ?? null,
      r.scannedAt ? (r.hasPhoto ? 'yes' : 'no') : null,
      r.auditHash,
      reviewNote(r),
    ]),
  );
}

const INK = '#0F172A';
const MUTED = '#64748B';
const LINE = '#E2E8F0';
const STATUS_COLOR = {
  due: INK,
  extra: INK,
  done: '#15803D',
  late: '#B45309',
  overdue: '#B91C1C',
  missed: '#B91C1C',
} satisfies Record<ProofRow['state'], string>;
const MARGIN = 40;
const ROW_HEIGHT = 20;

const COLUMNS: Array<{ title: string; width: number; value: (r: ProofRow) => string }> = [
  { title: 'Day', width: 70, value: (r) => r.day },
  { title: 'Window', width: 75, value: windowLabel },
  { title: 'Staff', width: 110, value: (r) => r.staffName },
  { title: 'Status', width: 65, value: statusLabel },
  { title: 'Scanned', width: 105, value: (r) => (r.scannedAt ? formatMoment(r.scannedAt) : '-') },
  { title: 'Synced', width: 105, value: (r) => (r.syncedAt ? formatMoment(r.syncedAt) : '-') },
  { title: 'Checklist', width: 55, value: checklistLabel },
  { title: 'Photo', width: 40, value: (r) => (r.hasPhoto ? 'yes' : '') },
  { title: 'Audit hash', width: 135, value: (r) => (r.auditHash ? `${r.auditHash.slice(0, 24)}...` : '') },
];

export function proofToPdf({ room, from, to, rows, chain }: ProofReport): Promise<Buffer> {
  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: MARGIN });
  const chunks: Buffer[] = [];
  const finished = new Promise<Buffer>((resolve, reject) => {
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  const distrusted = rows.filter((r) => r.distrust);
  const reviewed = chain.distrusted.length + chain.trusted.length;
  const states = rows.filter((r) => !r.distrust).map((r) => r.state);
  const count = (...wanted: ProofRow['state'][]) => countStates(states, ...wanted);
  doc.font('Helvetica-Bold').fontSize(18).fillColor(INK).text(`Cleaning proof: ${room.name}`);
  doc.font('Helvetica').fontSize(10).fillColor(MUTED);
  doc.text(`Floor ${room.floor}  |  ${from} to ${to}  |  Times in ${TIME_ZONE}`);
  doc.text(
    `${count('done')} on time, ${count('late')} late, ${count('missed', 'overdue')} missed or overdue, ` +
      `${count('due')} still due, ${count('extra')} extra` +
      (distrusted.length ? `, ${distrusted.length} not trusted` : ''),
  );
  doc
    .fillColor(chain.valid ? STATUS_COLOR.done : STATUS_COLOR.missed)
    .text(
      chain.valid
        ? `Audit log verified on ${formatMoment(chain.verifiedAt)}: ${chain.entries} entries, ` +
            (reviewed ? `${plural(reviewed, 'changed record')} reviewed by an admin, all others unchanged` : 'chain intact')
        : `Audit log NOT valid: ${chain.problems[0]?.message}`,
    );
  for (const row of rows) {
    const note = reviewNote(row);
    if (note) doc.fillColor(STATUS_COLOR[row.distrust ? 'missed' : 'late']).text(`${row.staffName}, ${formatMoment(row.scannedAt!)}. ${note}`);
  }
  doc.fillColor(MUTED).text(`Whole log last checked on ${formatMoment(chain.fullCheckAt)}`);
  if (chain.headHash) doc.fillColor(MUTED).fontSize(8).text(`Latest entry: ${chain.headHash}`);

  let y = drawHeader(doc, doc.y + 14);
  for (const row of rows) {
    if (y + ROW_HEIGHT > doc.page.height - MARGIN) {
      doc.addPage();
      y = drawHeader(doc, MARGIN);
    }
    drawCells(doc, y, (c) => ({ text: c.value(row), color: c.title === 'Status' ? STATUS_COLOR[row.distrust ? 'missed' : row.state] : INK }));
    y += ROW_HEIGHT;
  }
  if (rows.length === 0) doc.fontSize(10).fillColor(MUTED).text('No cleanings planned or recorded in this period.', MARGIN, y + 8);

  doc.end();
  return finished;
}

function drawHeader(doc: PDFKit.PDFDocument, y: number): number {
  doc.font('Helvetica-Bold').fontSize(8);
  drawCells(doc, y, (c) => ({ text: c.title, color: MUTED }));
  doc.font('Helvetica').fontSize(8.5);
  return y + ROW_HEIGHT;
}

function drawCells(doc: PDFKit.PDFDocument, y: number, cell: (c: (typeof COLUMNS)[number]) => { text: string; color: string }) {
  let x = MARGIN;
  for (const column of COLUMNS) {
    const { text, color } = cell(column);
    doc.fillColor(color).text(text, x, y + 5, { width: column.width - 6, height: ROW_HEIGHT - 6, lineBreak: false, ellipsis: true });
    x += column.width;
  }
  doc.moveTo(MARGIN, y + ROW_HEIGHT - 1).lineTo(x, y + ROW_HEIGHT - 1).lineWidth(0.5).strokeColor(LINE).stroke();
}
