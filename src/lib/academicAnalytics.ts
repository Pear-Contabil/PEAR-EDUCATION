import {
  AttendanceRecord,
  GradeEntry,
  Guardian,
  School,
  SchoolInvoice,
  Student,
  formatBRL,
  formatDateBR,
} from '../types/pear';

export type RiskLevel = 'Crítico' | 'Notas' | 'Frequência';

export interface StudentRiskAlert {
  studentId: string;
  enrollment: string;
  studentName: string;
  className: string;
  avgGrade: number | null;
  minPassingGrade: number;
  attendancePct: number;
  minAttendancePct: number;
  totalClasses: number;
  absences: number;
  lowSubjects: string[];
  level: RiskLevel;
  reason: string;
}

/**
 * Identifies active students below passing grade, near/below attendance limit, or both.
 */
export function computeRiskAlerts(
  school: School,
  students: Student[],
  grades: GradeEntry[],
  attendance: AttendanceRecord[],
  options?: { className?: string; period?: string }
): StudentRiskAlert[] {
  const minGrade = school.minPassingGrade ?? 6.0;
  const minAtt = school.minAttendancePct ?? 75;
  const nearAttMargin = 5; // warns when within 5% of minimum attendance limit

  const filteredStudents = students.filter((s) => {
    if (s.status !== 'Ativo') return false;
    if (options?.className && options.className !== 'Todas') {
      return (s.className || 'Sem turma') === options.className;
    }
    return true;
  });

  const scopedGrades = grades.filter((g) => {
    if (typeof g.score !== 'number' || g.score === null) return false;
    if (options?.period && options.period !== 'Todos') {
      return g.period === options.period;
    }
    return true;
  });

  const alerts: StudentRiskAlert[] = [];

  for (const st of filteredStudents) {
    const sg = scopedGrades.filter((g) => g.studentId === st.id);
    const sa = attendance.filter((a) => a.studentId === st.id);
    const absences = sa.filter((a) => a.status === 'F').length;
    const totalClasses = sa.length;
    const attPct = totalClasses > 0 ? ((totalClasses - absences) / totalClasses) * 100 : 100;

    const avgGrade = sg.length > 0 ? sg.reduce((a, b) => a + (b.score ?? 0), 0) / sg.length : null;

    // Group grades by subject to list weak subjects
    const subjMap: Record<string, { sum: number; count: number }> = {};
    for (const g of sg) {
      const k = g.subjectName || 'Disciplina';
      if (!subjMap[k]) subjMap[k] = { sum: 0, count: 0 };
      subjMap[k].sum += g.score ?? 0;
      subjMap[k].count += 1;
    }
    const lowSubjects = Object.entries(subjMap)
      .filter(([, v]) => v.sum / v.count < minGrade)
      .map(([name]) => name);

    const isLowGrade = avgGrade !== null && avgGrade < minGrade;
    const isBelowAtt = totalClasses > 0 && attPct < minAtt;
    const isNearAtt = totalClasses > 0 && !isBelowAtt && attPct <= minAtt + nearAttMargin;

    if (!isLowGrade && !isBelowAtt && !isNearAtt && lowSubjects.length === 0) {
      continue;
    }

    let level: RiskLevel = 'Frequência';
    const reasons: string[] = [];

    if ((isLowGrade && isBelowAtt) || (avgGrade !== null && avgGrade < minGrade - 1.5) || (totalClasses > 0 && attPct < minAtt - 10)) {
      level = 'Crítico';
    } else if (isLowGrade || lowSubjects.length > 0) {
      level = 'Notas';
    } else {
      level = 'Frequência';
    }

    if (isLowGrade && avgGrade !== null) {
      reasons.push(`Média ${avgGrade.toFixed(1)} (mín. ${minGrade.toFixed(1)})`);
    } else if (lowSubjects.length > 0) {
      reasons.push(`${lowSubjects.length} disciplina(s) abaixo da média`);
    }

    if (isBelowAtt) {
      reasons.push(`Frequência ${attPct.toFixed(1)}% (abaixo de ${minAtt}%)`);
    } else if (isNearAtt) {
      reasons.push(`Frequência ${attPct.toFixed(1)}% (próxima do limite de ${minAtt}%)`);
    }

    alerts.push({
      studentId: st.id,
      enrollment: st.enrollmentNumber,
      studentName: st.fullName,
      className: st.className || '—',
      avgGrade: avgGrade !== null ? Number(avgGrade.toFixed(2)) : null,
      minPassingGrade: minGrade,
      attendancePct: Number(attPct.toFixed(1)),
      minAttendancePct: minAtt,
      totalClasses,
      absences,
      lowSubjects,
      level,
      reason: reasons.join(' · '),
    });
  }

  const weight: Record<RiskLevel, number> = { Crítico: 0, Notas: 1, Frequência: 2 };
  return alerts.sort((a, b) => weight[a.level] - weight[b.level] || (a.avgGrade ?? 10) - (b.avgGrade ?? 10));
}

