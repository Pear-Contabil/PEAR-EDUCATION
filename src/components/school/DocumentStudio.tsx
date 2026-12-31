import React, { useMemo, useState } from 'react';
import {
  Copy,
  Download,
  FileCheck2,
  FileText,
  GraduationCap,
  History,
  Palette,
  Plus,
  Printer,
  Save,
  Trash2,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BNCC_DEFAULT_SUBJECTS, DOCUMENT_TEMPLATES, DocumentContext } from '../../lib/documentTemplates';
import {
  createSchoolRecord,
  deleteSchoolRecord,
  logAudit,
  updateSchool,
} from '../../lib/firestoreApi';
import {
  downloadDocumentPDF,
  downloadReportCardPDF,
  downloadTranscriptPDF,
} from '../../lib/pdfGenerator';
import { SchoolLogoInput } from '../ui/SchoolLogoInput';
import {
  AttendanceRecord,
  DEFAULT_LETTERHEAD,
  GradeEntry,
  Guardian,
  IssuedDocument,
  LetterheadConfig,
  School,
  Student,
  TranscriptRecord,
  TranscriptSchoolHistory,
  TranscriptSubjectRow,
  formatDateBR,
} from '../../types/pear';
import { FieldLabel, SectionHeader, btnPrimary, btnSecondary, inputCls } from '../ui/PearUI';

type StudioTab = 'documents' | 'transcript' | 'reportcard' | 'letterhead' | 'history';

interface DocumentStudioProps {
  school: School;
  students: Student[];
  guardians: Guardian[];
  grades: GradeEntry[];
  attendance: AttendanceRecord[];
  issuedDocs: IssuedDocument[];
  transcripts: TranscriptRecord[];
  userEmail: string;
  onSchoolUpdated: (s: School) => void;
  onRefresh: () => void;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
}

