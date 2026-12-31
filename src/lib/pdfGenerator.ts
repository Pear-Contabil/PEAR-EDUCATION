import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  DEFAULT_LETTERHEAD,
  GradeEntry,
  IssuedDocument,
  LetterheadConfig,
  School,
  Student,
  TranscriptRecord,
  formatDateBR,
} from '../types/pear';

function hexToRgb(hex: string | undefined, fallback: [number, number, number] = [11, 31, 58]): [number, number, number] {
  if (!hex) return fallback;
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return fallback;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return fallback;
  return [r, g, b];
}

function getLetterhead(school: School): LetterheadConfig {
  return { ...DEFAULT_LETTERHEAD, ...(school.letterheadConfig || {}) };
}

function drawLetterhead(doc: jsPDF, school: School, docNumber: string, title: string): number {
  const lh = getLetterhead(school);
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 15;
  const primary = hexToRgb(school.primaryColor, [11, 31, 58]);
  const secondary = hexToRgb(school.secondaryColor, [37, 99, 235]);

  let y = 14;

  // Header background band
  if (lh.headerBgStyle === 'navy-bar') {
    doc.setFillColor(...primary);
    doc.rect(0, 0, pageWidth, 34, 'F');
  } else if (lh.headerBgStyle === 'subtle-band') {
    doc.setFillColor(248, 250, 252);
    doc.rect(0, 0, pageWidth, 34, 'F');
  }

  // Optional Watermark
  if (lh.showWatermark && lh.watermarkText) {
    doc.saveGraphicsState();
    doc.setTextColor(215, 222, 232);
    doc.setFontSize(34);
    doc.setFont('helvetica', 'bold');
    doc.text(lh.watermarkText.toUpperCase(), pageWidth / 2, 165, { align: 'center', angle: 35 });
    doc.restoreGraphicsState();
  }

  // School Name & Institutional Data (NEVER PEAR BRASIL logo on school docs)
  const textColor: [number, number, number] = lh.headerBgStyle === 'navy-bar' ? [255, 255, 255] : primary;
  const subColor: [number, number, number] = lh.headerBgStyle === 'navy-bar' ? [226, 232, 240] : [71, 85, 105];

  const align = lh.logoPosition === 'center' ? 'center' : 'left';
  const textX = lh.logoPosition === 'center' ? pageWidth / 2 : margin;

  doc.setTextColor(...textColor);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text((school.name || 'INSTITUIÇÃO DE ENSINO').toUpperCase(), textX, y, { align });
  y += 5;

  if (lh.showInstitutionalData) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...subColor);
    const line1 = [
      school.corporateName && school.corporateName !== school.name ? school.corporateName : null,
      school.cnpj ? `CNPJ: ${school.cnpj}` : null,
      school.stateRegistration ? `IE: ${school.stateRegistration}` : null,
    ]
      .filter(Boolean)
      .join('  ·  ');
    if (line1) {
      doc.text(line1, textX, y, { align });
      y += 3.8;
    }

    const line2 = [
      school.address || null,
      school.city ? `${school.city}${school.state ? `/${school.state}` : ''}` : null,
      school.cep ? `CEP ${school.cep}` : null,
    ]
      .filter(Boolean)
      .join(' — ');
    if (line2) {
      doc.text(line2, textX, y, { align });
      y += 3.8;
    }

    const line3 = [
      school.phone ? `Tel: ${school.phone}` : null,
      school.email || null,
      school.website || null,
    ]
      .filter(Boolean)
      .join('  ·  ');
    if (line3) {
      doc.text(line3, textX, y, { align });
      y += 3.8;
    }
  }

  // Right-side document number badge text (clean unboxed)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...(lh.headerBgStyle === 'navy-bar' ? ([203, 213, 225] as [number, number, number]) : secondary));
  if (align !== 'center') {
    doc.text(`REGISTRO: ${docNumber}`, pageWidth - margin, 14, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...subColor);
    doc.text(`EMISSÃO: ${new Date().toLocaleDateString('pt-BR')}`, pageWidth - margin, 18.5, { align: 'right' });
  }

  // Decorative divider line
  const lineY = Math.max(y + 2, 35);
  if (lh.showDecorativeLine) {
    doc.setDrawColor(...primary);
    doc.setLineWidth(lh.lineStyle === 'minimal' ? 0.3 : 0.8);
    doc.line(margin, lineY, pageWidth - margin, lineY);
    if (lh.lineStyle === 'double') {
      doc.setDrawColor(...secondary);
      doc.setLineWidth(0.35);
      doc.line(margin, lineY + 1.4, pageWidth - margin, lineY + 1.4);
    }
  }

  // Document Title
  const titleY = lineY + 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...primary);
  doc.text(title.toUpperCase(), pageWidth / 2, titleY, { align: 'center' });

  return titleY + 8;
}

