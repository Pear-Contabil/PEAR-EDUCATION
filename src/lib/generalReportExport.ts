import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import {
  AttendanceRecord,
  GradeEntry,
  School,
  SchoolInvoice,
  Student,
  formatBRL,
  formatDateBR,
} from '../types/pear';

export interface GeneralReportInput {
  school: School;
  students: Student[];
  grades: GradeEntry[];
  attendance: AttendanceRecord[];
  invoices: SchoolInvoice[];
  filterLabel?: string;
}

export interface GeneralReportSummary {
  activeStudents: number;
  totalStudents: number;
  avgGrade: number;
  attendancePct: number;
  totalAbsences: number;
  revenuePaid: number;
  revenuePending: number;
  revenueOverdue: number;
  expensesPaid: number;
  netBalance: number;
  bySubject: Array<{
    subject: string;
    count: number;
    avg: number;
    aboveMin: number;
    belowMin: number;
  }>;
  byStudent: Array<{
    enrollment: string;
    name: string;
    className: string;
    avg: number | null;
    attPct: number;
    absences: number;
    status: string;
  }>;
}

function hexToRgb(hex?: string): [number, number, number] {
  const clean = (hex || '#0B1F3A').replace('#', '');
  if (clean.length !== 6) return [11, 31, 58];
  const n = parseInt(clean, 16);
  if (Number.isNaN(n)) return [11, 31, 58];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function computeGeneralReportSummary({
  school,
  students,
  grades,
  attendance,
  invoices,
}: GeneralReportInput): GeneralReportSummary {
  const minGrade = school.minPassingGrade ?? 6.0;
  const minAtt = school.minAttendancePct ?? 75;
  const activeStudents = students.filter((s) => s.status === 'Ativo').length;

  const scoredGrades = grades.filter((g) => typeof g.score === 'number' && g.score !== null);
  const avgGrade =
    scoredGrades.length > 0
      ? scoredGrades.reduce((a, b) => a + (b.score ?? 0), 0) / scoredGrades.length
      : 0;

  const presentOrJustified = attendance.filter((a) => a.status === 'P' || a.status === 'J').length;
  const attendancePct = attendance.length > 0 ? (presentOrJustified / attendance.length) * 100 : 100;
  const totalAbsences = attendance.filter((a) => a.status === 'F').length;

  // Finance
  const revenuePaid = invoices
    .filter((i) => i.type === 'Receita' && i.status === 'Pago')
    .reduce((a, b) => a + (b.netAmount || 0), 0);
  const revenuePending = invoices
    .filter((i) => i.type === 'Receita' && i.status === 'Pendente')
    .reduce((a, b) => a + (b.netAmount || 0), 0);
  const revenueOverdue = invoices
    .filter((i) => i.type === 'Receita' && i.status === 'Vencido')
    .reduce((a, b) => a + (b.netAmount || 0), 0);
  const expensesPaid = invoices
    .filter((i) => i.type === 'Despesa' && i.status === 'Pago')
    .reduce((a, b) => a + (b.netAmount || 0), 0);
  const netBalance = revenuePaid - expensesPaid;

  // By Subject
  const subjMap: Record<string, { sum: number; count: number; above: number; below: number }> = {};
  scoredGrades.forEach((g) => {
    const k = g.subjectName || 'Sem disciplina';
    if (!subjMap[k]) subjMap[k] = { sum: 0, count: 0, above: 0, below: 0 };
    const s = g.score ?? 0;
    subjMap[k].sum += s;
    subjMap[k].count += 1;
    if (s >= minGrade) subjMap[k].above += 1;
    else subjMap[k].below += 1;
  });
  const bySubject = Object.entries(subjMap)
    .map(([subject, v]) => ({
      subject,
      count: v.count,
      avg: Number((v.sum / v.count).toFixed(2)),
      aboveMin: v.above,
      belowMin: v.below,
    }))
    .sort((a, b) => a.subject.localeCompare(b.subject));

  // By Student
  const byStudent = students.map((st) => {
    const sg = scoredGrades.filter((g) => g.studentId === st.id);
    const avg = sg.length > 0 ? sg.reduce((a, b) => a + (b.score ?? 0), 0) / sg.length : null;
    const sa = attendance.filter((a) => a.studentId === st.id);
    const abs = sa.filter((a) => a.status === 'F').length;
    const attPct = sa.length > 0 ? ((sa.length - abs) / sa.length) * 100 : 100;
    let status = 'Sem notas';
    if (avg !== null) {
      if (avg >= minGrade && attPct >= minAtt) status = 'Regular / Aprovado';
      else if (attPct < minAtt) status = 'Alerta Frequência';
      else status = 'Abaixo da Média';
    }
    return {
      enrollment: st.enrollmentNumber,
      name: st.fullName,
      className: st.className || '—',
      avg: avg !== null ? Number(avg.toFixed(1)) : null,
      attPct: Number(attPct.toFixed(1)),
      absences: abs,
      status,
    };
  });

  return {
    activeStudents,
    totalStudents: students.length,
    avgGrade: Number(avgGrade.toFixed(2)),
    attendancePct: Number(attendancePct.toFixed(1)),
    totalAbsences,
    revenuePaid,
    revenuePending,
    revenueOverdue,
    expensesPaid,
    netBalance,
    bySubject,
    byStudent,
  };
}

export function exportGeneralReportPDF(input: GeneralReportInput): void {
  const { school, invoices } = input;
  const summary = computeGeneralReportSummary(input);
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  const [r, g, b] = hexToRgb(school.primaryColor);
  const today = new Date().toLocaleDateString('pt-BR');
  const minGrade = school.minPassingGrade ?? 6.0;
  const minAtt = school.minAttendancePct ?? 75;

  // School-branded header (NEVER PEAR BRASIL logo)
  pdf.setFillColor(r, g, b);
  pdf.rect(0, 0, 210, 30, 'F');

  let textX = 14;
  if (school.logoUrl && school.logoUrl.startsWith('data:image/')) {
    try {
      const fmt = school.logoUrl.includes('image/png')
        ? 'PNG'
        : school.logoUrl.includes('image/webp')
        ? 'WEBP'
        : 'JPEG';
      pdf.setFillColor(255, 255, 255);
      pdf.roundedRect(14, 5, 20, 20, 2, 2, 'F');
      pdf.addImage(school.logoUrl, fmt, 15.5, 6.5, 17, 17);
      textX = 39;
    } catch {
      textX = 14;
    }
  }

  pdf.setTextColor(255, 255, 255);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(14);
  pdf.text(school.name.slice(0, 48), textX, 13);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  const subLine = [
    school.cnpj ? `CNPJ: ${school.cnpj}` : '',
    school.city ? `${school.city}${school.state ? `/${school.state}` : ''}` : '',
    `Ano Letivo ${school.academicYear || new Date().getFullYear()}`,
  ]
    .filter(Boolean)
    .join(' · ');
  pdf.text(subLine || `Ano Letivo ${school.academicYear || new Date().getFullYear()}`, textX, 19);
  pdf.setFontSize(8);
  pdf.text(
    `Relatório Geral Acadêmico e Financeiro · Emitido em ${today}${input.filterLabel ? ` · ${input.filterLabel}` : ''}`,
    textX,
    24.5
  );

  // KPI strip
  const kpis = [
    { label: 'Alunos Ativos', value: `${summary.activeStudents} / ${summary.totalStudents}` },
    { label: 'Média Geral', value: `${summary.avgGrade.toFixed(2)} (mín. ${minGrade.toFixed(1)})` },
    { label: 'Frequência Média', value: `${summary.attendancePct.toFixed(1)}% (mín. ${minAtt}%)` },
    { label: 'Resultado Líquido', value: formatBRL(summary.netBalance) },
  ];
  const cardW = 43.5;
  kpis.forEach((k, idx) => {
    const x = 14 + idx * (cardW + 2.5);
    pdf.setFillColor(248, 250, 252);
    pdf.setDrawColor(226, 232, 240);
    pdf.roundedRect(x, 36, cardW, 18, 2, 2, 'FD');
    pdf.setTextColor(100, 116, 139);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.text(k.label, x + 3, 42);
    pdf.setTextColor(15, 23, 42);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.text(k.value, x + 3, 49.5);
  });

  // Section 1: Academic Performance by Subject
  let y = 63;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11);
  pdf.setTextColor(r, g, b);
  pdf.text('1. Desempenho Acadêmico por Disciplina', 14, y);
  autoTable(pdf, {
    startY: y + 3,
    head: [['Disciplina', 'Avaliações', 'Média', 'Na Média (>=)', 'Abaixo']],
    body:
      summary.bySubject.length > 0
        ? summary.bySubject.map((s) => [
            s.subject,
            String(s.count),
            s.avg.toFixed(2),
            String(s.aboveMin),
            String(s.belowMin),
          ])
        : [['Nenhuma avaliação registrada ainda.', '0', '—', '0', '0']],
    headStyles: { fillColor: [r, g, b], fontSize: 8.5 },
    bodyStyles: { fontSize: 8 },
    margin: { left: 14, right: 14 },
  });

  // Section 2: Performance by Student
  const afterSubj = (pdf as jsPDF & { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 100;
  y = afterSubj + 10;
  if (y > 240) {
    pdf.addPage();
    y = 18;
  }
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11);
  pdf.setTextColor(r, g, b);
  pdf.text('2. Desempenho Geral por Estudante', 14, y);
  autoTable(pdf, {
    startY: y + 3,
    head: [['Matrícula', 'Estudante', 'Turma', 'Média', 'Freq. (%)', 'Faltas', 'Situação']],
    body:
      summary.byStudent.length > 0
        ? summary.byStudent.slice(0, 120).map((st) => [
            st.enrollment,
            st.name,
            st.className,
            st.avg !== null ? st.avg.toFixed(1) : '—',
            `${st.attPct.toFixed(1)}%`,
            String(st.absences),
            st.status,
          ])
        : [['—', 'Nenhum estudante matriculado.', '—', '—', '—', '0', '—']],
    headStyles: { fillColor: [r, g, b], fontSize: 8 },
    bodyStyles: { fontSize: 7.5 },
    margin: { left: 14, right: 14 },
  });

  // Section 3: Financial Summary
  const afterStud = (pdf as jsPDF & { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 140;
  y = afterStud + 10;
  if (y > 235) {
    pdf.addPage();
    y = 18;
  }
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11);
  pdf.setTextColor(r, g, b);
  pdf.text('3. Resumo Financeiro Consolidado', 14, y);
  autoTable(pdf, {
    startY: y + 3,
    head: [['Indicador Financeiro', 'Valor']],
    body: [
      ['Receitas Recebidas (Pago)', formatBRL(summary.revenuePaid)],
      ['Receitas Pendentes', formatBRL(summary.revenuePending)],
      ['Receitas Vencidas / Inadimplência', formatBRL(summary.revenueOverdue)],
      ['Despesas Pagas', formatBRL(summary.expensesPaid)],
      ['Resultado Líquido (Recebido - Despesas)', formatBRL(summary.netBalance)],
    ],
    headStyles: { fillColor: [r, g, b], fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5 },
    margin: { left: 14, right: 14 },
  });

  if (invoices.length > 0) {
    const afterFin = (pdf as jsPDF & { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 180;
    y = afterFin + 8;
    if (y > 240) {
      pdf.addPage();
      y = 18;
    }
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.setTextColor(51, 65, 85);
    pdf.text('Detalhamento de Lançamentos Financeiros', 14, y);
    autoTable(pdf, {
      startY: y + 3,
      head: [['Vencimento', 'Tipo', 'Descrição', 'Aluno / Origem', 'Valor Líquido', 'Status']],
      body: invoices.slice(0, 120).map((i) => [
        formatDateBR(i.dueDate),
        i.type,
        i.description,
        i.studentName || i.category || '—',
        formatBRL(i.netAmount || 0),
        i.status,
      ]),
      headStyles: { fillColor: [r, g, b], fontSize: 7.5 },
      bodyStyles: { fontSize: 7.2 },
      margin: { left: 14, right: 14 },
    });
  }

  // Footer with page numbers
  const pages = pdf.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    pdf.setPage(p);
    pdf.setFontSize(7.5);
    pdf.setTextColor(148, 163, 184);
    pdf.text(
      `${school.name} · Relatório Geral Acadêmico e Financeiro · Página ${p} de ${pages}`,
      105,
      290,
      { align: 'center' }
    );
  }

  const safeName = school.name.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 35);
  pdf.save(`Relatorio_Geral_${safeName}_${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function exportGeneralReportExcel(input: GeneralReportInput): void {
  const { school, invoices } = input;
  const summary = computeGeneralReportSummary(input);
  const wb = XLSX.utils.book_new();

  const summaryRows = [
    { Indicador: 'Instituição', Valor: school.name },
    { Indicador: 'CNPJ', Valor: school.cnpj || '—' },
    { Indicador: 'Ano Letivo', Valor: school.academicYear || String(new Date().getFullYear()) },
    { Indicador: 'Filtro Aplicado', Valor: input.filterLabel || 'Geral (sem filtro)' },
    { Indicador: 'Data de Emissão', Valor: new Date().toLocaleDateString('pt-BR') },
    { Indicador: 'Alunos Ativos', Valor: summary.activeStudents },
    { Indicador: 'Total de Alunos', Valor: summary.totalStudents },
    { Indicador: 'Média Geral Acadêmica', Valor: summary.avgGrade },
    { Indicador: 'Frequência Média (%)', Valor: summary.attendancePct },
    { Indicador: 'Total de Faltas Registradas', Valor: summary.totalAbsences },
    { Indicador: 'Receita Recebida (R$)', Valor: summary.revenuePaid },
    { Indicador: 'Receita Pendente (R$)', Valor: summary.revenuePending },
    { Indicador: 'Receita Vencida (R$)', Valor: summary.revenueOverdue },
    { Indicador: 'Despesas Pagas (R$)', Valor: summary.expensesPaid },
    { Indicador: 'Resultado Líquido (R$)', Valor: summary.netBalance },
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'Resumo Geral');

  const subjRows =
    summary.bySubject.length > 0
      ? summary.bySubject.map((s) => ({
          Disciplina: s.subject,
          Avaliacoes: s.count,
          Media: s.avg,
          'Na Media': s.aboveMin,
          'Abaixo da Media': s.belowMin,
        }))
      : [{ Disciplina: 'Sem avaliações', Avaliacoes: 0, Media: 0, 'Na Media': 0, 'Abaixo da Media': 0 }];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(subjRows), 'Por Disciplina');

  const studentRows =
    summary.byStudent.length > 0
      ? summary.byStudent.map((st) => ({
          Matricula: st.enrollment,
          Estudante: st.name,
          Turma: st.className,
          Media: st.avg ?? '—',
          'Frequencia (%)': st.attPct,
          Faltas: st.absences,
          Situacao: st.status,
        }))
      : [{ Matricula: '—', Estudante: 'Sem alunos', Turma: '—', Media: '—', 'Frequencia (%)': 0, Faltas: 0, Situacao: '—' }];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(studentRows), 'Desempenho Alunos');

  const finRows =
    invoices.length > 0
      ? invoices.map((i) => ({
          Vencimento: formatDateBR(i.dueDate),
          Tipo: i.type,
          Categoria: i.category || '',
          Descricao: i.description,
          Estudante: i.studentName || '',
          'Valor Liquido (R$)': i.netAmount || 0,
          Status: i.status,
        }))
      : [{ Vencimento: '—', Tipo: '—', Categoria: '—', Descricao: 'Sem lançamentos', Estudante: '', 'Valor Liquido (R$)': 0, Status: '—' }];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(finRows), 'Financeiro');

  const safeName = school.name.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 35);
  XLSX.writeFile(wb, `Relatorio_Geral_${safeName}_${new Date().toISOString().slice(0, 10)}.xlsx`);
}
