import JsBarcode from 'jsbarcode';
import { jsPDF } from 'jspdf';
import { School, StaffMember, Student } from '../types/pear';

export interface BadgePerson {
  id: string;
  type: 'Aluno' | 'Funcionário';
  name: string;
  subtitle: string; // className or roleTitle
  detail: string; // shift or department
  code: string; // Code128 barcode payload
  docRef: string; // enrollmentNumber or CPF/status
  photoUrl?: string;
}

function hexToRgb(hex?: string): [number, number, number] {
  const clean = (hex || '#0B1F3A').replace('#', '');
  if (clean.length !== 6) return [11, 31, 58];
  const n = parseInt(clean, 16);
  if (Number.isNaN(n)) return [11, 31, 58];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function sanitizeBarcodeValue(raw: string): string {
  return (raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9\-]/g, '')
    .toUpperCase()
    .slice(0, 22);
}

export function getStudentCardCode(student: Student): string {
  if (student.cardCode && student.cardCode.trim()) return sanitizeBarcodeValue(student.cardCode);
  const base = sanitizeBarcodeValue(student.enrollmentNumber || student.id.slice(-6));
  return base.startsWith('ALU') ? base : `ALU-${base}`;
}

export function getStaffBadgeCode(member: StaffMember): string {
  if (member.badgeCode && member.badgeCode.trim()) return sanitizeBarcodeValue(member.badgeCode);
  const cpfDigits = (member.cpf || '').replace(/\D/g, '');
  const base = cpfDigits ? cpfDigits.slice(-6) : sanitizeBarcodeValue(member.id.slice(-6));
  return `FUN-${base}`;
}

export function renderBarcodeDataUrl(value: string): string {
  const canvas = document.createElement('canvas');
  try {
    JsBarcode(canvas, sanitizeBarcodeValue(value) || '000000', {
      format: 'CODE128',
      width: 2,
      height: 54,
      displayValue: true,
      fontSize: 13,
      font: 'monospace',
      margin: 4,
      background: '#FFFFFF',
      lineColor: '#0F172A',
    });
    return canvas.toDataURL('image/png');
  } catch {
    return '';
  }
}

export function studentToBadge(st: Student): BadgePerson {
  return {
    id: st.id,
    type: 'Aluno',
    name: st.fullName,
    subtitle: st.className || st.gradeLevel || 'Estudante',
    detail: st.shift || 'Regular',
    code: getStudentCardCode(st),
    docRef: `Matr. ${st.enrollmentNumber}`,
    photoUrl: st.photoUrl,
  };
}

export function staffToBadge(sf: StaffMember): BadgePerson {
  return {
    id: sf.id,
    type: 'Funcionário',
    name: sf.fullName,
    subtitle: sf.roleTitle,
    detail: sf.department,
    code: getStaffBadgeCode(sf),
    docRef: sf.department,
  };
}

/**
 * Generates an A4 printable PDF with CR80 (85.6mm x 54mm) badges/cards with cut guides
 * and scannable Code128 barcodes for USB/Bluetooth PDV readers and turnstiles.
 * Uses ONLY the school's own branding (never PEAR BRASIL logo).
 */
