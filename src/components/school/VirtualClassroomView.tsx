import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  FolderOpen,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import {
  createSchoolRecord,
  deleteSchoolRecord,
  updateSchoolRecord,
} from '../../lib/firestoreApi';
import {
  AssignmentSubmission,
  AssignmentTask,
  VirtualMaterial,
} from '../../types/expansion';
import { School, SchoolClass, Student, Subject, UserProfile, formatDateBR } from '../../types/pear';
import { EmptyState, FieldLabel, Modal, SectionHeader, StatusText, btnPrimary, btnSecondary, inputCls } from '../ui/PearUI';

interface VirtualClassroomViewProps {
  school: School;
  profile: UserProfile;
  classes: SchoolClass[];
  subjects: Subject[];
  students: Student[];
  materials: VirtualMaterial[];
  assignments: AssignmentTask[];
  submissions: AssignmentSubmission[];
  studentMode?: boolean;
  activeStudent?: Student | null;
  onRefresh: () => void;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
}

export const VirtualClassroomView: React.FC<VirtualClassroomViewProps> = ({
  school,
  profile,
  classes,
  subjects,
  materials,
  assignments,
  submissions,
  studentMode = false,
  activeStudent,
  onRefresh,
  onToast,
}) => {
  const [tab, setTab] = useState<'materials' | 'tasks' | 'submissions'>('materials');
  const [matModal, setMatModal] = useState(false);
  const [taskModal, setTaskModal] = useState(false);
  const [submitTask, setSubmitTask] = useState<AssignmentTask | null>(null);
  const [gradeTarget, setGradeTarget] = useState<AssignmentSubmission | null>(null);
  const [subjectFilter, setSubjectFilter] = useState('Todas');

  const [matForm, setMatForm] = useState({
    title: '',
    description: '',
    subjectName: subjects[0]?.name || 'Língua Portuguesa',
    className: classes[0]?.name || 'Todas as turmas',
    folder: '1º Bimestre',
    type: 'Apostila / PDF' as VirtualMaterial['type'],
    url: '',
  });

  const [taskForm, setTaskForm] = useState({
    title: '',
    description: '',
    subjectName: subjects[0]?.name || 'Língua Portuguesa',
    className: classes[0]?.name || 'Todas as turmas',
    dueDate: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
    maxPoints: 10,
    attachmentUrl: '',
  });

  const [subText, setSubText] = useState('');
  const [subUrl, setSubUrl] = useState('');
  const [gradeScore, setGradeScore] = useState('9');
  const [gradeFeedback, setGradeFeedback] = useState('');

  const filteredMaterials = materials.filter(
    (m) => subjectFilter === 'Todas' || m.subjectName === subjectFilter
  );

  const visibleSubmissions = studentMode && activeStudent
    ? submissions.filter((s) => s.studentId === activeStudent.id)
    : submissions;

  const handleSaveMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createSchoolRecord(school.id, 'virtual_materials', {
        ...matForm,
        authorName: profile.displayName || 'Docente',
      });
      setMatModal(false);
      setMatForm({ ...matForm, title: '', description: '', url: '' });
      onToast('Material publicado no PEAR STUDY.');
      onRefresh();
    } catch {
      onToast('Erro ao publicar material.', 'err');
    }
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createSchoolRecord(school.id, 'assignments', {
        ...taskForm,
        maxPoints: Number(taskForm.maxPoints) || 10,
        authorName: profile.displayName || 'Docente',
        status: 'Publicada',
      });
      setTaskModal(false);
      setTaskForm({ ...taskForm, title: '', description: '', attachmentUrl: '' });
      onToast('Atividade publicada no PEAR TASKS.');
      onRefresh();
    } catch {
      onToast('Erro ao criar atividade.', 'err');
    }
  };

  const handleSubmitAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!submitTask || !activeStudent) return;
    try {
      const isLate = submitTask.dueDate && new Date().toISOString().split('T')[0] > submitTask.dueDate;
      await createSchoolRecord(school.id, 'submissions', {
        assignmentId: submitTask.id,
        assignmentTitle: submitTask.title,
        studentId: activeStudent.id,
        studentName: activeStudent.fullName,
        responseText: subText,
        attachmentUrl: subUrl,
        submittedAt: new Date().toISOString(),
        status: isLate ? 'Atrasada' : 'Entregue',
      });
      setSubmitTask(null);
      setSubText('');
      setSubUrl('');
      onToast('Atividade entregue com sucesso!');
      onRefresh();
    } catch {
      onToast('Erro ao enviar atividade.', 'err');
    }
  };

  const handleGradeSubmission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradeTarget) return;
    try {
      await updateSchoolRecord(school.id, 'submissions', gradeTarget.id, {
        grade: Number(gradeScore),
        feedback: gradeFeedback,
        status: 'Corrigida',
      });
      setGradeTarget(null);
      onToast('Nota e feedback registrados para o aluno.');
      onRefresh();
    } catch {
      onToast('Erro ao registrar correção.', 'err');
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Sala de Aula Virtual — AVA / EAD"
        subtitle="PEAR STUDY (repositório de apostilas, slides e videoaulas) e PEAR TASKS (entrega de atividades, prazos e feedback)."
        actions={
          !studentMode ? (
            <div className="flex gap-2">
              <button onClick={() => setMatModal(true)} className={btnSecondary}>
                <Plus className="w-4 h-4" /> Novo material
              </button>
              <button onClick={() => setTaskModal(true)} className={btnPrimary}>
                <Plus className="w-4 h-4" /> Nova atividade
              </button>
            </div>
          ) : null
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 w-fit">
          {[
            { id: 'materials', label: `PEAR STUDY · Materiais (${materials.length})` },
            { id: 'tasks', label: `PEAR TASKS · Atividades (${assignments.length})` },
            { id: 'submissions', label: `Entregas & Feedback (${visibleSubmissions.length})` },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                tab === t.id ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'materials' ? (
          <select className={`${inputCls} sm:w-52`} value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)}>
            <option value="Todas">Todas as disciplinas</option>
            {Array.from(new Set(materials.map((m) => m.subjectName))).map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        ) : null}
      </div>

      {/* Materials */}
      {tab === 'materials' ? (
        filteredMaterials.length === 0 ? (
          <EmptyState
            title="Nenhum material publicado"
            description="Organize apostilas, slides, links e videoaulas por disciplina e pasta."
            actionLabel={!studentMode ? 'Adicionar material' : undefined}
            onAction={!studentMode ? () => setMatModal(true) : undefined}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredMaterials.map((m) => (
              <div key={m.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 mb-2">
                    <span className="inline-flex items-center gap-1 font-semibold text-blue-700 dark:text-blue-400">
                      <FolderOpen className="w-3.5 h-3.5" /> {m.folder}
                    </span>
                    <span>{m.type}</span>
                  </div>
                  <h3 className="font-bold text-slate-900 dark:text-white">{m.title}</h3>
                  <p className="text-xs text-slate-500 mt-1">{m.subjectName} · {m.className}</p>
                  {m.description ? <p className="text-xs text-slate-600 dark:text-slate-300 mt-2">{m.description}</p> : null}
                </div>
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                  {m.url ? (
                    <a href={m.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-blue-700 dark:text-blue-400 hover:underline">
                      <BookOpen className="w-3.5 h-3.5" /> Acessar <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <span className="text-slate-400">Sem link</span>
                  )}
                  {!studentMode ? (
                    <button onClick={async () => { await deleteSchoolRecord(school.id, 'virtual_materials', m.id); onRefresh(); }} className="text-slate-400 hover:text-red-600">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )
      ) : null}

      {/* Tasks */}
      {tab === 'tasks' ? (
        assignments.length === 0 ? (
          <EmptyState
            title="Nenhuma atividade criada"
            description="Publique trabalhos e exercícios com prazo de entrega e receba respostas online."
            actionLabel={!studentMode ? 'Criar atividade' : undefined}
            onAction={!studentMode ? () => setTaskModal(true) : undefined}
          />
        ) : (
          <div className="space-y-3">
            {assignments.map((t) => {
              const alreadySent = activeStudent
                ? submissions.some((s) => s.assignmentId === t.id && s.studentId === activeStudent.id)
                : false;
              return (
                <div key={t.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <ClipboardList className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                      <span className="font-semibold text-slate-700 dark:text-slate-300">{t.subjectName}</span>
                      <span>·</span>
                      <span>{t.className}</span>
                      <span>·</span>
                      <span className="font-mono">Prazo: {formatDateBR(t.dueDate)}</span>
                      <span>·</span>
                      <span>Valor: {t.maxPoints} pts</span>
                    </div>
                    <h3 className="font-bold text-slate-900 dark:text-white mt-1">{t.title}</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{t.description}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {studentMode ? (
                      alreadySent ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="w-4 h-4" /> Entregue
                        </span>
                      ) : (
                        <button onClick={() => setSubmitTask(t)} className={btnPrimary}>
                          <Send className="w-3.5 h-3.5" /> Entregar
                        </button>
                      )
                    ) : (
                      <button
                        onClick={async () => {
                          await deleteSchoolRecord(school.id, 'assignments', t.id);
                          onRefresh();
                        }}
                        className="text-xs text-red-600 hover:underline"
                      >
                        Excluir
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : null}

      {/* Submissions */}
      {tab === 'submissions' ? (
        visibleSubmissions.length === 0 ? (
          <EmptyState title="Nenhuma entrega registrada" description="As entregas online dos estudantes aparecerão aqui para correção e feedback." />
        ) : (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-950 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="text-left px-5 py-3">Estudante / Atividade</th>
                    <th className="text-left px-4 py-3">Entrega</th>
                    <th className="text-left px-4 py-3">Status</th>
                    <th className="text-left px-4 py-3">Nota / Feedback</th>
                    {!studentMode ? <th className="text-right px-5 py-3">Ação</th> : null}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {visibleSubmissions.map((s) => (
                    <tr key={s.id}>
                      <td className="px-5 py-3">
                        <p className="font-semibold text-slate-900 dark:text-white">{s.assignmentTitle}</p>
                        <p className="text-xs text-slate-500">{s.studentName}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 max-w-xs truncate">
                        {s.responseText}
                      </td>
                      <td className="px-4 py-3"><StatusText status={s.status} /></td>
                      <td className="px-4 py-3 text-xs">
                        {s.grade != null ? <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">{s.grade} pts</span> : '—'}
                        {s.feedback ? <p className="text-slate-500 mt-0.5">{s.feedback}</p> : null}
                      </td>
                      {!studentMode ? (
                        <td className="px-5 py-3 text-right">
                          <button
                            onClick={() => {
                              setGradeTarget(s);
                              setGradeScore(String(s.grade ?? 9));
                              setGradeFeedback(s.feedback || '');
                            }}
                            className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline"
                          >
                            Corrigir
                          </button>
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : null}

      {/* Modals */}
      <Modal open={matModal} onClose={() => setMatModal(false)} title="Adicionar Material (PEAR STUDY)">
        <form onSubmit={handleSaveMaterial} className="space-y-4">
          <FieldLabel label="Título" required><input className={inputCls} value={matForm.title} onChange={(e) => setMatForm({ ...matForm, title: e.target.value })} required /></FieldLabel>
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Disciplina"><input list="ava-subj" className={inputCls} value={matForm.subjectName} onChange={(e) => setMatForm({ ...matForm, subjectName: e.target.value })} /></FieldLabel>
            <FieldLabel label="Pasta / Período"><input className={inputCls} value={matForm.folder} onChange={(e) => setMatForm({ ...matForm, folder: e.target.value })} /></FieldLabel>
          </div>
          <datalist id="ava-subj">{subjects.map((s) => <option key={s.id} value={s.name} />)}</datalist>
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Turma"><input className={inputCls} value={matForm.className} onChange={(e) => setMatForm({ ...matForm, className: e.target.value })} /></FieldLabel>
            <FieldLabel label="Tipo">
              <select className={inputCls} value={matForm.type} onChange={(e) => setMatForm({ ...matForm, type: e.target.value as VirtualMaterial['type'] })}>
                <option>Apostila / PDF</option><option>Slides</option><option>Videoaula</option><option>Link Externo</option><option>Atividade</option>
              </select>
            </FieldLabel>
          </div>
          <FieldLabel label="URL do arquivo / videoaula" required><input className={inputCls} placeholder="https://..." value={matForm.url} onChange={(e) => setMatForm({ ...matForm, url: e.target.value })} required /></FieldLabel>
          <FieldLabel label="Descrição"><textarea rows={2} className={inputCls} value={matForm.description} onChange={(e) => setMatForm({ ...matForm, description: e.target.value })} /></FieldLabel>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setMatModal(false)} className={btnSecondary}>Cancelar</button><button type="submit" className={btnPrimary}>Publicar material</button></div>
        </form>
      </Modal>

      <Modal open={taskModal} onClose={() => setTaskModal(false)} title="Publicar Atividade (PEAR TASKS)">
        <form onSubmit={handleSaveTask} className="space-y-4">
          <FieldLabel label="Título da atividade" required><input className={inputCls} value={taskForm.title} onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })} required /></FieldLabel>
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Disciplina"><input className={inputCls} value={taskForm.subjectName} onChange={(e) => setTaskForm({ ...taskForm, subjectName: e.target.value })} /></FieldLabel>
            <FieldLabel label="Turma"><input className={inputCls} value={taskForm.className} onChange={(e) => setTaskForm({ ...taskForm, className: e.target.value })} /></FieldLabel>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Prazo de entrega"><input type="date" className={inputCls} value={taskForm.dueDate} onChange={(e) => setTaskForm({ ...taskForm, dueDate: e.target.value })} /></FieldLabel>
            <FieldLabel label="Pontuação máxima"><input type="number" step="0.5" className={inputCls} value={taskForm.maxPoints} onChange={(e) => setTaskForm({ ...taskForm, maxPoints: Number(e.target.value) })} /></FieldLabel>
          </div>
          <FieldLabel label="Instruções" required><textarea rows={3} className={inputCls} value={taskForm.description} onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })} required /></FieldLabel>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setTaskModal(false)} className={btnSecondary}>Cancelar</button><button type="submit" className={btnPrimary}>Publicar atividade</button></div>
        </form>
      </Modal>

      <Modal open={Boolean(submitTask)} onClose={() => setSubmitTask(null)} title={`Entregar: ${submitTask?.title || ''}`}>
        <form onSubmit={handleSubmitAssignment} className="space-y-4">
          <FieldLabel label="Sua resposta / resumo" required><textarea rows={4} className={inputCls} value={subText} onChange={(e) => setSubText(e.target.value)} required /></FieldLabel>
          <FieldLabel label="Link do trabalho (Drive, PDF, vídeo — opcional)"><input className={inputCls} placeholder="https://..." value={subUrl} onChange={(e) => setSubUrl(e.target.value)} /></FieldLabel>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setSubmitTask(null)} className={btnSecondary}>Cancelar</button><button type="submit" className={btnPrimary}>Enviar entrega</button></div>
        </form>
      </Modal>

      <Modal open={Boolean(gradeTarget)} onClose={() => setGradeTarget(null)} title={`Corrigir: ${gradeTarget?.assignmentTitle || ''}`} subtitle={gradeTarget?.studentName}>
        <form onSubmit={handleGradeSubmission} className="space-y-4">
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
            <p className="whitespace-pre-wrap">{gradeTarget?.responseText}</p>
            {gradeTarget?.attachmentUrl ? (
              <a href={gradeTarget.attachmentUrl} target="_blank" rel="noopener noreferrer" className="text-blue-700 underline mt-2 inline-block">Abrir anexo enviado</a>
            ) : null}
          </div>
          <FieldLabel label="Nota"><input type="number" step="0.1" className={inputCls} value={gradeScore} onChange={(e) => setGradeScore(e.target.value)} /></FieldLabel>
          <FieldLabel label="Feedback pedagógico"><textarea rows={3} className={inputCls} value={gradeFeedback} onChange={(e) => setGradeFeedback(e.target.value)} /></FieldLabel>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setGradeTarget(null)} className={btnSecondary}>Cancelar</button><button type="submit" className={btnPrimary}>Salvar correção</button></div>
        </form>
      </Modal>
    </div>
  );
};