function drawSignaturesAndFooter(doc: jsPDF, school: School, docNumber: string, startY?: number) {
  const lh = getLetterhead(school);
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const primary = hexToRgb(school.primaryColor, [11, 31, 58]);

  const sigY = Math.min(Math.max(startY || pageHeight - 52, 225), pageHeight - 42);

  const slots: Array<{ name: string; title: string }> = [];
  if (lh.showDirectorSignature) {
    slots.push({ name: school.directorName || 'Diretor(a) Responsável', title: lh.directorTitle || 'Direção Geral' });
  }
  if (lh.showSecretarySignature) {
    slots.push({ name: lh.secretaryName || 'Secretário(a) Escolar', title: lh.secretaryTitle || 'Secretaria Escolar' });
  }

  if (slots.length === 1) {
    const cx = pageWidth / 2;
    doc.setDrawColor(100, 116, 139);
    doc.setLineWidth(0.35);
    doc.line(cx - 38, sigY, cx + 38, sigY);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...primary);
    doc.text(slots[0].name, cx, sigY + 4.5, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text(slots[0].title, cx, sigY + 8, { align: 'center' });
  } else if (slots.length === 2) {
    const lx = margin + 40;
    const rx = pageWidth - margin - 40;
    doc.setDrawColor(100, 116, 139);
    doc.setLineWidth(0.35);
    doc.line(lx - 34, sigY, lx + 34, sigY);
    doc.line(rx - 34, sigY, rx + 34, sigY);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(...primary);
    doc.text(slots[0].name, lx, sigY + 4.5, { align: 'center' });
    doc.text(slots[1].name, rx, sigY + 4.5, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(71, 85, 105);
    doc.text(slots[0].title, lx, sigY + 8, { align: 'center' });
    doc.text(slots[1].title, rx, sigY + 8, { align: 'center' });
  }

  if (lh.showStampArea) {
    doc.setDrawColor(203, 213, 225);
    doc.setLineDashPattern([1.2, 1.2], 0);
    doc.rect(pageWidth / 2 - 20, sigY - 12, 40, 22);
    doc.setLineDashPattern([], 0);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6);
    doc.setTextColor(148, 163, 184);
    doc.text(lh.stampLabel || 'Carimbo da Instituição', pageWidth / 2, sigY, { align: 'center' });
  }

  // Footer
  if (lh.showFooter) {
    const totalPages = doc.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      const fy = pageHeight - 10;
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.25);
      doc.line(margin, fy - 4, pageWidth - margin, fy - 4);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(100, 116, 139);
      const footerLeft = `${school.name} · ${lh.footerText || ''} · Prot. ${docNumber}`;
      doc.text(footerLeft.slice(0, 110), margin, fy);
      if (lh.showPageNumber) {
        doc.text(`Página ${i} de ${totalPages}`, pageWidth - margin, fy, { align: 'right' });
      }
    }
  }
}

export function downloadDocumentPDF(school: School, item: IssuedDocument) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const margin = 18;
  const maxWidth = doc.internal.pageSize.getWidth() - margin * 2;
  const lh = getLetterhead(school);

  let y = drawLetterhead(doc, school, item.docNumber, item.templateTitle);

  if (item.copyNumber > 1) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(180, 83, 9);
    doc.text(`${item.copyNumber}ª VIA`, doc.internal.pageSize.getWidth() / 2, y - 3, { align: 'center' });
    y += 3;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(30, 41, 59);

  const paragraphs = (item.bodyText || '').split('\n');
  for (const p of paragraphs) {
    if (!p.trim()) {
      y += 4;
      continue;
    }
    const lines = doc.splitTextToSize(p, maxWidth);
    if (y + lines.length * 5.2 > 225) {
      doc.addPage();
      y = 20;
    }
    doc.text(lines, margin, y);
    y += lines.length * 5.2 + 2;
  }

  if (lh.showAutoDate) {
    y += 6;
    const cityState = item.city || [school.city, school.state].filter(Boolean).join('/') || 'Local';
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(10);
    doc.setTextColor(51, 65, 85);
    doc.text(`${cityState}, ${formatDateBR(item.issueDate)}.`, doc.internal.pageSize.getWidth() - margin, Math.min(y, 218), { align: 'right' });
  }

  drawSignaturesAndFooter(doc, school, item.docNumber, Math.max(y + 20, 232));

  const safeName = `${item.templateTitle}_${item.docNumber}`.replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`${safeName}.pdf`);
}

