import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  AttendanceRecord,
  DEFAULT_EVALUATION_CONFIG,
  GradeEntry,
  School,
  SchoolClass,
  Student,
  formatDateBR,
} from '../types/pear';

function hexToRgb(hex?: string): [number, number, number] {
  const clean = (hex || '#0B1F3A').replace('#', '');
  if (clean.length !== 6) return [11, 31, 58];
  const n = parseInt(clean, 16);
  if (Number.isNaN(n)) return [11, 31, 58];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function drawSchoolHeader(pdf: jsPDF, school: School, title: string, subtitle: string, pageWidth: number): [number, number, number] {
  const [r, g, b] = hexToRgb(school.primaryColor);
  pdf.setFillColor(r, g, b);
  pdf.rect(0, 0, pageWidth, 26, 'F');

  let textX = 12;
  if (school.logoUrl && school.logoUrl.startsWith('data:image/')) {
    try {
      const fmt = school.logoUrl.includes('image/png')
        ? 'PNG'
        : school.logoUrl.includes('image/webp')
        ? 'WEBP'
        : 'JPEG';
      pdf.setFillColor(255, 255, 255);
      pdf.roundedRect(12, 4, 18, 18, 2, 2, 'F');
      pdf.addImage(school.logoUrl, fmt, 13.2, 5.2, 15.6, 15.6);
      textX = 34;
    } catch {
      textX = 12;
    }
  }

  pdf.setTextColor(255, 255, 255);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(13);
  pdf.text(school.name.slice(0, 62), textX, 11);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  const instInfo = [
    school.cnpj ? `CNPJ: ${school.cnpj}` : '',
    school.city ? `${school.city}${school.state ? `/${school.state}` : ''}` : '',
    `Ano Letivo ${school.academicYear || new Date().getFullYear()}`,
  ]
    .filter(Boolean)
    .join(' · ');
  pdf.text(instInfo, textX, 16.5);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.text(`${title} — ${subtitle}`, textX, 22);

  return [r, g, b];
}

function addPageFooters(pdf: jsPDF, school: School, label: string, pageWidth: number, pageHeight: number) {
  const pages = pdf.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    pdf.setPage(p);
    pdf.setFontSize(7.5);
    pdf.setTextColor(148, 163, 184);
    pdf.text(
      `${school.name} · ${label} · Emitido em ${new Date().toLocaleDateString('pt-BR')} · Página ${p} de ${pages}`,
      pageWidth / 2,
      pageHeight - 7,
      { align: 'center' }
    );
  }
}

export interface ClassDiaryPdfInput {
  school: School;
  schoolClass?: SchoolClass;
  classNameLabel: string;
  subjectName: string; // 'Todas' or specific
  periodLabel: string;
  monthFilter?: string; // 'Todos' or YYYY-MM
  students: Student[];
  attendance: AttendanceRecord[];
}