export const DocumentStudio: React.FC<DocumentStudioProps> = ({
  school,
  students,
  guardians,
  grades,
  attendance,
  issuedDocs,
  transcripts,
  userEmail,
  onSchoolUpdated,
  onRefresh,
  onToast,
}) => {
  const [studioTab, setStudioTab] = useState<StudioTab>('documents');
  const [categoryFilter, setCategoryFilter] = useState<'Todos' | 'Secretaria' | 'Pedagógico' | 'Financeiro' | 'Administrativo'>('Todos');
  const [selectedTemplateId, setSelectedTemplateId] = useState(DOCUMENT_TEMPLATES[0].id);
  const [selectedStudentId, setSelectedStudentId] = useState(students[0]?.id || '');
  const [recipientName, setRecipientName] = useState('');
  const [amount, setAmount] = useState('');
  const [referencePeriod, setReferencePeriod] = useState(`Ano Letivo ${school.academicYear || '2026'}`);
  const [customObs, setCustomObs] = useState('');
  const [city, setCity] = useState([school.city, school.state].filter(Boolean).join('/') || 'Teresina/PI');
  const [issueDate, setIssueDate] = useState(new Date().toISOString().split('T')[0]);
  const [editedBody, setEditedBody] = useState('');
  const [saving, setSaving] = useState(false);

  // Transcript Builder State
  const [trStage, setTrStage] = useState<'Ensino Fundamental' | 'Ensino Médio'>('Ensino Fundamental');
  const [trParentage, setTrParentage] = useState('');
  const [trBirthPlace, setTrBirthPlace] = useState('');
  const [trRg, setTrRg] = useState('');
  const [trFinalSituation, setTrFinalSituation] = useState('Aprovado(a) para prosseguimento de estudos');
  const [trLegalNotes, setTrLegalNotes] = useState('Matriz curricular organizada conforme a Lei nº 9.394/1996 (LDB) e diretrizes da BNCC.');
  const [trObs, setTrObs] = useState('');
  const [trRows, setTrRows] = useState<TranscriptSubjectRow[]>(() =>
    BNCC_DEFAULT_SUBJECTS.slice(0, 8).map((s) => ({
      subject: s.name,
      area: s.area === 'Parte Diversificada' ? 'Parte Diversificada' : 'Base Nacional Comum',
      grades: { '6º Ano': '8.0', '7º Ano': '8.2', '8º Ano': '8.5', '9º Ano': '8.7' },
      workload: { '6º Ano': s.workloadHours, '7º Ano': s.workloadHours, '8º Ano': s.workloadHours, '9º Ano': s.workloadHours },
    }))
  );
  const [trPrevSchools, setTrPrevSchools] = useState<TranscriptSchoolHistory[]>([
    {
      year: String(new Date().getFullYear() - 1),
      grade: '9º Ano',
      schoolName: school.name,
      cityState: [school.city, school.state].filter(Boolean).join('/') || '—',
      result: 'Aprovado',
    },
  ]);

  // Letterhead Config State
  const [lhDraft, setLhDraft] = useState<LetterheadConfig>({
    ...DEFAULT_LETTERHEAD,
    ...(school.letterheadConfig || {}),
  });

  const trColumns = useMemo(
    () =>
      trStage === 'Ensino Fundamental'
        ? ['6º Ano', '7º Ano', '8º Ano', '9º Ano']
        : ['1ª Série', '2ª Série', '3ª Série'],
    [trStage]
  );

  const selectedStudent = students.find((s) => s.id === selectedStudentId) || students[0];
  const selectedTemplate = DOCUMENT_TEMPLATES.find((t) => t.id === selectedTemplateId) || DOCUMENT_TEMPLATES[0];
  const matchedGuardian = guardians.find((g) => g.studentIds?.includes(selectedStudent?.id || ''));

  const studentAttendancePct = useMemo(() => {
    if (!selectedStudent) return 100;
    const records = attendance.filter((a) => a.studentId === selectedStudent.id);
    if (records.length === 0) return 96.0;
    const present = records.filter((r) => r.status === 'P' || r.status === 'J').length;
    return (present / records.length) * 100;
  }, [attendance, selectedStudent]);

  const docContext: DocumentContext = useMemo(
    () => ({
      schoolName: school.name,
      schoolCnpj: school.cnpj || '',
      schoolCity: school.city || '',
      schoolState: school.state || '',
      academicYear: school.academicYear || '2026',
      studentName: selectedStudent?.fullName || '',
      studentCpf: selectedStudent?.cpf || '',
      studentBirthDate: formatDateBR(selectedStudent?.birthDate),
      enrollmentNumber: selectedStudent?.enrollmentNumber || '',
      className: selectedStudent?.className || '',
      gradeLevel: selectedStudent?.gradeLevel || '',
      shift: selectedStudent?.shift || '',
      guardianName: matchedGuardian?.fullName || selectedStudent?.guardianSummary || '',
      recipientName,
      amount,
      referencePeriod,
      attendancePct: `${studentAttendancePct.toFixed(1)}%`,
      customObs,
    }),
    [school, selectedStudent, matchedGuardian, recipientName, amount, referencePeriod, studentAttendancePct, customObs]
  );

  const autoBodyText = useMemo(() => selectedTemplate.defaultBody(docContext), [selectedTemplate, docContext]);
  const activeBodyText = editedBody !== '' ? editedBody : autoBodyText;

  const nextDocNumber = (prefix = 'DOC') => {
    const seq = String((school.docCounter || issuedDocs.length + 1)).padStart(4, '0');
    return `${prefix}-${school.academicYear || '2026'}-${seq}`;
  };

  const handleSaveAndDownloadDoc = async (shouldDownload: boolean) => {
    setSaving(true);
    try {
      const docNumber = nextDocNumber('DOC');
      const payload: Omit<IssuedDocument, 'id'> = {
        schoolId: school.id,
        docNumber,
        templateId: selectedTemplate.id,
        templateTitle: selectedTemplate.title,
        category: selectedTemplate.category,
        studentId: selectedStudent?.id || '',
        studentName: selectedStudent?.fullName || '',
        recipientName: recipientName || selectedStudent?.fullName || '',
        bodyText: activeBodyText,
        issueDate,
        city,
        copyNumber: 1,
        issuedByEmail: userEmail,
      };
      const id = await createSchoolRecord(school.id, 'documents', payload as unknown as Record<string, unknown>);
      const nextCounter = (school.docCounter || 1) + 1;
      await updateSchool(school.id, { docCounter: nextCounter });
      onSchoolUpdated({ ...school, docCounter: nextCounter });
      await logAudit({
        schoolId: school.id,
        action: `Emitiu documento ${selectedTemplate.title}`,
        entityType: 'document',
        entityId: id,
        details: `${docNumber} · ${payload.studentName || payload.recipientName}`,
      });
      if (shouldDownload) {
        downloadDocumentPDF(school, { id, ...payload });
      }
      onToast(`Documento ${docNumber} salvo no histórico${shouldDownload ? ' e PDF baixado' : ''}.`);
      onRefresh();
    } catch {
      onToast('Erro ao salvar documento.', 'err');
    } finally {
      setSaving(false);
    }
  };

  const handleReissueCopy = async (docItem: IssuedDocument) => {
    try {
      const copyNum = (docItem.copyNumber || 1) + 1;
      const payload: Omit<IssuedDocument, 'id'> = {
        ...docItem,
        docNumber: `${docItem.docNumber}-2V`,
        copyNumber: copyNum,
        issueDate: new Date().toISOString().split('T')[0],
        issuedByEmail: userEmail,
      };
      const id = await createSchoolRecord(school.id, 'documents', payload as unknown as Record<string, unknown>);
      downloadDocumentPDF(school, { id, ...payload });
      onToast(`${copyNum}ª via gerada em PDF com sucesso.`);
      onRefresh();
    } catch {
      onToast('Erro ao gerar segunda via.', 'err');
    }
  };

  // Transcript calculations
  const transcriptTotalWorkload = useMemo(
    () =>
      trRows.reduce(
        (sum, r) => sum + trColumns.reduce((cSum, col) => cSum + (Number(r.workload[col]) || 0), 0),
        0
      ),
    [trRows, trColumns]
  );

  const handleSaveTranscript = async (shouldDownload: boolean) => {
    if (!selectedStudent) {
      onToast('Selecione um estudante cadastrado para emitir o Histórico Escolar.', 'err');
      return;
    }
    setSaving(true);
    try {
      const docNumber = nextDocNumber('HIST');
      const payload: Omit<TranscriptRecord, 'id'> = {
        schoolId: school.id,
        docNumber,
        studentId: selectedStudent.id,
        studentName: selectedStudent.fullName,
        birthDate: selectedStudent.birthDate || '',
        birthPlace: trBirthPlace || selectedStudent.birthCity || '',
        cpf: selectedStudent.cpf || '',
        rg: trRg || selectedStudent.rg || '',
        parentage: trParentage || selectedStudent.guardianSummary || '',
        stage: trStage,
        issueDate,
        columns: trColumns,
        rows: trRows,
        previousSchools: trPrevSchools,
        totalWorkload: transcriptTotalWorkload,
        finalSituation: trFinalSituation,
        legalNotes: trLegalNotes,
        observations: trObs,
      };
      const id = await createSchoolRecord(school.id, 'transcripts', payload as unknown as Record<string, unknown>);
      await updateSchool(school.id, { docCounter: (school.docCounter || 1) + 1 });
      if (shouldDownload) {
        downloadTranscriptPDF(school, { id, ...payload });
      }
      onToast(`Histórico Escolar ${docNumber} salvo${shouldDownload ? ' e PDF baixado' : ''}.`);
      onRefresh();
    } catch {
      onToast('Erro ao salvar histórico escolar.', 'err');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveLetterhead = async () => {
    setSaving(true);
    try {
      await updateSchool(school.id, { letterheadConfig: lhDraft });
      onSchoolUpdated({ ...school, letterheadConfig: lhDraft });
      onToast('Papel timbrado institucional salvo e aplicado a todos os documentos.');
    } catch {
      onToast('Erro ao salvar papel timbrado.', 'err');
    } finally {
      setSaving(false);
    }
  };

  // Report Card aggregation for selected student
  const studentGrades = useMemo(
    () => grades.filter((g) => g.studentId === selectedStudent?.id),
    [grades, selectedStudent]
  );

  const reportCardRows = useMemo(() => {
    const map = new Map<string, { b1?: number; b2?: number; b3?: number; b4?: number; rec?: number; abs: number; concept?: string }>();
    studentGrades.forEach((g) => {
      const e = map.get(g.subjectName) || { abs: 0 };
      if (g.period === '1º Bimestre' && g.score !== null) e.b1 = g.score;
      if (g.period === '2º Bimestre' && g.score !== null) e.b2 = g.score;
      if (g.period === '3º Bimestre' && g.score !== null) e.b3 = g.score;
      if (g.period === '4º Bimestre' && g.score !== null) e.b4 = g.score;
      if (g.period === 'Recuperação Final' && g.score !== null) e.rec = g.score;
      if (g.concept) e.concept = g.concept;
      e.abs += g.absences || 0;
      map.set(g.subjectName, e);
    });
    const minGrade = school.minPassingGrade ?? 6.0;
    const minAtt = school.minAttendancePct ?? 75;
    return Array.from(map.entries()).map(([subject, val]) => {
      const nums = [val.b1, val.b2, val.b3, val.b4].filter((n): n is number => typeof n === 'number');
      let avg = nums.length > 0 ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
      if (avg !== null && val.rec !== undefined && val.rec > avg) avg = val.rec;
      const situation =
        school.gradingSystem === 'concept'
          ? val.concept || 'Em curso'
          : avg === null
          ? 'Em curso'
          : avg >= minGrade && studentAttendancePct >= minAtt
          ? 'Aprovado'
          : 'Recuperação';
      return { subject, ...val, avg, situation };
    });
  }, [studentGrades, school.minPassingGrade, school.minAttendancePct, school.gradingSystem, studentAttendancePct]);

  const filteredTemplates = DOCUMENT_TEMPLATES.filter(
    (t) => categoryFilter === 'Todos' || t.category === categoryFilter
  );

  // Reusable A4 Letterhead Header JSX (used in live preview)
  const renderPreviewHeader = (title: string, docNumber: string) => {
    const primary = school.primaryColor || '#0B1F3A';
    const isNavy = lhDraft.headerBgStyle === 'navy-bar';
    const isSubtle = lhDraft.headerBgStyle === 'subtle-band';
    return (
      <div
        className={`px-6 pt-5 pb-4 ${isSubtle ? 'bg-slate-50' : ''} ${
          lhDraft.showDecorativeLine
            ? lhDraft.lineStyle === 'double'
              ? 'border-b-4 border-double'
              : lhDraft.lineStyle === 'solid'
              ? 'border-b-2'
              : 'border-b'
            : ''
        }`}
        style={{
          backgroundColor: isNavy ? primary : undefined,
          borderColor: primary,
        }}
      >
        <div className={`flex items-start justify-between gap-4 ${lhDraft.logoPosition === 'center' ? 'flex-col items-center text-center' : ''}`}>
          <div className={`flex items-center gap-3.5 ${lhDraft.logoPosition === 'center' ? 'flex-col' : ''}`}>
            {lhDraft.showLogo && school.logoUrl ? (
              <img
                src={school.logoUrl}
                alt={school.name}
                referrerPolicy="no-referrer"
                className="w-12 h-12 object-contain rounded bg-white p-0.5 shrink-0 border border-slate-200/60"
              />
            ) : null}
            <div>
              <h2 className="text-base font-extrabold tracking-tight uppercase" style={{ color: isNavy ? '#FFFFFF' : primary }}>
                {school.name}
              </h2>
              {lhDraft.showInstitutionalData ? (
                <div className={`text-[10px] leading-snug mt-0.5 ${isNavy ? 'text-slate-200' : 'text-slate-600'}`}>
                  <p>
                    {[school.corporateName, school.cnpj ? `CNPJ: ${school.cnpj}` : ''].filter(Boolean).join(' · ') || 'Identidade institucional configurável'}
                  </p>
                  <p>
                    {[school.address, school.city && `${school.city}/${school.state || ''}`, school.phone && `Tel: ${school.phone}`].filter(Boolean).join(' · ')}
                  </p>
                  <p>{[school.email, school.website].filter(Boolean).join(' · ')}</p>
                </div>
              ) : null}
            </div>
          </div>
          <div className={`text-[10px] font-mono shrink-0 ${lhDraft.logoPosition === 'center' ? 'text-center' : 'text-right'} ${isNavy ? 'text-blue-200' : 'text-slate-500'}`}>
            <p className="font-semibold">REG: {docNumber}</p>
            <p>Emissão: {formatDateBR(issueDate)}</p>
          </div>
        </div>
        <h3
          className="mt-5 text-center text-sm font-bold tracking-wide uppercase"
          style={{ color: isNavy ? '#FFFFFF' : primary }}
        >
          {title}
        </h3>
      </div>
    );
  };

  const renderPreviewFooter = (docNumber: string) => (
    <div className="px-6 pt-6 pb-5 mt-auto">
      <div className="grid grid-cols-2 gap-8 pt-6 relative">
        {lhDraft.showDirectorSignature ? (
          <div className="text-center text-[10px]">
            <div className="border-b border-slate-400 h-7 mb-1.5" />
            <p className="font-bold text-slate-900">{school.directorName || 'Diretor(a) Responsável'}</p>
            <p className="text-slate-500">{lhDraft.directorTitle}</p>
          </div>
        ) : <div />}
        {lhDraft.showSecretarySignature ? (
          <div className="text-center text-[10px]">
            <div className="border-b border-slate-400 h-7 mb-1.5" />
            <p className="font-bold text-slate-900">{lhDraft.secretaryName || 'Secretário(a) Escolar'}</p>
            <p className="text-slate-500">{lhDraft.secretaryTitle}</p>
          </div>
        ) : <div />}
      </div>
      {lhDraft.showStampArea ? (
        <div className="mt-4 flex justify-center">
          <div className="w-40 h-12 border border-dashed border-slate-300 flex items-center justify-center text-[9px] text-slate-400">
            {lhDraft.stampLabel}
          </div>
        </div>
      ) : null}
      {lhDraft.showFooter ? (
        <div className="mt-5 pt-2 border-t border-slate-200 flex items-center justify-between text-[9px] text-slate-500">
          <span>{school.name} · {lhDraft.footerText} · Prot. {docNumber}</span>
          {lhDraft.showPageNumber ? <span>Página 1 de 1</span> : null}
        </div>
      ) : null}
    </div>
  );

  return (
    <div>
      <SectionHeader
        title="Gerador Supremo de Documentos, Histórico e Boletim"
        subtitle="Papel timbrado exclusivo da sua instituição (sem logotipo da PEAR BRASIL). Gere, visualize em A4, imprima e baixe em PDF vetorial."
      />

      {/* Studio Sub-Navigation */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl mb-6 no-print">
        {[
          { id: 'documents', label: '33 Documentos Timbrados', icon: FileText },
          { id: 'transcript', label: 'Histórico Escolar', icon: GraduationCap },
          { id: 'reportcard', label: 'Boletim Escolar', icon: FileCheck2 },
          { id: 'letterhead', label: 'Papel Timbrado', icon: Palette },
          { id: 'history', label: `Emitidos (${issuedDocs.length + transcripts.length})`, icon: History },
        ].map((t) => {
          const Icon = t.icon;
          const active = studioTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setStudioTab(t.id as StudioTab)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* ================= TAB 1: 33 DOCUMENTS ================= */}
      {studioTab === 'documents' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Controls Column */}
          <div className="xl:col-span-5 space-y-5 no-print">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {(['Todos', 'Secretaria', 'Pedagógico', 'Financeiro', 'Administrativo'] as const).map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                      categoryFilter === cat
                        ? 'bg-[#0B1F3A] text-white dark:bg-blue-600'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <FieldLabel label="Selecione o modelo oficial (33 disponíveis)">
                <select
                  className={inputCls}
                  value={selectedTemplateId}
                  onChange={(e) => {
                    setSelectedTemplateId(e.target.value);
                    setEditedBody('');
                  }}
                >
                  {filteredTemplates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {String(t.number).padStart(2, '0')}. {t.title} ({t.category})
                    </option>
                  ))}
                </select>
              </FieldLabel>

              <p className="text-xs text-slate-500">{selectedTemplate.description}</p>

              <FieldLabel label="Preencher automaticamente com estudante">
                <select
                  className={inputCls}
                  value={selectedStudentId}
                  onChange={(e) => {
                    setSelectedStudentId(e.target.value);
                    setEditedBody('');
                  }}
                >
                  <option value="">(Sem vínculo de aluno)</option>
                  {students.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.fullName} — {st.enrollmentNumber}
                    </option>
                  ))}
                </select>
              </FieldLabel>

              <div className="grid grid-cols-2 gap-3">
                <FieldLabel label="Data de emissão">
                  <input type="date" className={inputCls} value={issueDate} onChange={(e) => setIssueDate(e.target.value)} />
                </FieldLabel>
                <FieldLabel label="Localidade">
                  <input className={inputCls} value={city} onChange={(e) => setCity(e.target.value)} />
                </FieldLabel>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <FieldLabel label="Destinatário / Pagador">
                  <input className={inputCls} value={recipientName} onChange={(e) => { setRecipientName(e.target.value); setEditedBody(''); }} placeholder="Opcional" />
                </FieldLabel>
                <FieldLabel label="Valor R$ (recibos)">
                  <input className={inputCls} value={amount} onChange={(e) => { setAmount(e.target.value); setEditedBody(''); }} placeholder="0,00" />
                </FieldLabel>
              </div>

              <FieldLabel label="Referência / Competência / Assunto">
                <input className={inputCls} value={referencePeriod} onChange={(e) => { setReferencePeriod(e.target.value); setEditedBody(''); }} />
              </FieldLabel>

              <FieldLabel label="Texto do documento (editável antes de finalizar)">
                <textarea
                  rows={8}
                  className={`${inputCls} font-serif text-xs leading-relaxed`}
                  value={activeBodyText}
                  onChange={(e) => setEditedBody(e.target.value)}
                />
              </FieldLabel>

              <FieldLabel label="Observações complementares">
                <input
                  className={inputCls}
                  value={customObs}
                  onChange={(e) => { setCustomObs(e.target.value); setEditedBody(''); }}
                  placeholder="Inserir nota específica no corpo..."
                />
              </FieldLabel>

              <div className="flex flex-wrap gap-2 pt-2">
                <button disabled={saving} onClick={() => handleSaveAndDownloadDoc(true)} className={`${btnPrimary} flex-1`}>
                  <Download className="w-4 h-4" />
                  Salvar e Baixar PDF
                </button>
                <button disabled={saving} onClick={() => handleSaveAndDownloadDoc(false)} className={btnSecondary}>
                  <Save className="w-4 h-4" />
                  Salvar
                </button>
                <button type="button" onClick={() => window.print()} className={btnSecondary}>
                  <Printer className="w-4 h-4" />
                  Imprimir
                </button>
              </div>
            </div>
          </div>

          {/* Live A4 Preview */}
          <div className="xl:col-span-7">
            <div className="print-only-area bg-white text-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden flex flex-col min-h-[780px] relative">
              {lhDraft.showWatermark && lhDraft.watermarkText ? (
                <div
                  className="pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden"
                  style={{ opacity: lhDraft.watermarkOpacity }}
                >
                  <span className="text-4xl font-black tracking-widest -rotate-45 text-slate-900">
                    {lhDraft.watermarkText}
                  </span>
                </div>
              ) : null}

              {renderPreviewHeader(selectedTemplate.title, nextDocNumber('DOC'))}

              <div className="px-8 py-8 flex-1 relative z-10">
                <div className="whitespace-pre-line text-sm leading-7 text-slate-800 font-serif text-justify">
                  {activeBodyText}
                </div>
                {lhDraft.showAutoDate ? (
                  <p className="mt-10 text-right text-sm italic text-slate-600 font-serif">
                    {city}, {formatDateBR(issueDate)}.
                  </p>
                ) : null}
              </div>

              {renderPreviewFooter(nextDocNumber('DOC'))}
            </div>
          </div>
        </div>
      ) : null}

      {/* ================= TAB 2: HISTÓRICO ESCOLAR ================= */}
      {studioTab === 'transcript' ? (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5 no-print">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <FieldLabel label="Estudante" required>
                <select className={inputCls} value={selectedStudentId} onChange={(e) => setSelectedStudentId(e.target.value)}>
                  <option value="">Selecione...</option>
                  {students.map((st) => (
                    <option key={st.id} value={st.id}>{st.fullName} ({st.enrollmentNumber})</option>
                  ))}
                </select>
              </FieldLabel>
              <FieldLabel label="Etapa do Histórico">
                <select
                  className={inputCls}
                  value={trStage}
                  onChange={(e) => {
                    const next = e.target.value as 'Ensino Fundamental' | 'Ensino Médio';
                    setTrStage(next);
                  }}
                >
                  <option value="Ensino Fundamental">Ensino Fundamental (6º ao 9º Ano)</option>
                  <option value="Ensino Médio">Ensino Médio (1ª à 3ª Série)</option>
                </select>
              </FieldLabel>
              <FieldLabel label="Data de emissão">
                <input type="date" className={inputCls} value={issueDate} onChange={(e) => setIssueDate(e.target.value)} />
              </FieldLabel>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <FieldLabel label="Filiação / Responsáveis">
                <input className={inputCls} value={trParentage} onChange={(e) => setTrParentage(e.target.value)} placeholder="Nome dos responsáveis legais" />
              </FieldLabel>
              <FieldLabel label="Naturalidade (Cidade/UF)">
                <input className={inputCls} value={trBirthPlace} onChange={(e) => setTrBirthPlace(e.target.value)} placeholder="Ex.: Teresina/PI" />
              </FieldLabel>
              <FieldLabel label="RG">
                <input className={inputCls} value={trRg} onChange={(e) => setTrRg(e.target.value)} placeholder="Opcional" />
              </FieldLabel>
            </div>

            {/* Editable Matrix */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Matriz Curricular Plurianual · Carga Horária Total: <span className="font-mono text-blue-700 dark:text-blue-400">{transcriptTotalWorkload}h</span>
                </h4>
                <button
                  type="button"
                  onClick={() =>
                    setTrRows([
                      ...trRows,
                      {
                        subject: 'Nova Disciplina',
                        area: 'Parte Diversificada',
                        grades: {},
                        workload: Object.fromEntries(trColumns.map((c) => [c, 40])),
                      },
                    ])
                  }
                  className={btnSecondary}
                >
                  <Plus className="w-3.5 h-3.5" />
                  Adicionar componente
                </button>
              </div>
              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="text-left px-3 py-2 font-semibold">Componente Curricular</th>
                      <th className="text-left px-2 py-2 font-semibold">Base</th>
                      {trColumns.map((col) => (
                        <th key={col} className="text-center px-2 py-2 font-semibold" colSpan={2}>{col} (Nota / CH)</th>
                      ))}
                      <th className="px-2 py-2" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {trRows.map((row, idx) => (
                      <tr key={idx}>
                        <td className="px-2 py-1.5 min-w-[160px]">
                          <input
                            className="w-full px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                            value={row.subject}
                            onChange={(e) => {
                              const copy = [...trRows];
                              copy[idx] = { ...copy[idx], subject: e.target.value };
                              setTrRows(copy);
                            }}
                          />
                        </td>
                        <td className="px-1 py-1.5">
                          <select
                            className="px-1.5 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                            value={row.area}
                            onChange={(e) => {
                              const copy = [...trRows];
                              copy[idx] = { ...copy[idx], area: e.target.value as TranscriptSubjectRow['area'] };
                              setTrRows(copy);
                            }}
                          >
                            <option value="Base Nacional Comum">BNC</option>
                            <option value="Parte Diversificada">PD</option>
                          </select>
                        </td>
                        {trColumns.map((col) => (
                          <React.Fragment key={col}>
                            <td className="px-1 py-1.5">
                              <input
                                className="w-12 px-1.5 py-1 text-xs text-center font-mono rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                                value={row.grades[col] || ''}
                                placeholder="—"
                                onChange={(e) => {
                                  const copy = [...trRows];
                                  copy[idx] = { ...copy[idx], grades: { ...copy[idx].grades, [col]: e.target.value } };
                                  setTrRows(copy);
                                }}
                              />
                            </td>
                            <td className="px-1 py-1.5">
                              <input
                                type="number"
                                className="w-14 px-1.5 py-1 text-xs text-center font-mono rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                                value={row.workload[col] ?? 0}
                                onChange={(e) => {
                                  const copy = [...trRows];
                                  copy[idx] = { ...copy[idx], workload: { ...copy[idx].workload, [col]: Number(e.target.value) } };
                                  setTrRows(copy);
                                }}
                              />
                            </td>
                          </React.Fragment>
                        ))}
                        <td className="px-2 py-1.5 text-center">
                          <button
                            type="button"
                            onClick={() => setTrRows(trRows.filter((_, i) => i !== idx))}
                            className="text-slate-400 hover:text-red-600"
                            aria-label="Remover disciplina"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Previous Schools */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">Estabelecimentos Frequentados</h4>
                <button
                  type="button"
                  onClick={() =>
                    setTrPrevSchools([
                      ...trPrevSchools,
                      { year: String(new Date().getFullYear()), grade: '', schoolName: '', cityState: '', result: 'Aprovado' },
                    ])
                  }
                  className={btnSecondary}
                >
                  <Plus className="w-3.5 h-3.5" />
                  Adicionar escola
                </button>
              </div>
              <div className="space-y-2">
                {trPrevSchools.map((ps, i) => (
                  <div key={i} className="grid grid-cols-12 gap-2">
                    <input className={`${inputCls} col-span-2`} placeholder="Ano" value={ps.year} onChange={(e) => { const c = [...trPrevSchools]; c[i].year = e.target.value; setTrPrevSchools(c); }} />
                    <input className={`${inputCls} col-span-2`} placeholder="Série" value={ps.grade} onChange={(e) => { const c = [...trPrevSchools]; c[i].grade = e.target.value; setTrPrevSchools(c); }} />
                    <input className={`${inputCls} col-span-4`} placeholder="Escola" value={ps.schoolName} onChange={(e) => { const c = [...trPrevSchools]; c[i].schoolName = e.target.value; setTrPrevSchools(c); }} />
                    <input className={`${inputCls} col-span-2`} placeholder="Cidade/UF" value={ps.cityState} onChange={(e) => { const c = [...trPrevSchools]; c[i].cityState = e.target.value; setTrPrevSchools(c); }} />
                    <input className={`${inputCls} col-span-2`} placeholder="Resultado" value={ps.result} onChange={(e) => { const c = [...trPrevSchools]; c[i].result = e.target.value; setTrPrevSchools(c); }} />
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FieldLabel label="Situação Final">
                <input className={inputCls} value={trFinalSituation} onChange={(e) => setTrFinalSituation(e.target.value)} />
              </FieldLabel>
              <FieldLabel label="Fundamentação Legal">
                <input className={inputCls} value={trLegalNotes} onChange={(e) => setTrLegalNotes(e.target.value)} />
              </FieldLabel>
            </div>
            <FieldLabel label="Observações">
              <textarea rows={2} className={inputCls} value={trObs} onChange={(e) => setTrObs(e.target.value)} />
            </FieldLabel>

            <div className="flex flex-wrap gap-2">
              <button disabled={saving} onClick={() => handleSaveTranscript(true)} className={btnPrimary}>
                <Download className="w-4 h-4" />
                Salvar Histórico e Baixar PDF
              </button>
              <button disabled={saving} onClick={() => handleSaveTranscript(false)} className={btnSecondary}>
                <Save className="w-4 h-4" />
                Salvar rascunho
              </button>
              <button type="button" onClick={() => window.print()} className={btnSecondary}>
                <Printer className="w-4 h-4" />
                Imprimir A4
              </button>
            </div>
          </div>

          {/* Live Transcript Preview */}
          <div className="print-only-area bg-white text-slate-900 border border-slate-200 rounded-xl overflow-hidden flex flex-col">
            {renderPreviewHeader(`Histórico Escolar — ${trStage}`, nextDocNumber('HIST'))}
            <div className="px-6 py-4 space-y-4 text-xs">
              <div className="grid grid-cols-3 gap-2 border border-slate-300 p-3 rounded">
                <div className="col-span-2"><strong>Estudante:</strong> {selectedStudent?.fullName || '—'}</div>
                <div><strong>Nascimento:</strong> {formatDateBR(selectedStudent?.birthDate)}</div>
                <div><strong>CPF:</strong> {selectedStudent?.cpf || '—'}</div>
                <div><strong>RG:</strong> {trRg || selectedStudent?.rg || '—'}</div>
                <div><strong>Naturalidade:</strong> {trBirthPlace || '—'}</div>
                <div className="col-span-2"><strong>Filiação/Resp.:</strong> {trParentage || selectedStudent?.guardianSummary || '—'}</div>
                <div><strong>CH Total:</strong> <span className="font-mono font-bold">{transcriptTotalWorkload}h</span></div>
              </div>

              <table className="w-full border-collapse border border-slate-300 text-[11px]">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Componente Curricular</th>
                    <th className="border border-slate-300 px-1 py-1.5">Base</th>
                    {trColumns.map((col) => (
                      <th key={col} className="border border-slate-300 px-2 py-1.5 text-center">{col} (Nota / CH)</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {trRows.map((r, i) => (
                    <tr key={i}>
                      <td className="border border-slate-300 px-2 py-1">{r.subject}</td>
                      <td className="border border-slate-300 px-1 py-1 text-center">{r.area === 'Base Nacional Comum' ? 'BNC' : 'PD'}</td>
                      {trColumns.map((col) => (
                        <td key={col} className="border border-slate-300 px-2 py-1 text-center font-mono">
                          {r.grades[col] || '—'} / {r.workload[col] || 0}h
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>

              <p className="text-[10px] text-slate-600">
                <strong>Situação Final:</strong> {trFinalSituation}. {trLegalNotes} {trObs}
              </p>
            </div>
            {renderPreviewFooter(nextDocNumber('HIST'))}
          </div>
        </div>
      ) : null}

      {/* ================= TAB 3: BOLETIM ESCOLAR ================= */}
      {studioTab === 'reportcard' ? (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-wrap items-end justify-between gap-4 no-print">
            <div className="w-full sm:w-80">
              <FieldLabel label="Selecione o estudante">
                <select className={inputCls} value={selectedStudentId} onChange={(e) => setSelectedStudentId(e.target.value)}>
                  {students.length === 0 ? <option value="">Nenhum estudante cadastrado</option> : null}
                  {students.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.fullName} — {st.className || st.gradeLevel}
                    </option>
                  ))}
                </select>
              </FieldLabel>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                disabled={!selectedStudent}
                onClick={() => {
                  if (!selectedStudent) return;
                  downloadReportCardPDF(school, selectedStudent, studentGrades, studentAttendancePct, nextDocNumber('BOL'));
                  onToast('Boletim Escolar baixado em PDF com papel timbrado.');
                }}
                className={btnPrimary}
              >
                <Download className="w-4 h-4" />
                Baixar Boletim PDF
              </button>
              <button type="button" onClick={() => window.print()} className={btnSecondary}>
                <Printer className="w-4 h-4" />
                Imprimir
              </button>
            </div>
          </div>

          {selectedStudent ? (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <div className="xl:col-span-8 print-only-area bg-white text-slate-900 border border-slate-200 rounded-xl overflow-hidden flex flex-col">
                {renderPreviewHeader(`Boletim Escolar — ${school.academicYear || '2026'}`, nextDocNumber('BOL'))}
                <div className="px-6 py-4 space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs border border-slate-200 rounded-lg p-3 bg-slate-50">
                    <div className="col-span-2"><span className="text-slate-500">Estudante:</span> <p className="font-bold">{selectedStudent.fullName}</p></div>
                    <div><span className="text-slate-500">Matrícula:</span> <p className="font-mono font-semibold">{selectedStudent.enrollmentNumber}</p></div>
                    <div><span className="text-slate-500">Frequência:</span> <p className="font-mono font-bold text-blue-700">{studentAttendancePct.toFixed(1)}%</p></div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border-collapse border border-slate-300">
                      <thead className="bg-slate-100">
                        <tr>
                          <th className="border border-slate-300 px-3 py-2 text-left">Disciplina</th>
                          <th className="border border-slate-300 px-2 py-2 text-center">1º Bim</th>
                          <th className="border border-slate-300 px-2 py-2 text-center">2º Bim</th>
                          <th className="border border-slate-300 px-2 py-2 text-center">3º Bim</th>
                          <th className="border border-slate-300 px-2 py-2 text-center">4º Bim</th>
                          <th className="border border-slate-300 px-2 py-2 text-center">Rec.</th>
                          <th className="border border-slate-300 px-2 py-2 text-center font-bold">Média</th>
                          <th className="border border-slate-300 px-2 py-2 text-center">Faltas</th>
                          <th className="border border-slate-300 px-2 py-2 text-center">Situação</th>
                        </tr>
                      </thead>
                      <tbody>
                        {reportCardRows.length === 0 ? (
                          <tr>
                            <td colSpan={9} className="px-4 py-6 text-center text-slate-500">
                              Nenhuma nota lançada para este estudante. Lance notas em Avaliações e Boletins.
                            </td>
                          </tr>
                        ) : (
                          reportCardRows.map((r) => (
                            <tr key={r.subject}>
                              <td className="border border-slate-300 px-3 py-2 font-medium">{r.subject}</td>
                              <td className="border border-slate-300 px-2 py-2 text-center font-mono">{r.b1 !== undefined ? r.b1.toFixed(1) : '—'}</td>
                              <td className="border border-slate-300 px-2 py-2 text-center font-mono">{r.b2 !== undefined ? r.b2.toFixed(1) : '—'}</td>
                              <td className="border border-slate-300 px-2 py-2 text-center font-mono">{r.b3 !== undefined ? r.b3.toFixed(1) : '—'}</td>
                              <td className="border border-slate-300 px-2 py-2 text-center font-mono">{r.b4 !== undefined ? r.b4.toFixed(1) : '—'}</td>
                              <td className="border border-slate-300 px-2 py-2 text-center font-mono">{r.rec !== undefined ? r.rec.toFixed(1) : '—'}</td>
                              <td className="border border-slate-300 px-2 py-2 text-center font-mono font-bold">{r.avg !== null ? r.avg.toFixed(1) : r.concept || '—'}</td>
                              <td className="border border-slate-300 px-2 py-2 text-center font-mono">{r.abs}</td>
                              <td className="border border-slate-300 px-2 py-2 text-center font-semibold">{r.situation}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                  <p className="text-[10px] text-slate-500">
                    Critério da escola: Média mínima {(school.minPassingGrade ?? 6).toFixed(1)} · Frequência mínima {school.minAttendancePct ?? 75}%.
                  </p>
                </div>
                {renderPreviewFooter(nextDocNumber('BOL'))}
              </div>

              <div className="xl:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 no-print">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-4">Desempenho por Disciplina</h4>
                {reportCardRows.length > 0 ? (
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={reportCardRows.map((r) => ({ name: r.subject.slice(0, 8), media: r.avg || 0 }))}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                        <YAxis domain={[0, 10]} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar dataKey="media" fill={school.secondaryColor || '#1D4ED8'} radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">Lance notas para visualizar o gráfico comparativo.</p>
                )}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* ================= TAB 4: EDITOR DE PAPEL TIMBRADO ================= */}
      {studioTab === 'letterhead' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Personalizar Papel Timbrado</h3>
            <p className="text-xs text-slate-500">As alterações abaixo são aplicadas automaticamente a todos os 33 documentos, histórico escolar e boletins.</p>

            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40">
              <SchoolLogoInput
                value={school.logoUrl || ''}
                onToast={onToast}
                onChange={async (nextUrl) => {
                  try {
                    await updateSchool(school.id, { logoUrl: nextUrl });
                    onSchoolUpdated({ ...school, logoUrl: nextUrl });
                  } catch {
                    onToast('Erro ao salvar logotipo da escola.', 'err');
                  }
                }}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FieldLabel label="Estilo do cabeçalho">
                <select className={inputCls} value={lhDraft.headerBgStyle} onChange={(e) => setLhDraft({ ...lhDraft, headerBgStyle: e.target.value as LetterheadConfig['headerBgStyle'] })}>
                  <option value="white">Branco limpo</option>
                  <option value="subtle-band">Faixa cinza suave</option>
                  <option value="navy-bar">Barra cor da escola</option>
                </select>
              </FieldLabel>
              <FieldLabel label="Posição do logotipo">
                <select className={inputCls} value={lhDraft.logoPosition} onChange={(e) => setLhDraft({ ...lhDraft, logoPosition: e.target.value as LetterheadConfig['logoPosition'] })}>
                  <option value="left">Esquerda</option>
                  <option value="center">Centralizado</option>
                </select>
              </FieldLabel>
            </div>

            <FieldLabel label="Estilo da linha divisória">
              <select className={inputCls} value={lhDraft.lineStyle} onChange={(e) => setLhDraft({ ...lhDraft, lineStyle: e.target.value as LetterheadConfig['lineStyle'] })}>
                <option value="double">Dupla institucional</option>
                <option value="solid">Sólida executiva</option>
                <option value="minimal">Fina minimalista</option>
              </select>
            </FieldLabel>

            <div className="grid grid-cols-2 gap-2 text-xs pt-1">
              {[
                { key: 'showLogo', label: 'Exibir logotipo' },
                { key: 'showInstitutionalData', label: 'Dados institucionais' },
                { key: 'showDecorativeLine', label: 'Linha decorativa' },
                { key: 'showWatermark', label: 'Marca-d’água' },
                { key: 'showDirectorSignature', label: 'Assinatura direção' },
                { key: 'showSecretarySignature', label: 'Assinatura secretaria' },
                { key: 'showStampArea', label: 'Área de carimbo' },
                { key: 'showPageNumber', label: 'Numeração de páginas' },
              ].map((opt) => (
                <label key={opt.key} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(lhDraft[opt.key as keyof LetterheadConfig])}
                    onChange={(e) => setLhDraft({ ...lhDraft, [opt.key]: e.target.checked })}
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>

            {lhDraft.showWatermark ? (
              <FieldLabel label="Texto da marca-d’água">
                <input className={inputCls} value={lhDraft.watermarkText} onChange={(e) => setLhDraft({ ...lhDraft, watermarkText: e.target.value })} />
              </FieldLabel>
            ) : null}

            <div className="grid grid-cols-2 gap-3">
              <FieldLabel label="Cargo Direção">
                <input className={inputCls} value={lhDraft.directorTitle} onChange={(e) => setLhDraft({ ...lhDraft, directorTitle: e.target.value })} />
              </FieldLabel>
              <FieldLabel label="Nome Secretário(a)">
                <input className={inputCls} value={lhDraft.secretaryName} onChange={(e) => setLhDraft({ ...lhDraft, secretaryName: e.target.value })} />
              </FieldLabel>
            </div>

            <FieldLabel label="Texto do rodapé">
              <input className={inputCls} value={lhDraft.footerText} onChange={(e) => setLhDraft({ ...lhDraft, footerText: e.target.value })} />
            </FieldLabel>

            <button disabled={saving} onClick={handleSaveLetterhead} className={`${btnPrimary} w-full`}>
              <Save className="w-4 h-4" />
              Salvar modelo de papel timbrado
            </button>
          </div>

          <div className="xl:col-span-7 bg-white text-slate-900 border border-slate-200 rounded-xl overflow-hidden flex flex-col min-h-[600px] relative">
            {lhDraft.showWatermark && lhDraft.watermarkText ? (
              <div className="pointer-events-none select-none absolute inset-0 flex items-center justify-center" style={{ opacity: lhDraft.watermarkOpacity }}>
                <span className="text-4xl font-black tracking-widest -rotate-45 text-slate-900">{lhDraft.watermarkText}</span>
              </div>
            ) : null}
            {renderPreviewHeader('EXEMPLO DE PAPEL TIMBRADO', 'DOC-2026-0001')}
            <div className="px-8 py-12 flex-1 text-sm text-slate-500 font-serif text-center">
              Pré-visualização ao vivo do modelo oficial de <strong>{school.name}</strong>.
            </div>
            {renderPreviewFooter('DOC-2026-0001')}
          </div>
        </div>
      ) : null}

      {/* ================= TAB 5: HISTÓRICO DE EMISSÕES ================= */}
      {studioTab === 'history' ? (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-bold">Documentos Emitidos ({issuedDocs.length})</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-950 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="text-left px-5 py-3 font-medium">Protocolo</th>
                    <th className="text-left px-4 py-3 font-medium">Documento</th>
                    <th className="text-left px-4 py-3 font-medium">Aluno / Destinatário</th>
                    <th className="text-left px-4 py-3 font-medium">Data</th>
                    <th className="text-right px-5 py-3 font-medium">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {issuedDocs.map((d) => (
                    <tr key={d.id}>
                      <td className="px-5 py-3 font-mono text-xs">{d.docNumber}</td>
                      <td className="px-4 py-3 font-medium">{d.templateTitle}{d.copyNumber > 1 ? ` (${d.copyNumber}ª via)` : ''}</td>
                      <td className="px-4 py-3 text-xs">{d.studentName || d.recipientName || '—'}</td>
                      <td className="px-4 py-3 font-mono text-xs">{formatDateBR(d.issueDate)}</td>
                      <td className="px-5 py-3 text-right whitespace-nowrap space-x-3">
                        <button onClick={() => downloadDocumentPDF(school, d)} className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline">
                          <Download className="w-3.5 h-3.5 inline mr-1" />PDF
                        </button>
                        <button onClick={() => handleReissueCopy(d)} className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:underline">
                          <Copy className="w-3.5 h-3.5 inline mr-1" />2ª via
                        </button>
                        <button
                          onClick={async () => {
                            await deleteSchoolRecord(school.id, 'documents', d.id);
                            onRefresh();
                            onToast('Registro removido.');
                          }}
                          className="text-xs text-red-600 hover:underline"
                        >
                          Excluir
                        </button>
                      </td>
                    </tr>
                  ))}
                  {issuedDocs.length === 0 ? (
                    <tr><td colSpan={5} className="px-5 py-8 text-center text-xs text-slate-500">Nenhum documento emitido ainda.</td></tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-bold">Históricos Escolares Salvos ({transcripts.length})</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-950 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="text-left px-5 py-3 font-medium">Protocolo</th>
                    <th className="text-left px-4 py-3 font-medium">Estudante</th>
                    <th className="text-left px-4 py-3 font-medium">Etapa</th>
                    <th className="text-right px-4 py-3 font-medium">CH Total</th>
                    <th className="text-right px-5 py-3 font-medium">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {transcripts.map((t) => (
                    <tr key={t.id}>
                      <td className="px-5 py-3 font-mono text-xs">{t.docNumber}</td>
                      <td className="px-4 py-3 font-medium">{t.studentName}</td>
                      <td className="px-4 py-3 text-xs">{t.stage}</td>
                      <td className="px-4 py-3 font-mono text-xs text-right">{t.totalWorkload}h</td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <button onClick={() => downloadTranscriptPDF(school, t)} className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline mr-3">
                          <Download className="w-3.5 h-3.5 inline mr-1" />PDF
                        </button>
                      </td>
                    </tr>
                  ))}
                  {transcripts.length === 0 ? (
                    <tr><td colSpan={5} className="px-5 py-8 text-center text-xs text-slate-500">Nenhum histórico escolar salvo ainda.</td></tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