export function downloadTranscriptPDF(school: School, transcript: TranscriptRecord) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const margin = 15;
  const pageWidth = doc.internal.pageSize.getWidth();
  const primary = hexToRgb(school.primaryColor, [11, 31, 58]);

  let y = drawLetterhead(doc, school, transcript.docNumber, `Histórico Escolar — ${transcript.stage}`);

  // Student Identification Box
  autoTable(doc, {
    startY: y,
    theme: 'grid',
    styles: { fontSize: 7.5, cellPadding: 2, textColor: [30, 41, 59], lineColor: [203, 213, 225], lineWidth: 0.2 },
    headStyles: { fillColor: primary, textColor: [255, 255, 255], fontSize: 7.5 },
    body: [
      [
        { content: `Estudante: ${transcript.studentName}`, colSpan: 2, styles: { fontStyle: 'bold' } },
        `Nascimento: ${formatDateBR(transcript.birthDate)}`,
      ],
      [
        `CPF: ${transcript.cpf || '—'}`,
        `RG: ${transcript.rg || '—'}`,
        `Naturalidade: ${transcript.birthPlace || '—'}`,
      ],
      [
        { content: `Filiação / Responsáveis: ${transcript.parentage || '—'}`, colSpan: 2 },
        `Situação Final: ${transcript.finalSituation}`,
      ],
    ],
    margin: { left: margin, right: margin },
  });

  const lastY1 = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y + 22;

  // Curriculum Matrix
  const headRow = [
    'Componente Curricular',
    'Base',
    ...transcript.columns.flatMap((col) => [`${col}\nNota`, `${col}\nCH`]),
  ];

  const bodyRows = transcript.rows.map((r) => [
    r.subject,
    r.area === 'Base Nacional Comum' ? 'BNC' : 'PD',
    ...transcript.columns.flatMap((col) => [r.grades[col] || '—', String(r.workload[col] || '—')]),
  ]);

  const totalRow = [
    'CARGA HORÁRIA TOTAL (h)',
    '',
    ...transcript.columns.flatMap((col) => {
      const sum = transcript.rows.reduce((acc, r) => acc + (Number(r.workload[col]) || 0), 0);
      return ['—', String(sum)];
    }),
  ];

  autoTable(doc, {
    startY: lastY1 + 5,
    head: [headRow],
    body: [...bodyRows, totalRow],
    theme: 'grid',
    styles: { fontSize: 7, cellPadding: 1.8, halign: 'center', lineColor: [203, 213, 225], lineWidth: 0.2 },
    columnStyles: { 0: { halign: 'left', cellWidth: 46 }, 1: { cellWidth: 11 } },
    headStyles: { fillColor: primary, textColor: [255, 255, 255], fontSize: 6.5 },
    margin: { left: margin, right: margin },
  });

  const lastY2 = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || lastY1 + 80;

  // Previous Schools Table
  if (transcript.previousSchools.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...primary);
    doc.text('ESTABELECIMENTOS FREQUENTADOS', margin, lastY2 + 6);

    autoTable(doc, {
      startY: lastY2 + 8,
      head: [['Ano', 'Série/Ano', 'Instituição de Ensino', 'Cidade/UF', 'Resultado']],
      body: transcript.previousSchools.map((s) => [s.year, s.grade, s.schoolName, s.cityState, s.result]),
      theme: 'grid',
      styles: { fontSize: 7, cellPadding: 1.8, lineColor: [203, 213, 225], lineWidth: 0.2 },
      headStyles: { fillColor: [51, 65, 85], textColor: [255, 255, 255], fontSize: 7 },
      margin: { left: margin, right: margin },
    });
  }

  const lastY3 = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || lastY2 + 25;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(51, 65, 85);
  const obsLines = doc.splitTextToSize(
    `Carga Horária Global: ${transcript.totalWorkload}h. ${transcript.legalNotes || ''} ${transcript.observations || ''}`,
    pageWidth - margin * 2
  );
  doc.text(obsLines, margin, lastY3 + 7);

  drawSignaturesAndFooter(doc, school, transcript.docNumber, Math.max(lastY3 + 28, 240));
  doc.save(`Historico_Escolar_${transcript.studentName.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`);
}