export function exportClassDiaryPDF({
  school,
  schoolClass,
  classNameLabel,
  subjectName,
  periodLabel,
  monthFilter,
  students,
  attendance,
}: ClassDiaryPdfInput): void {
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageW = 297;
  const pageH = 210;

  const [r, g, b] = drawSchoolHeader(
    pdf,
    school,
    'DIÁRIO DE CLASSE',
    `${classNameLabel} · ${subjectName === 'Todas' ? 'Todas as disciplinas' : subjectName}`,
    pageW
  );

  // Meta box
  pdf.setFillColor(248, 250, 252);
  pdf.setDrawColor(226, 232, 240);
  pdf.roundedRect(12, 31, pageW - 24, 12, 1.5, 1.5, 'FD');
  pdf.setTextColor(51, 65, 85);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.2);
  const teacherLabel = schoolClass?.mainTeacherName || '—';
  const shiftLabel = schoolClass?.shift || '—';
  const monthLabel = monthFilter && monthFilter !== 'Todos' ? `Mês ${monthFilter}` : 'Todos os registros';
  pdf.text(
    `Turma: ${classNameLabel}   |   Turno: ${shiftLabel}   |   Professor(a) Regente: ${teacherLabel}   |   Período: ${periodLabel} (${monthLabel})`,
    16,
    38.3
  );

  const classStudents = students
    .filter((s) => !schoolClass || s.classId === schoolClass.id || s.className === schoolClass.name)
    .sort((a, b) => a.fullName.localeCompare(b.fullName));

  const scopedAtt = attendance.filter((a) => {
    const matchClass = !schoolClass || a.classId === schoolClass.id || a.className === schoolClass.name;
    const matchSubj = !subjectName || subjectName === 'Todas' || a.subjectName === subjectName;
    const matchMonth = !monthFilter || monthFilter === 'Todos' || (a.date || '').startsWith(monthFilter);
    return matchClass && matchSubj && matchMonth;
  });

  const uniqueDates = Array.from(new Set(scopedAtt.map((a) => a.date).filter(Boolean))).sort();
  const displayDates = uniqueDates.slice(-18); // show up to last 18 class dates neatly

  const dateHeaders = displayDates.map((d) => {
    const parts = d.split('-');
    return parts.length === 3 ? `${parts[2]}/${parts[1]}` : d.slice(0, 5);
  });

  const head = [['Nº', 'Matrícula', 'Estudante', ...dateHeaders, 'P', 'F', 'J', '% Freq.']];
  const body =
    classStudents.length > 0
      ? classStudents.map((st, idx) => {
          const stAtt = scopedAtt.filter((a) => a.studentId === st.id);
          const pCount = stAtt.filter((a) => a.status === 'P').length;
          const fCount = stAtt.filter((a) => a.status === 'F').length;
          const jCount = stAtt.filter((a) => a.status === 'J').length;
          const total = stAtt.length;
          const pct = total > 0 ? (((pCount + jCount) / total) * 100).toFixed(0) : '100';

          const dateMarks = displayDates.map((d) => {
            const rec = stAtt.find((a) => a.date === d);
            return rec ? rec.status : '·';
          });
          return [
            String(idx + 1),
            st.enrollmentNumber,
            st.fullName,
            ...dateMarks,
            String(pCount),
            String(fCount),
            String(jCount),
            `${pct}%`,
          ];
        })
      : [['—', '—', 'Nenhum estudante encontrado nesta turma.', ...displayDates.map(() => ''), '0', '0', '0', '—']];

  autoTable(pdf, {
    startY: 47,
    head,
    body,
    headStyles: { fillColor: [r, g, b], fontSize: 7, halign: 'center' },
    bodyStyles: { fontSize: 7, halign: 'center' },
    columnStyles: {
      2: { halign: 'left', cellWidth: 58 },
    },
    margin: { left: 12, right: 12 },
  });

  // Contents taught log
  const contentMap = new Map<string, { date: string; subject: string; content: string; teacher: string }>();
  scopedAtt.forEach((a) => {
    if (a.contentTaught && a.contentTaught.trim()) {
      const key = `${a.date}|${a.subjectName}`;
      if (!contentMap.has(key)) {
        contentMap.set(key, {
          date: a.date,
          subject: a.subjectName,
          content: a.contentTaught.trim(),
          teacher: a.teacherName || '',
        });
      }
    }
  });
  const contents = Array.from(contentMap.values()).sort((a, b) => a.date.localeCompare(b.date));

  const afterFreq = (pdf as jsPDF & { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 110;
  let y = afterFreq + 9;
  if (y > 165) {
    pdf.addPage();
    y = 18;
  }

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10);
  pdf.setTextColor(r, g, b);
  pdf.text('Registro de Conteúdos Ministrados', 12, y);

  autoTable(pdf, {
    startY: y + 3,
    head: [['Data', 'Disciplina', 'Conteúdo / Objeto de Conhecimento', 'Docente']],
    body:
      contents.length > 0
        ? contents.map((c) => [formatDateBR(c.date), c.subject, c.content, c.teacher || '—'])
        : [['—', '—', 'Nenhum conteúdo ministrado foi preenchido nas chamadas deste período.', '—']],
    headStyles: { fillColor: [r, g, b], fontSize: 7.5 },
    bodyStyles: { fontSize: 7.5 },
    margin: { left: 12, right: 12 },
  });

  // Signature block
  const afterContent = (pdf as jsPDF & { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 150;
  let sy = afterContent + 18;
  if (sy > 186) {
    pdf.addPage();
    sy = 40;
  }
  pdf.setDrawColor(100, 116, 139);
  pdf.line(30, sy, 120, sy);
  pdf.line(175, sy, 265, sy);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.setTextColor(71, 85, 105);
  pdf.text('Assinatura do(a) Professor(a)', 75, sy + 4.5, { align: 'center' });
  pdf.text('Coordenação Pedagógica / Secretaria', 220, sy + 4.5, { align: 'center' });

  addPageFooters(pdf, school, 'Diário de Classe', pageW, pageH);

  const safeClass = classNameLabel.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 25);
  pdf.save(`Diario_de_Classe_${safeClass}_${new Date().toISOString().slice(0, 10)}.pdf`);
}

export interface CouncilMinutesPdfInput {
  school: School;
  schoolClass?: SchoolClass;
  classNameLabel: string;
  periodLabel: string; // e.g., '1º Bimestre' or 'Fechamento Anual'
  meetingDate: string;
  deliberations: string;
  students: Student[];
  grades: GradeEntry[];
  attendance: AttendanceRecord[];
}

export function exportCouncilMinutesPDF({
  school,
  schoolClass,
  classNameLabel,
  periodLabel,
  meetingDate,
  deliberations,
  students,
  grades,
  attendance,
}: CouncilMinutesPdfInput): void {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = 210;
  const pageH = 297;
  const evalCfg = school.evaluationConfig || DEFAULT_EVALUATION_CONFIG;
  const minGrade = school.minPassingGrade ?? 6.0;
  const minAtt = school.minAttendancePct ?? 75;
  const annualPassing = evalCfg.annualPassingPoints || minGrade * evalCfg.periodCount;

  const [r, g, b] = drawSchoolHeader(
    pdf,
    school,
    'ATA DO CONSELHO DE CLASSE',
    `${classNameLabel} · ${periodLabel}`,
    pageW
  );

  // Formal opening text
  pdf.setTextColor(30, 41, 59);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  const compSummary = evalCfg.components.map((c) => `${c.name} (${c.maxPoints} pts)`).join(', ');
  const openingText = `Aos ${formatDateBR(meetingDate)}, reuniram-se a Direção, a Coordenação Pedagógica, a Secretaria Escolar e o Corpo Docente de ${school.name}, para deliberar sobre o rendimento acadêmico e a frequência dos estudantes da turma ${classNameLabel} (${schoolClass?.shift || 'Turno regular'}) referente a ${periodLabel}, Ano Letivo ${school.academicYear || new Date().getFullYear()}. Critérios institucionais aplicados: pontuação máxima por período de ${evalCfg.periodMaxPoints} pts (${compSummary}), média mínima de aprovação ${minGrade.toFixed(1)}, total anual mínimo de ${annualPassing.toFixed(1)} pts e frequência mínima obrigatória de ${minAtt}%.`;

  const lines = pdf.splitTextToSize(openingText, 184);
  pdf.text(lines, 13, 34);
  let y = 34 + lines.length * 4.5 + 5;

  const classStudents = students
    .filter((s) => !schoolClass || s.classId === schoolClass.id || s.className === schoolClass.name)
    .sort((a, b) => a.fullName.localeCompare(b.fullName));

  const isAnnual = periodLabel === 'Fechamento Anual' || periodLabel === 'Todos os períodos';

  const rows = classStudents.map((st, idx) => {
    const sg = grades.filter((gr) => {
      if (gr.studentId !== st.id || gr.score === null || typeof gr.score !== 'number') return false;
      if (!isAnnual) return gr.period === periodLabel;
      return true;
    });

    // Average per subject, then overall average & accumulated annual points
    const subjMap: Record<string, number[]> = {};
    sg.forEach((gr) => {
      const k = gr.subjectName || 'Disciplina';
      if (!subjMap[k]) subjMap[k] = [];
      subjMap[k].push(gr.score ?? 0);
    });
    const subjAvgs = Object.values(subjMap).map((arr) => arr.reduce((a, c) => a + c, 0) / arr.length);
    const overallAvg = subjAvgs.length > 0 ? subjAvgs.reduce((a, c) => a + c, 0) / subjAvgs.length : null;
    const totalPts = sg.reduce((a, c) => a + (c.score ?? 0), 0);

    // Average component scores across entries if present
    const qualScores: number[] = [];
    const trabScores: number[] = [];
    const provaScores: number[] = [];
    sg.forEach((gr) => {
      if (gr.componentScores) {
        evalCfg.components.forEach((c) => {
          const val = gr.componentScores?.[c.id];
          if (typeof val === 'number') {
            if (c.category === 'Qualitativo' || c.category === 'Participação') qualScores.push(val);
            else if (c.category === 'Trabalho' || c.category === 'Atividade') trabScores.push(val);
            else if (c.category === 'Prova') provaScores.push(val);
          }
        });
      }
    });

    const avgOpt = (arr: number[]) => (arr.length > 0 ? (arr.reduce((a, c) => a + c, 0) / arr.length).toFixed(1) : '—');

    const sa = attendance.filter((a) => a.studentId === st.id);
    const abs = sa.filter((a) => a.status === 'F').length;
    const attPct = sa.length > 0 ? ((sa.length - abs) / sa.length) * 100 : 100;

    let situation = 'Sem notas';
    if (overallAvg !== null) {
      if (sa.length > 0 && attPct < minAtt) {
        situation = 'Reprov. Faltas';
      } else if (isAnnual) {
        situation = overallAvg >= minGrade ? 'Aprovado' : evalCfg.recoveryEnabled ? 'Recuperação' : 'Retido';
      } else {
        situation = overallAvg >= minGrade ? 'Regular' : 'Abaixo Média';
      }
    }

    return [
      String(idx + 1),
      st.fullName,
      avgOpt(qualScores),
      avgOpt(trabScores),
      avgOpt(provaScores),
      overallAvg !== null ? overallAvg.toFixed(1) : '—',
      isAnnual ? totalPts.toFixed(1) : '—',
      `${attPct.toFixed(0)}%`,
      String(abs),
      situation,
    ];
  });

  autoTable(pdf, {
    startY: y,
    head: [['Nº', 'Estudante', 'Qualit.', 'Trab.', 'Prova', 'Média', 'Pts Acum.', 'Freq.', 'Faltas', 'Situação']],
    body: rows.length > 0 ? rows : [['—', 'Nenhum estudante encontrado.', '—', '—', '—', '—', '—', '—', '0', '—']],
    headStyles: { fillColor: [r, g, b], fontSize: 7.3, halign: 'center' },
    bodyStyles: { fontSize: 7.2, halign: 'center' },
    columnStyles: {
      1: { halign: 'left', cellWidth: 52 },
    },
    margin: { left: 13, right: 13 },
  });

  const afterTable = (pdf as jsPDF & { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || y + 30;
  let dy = afterTable + 10;
  if (dy > 225) {
    pdf.addPage();
    dy = 22;
  }

  // Summary counts
  const regularCount = rows.filter((row) => row[9] === 'Aprovado' || row[9] === 'Regular').length;
  const alertCount = rows.filter((row) => ['Recuperação', 'Abaixo Média', 'Retido', 'Reprov. Faltas'].includes(row[9])).length;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9);
  pdf.setTextColor(r, g, b);
  pdf.text(`Síntese: ${rows.length} estudante(s) analisado(s) · ${regularCount} regular(es)/aprovado(s) · ${alertCount} em atenção/recuperação/retenção.`, 13, dy);

  dy += 8;
  pdf.setTextColor(30, 41, 59);
  pdf.text('Deliberações e Encaminhamentos do Conselho', 13, dy);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  const delibText =
    deliberations.trim() ||
    'Os casos de estudantes com desempenho abaixo da média ou com frequência próxima ao limite legal serão acompanhados pela Coordenação Pedagógica, com plano de recuperação paralela e comunicação formal aos responsáveis.';
  const delibLines = pdf.splitTextToSize(delibText, 184);
  pdf.setDrawColor(226, 232, 240);
  pdf.setFillColor(248, 250, 252);
  const boxH = Math.max(18, delibLines.length * 4.5 + 8);
  pdf.roundedRect(13, dy + 2.5, 184, boxH, 1.5, 1.5, 'FD');
  pdf.text(delibLines, 16, dy + 8);

  // Signatures
  let sy = dy + boxH + 22;
  if (sy > 268) {
    pdf.addPage();
    sy = 40;
  }
  pdf.setDrawColor(100, 116, 139);
  pdf.line(18, sy, 92, sy);
  pdf.line(118, sy, 192, sy);
  pdf.setFontSize(7.8);
  pdf.setTextColor(71, 85, 105);
  pdf.text(school.directorName || 'Direção Geral', 55, sy + 4.5, { align: 'center' });
  pdf.text('Coordenação Pedagógica', 155, sy + 4.5, { align: 'center' });

  sy += 20;
  if (sy > 280) {
    pdf.addPage();
    sy = 35;
  }
  pdf.line(18, sy, 92, sy);
  pdf.line(118, sy, 192, sy);
  pdf.text('Secretaria Escolar', 55, sy + 4.5, { align: 'center' });
  pdf.text('Representante do Corpo Docente', 155, sy + 4.5, { align: 'center' });

  addPageFooters(pdf, school, 'Ata do Conselho de Classe', pageW, pageH);

  const safeClass = classNameLabel.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 25);
  pdf.save(`Ata_Conselho_${safeClass}_${new Date().toISOString().slice(0, 10)}.pdf`);
}
