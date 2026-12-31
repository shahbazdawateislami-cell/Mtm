import jsPDF from 'jspdf';
import QRCode from 'qrcode';
import { ASSETS, MADRASA_META } from './i18n';
import type { Student, AttendanceRecord } from './types';
import { formatDisplayDate } from './utils';

async function loadImageAsDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => resolve('');
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function generateStudentQrDataUrl(qrToken: string): Promise<string> {
  return QRCode.toDataURL(qrToken, {
    width: 320,
    margin: 1,
    color: {
      dark: '#0F3824',
      light: '#FFFFFF',
    },
    errorCorrectionLevel: 'M',
  });
}

/**
 * Exports a crisp, print-ready Student ID Card PDF (A4 sheet containing both
 * Front and Back CR80 credit-card-sized cards with dashed crop marks).
 */
export async function downloadStudentIdCardPdf(
  student: Student,
  photoDataUrl: string | null
): Promise<void> {
  const qrDataUrl = await generateStudentQrDataUrl(student.qrToken);
  const emblemDataUrl = await loadImageAsDataUrl(ASSETS.emblem);

  // Use A4 portrait with front and back side-by-side in exact CR80 scale (85.6 × 54 mm)
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const cardW = 85.6;
  const cardH = 54;
  const startXFront = 15;
  const startXBack = 109.4;
  const startY = 26;

  // Title guide on print sheet
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(17, 28, 23);
  doc.text('Jamia-tul-Quraish — Printable Student ID Card', 15, 16);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(78, 93, 85);
  doc.text('Andhiyari Bagh, Gorakhpur  ·  Standard CR80 size (85.6 mm × 54 mm)  ·  Cut along dashed lines', 15, 21);

  // Dashed crop guides
  doc.setDrawColor(160, 175, 168);
  doc.setLineDashPattern([1.5, 1.5], 0);
  doc.rect(startXFront - 1, startY - 1, cardW + 2, cardH + 2);
  doc.rect(startXBack - 1, startY - 1, cardW + 2, cardH + 2);
  doc.setLineDashPattern([], 0);

  // --- FRONT CARD ---
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(15, 81, 50);
  doc.setLineWidth(0.5);
  doc.roundedRect(startXFront, startY, cardW, cardH, 2.5, 2.5, 'FD');

  // Emerald top header band
  doc.setFillColor(15, 81, 50);
  doc.roundedRect(startXFront, startY, cardW, 13.5, 2.5, 2.5, 'F');
  doc.rect(startXFront, startY + 8, cardW, 5.5, 'F');

  // Antique brass divider rule under header
  doc.setFillColor(154, 123, 44);
  doc.rect(startXFront, startY + 13.5, cardW, 0.9, 'F');

  // Emblem inside crisp white circle
  if (emblemDataUrl) {
    doc.setFillColor(255, 255, 255);
    doc.circle(startXFront + 8.5, startY + 6.8, 4.7, 'F');
    doc.addImage(emblemDataUrl, 'JPEG', startXFront + 4.8, startY + 3.1, 7.4, 7.4);
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(MADRASA_META.nameEn.toUpperCase(), startXFront + 15.5, startY + 6.2);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(225, 238, 230);
  doc.text(MADRASA_META.addressEn, startXFront + 15.5, startY + 10.2);

  // Student ID badge top-right of header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.2);
  doc.setTextColor(245, 235, 200);
  doc.text('STUDENT ID CARD', startXFront + cardW - 3.5, startY + 6, { align: 'right' });

  // Student photo frame
  const photoX = startXFront + 4.5;
  const photoY = startY + 17.5;
  const photoW = 20;
  const photoH = 24;
  doc.setDrawColor(154, 123, 44);
  doc.setLineWidth(0.35);
  doc.setFillColor(243, 246, 244);
  doc.rect(photoX, photoY, photoW, photoH, 'FD');

  if (photoDataUrl && photoDataUrl.startsWith('data:image/')) {
    const imgType = photoDataUrl.includes('image/png') ? 'PNG' : 'JPEG';
    doc.addImage(photoDataUrl, imgType, photoX + 0.4, photoY + 0.4, photoW - 0.8, photoH - 0.8);
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(15, 81, 50);
    const initials = student.name
      .split(' ')
      .map((s) => s[0] || '')
      .join('')
      .slice(0, 2)
      .toUpperCase();
    doc.text(initials || 'ST', photoX + photoW / 2, photoY + photoH / 2 + 2, { align: 'center' });
  }

  // Details column
  const infoX = startXFront + 27.5;
  doc.setTextColor(17, 28, 23);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  const nameLines = doc.splitTextToSize(student.name, 53);
  doc.text(nameLines.slice(0, 2), infoX, startY + 20.5);

  const labelY = nameLines.length > 1 ? startY + 28.5 : startY + 25.5;
  const drawField = (label: string, value: string, y: number) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6);
    doc.setTextColor(100, 115, 108);
    doc.text(label, infoX, y);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(17, 28, 23);
    doc.text(doc.splitTextToSize(value, 38)[0] || '', infoX + 14.5, y);
  };

  drawField('Father:', student.fatherName, labelY);
  drawField('Class:', student.className, labelY + 4.4);
  drawField('Roll No:', student.rollNumber, labelY + 8.8);
  drawField('ID:', student.studentId, labelY + 13.2);

  // QR code footer strip on front card (convenient single-side scan!)
  doc.setDrawColor(221, 228, 224);
  doc.setLineWidth(0.25);
  doc.line(startXFront + 4, startY + 44, startXFront + cardW - 4, startY + 44);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.2);
  doc.setTextColor(78, 93, 85);
  doc.text(`DOB: ${formatDisplayDate(student.dob)}`, startXFront + 4.5, startY + 48.2);
  doc.text(`Mobile: ${student.parentMobile}`, startXFront + 4.5, startY + 51.4);

  // Compact QR on front right corner for instant scanning without flipping
  doc.addImage(qrDataUrl, 'PNG', startXFront + cardW - 18.5, startY + 27.5, 15, 15);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.1);
  doc.setTextColor(15, 81, 50);
  doc.text('SCAN QR', startXFront + cardW - 11, startY + 49.5, { align: 'center' });

  // --- BACK CARD ---
  doc.setFillColor(250, 251, 249);
  doc.setDrawColor(15, 81, 50);
  doc.setLineWidth(0.5);
  doc.roundedRect(startXBack, startY, cardW, cardH, 2.5, 2.5, 'FD');

  doc.setFillColor(15, 81, 50);
  doc.roundedRect(startXBack, startY, cardW, 7.5, 2.5, 2.5, 'F');
  doc.rect(startXBack, startY + 4, cardW, 3.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.text('ATTENDANCE QR CODE & GUARDIAN INFO', startXBack + cardW / 2, startY + 5, { align: 'center' });

  // Large high-contrast QR on back
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(210, 220, 214);
  doc.roundedRect(startXBack + 5, startY + 11, 32, 32, 1.5, 1.5, 'FD');
  doc.addImage(qrDataUrl, 'PNG', startXBack + 6.5, startY + 12.5, 29, 29);

  // Back details
  const bx = startXBack + 40.5;
  doc.setTextColor(17, 28, 23);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.text('Student ID', bx, startY + 14.5);
  doc.setFont('courier', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(15, 81, 50);
  doc.text(student.studentId, bx, startY + 18.2);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(17, 28, 23);
  doc.text('Parent Portal Login', bx, startY + 23.8);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.4);
  doc.setTextColor(78, 93, 85);
  doc.text('ID: ' + student.studentId, bx, startY + 27.3);
  doc.text('Initial PIN: Parent Mobile', bx, startY + 30.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(17, 28, 23);
  doc.text('Address', bx, startY + 35.8);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.1);
  doc.setTextColor(78, 93, 85);
  const addrLines = doc.splitTextToSize(student.address, 41);
  doc.text(addrLines.slice(0, 3), bx, startY + 39.2);

  // Bottom bar
  doc.setFillColor(154, 123, 44);
  doc.rect(startXBack, startY + cardH - 5.2, cardW, 0.6, 'F');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.8);
  doc.setTextColor(78, 93, 85);
  doc.text(
    'If found, please return to Jamia-tul-Quraish, Andhiyari Bagh, Gorakhpur',
    startXBack + cardW / 2,
    startY + cardH - 1.9,
    { align: 'center' }
  );

  // Helpful print instruction note below cards
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(90, 105, 98);
  doc.text('Print Instructions: Set page scale to 100% (Actual Size) on A4 cardstock.', 15, 90);
  doc.text('QR Token: ' + student.qrToken, 15, 95);

  doc.save(`ID-Card-${student.studentId}.pdf`);
}