export function normalizeWhatsAppDigits(raw?: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('55') && digits.length >= 12) return digits;
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  return digits;
}

export function resolveInvoicePhone(
  invoice: SchoolInvoice,
  students: Student[],
  guardians: Guardian[]
): string {
  if (invoice.studentId) {
    const linked = guardians.find(
      (g) => Array.isArray(g.studentIds) && g.studentIds.includes(invoice.studentId as string) && (g.whatsapp || g.phone)
    );
    if (linked) return linked.whatsapp || linked.phone || '';
    const st = students.find((s) => s.id === invoice.studentId);
    if (st?.phone) return st.phone;
  }
  if (invoice.guardianName) {
    const norm = invoice.guardianName.trim().toLowerCase();
    const byName = guardians.find(
      (g) => g.fullName.trim().toLowerCase() === norm && (g.whatsapp || g.phone)
    );
    if (byName) return byName.whatsapp || byName.phone || '';
  }
  return '';
}

export function buildInvoiceReminderMessage(school: School, invoice: SchoolInvoice): string {
  const guardianLabel = invoice.guardianName ? invoice.guardianName.split('(')[0].trim() : 'Responsável';
  const studentLine = invoice.studentName ? ` referente ao(à) estudante ${invoice.studentName}` : '';
  const due = formatDateBR(invoice.dueDate);
  const amount = formatBRL(invoice.netAmount);
  const isOverdue = invoice.status === 'Vencido' || (invoice.dueDate && invoice.dueDate < new Date().toISOString().split('T')[0]);

  if (isOverdue) {
    return `Olá, ${guardianLabel}! Tudo bem?\n\nAqui é da secretaria/financeiro de *${school.name}*.\nIdentificamos uma pendência${studentLine}:\n\n• *${invoice.description}* (Comp. ${invoice.referenceMonth})\n• Valor: *${amount}*\n• Vencimento: *${due}*\n\nCaso já tenha realizado o pagamento, por favor desconsidere ou nos envie o comprovante por aqui para darmos baixa. Qualquer dúvida, estamos à disposição para ajudar!`;
  }

  return `Olá, ${guardianLabel}! Tudo bem?\n\nPassando para um lembrete amigável de *${school.name}*${studentLine}:\n\n• *${invoice.description}* (Comp. ${invoice.referenceMonth})\n• Valor: *${amount}*\n• Vencimento: *${due}*\n\nQualquer dúvida ou necessidade de segunda via, basta responder esta mensagem. Agradecemos a parceria!`;
}

export function buildWhatsAppInvoiceReminderUrl(
  school: School,
  invoice: SchoolInvoice,
  rawPhone: string
): string {
  const digits = normalizeWhatsAppDigits(rawPhone);
  const msg = buildInvoiceReminderMessage(school, invoice);
  return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
}
