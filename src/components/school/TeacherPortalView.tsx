import React, { useMemo, useState } from 'react';
import jsPDF from 'jspdf';
import {
  BookOpen,
  Calendar,
  Camera,
  CheckCircle2,
  ClipboardList,
  Download,
  FileCheck2,
  FileText,
  GraduationCap,
  Plus,
  Trash2,
} from 'lucide-react';
import { createSchoolRecord, deleteSchoolRecord, updateSchoolRecord } from '../../lib/firestoreApi';
import { InstitutionalDoc, QuestionBankItem } from '../../types/expansion';
import {
  LessonPlan,
  School,
  SchoolClass,
  SchoolEvent,
  StaffMember,
  Subject,
  UserProfile,
  formatDateBR,
} from '../../types/pear';
import { EmptyState, FieldLabel, KpiCell, Modal, SectionHeader, btnPrimary, btnSecondary, inputCls } from '../ui/PearUI';

interface TeacherPortalViewProps {
  school: School;
  profile: UserProfile;
  staff: StaffMember[];
  classes: SchoolClass[];
  subjects: Subject[];
  events: SchoolEvent[];
  lessonPlans: LessonPlan[];
  questions: QuestionBankItem[];
  institutionalDocs: InstitutionalDoc[];
  onNavigateTab: (tabId: string) => void;
  onRefresh: () => void;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
}