export function exportBadgesPDF(
  school: School,
  items: BadgePerson[],
  options?: { includeBack?: boolean; validityYear?: string }
): void {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const [r, g, b] = hexToRgb(school.primaryColor);
  const cardW = 85.6;
  const cardH = 54;
  const gapX = 10;
  const gapY = 10;
  const startX = 14.4;
  const startY = 16;
  const cols = 2;
  const rows = 4;
  const perPage = cols * rows;
  const validity = options?.validityYear || school.academicYear || String(new Date().getFullYear());

  const drawBackPage = (pageItems: BadgePerson[]) => {
    pdf.addPage();
    pageItems.forEach((_, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      // Mirror horizontally for duplex printing alignment
      const mirroredCol = cols - 1 - col;
      const x = startX + mirroredCol * (cardW + gapX);
      const y = startY + row * (cardH + gapY);

      pdf.setDrawColor(148, 163, 184);
      pdf.setLineDashPattern([1.5, 1.5], 0);
      pdf.roundedRect(x, y, cardW, cardH, 2.5, 2.5, 'S');
      pdf.setLineDashPattern([], 0);

      pdf.setFillColor(248, 250, 252);
      pdf.roundedRect(x + 1, y + 1, cardW - 2, cardH - 2, 2, 2, 'F');

      pdf.setFillColor(r, g, b);
      pdf.rect(x + 1, y + 1, cardW - 2, 8, 'F');
      pdf.setTextColor(255, 255, 255);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7.5);
      pdf.text('USO PESSOAL E INTRANSFERÍVEL', x + cardW / 2, y + 6.2, { align: 'center' });

      pdf.setTextColor(30, 41, 59);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8);
      pdf.text(school.name.slice(0, 44), x + cardW / 2, y + 16, { align: 'center' });

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(6.8);
      const infoLines = [
        school.address ? school.address : '',
        [school.city, school.state].filter(Boolean).join('/'),
        school.phone ? `Telefone: ${school.phone}` : '',
        school.email ? `E-mail: ${school.email}` : '',
      ].filter(Boolean);

      let iy = y + 23;
      infoLines.slice(0, 4).forEach((ln) => {
        pdf.text(ln.slice(0, 56), x + cardW / 2, iy, { align: 'center' });
        iy += 4.2;
      });

      pdf.setFontSize(6.2);
      pdf.setTextColor(100, 116, 139);
      pdf.text(
        'Em caso de perda ou extravio, devolver à secretaria da instituição.',
        x + cardW / 2,
        y + 44,
        { align: 'center' }
      );
      pdf.setFont('helvetica', 'bold');
      pdf.setTextColor(r, g, b);
      pdf.text(`Válido até 31/12/${validity}`, x + cardW / 2, y + 49, { align: 'center' });
    });
  };

  for (let i = 0; i < items.length; i += perPage) {
    if (i > 0) pdf.addPage();
    const slice = items.slice(i, i + perPage);

    slice.forEach((person, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = startX + col * (cardW + gapX);
      const y = startY + row * (cardH + gapY);

      // Cut guide
      pdf.setDrawColor(148, 163, 184);
      pdf.setLineDashPattern([1.5, 1.5], 0);
      pdf.roundedRect(x, y, cardW, cardH, 2.5, 2.5, 'S');
      pdf.setLineDashPattern([], 0);

      // Card white background
      pdf.setFillColor(255, 255, 255);
      pdf.roundedRect(x + 0.6, y + 0.6, cardW - 1.2, cardH - 1.2, 2.2, 2.2, 'F');

      // School header band
      pdf.setFillColor(r, g, b);
      pdf.roundedRect(x + 0.6, y + 0.6, cardW - 1.2, 13, 2.2, 2.2, 'F');
      pdf.rect(x + 0.6, y + 8, cardW - 1.2, 5.6, 'F');

      let tx = x + 4;
      if (school.logoUrl && school.logoUrl.startsWith('data:image/')) {
        try {
          const fmt = school.logoUrl.includes('image/png')
            ? 'PNG'
            : school.logoUrl.includes('image/webp')
            ? 'WEBP'
            : 'JPEG';
          pdf.setFillColor(255, 255, 255);
          pdf.roundedRect(x + 3.2, y + 2.4, 9.2, 9.2, 1.2, 1.2, 'F');
          pdf.addImage(school.logoUrl, fmt, x + 3.7, y + 2.9, 8.2, 8.2);
          tx = x + 14.5;
        } catch {
          tx = x + 4;
        }
      }

      pdf.setTextColor(255, 255, 255);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8);
      pdf.text(school.name.slice(0, 34), tx, y + 6.5);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(6.2);
      pdf.text(
        person.type === 'Aluno' ? `CARTÃO DE ACESSO ESTUDANTIL · ${validity}` : `CRACHÁ FUNCIONAL · ${validity}`,
        tx,
        y + 10.6
      );

      // Photo / Initials box
      const px = x + 4;
      const py = y + 16;
      const pw = 16;
      const ph = 19;
      pdf.setFillColor(241, 245, 249);
      pdf.setDrawColor(203, 213, 225);
      pdf.roundedRect(px, py, pw, ph, 1.5, 1.5, 'FD');

      let drewPhoto = false;
      if (person.photoUrl && person.photoUrl.startsWith('data:image/')) {
        try {
          const fmt = person.photoUrl.includes('image/png') ? 'PNG' : 'JPEG';
          pdf.addImage(person.photoUrl, fmt, px + 0.5, py + 0.5, pw - 1, ph - 1);
          drewPhoto = true;
        } catch {
          drewPhoto = false;
        }
      }
      if (!drewPhoto) {
        const initials = person.name
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((w) => w[0]?.toUpperCase() || '')
          .join('');
        pdf.setTextColor(r, g, b);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(12);
        pdf.text(initials || 'ID', px + pw / 2, py + ph / 2 + 1.5, { align: 'center' });
      }

      // Person details
      const dx = x + 23;
      pdf.setTextColor(15, 23, 42);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.8);
      const nameLines = pdf.splitTextToSize(person.name, 58).slice(0, 2);
      pdf.text(nameLines, dx, y + 20.5);

      const nextY = y + 20.5 + nameLines.length * 4;
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7.2);
      pdf.setTextColor(r, g, b);
      pdf.text(person.subtitle.slice(0, 36), dx, Math.min(nextY + 0.5, y + 30));

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(6.6);
      pdf.setTextColor(71, 85, 105);
      pdf.text(`${person.detail} · ${person.docRef}`.slice(0, 44), dx, Math.min(nextY + 4.5, y + 34));

      // Barcode (Code 128) at bottom
      const bcUrl = renderBarcodeDataUrl(person.code);
      if (bcUrl) {
        pdf.addImage(bcUrl, 'PNG', x + 5, y + 37.2, cardW - 10, 14.5);
      }
    });

    if (options?.includeBack) {
      drawBackPage(slice);
    }
  }

  const label = items.every((i) => i.type === 'Aluno')
    ? 'Cartoes_Alunos'
    : items.every((i) => i.type === 'Funcionário')
    ? 'Crachas_Funcionarios'
    : 'Crachas_e_Cartoes';
  pdf.save(`${label}_${new Date().toISOString().slice(0, 10)}.pdf`);
}