export function downloadReportCardPDF(
  school: School,
  student: Student,
  grades: GradeEntry[],
  attendancePct: number,
  docNumber: string
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const margin = 15;
  const primary = hexToRgb(school.primaryColor, [11, 31, 58]);
  const minGrade = school.minPassingGrade ?? 6.0;
  const minAtt = school.minAttendancePct ?? 75;

  let y = drawLetterhead(doc, school, docNumber, `Boletim Escolar — ${school.academicYear || '2026'}`);

  autoTable(doc, {
    startY: y,
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 2.2, lineColor: [203, 213, 225], lineWidth: 0.2 },
    body: [
      [
        { content: `Estudante: ${student.fullName}`, colSpan: 2, styles: { fontStyle: 'bold' } },
        `Matrícula: ${student.enrollmentNumber}`,
      ],
      [
        `Série/Ano: ${student.gradeLevel || '—'}`,
        `Turma: ${student.className || '—'} (${student.shift || '—'})`,
        `Frequência Global: ${attendancePct.toFixed(1)}%`,
      ],
    ],
    margin: { left: margin, right: margin },
  });

  const lastY1 = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y + 20;

  // Aggregate by subject
  const subjectMap = new Map<string, { b1?: number; b2?: number; b3?: number; b4?: number; rec?: number; abs: number; concept?: string }>();
  for (const g of grades) {
    const entry = subjectMap.get(g.subjectName) || { abs: 0 };
    if (g.period === '1º Bimestre' && g.score !== null) entry.b1 = g.score;
    if (g.period === '2º Bimestre' && g.score !== null) entry.b2 = g.score;
    if (g.period === '3º Bimestre' && g.score !== null) entry.b3 = g.score;
    if (g.period === '4º Bimestre' && g.score !== null) entry.b4 = g.score;
    if (g.period === 'Recuperação Final' && g.score !== null) entry.rec = g.score;
    if (g.concept) entry.concept = g.concept;
    entry.abs += g.absences || 0;
    subjectMap.set(g.subjectName, entry);
  }

  const rows = Array.from(subjectMap.entries()).map(([subject, val]) => {
    const nums = [val.b1, val.b2, val.b3, val.b4].filter((n): n is number => typeof n === 'number');
    let avg = nums.length > 0 ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
    if (avg !== null && val.rec !== undefined && val.rec > avg) avg = val.rec;
    const status =
      school.gradingSystem === 'concept'
        ? val.concept || 'Em curso'
        : avg === null
        ? 'Em curso'
        : avg >= minGrade && attendancePct >= minAtt
        ? 'Aprovado'
        : avg < minGrade && nums.length < 4
        ? 'Atenção'
        : 'Recuperação';
    return [
      subject,
      val.b1 !== undefined ? val.b1.toFixed(1) : '—',
      val.b2 !== undefined ? val.b2.toFixed(1) : '—',
      val.b3 !== undefined ? val.b3.toFixed(1) : '—',
      val.b4 !== undefined ? val.b4.toFixed(1) : '—',
      val.rec !== undefined ? val.rec.toFixed(1) : '—',
      avg !== null ? avg.toFixed(1) : val.concept || '—',
      String(val.abs),
      status,
    ];
  });

  autoTable(doc, {
    startY: lastY1 + 5,
    head: [['Disciplina', '1º Bim', '2º Bim', '3º Bim', '4º Bim', 'Rec.', 'Média', 'Faltas', 'Situação']],
    body: rows.length > 0 ? rows : [['Nenhuma nota lançada até o momento', '—', '—', '—', '—', '—', '—', '0', '—']],
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 2.2, halign: 'center', lineColor: [203, 213, 225], lineWidth: 0.2 },
    columnStyles: { 0: { halign: 'left', cellWidth: 50 } },
    headStyles: { fillColor: primary, textColor: [255, 255, 255], fontSize: 7.5 },
    margin: { left: margin, right: margin },
  });

  const lastY2 = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || lastY1 + 60;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Critério institucional: Média mínima ${minGrade.toFixed(1)} · Frequência mínima ${minAtt}%. Documento sujeito à conferência na secretaria escolar.`,
    margin,
    lastY2 + 8
  );

  drawSignaturesAndFooter(doc, school, docNumber, Math.max(lastY2 + 30, 232));
  doc.save(`Boletim_${student.fullName.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`);
}