/**
 * Downloads a clean monthly attendance report PDF.
 */
export async function downloadMonthlyReportPdf(params: {
  title: string;
  subtitle: string;
  monthKey: string;
  rows: {
    rollNumber: string;
    studentId: string;
    name: string;
    className: string;
    present: number;
    absent: number;
    late: number;
    excused: number;
    rate: string;
  }[];
}): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  doc.setFillColor(15, 81, 50);
  doc.rect(0, 0, 210, 22, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(MADRASA_META.nameEn + ' — ' + params.title, 14, 10.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`${MADRASA_META.addressEn}  ·  ${params.subtitle}  ·  Month: ${params.monthKey}`, 14, 16.5);

  let y = 32;
  const cols = [
    { label: 'Roll', x: 14, w: 16 },
    { label: 'Student ID', x: 30, w: 32 },
    { label: 'Name', x: 62, w: 48 },
    { label: 'Class', x: 110, w: 30 },
    { label: 'P', x: 142, w: 10 },
    { label: 'A', x: 152, w: 10 },
    { label: 'L', x: 162, w: 10 },
    { label: 'E', x: 172, w: 10 },
    { label: 'Rate', x: 184, w: 14 },
  ];

  doc.setFillColor(234, 243, 238);
  doc.rect(12, y - 5, 186, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(15, 81, 50);
  cols.forEach((c) => doc.text(c.label, c.x, y));

  y += 7;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(17, 28, 23);

  params.rows.forEach((r, idx) => {
    if (y > 276) {
      doc.addPage();
      y = 20;
    }
    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 249);
      doc.rect(12, y - 4.5, 186, 6.8, 'F');
    }
    doc.text(doc.splitTextToSize(r.rollNumber, 14)[0] || '', 14, y);
    doc.text(doc.splitTextToSize(r.studentId, 30)[0] || '', 30, y);
    doc.text(doc.splitTextToSize(r.name, 46)[0] || '', 62, y);
    doc.text(doc.splitTextToSize(r.className, 28)[0] || '', 110, y);
    doc.text(String(r.present), 142, y);
    doc.text(String(r.absent), 152, y);
    doc.text(String(r.late), 162, y);
    doc.text(String(r.excused), 172, y);
    doc.text(r.rate, 184, y);
    y += 6.8;
  });

  doc.save(`Attendance-Report-${params.monthKey}.pdf`);
}

export function downloadDailyReportCsv(
  date: string,
  records: AttendanceRecord[]
): void {
  const headers = ['Date', 'Roll No', 'Student ID', 'Name', 'Class', 'Status', 'Time', 'Method', 'Note'];
  const rows = records.map((r) => [
    r.date,
    r.rollNumber,
    r.studentId,
    r.studentName,
    r.className,
    r.status,
    r.markedTimeText,
    r.method,
    r.note,
  ]);
  const esc = (v: string) => (v.includes(',') || v.includes('"') ? `"${v.replace(/"/g, '""')}"` : v);
  const csv = [headers.join(','), ...rows.map((row) => row.map(esc).join(','))].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `Daily-Attendance-${date}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(link.href), 1500);
}