export const TeacherPortalView: React.FC<TeacherPortalViewProps> = ({
  school,
  profile,
  classes,
  subjects,
  events,
  lessonPlans,
  questions,
  institutionalDocs,
  onNavigateTab,
  onRefresh,
  onToast,
}) => {
  const [sub, setSub] = useState<'overview' | 'bncc' | 'questions' | 'gabarito' | 'docs' | 'agenda'>('overview');
  const [planModal, setPlanModal] = useState(false);
  const [qModal, setQModal] = useState(false);
  const [agendaMode, setAgendaMode] = useState<'Dia' | 'Semana' | 'Mês'>('Mês');
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>([]);

  const [planForm, setPlanForm] = useState({
    className: classes[0]?.name || '9º Ano A',
    subjectName: subjects[0]?.name || 'Língua Portuguesa',
    title: '',
    bnccCode: '',
    objectives: '',
    methodology: '',
    assessment: '',
    date: new Date().toISOString().split('T')[0],
  });

  const [qForm, setQForm] = useState({
    subjectName: subjects[0]?.name || 'Matemática',
    gradeLevel: '9º Ano',
    bnccCode: '',
    difficulty: 'Média' as QuestionBankItem['difficulty'],
    type: 'Múltipla Escolha' as QuestionBankItem['type'],
    statement: '',
    optA: '',
    optB: '',
    optC: '',
    optD: '',
    correctAnswer: 'A',
    points: 2,
  });

  // Camera / Image Upload Answer-Key (Gabarito) Verification Assistant
  const [gabaritoCount, setGabaritoCount] = useState(5);
  const [officialKey, setOfficialKey] = useState<Record<number, string>>({ 1: 'A', 2: 'B', 3: 'C', 4: 'D', 5: 'A' });
  const [studentKey, setStudentKey] = useState<Record<number, string>>({ 1: 'A', 2: 'B', 3: 'A', 4: 'D', 5: 'A' });
  const [gabaritoPreview, setGabaritoPreview] = useState<string | null>(null);

  const gabaritoScore = useMemo(() => {
    let correct = 0;
    for (let i = 1; i <= gabaritoCount; i++) {
      if ((officialKey[i] || 'A') === (studentKey[i] || '')) correct++;
    }
    return { correct, total: gabaritoCount, pct: gabaritoCount > 0 ? Math.round((correct / gabaritoCount) * 100) : 0 };
  }, [gabaritoCount, officialKey, studentKey]);

  const handleUploadGabarito = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onToast('Selecione uma imagem válida (JPG, PNG ou WebP).', 'err');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      onToast('A imagem deve ter no máximo 5 MB.', 'err');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setGabaritoPreview(String(reader.result));
      onToast('Folha de gabarito carregada para conferência visual assistida.');
    };
    reader.readAsDataURL(file);
  };

  const handleExportExamPdf = () => {
    const chosen = questions.filter((q) => selectedQuestionIds.includes(q.id));
    if (chosen.length === 0) {
      onToast('Selecione ao menos uma questão no banco para gerar a prova PDF.', 'err');
      return;
    }
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(school.name.toUpperCase(), 105, 16, { align: 'center' });
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(`AVALIAÇÃO ESCOLAR · ${chosen[0].subjectName} · ${chosen[0].gradeLevel}`, 105, 22, { align: 'center' });
    doc.line(15, 26, 195, 26);
    doc.setFontSize(9);
    doc.text('Aluno(a): ______________________________________________  Turma: ___________  Data: ___/___/_____', 15, 34);

    let y = 44;
    chosen.forEach((q, idx) => {
      if (y > 265) {
        doc.addPage();
        y = 20;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      const lines = doc.splitTextToSize(`${idx + 1}. (${q.points} pts${q.bnccCode ? ` · ${q.bnccCode}` : ''}) ${q.statement}`, 178);
      doc.text(lines, 15, y);
      y += lines.length * 5 + 1;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      if (q.options && q.options.length > 0) {
        q.options.forEach((opt, oi) => {
          if (opt.trim()) {
            const letter = ['A', 'B', 'C', 'D'][oi];
            doc.text(`(${letter}) ${opt}`, 20, y);
            y += 5;
          }
        });
      } else {
        doc.line(20, y + 6, 190, y + 6);
        doc.line(20, y + 13, 190, y + 13);
        y += 18;
      }
      y += 4;
    });

    // Answer key page
    doc.addPage();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('GABARITO DO PROFESSOR', 15, 20);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    chosen.forEach((q, idx) => {
      doc.text(`Questão ${idx + 1}: ${q.correctAnswer} (${q.points} pts)`, 15, 30 + idx * 7);
    });

    doc.save(`Prova_${school.name.replace(/\s+/g, '_')}.pdf`);
    onToast('Prova e gabarito gerados em PDF com sucesso!');
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Portal do Professor — Experiência Docente"
        subtitle="Planejamento vinculado à BNCC, banco de questões e provas, conferência de gabarito por câmera/imagem, documentos institucionais e agenda."
        actions={
          <div className="flex flex-wrap gap-2">
            <button onClick={() => onNavigateTab('diary')} className={btnSecondary}>
              <ClipboardList className="w-4 h-4" /> Diário / Chamada
            </button>
            <button onClick={() => onNavigateTab('grades')} className={btnPrimary}>
              <GraduationCap className="w-4 h-4" /> Lançar notas
            </button>
          </div>
        }
      />

      <div className="flex flex-wrap gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 w-fit">
        {[
          { id: 'overview', label: 'Início' },
          { id: 'bncc', label: `Planejamento BNCC (${lessonPlans.length})` },
          { id: 'questions', label: `Banco de Questões (${questions.length})` },
          { id: 'gabarito', label: 'Gabarito / Câmera' },
          { id: 'docs', label: `Documentos (${institutionalDocs.length})` },
          { id: 'agenda', label: 'Agenda' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setSub(t.id as typeof sub)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              sub === t.id ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Overview */}
      {sub === 'overview' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCell accent label="Minhas Turmas" value={classes.length} />
            <KpiCell label="Planos BNCC" value={lessonPlans.length} />
            <KpiCell label="Questões no Banco" value={questions.length} />
            <KpiCell label="Docs Institucionais" value={institutionalDocs.length} detail={`${institutionalDocs.filter((d) => d.mandatory && !(d.acknowledgedBy || []).includes(profile.uid)).length} pendente(s)`} />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { title: 'Sala de Aula Virtual (AVA)', desc: 'Publique apostilas, videoaulas e receba trabalhos online com prazo.', action: () => onNavigateTab('ava'), icon: BookOpen },
              { title: 'PEAR SOCIAL & Conquistas', desc: 'Compartilhe comunicados, projetos e conquistas com as turmas.', action: () => onNavigateTab('social'), icon: FileText },
              { title: 'PEAR CHAT', desc: 'Converse com coordenação, docentes e alunos sem expor seu telefone pessoal.', action: () => onNavigateTab('chat'), icon: ClipboardList },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <button key={card.title} onClick={card.action} className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 hover:border-blue-400 transition-colors">
                  <Icon className="w-5 h-5 text-blue-700 dark:text-blue-400 mb-3" />
                  <h3 className="font-bold text-slate-900 dark:text-white">{card.title}</h3>
                  <p className="text-xs text-slate-500 mt-1">{card.desc}</p>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* BNCC Lesson Plans */}
      {sub === 'bncc' ? (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button onClick={() => setPlanModal(true)} className={btnPrimary}>
              <Plus className="w-4 h-4" /> Novo plano BNCC
            </button>
          </div>
          {lessonPlans.length === 0 ? (
            <EmptyState title="Nenhum plano de aula cadastrado" description="Vincule objetivos, metodologia e códigos de habilidade da BNCC (ex.: EF09MA03)." actionLabel="Criar plano BNCC" onAction={() => setPlanModal(true)} />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {lessonPlans.map((lp) => (
                <div key={lp.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-blue-700 dark:text-blue-400">{lp.subjectName} · {lp.className}</p>
                      <h3 className="font-bold text-slate-900 dark:text-white">{lp.title}</h3>
                      <p className="text-[11px] font-mono text-slate-500">{formatDateBR(lp.date)}{lp.bnccCode ? ` · BNCC: ${lp.bnccCode}` : ''}</p>
                    </div>
                  </div>
                  {lp.objectives ? <p className="text-xs text-slate-600 dark:text-slate-300"><strong>Objetivos:</strong> {lp.objectives}</p> : null}
                  {lp.methodology ? <p className="text-xs text-slate-500"><strong>Metodologia:</strong> {lp.methodology}</p> : null}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {/* Question Bank & Exam PDF Builder */}
      {sub === 'questions' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500">{selectedQuestionIds.length} questão(ões) selecionada(s) para prova PDF</p>
            <div className="flex gap-2">
              <button onClick={handleExportExamPdf} className={btnSecondary}>
                <Download className="w-4 h-4" /> Exportar prova + gabarito (PDF)
              </button>
              <button onClick={() => setQModal(true)} className={btnPrimary}>
                <Plus className="w-4 h-4" /> Nova questão
              </button>
            </div>
          </div>
          {questions.length === 0 ? (
            <EmptyState title="Banco de questões vazio" description="Cadastre questões objetivas ou discursivas com código BNCC e gere provas em PDF com gabarito." actionLabel="Adicionar questão" onAction={() => setQModal(true)} />
          ) : (
            <div className="space-y-3">
              {questions.map((q) => {
                const checked = selectedQuestionIds.includes(q.id);
                return (
                  <div key={q.id} className={`bg-white dark:bg-slate-900 border rounded-xl p-5 flex items-start gap-3 ${checked ? 'border-blue-600' : 'border-slate-200 dark:border-slate-800'}`}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setSelectedQuestionIds((prev) =>
                          prev.includes(q.id) ? prev.filter((id) => id !== q.id) : [...prev, q.id]
                        )
                      }
                      className="mt-1"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-[11px] text-slate-500">
                        <span className="font-semibold text-blue-700 dark:text-blue-400">{q.subjectName}</span> · {q.gradeLevel} · {q.difficulty} · {q.type} · {q.points} pts{q.bnccCode ? ` · ${q.bnccCode}` : ''}
                      </p>
                      <p className="text-sm font-medium text-slate-900 dark:text-white mt-1">{q.statement}</p>
                      {q.options && q.options.length > 0 ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 mt-2 text-xs text-slate-600 dark:text-slate-300">
                          {q.options.map((opt, idx) => (
                            <span key={idx}>({['A', 'B', 'C', 'D'][idx]}) {opt}</span>
                          ))}
                        </div>
                      ) : null}
                      <p className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 mt-2">Gabarito: {q.correctAnswer}</p>
                    </div>
                    <button onClick={async () => { await deleteSchoolRecord(school.id, 'question_bank', q.id); onRefresh(); }} className="text-slate-400 hover:text-red-600">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {/* Gabarito Camera / Image Verification */}
      {sub === 'gabarito' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Camera className="w-4 h-4 text-blue-700 dark:text-blue-400" /> Foto do Gabarito (Câmera / Upload)
            </h3>
            <p className="text-xs text-slate-500">
              Capture a foto da folha-resposta pela câmera do celular ou envie uma imagem para conferência visual assistida lado a lado com o gabarito oficial.
            </p>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleUploadGabarito}
              className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-[#0B1F3A] file:text-white file:text-xs file:font-semibold hover:file:opacity-90"
            />
            {gabaritoPreview ? (
              <img src={gabaritoPreview} alt="Prévia do gabarito" className="w-full max-h-80 object-contain rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50" />
            ) : (
              <div className="h-44 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center text-xs text-slate-400">
                Aguardando imagem do cartão-resposta
              </div>
            )}
          </div>

          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white">Conferência e Cálculo Automático</h3>
                <p className="text-xs text-slate-500">Marque as alternativas lidas na imagem para apurar a pontuação imediata.</p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold font-mono text-blue-700 dark:text-blue-400">{gabaritoScore.correct}/{gabaritoScore.total}</p>
                <p className="text-xs text-slate-500">{gabaritoScore.pct}% de acerto</p>
              </div>
            </div>

            <FieldLabel label="Quantidade de questões">
              <input
                type="number"
                min={1}
                max={30}
                className={`${inputCls} w-28`}
                value={gabaritoCount}
                onChange={(e) => setGabaritoCount(Math.max(1, Math.min(30, Number(e.target.value) || 5)))}
              />
            </FieldLabel>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg max-h-80 overflow-y-auto">
              {Array.from({ length: gabaritoCount }, (_, i) => i + 1).map((num) => {
                const off = officialKey[num] || 'A';
                const stu = studentKey[num] || '';
                const hit = off === stu;
                return (
                  <div key={num} className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <span className="font-mono font-bold w-8">Q{num}</span>
                    <div className="flex items-center gap-1">
                      <span className="text-slate-400 mr-1">Oficial:</span>
                      {['A', 'B', 'C', 'D', 'E'].map((lettr) => (
                        <button
                          key={lettr}
                          type="button"
                          onClick={() => setOfficialKey({ ...officialKey, [num]: lettr })}
                          className={`w-6 h-6 rounded text-[11px] font-bold ${off === lettr ? 'bg-[#0B1F3A] text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}
                        >
                          {lettr}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="text-slate-400 mr-1">Aluno:</span>
                      {['A', 'B', 'C', 'D', 'E'].map((lettr) => (
                        <button
                          key={lettr}
                          type="button"
                          onClick={() => setStudentKey({ ...studentKey, [num]: lettr })}
                          className={`w-6 h-6 rounded text-[11px] font-bold ${stu === lettr ? (hit ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white') : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}
                        >
                          {lettr}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}

      {/* Institutional Documents */}
      {sub === 'docs' ? (
        institutionalDocs.length === 0 ? (
          <EmptyState title="Nenhum documento institucional publicado" description="A direção publica regimentos, calendários e normas na aba Moderação dos Portais." />
        ) : (
          <div className="space-y-3">
            {institutionalDocs.map((doc) => {
              const ack = (doc.acknowledgedBy || []).includes(profile.uid);
              return (
                <div key={doc.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs text-slate-500">
                      <span className="font-semibold text-blue-700 dark:text-blue-400">{doc.category}</span>
                      {doc.mandatory ? ' · Leitura obrigatória' : ''}
                    </p>
                    <h3 className="font-bold text-slate-900 dark:text-white">{doc.title}</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    {doc.url ? (
                      <a href={doc.url} target="_blank" rel="noopener noreferrer" className={btnSecondary}>Abrir</a>
                    ) : null}
                    {ack ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="w-4 h-4" /> Confirmado
                      </span>
                    ) : (
                      <button
                        onClick={async () => {
                          await updateSchoolRecord(school.id, 'institutional_docs', doc.id, {
                            acknowledgedBy: [...(doc.acknowledgedBy || []), profile.uid],
                          });
                          onToast('Confirmação de leitura registrada.');
                          onRefresh();
                        }}
                        className={btnPrimary}
                      >
                        <FileCheck2 className="w-3.5 h-3.5" /> Confirmar leitura
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : null}

      {/* Agenda */}
      {sub === 'agenda' ? (
        <div className="space-y-4">
          <div className="flex gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 w-fit">
            {(['Dia', 'Semana', 'Mês'] as const).map((m) => (
              <button key={m} onClick={() => setAgendaMode(m)} className={`px-3 py-1 text-xs font-semibold rounded-md ${agendaMode === m ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white' : 'text-slate-500'}`}>
                {m}
              </button>
            ))}
          </div>
          {events.length === 0 ? (
            <EmptyState title="Sem eventos na agenda" description="Provas, reuniões e feriados do calendário letivo aparecerão aqui." />
          ) : (
            <div className="space-y-2">
              {events.map((ev) => (
                <div key={ev.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <Calendar className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">{ev.title}</p>
                      <p className="text-xs text-slate-500">{ev.category} · Visão {agendaMode} · {formatDateBR(ev.startDate)}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {/* Modal: BNCC Lesson Plan */}
      <Modal open={planModal} onClose={() => setPlanModal(false)} title="Novo Plano de Aula BNCC">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await createSchoolRecord(school.id, 'lesson_plans', {
              ...planForm,
              teacherName: profile.displayName || 'Docente',
            });
            setPlanModal(false);
            setPlanForm({ ...planForm, title: '', bnccCode: '', objectives: '', methodology: '', assessment: '' });
            onToast('Plano de aula BNCC salvo.');
            onRefresh();
          }}
          className="space-y-4"
        >
          <FieldLabel label="Título / Tema da aula" required><input className={inputCls} value={planForm.title} onChange={(e) => setPlanForm({ ...planForm, title: e.target.value })} required /></FieldLabel>
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Turma"><input className={inputCls} value={planForm.className} onChange={(e) => setPlanForm({ ...planForm, className: e.target.value })} /></FieldLabel>
            <FieldLabel label="Disciplina"><input className={inputCls} value={planForm.subjectName} onChange={(e) => setPlanForm({ ...planForm, subjectName: e.target.value })} /></FieldLabel>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Código BNCC"><input className={inputCls} placeholder="Ex.: EF09MA03, EF09MA04" value={planForm.bnccCode} onChange={(e) => setPlanForm({ ...planForm, bnccCode: e.target.value.toUpperCase() })} /></FieldLabel>
            <FieldLabel label="Data"><input type="date" className={inputCls} value={planForm.date} onChange={(e) => setPlanForm({ ...planForm, date: e.target.value })} /></FieldLabel>
          </div>
          <FieldLabel label="Objetivos de aprendizagem"><textarea rows={2} className={inputCls} value={planForm.objectives} onChange={(e) => setPlanForm({ ...planForm, objectives: e.target.value })} /></FieldLabel>
          <FieldLabel label="Metodologia / Recursos"><textarea rows={2} className={inputCls} value={planForm.methodology} onChange={(e) => setPlanForm({ ...planForm, methodology: e.target.value })} /></FieldLabel>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setPlanModal(false)} className={btnSecondary}>Cancelar</button><button type="submit" className={btnPrimary}>Salvar plano</button></div>
        </form>
      </Modal>

      {/* Modal: Question */}
      <Modal open={qModal} onClose={() => setQModal(false)} title="Cadastrar Questão no Banco">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await createSchoolRecord(school.id, 'question_bank', {
              subjectName: qForm.subjectName,
              gradeLevel: qForm.gradeLevel,
              bnccCode: qForm.bnccCode,
              difficulty: qForm.difficulty,
              type: qForm.type,
              statement: qForm.statement,
              ...(qForm.type === 'Múltipla Escolha' ? { options: [qForm.optA, qForm.optB, qForm.optC, qForm.optD] } : {}),
              correctAnswer: qForm.correctAnswer,
              points: Number(qForm.points) || 2,
              authorName: profile.displayName || 'Docente',
            });
            setQModal(false);
            setQForm({ ...qForm, statement: '', optA: '', optB: '', optC: '', optD: '', bnccCode: '' });
            onToast('Questão salva no banco.');
            onRefresh();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-3 gap-3">
            <FieldLabel label="Disciplina"><input className={inputCls} value={qForm.subjectName} onChange={(e) => setQForm({ ...qForm, subjectName: e.target.value })} /></FieldLabel>
            <FieldLabel label="Série/Ano"><input className={inputCls} value={qForm.gradeLevel} onChange={(e) => setQForm({ ...qForm, gradeLevel: e.target.value })} /></FieldLabel>
            <FieldLabel label="Código BNCC"><input className={inputCls} value={qForm.bnccCode} onChange={(e) => setQForm({ ...qForm, bnccCode: e.target.value.toUpperCase() })} /></FieldLabel>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <FieldLabel label="Tipo">
              <select className={inputCls} value={qForm.type} onChange={(e) => setQForm({ ...qForm, type: e.target.value as QuestionBankItem['type'] })}>
                <option>Múltipla Escolha</option><option>Discursiva</option><option>Verdadeiro/Falso</option>
              </select>
            </FieldLabel>
            <FieldLabel label="Dificuldade">
              <select className={inputCls} value={qForm.difficulty} onChange={(e) => setQForm({ ...qForm, difficulty: e.target.value as QuestionBankItem['difficulty'] })}>
                <option>Fácil</option><option>Média</option><option>Difícil</option>
              </select>
            </FieldLabel>
            <FieldLabel label="Pontuação"><input type="number" step="0.5" className={inputCls} value={qForm.points} onChange={(e) => setQForm({ ...qForm, points: Number(e.target.value) })} /></FieldLabel>
          </div>
          <FieldLabel label="Enunciado" required><textarea rows={3} className={inputCls} value={qForm.statement} onChange={(e) => setQForm({ ...qForm, statement: e.target.value })} required /></FieldLabel>
          {qForm.type === 'Múltipla Escolha' ? (
            <div className="grid grid-cols-2 gap-2">
              <FieldLabel label="Alternativa A"><input className={inputCls} value={qForm.optA} onChange={(e) => setQForm({ ...qForm, optA: e.target.value })} /></FieldLabel>
              <FieldLabel label="Alternativa B"><input className={inputCls} value={qForm.optB} onChange={(e) => setQForm({ ...qForm, optB: e.target.value })} /></FieldLabel>
              <FieldLabel label="Alternativa C"><input className={inputCls} value={qForm.optC} onChange={(e) => setQForm({ ...qForm, optC: e.target.value })} /></FieldLabel>
              <FieldLabel label="Alternativa D"><input className={inputCls} value={qForm.optD} onChange={(e) => setQForm({ ...qForm, optD: e.target.value })} /></FieldLabel>
            </div>
          ) : null}
          <FieldLabel label="Gabarito / Resposta esperada"><input className={inputCls} value={qForm.correctAnswer} onChange={(e) => setQForm({ ...qForm, correctAnswer: e.target.value })} /></FieldLabel>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setQModal(false)} className={btnSecondary}>Cancelar</button><button type="submit" className={btnPrimary}>Salvar questão</button></div>
        </form>
      </Modal>
    </div>
  );
};
