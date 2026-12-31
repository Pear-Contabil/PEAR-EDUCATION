import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Camera,
  CarFront,
  CheckCircle2,
  Download,
  FileCheck2,
  FileText,
  GraduationCap,
  Plus,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  Line,
  LineChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { createSchoolRecord, updateSchoolRecord } from '../../lib/firestoreApi';
import { changeOwnPassword, friendlyAuthError } from '../../lib/institutionalAuth';
import { downloadReportCardPDF } from '../../lib/pdfGenerator';
import {
  AssignmentSubmission,
  AssignmentTask,
  DEFAULT_PORTAL_SETTINGS,
  IncidentRecord,
  InstitutionalDoc,
  SocialPost,
  StudentRequestItem,
  VirtualMaterial,
} from '../../types/expansion';
import {
  Announcement,
  AttendanceRecord,
  GradeEntry,
  School,
  SchoolClass,
  SchoolEvent,
  SchoolInvoice,
  StaffMember,
  Student,
  StudentWallet,
  Subject,
  UserProfile,
  formatBRL,
  formatDateBR,
} from '../../types/pear';
import { EmptyState, FieldLabel, KpiCell, Modal, SectionHeader, StatusText, btnPrimary, btnSecondary, inputCls } from '../ui/PearUI';
import { PearChatView } from './PearChatView';
import { PearSocialView } from './PearSocialView';
import { VirtualClassroomView } from './VirtualClassroomView';

type PortalTab =
  | 'home'
  | 'profile'
  | 'grades'
  | 'boletim'
  | 'attendance'
  | 'incidents'
  | 'social'
  | 'chat'
  | 'ava'
  | 'docs'
  | 'agenda'
  | 'requests'
  | 'pickup';

interface PortalViewProps {
  school: School;
  profile: UserProfile;
  students: Student[];
  staff: StaffMember[];
  classes: SchoolClass[];
  subjects: Subject[];
  grades: GradeEntry[];
  attendance: AttendanceRecord[];
  events: SchoolEvent[];
  announcements: Announcement[];
  invoices: SchoolInvoice[];
  wallets: StudentWallet[];
  incidents: IncidentRecord[];
  socialPosts: SocialPost[];
  materials: VirtualMaterial[];
  assignments: AssignmentTask[];
  submissions: AssignmentSubmission[];
  institutionalDocs: InstitutionalDoc[];
  studentRequests: StudentRequestItem[];
  isGuardian: boolean;
  onRefresh: () => void;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
}

export const PortalView: React.FC<PortalViewProps> = ({
  school,
  profile,
  students,
  staff,
  classes,
  subjects,
  grades,
  attendance,
  events,
  announcements,
  invoices,
  wallets,
  incidents,
  socialPosts,
  materials,
  assignments,
  submissions,
  institutionalDocs,
  studentRequests,
  isGuardian,
  onRefresh,
  onToast,
}) => {
  const settings = { ...DEFAULT_PORTAL_SETTINGS, ...(school.portalSettings || {}) };
  const [tab, setTab] = useState<PortalTab>('home');
  const [selectedId, setSelectedId] = useState(students[0]?.id || '');
  const [replyText, setReplyText] = useState<Record<string, string>>({});
  const [reqModal, setReqModal] = useState(false);
  const [reqForm, setReqForm] = useState({ type: 'Solicitação de declaração' as StudentRequestItem['type'], description: '' });
  const [pickupVehicle, setPickupVehicle] = useState('');
  const [pickupGuardian, setPickupGuardian] = useState('');

  // Client-side Profile Photo Crop & Preview (saved locally to preview, size/format restricted)
  const fileRef = useRef<HTMLInputElement>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(() => {
    try {
      return localStorage.getItem(`pear_avatar_${selectedId || 'default'}`);
    } catch {
      return null;
    }
  });
  const [notifPref, setNotifPref] = useState({ notas: true, atividades: true, chat: true, avisos: true });
  const [curPwd, setCurPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdBusy, setPwdBusy] = useState(false);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPwd.length < 6) {
      onToast('A nova senha deve ter pelo menos 6 caracteres.', 'err');
      return;
    }
    if (newPwd !== confirmPwd) {
      onToast('A confirmação de senha não confere.', 'err');
      return;
    }
    setPwdBusy(true);
    try {
      await changeOwnPassword(curPwd, newPwd);
      setCurPwd('');
      setNewPwd('');
      setConfirmPwd('');
      onToast('Senha alterada com sucesso.');
    } catch (err) {
      onToast(friendlyAuthError(err), 'err');
    } finally {
      setPwdBusy(false);
    }
  };

  const student = students.find((s) => s.id === selectedId) || students[0] || null;
  const studentGrades = useMemo(() => (student ? grades.filter((g) => g.studentId === student.id) : []), [grades, student]);
  const studentAtt = useMemo(() => (student ? attendance.filter((a) => a.studentId === student.id) : []), [attendance, student]);
  const studentIncidents = useMemo(() => (student ? incidents.filter((i) => i.studentId === student.id) : []), [incidents, student]);
  const studentRequestsFiltered = useMemo(() => (student ? studentRequests.filter((r) => r.studentId === student.id) : []), [studentRequests, student]);
  const studentInvoices = useMemo(() => (student ? invoices.filter((i) => i.studentId === student.id) : []), [invoices, student]);
  const wallet = student ? wallets.find((w) => w.studentId === student.id) : null;

  const scoredGrades = useMemo(() => studentGrades.filter((g) => g.score !== null), [studentGrades]);
  const avgGrade = scoredGrades.length > 0 ? scoredGrades.reduce((a, b) => a + (b.score ?? 0), 0) / scoredGrades.length : 0;
  const attPct = studentAtt.length > 0 ? (studentAtt.filter((a) => a.status === 'P' || a.status === 'J').length / studentAtt.length) * 100 : 100;
  const absencesCount = studentAtt.filter((a) => a.status === 'F').length;

  const evolutionData = useMemo(() => {
    const byPeriod: Record<string, { period: string; sum: number; count: number }> = {};
    scoredGrades.forEach((g) => {
      const k = g.period || 'Geral';
      if (!byPeriod[k]) byPeriod[k] = { period: k, sum: 0, count: 0 };
      byPeriod[k].sum += g.score ?? 0;
      byPeriod[k].count += 1;
    });
    return Object.values(byPeriod).map((p) => ({ period: p.period, media: Number((p.sum / p.count).toFixed(2)) }));
  }, [scoredGrades]);

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      onToast('Formato inválido. Use JPG, PNG ou WebP.', 'err');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      onToast('A imagem deve ter no máximo 2 MB.', 'err');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        setAvatarPreview(dataUrl);
        try {
          localStorage.setItem(`pear_avatar_${student?.id || 'default'}`, dataUrl);
        } catch {
          // ignore storage quota
        }
        onToast('Foto recortada (1:1) e atualizada no perfil.');
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  if (!student) {
    return (
      <EmptyState
        title={isGuardian ? 'Portal do Responsável' : 'Portal do Aluno'}
        description="Matricule um estudante na aba Secretaria & Matrículas para visualizar e testar a experiência completa do portal."
      />
    );
  }

  const tabs: Array<{ id: PortalTab; label: string }> = [
    { id: 'home', label: 'Início' },
    { id: 'profile', label: 'Meu Perfil' },
    { id: 'grades', label: 'Notas & Gráficos' },
    { id: 'boletim', label: 'Boletim PDF' },
    { id: 'attendance', label: 'Frequência' },
    { id: 'incidents', label: `Ocorrências (${studentIncidents.length})` },
    { id: 'social', label: 'PEAR SOCIAL' },
    { id: 'chat', label: 'PEAR CHAT' },
    { id: 'ava', label: 'PEAR STUDY / TASKS' },
    { id: 'docs', label: 'Documentos' },
    { id: 'agenda', label: 'Agenda' },
    { id: 'requests', label: 'Solicitações' },
    ...(isGuardian ? [{ id: 'pickup' as PortalTab, label: 'Saída Rápida' }] : []),
  ];

  return (
    <div className="space-y-6">
      <SectionHeader
        title={isGuardian ? 'Portal do Responsável' : 'Portal do Aluno'}
        subtitle={`${school.name} · ${student.fullName} · Matrícula ${student.enrollmentNumber}`}
        actions={
          students.length > 1 ? (
            <select
              className={`${inputCls} sm:w-64`}
              value={student.id}
              onChange={(e) => {
                setSelectedId(e.target.value);
                try {
                  setAvatarPreview(localStorage.getItem(`pear_avatar_${e.target.value}`));
                } catch {
                  setAvatarPreview(null);
                }
              }}
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>{s.fullName} ({s.enrollmentNumber})</option>
              ))}
            </select>
          ) : null
        }
      />

      {/* Portal Nav Tabs */}
      <div className="flex flex-wrap gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              tab === t.id ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* HOME */}
      {tab === 'home' ? (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-wrap items-center gap-5">
            {avatarPreview ? (
              <img src={avatarPreview} alt={student.fullName} className="w-16 h-16 rounded-full object-cover border border-slate-200 dark:border-slate-700" />
            ) : (
              <div className="w-16 h-16 rounded-full bg-[#0B1F3A] text-white flex items-center justify-center text-xl font-bold shrink-0">
                {student.fullName.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-blue-700 dark:text-blue-400">Olá, {isGuardian ? `Responsável de ${student.fullName.split(' ')[0]}` : student.fullName.split(' ')[0]}</p>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white truncate">{student.fullName}</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {school.name} · Matrícula {student.enrollmentNumber} · {student.className || 'Sem turma'} · {student.gradeLevel || '—'} · {student.shift || 'Matutino'}
              </p>
            </div>
            <button onClick={() => setTab('boletim')} className={btnPrimary}>
              <Download className="w-4 h-4" /> Baixar Boletim
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCell accent label="Média Geral" value={avgGrade > 0 ? avgGrade.toFixed(1) : '—'} detail={`${studentGrades.length} avaliação(ões)`} />
            <KpiCell label="Frequência" value={`${attPct.toFixed(1)}%`} detail={`${absencesCount} falta(s)`} />
            <KpiCell label="Atividades AVA" value={assignments.length} detail={`${materials.length} material(is) no PEAR STUDY`} />
            <KpiCell label="Saldo Cantina" value={formatBRL(wallet?.balance || 0)} detail={`${announcements.length} comunicado(s)`} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <h3 className="text-sm font-bold mb-3">Comunicados & Publicações Recentes</h3>
              <div className="space-y-2.5">
                {announcements.slice(0, 4).map((a) => (
                  <div key={a.id} className="pb-2.5 border-b border-slate-100 dark:border-slate-800 last:border-0">
                    <p className="text-sm font-semibold">{a.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{a.message}</p>
                  </div>
                ))}
                {socialPosts.slice(0, 2).map((p) => (
                  <div key={p.id} className="pb-2.5 border-b border-slate-100 dark:border-slate-800 last:border-0">
                    <p className="text-xs font-semibold text-blue-700 dark:text-blue-400">PEAR SOCIAL · {p.category}</p>
                    <p className="text-sm font-semibold">{p.title}</p>
                  </div>
                ))}
                {announcements.length === 0 && socialPosts.length === 0 ? (
                  <p className="text-xs text-slate-500">Sem novos comunicados.</p>
                ) : null}
              </div>
            </div>

            {isGuardian ? (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                <h3 className="text-sm font-bold mb-3 flex items-center gap-2"><Wallet className="w-4 h-4 text-blue-700 dark:text-blue-400" /> Mensalidades da Escola</h3>
                {studentInvoices.length === 0 ? (
                  <p className="text-xs text-slate-500">Nenhuma cobrança registrada para este aluno.</p>
                ) : (
                  <div className="space-y-2.5 text-xs">
                    {studentInvoices.map((inv) => (
                      <div key={inv.id} className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-white">{inv.description}</p>
                          <p className="text-slate-500 font-mono">Venc.: {formatDateBR(inv.dueDate)}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-mono font-bold">{formatBRL(inv.netAmount)}</p>
                          <StatusText status={inv.status} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                <h3 className="text-sm font-bold mb-3 flex items-center gap-2"><Calendar className="w-4 h-4 text-blue-700 dark:text-blue-400" /> Próximas Avaliações & Eventos</h3>
                {events.length === 0 ? (
                  <p className="text-xs text-slate-500">Nenhum evento futuro no calendário.</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {events.slice(0, 5).map((ev) => (
                      <div key={ev.id} className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800 last:border-0">
                        <span className="font-semibold">{ev.title}</span>
                        <span className="font-mono text-slate-500">{formatDateBR(ev.startDate)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {/* PROFILE */}
      {tab === 'profile' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <h3 className="font-bold text-slate-900 dark:text-white">Foto de Perfil</h3>
            <div className="flex items-center gap-4">
              {avatarPreview ? (
                <img src={avatarPreview} alt="Avatar" className="w-24 h-24 rounded-full object-cover border border-slate-200 dark:border-slate-700" />
              ) : (
                <div className="w-24 h-24 rounded-full bg-[#0B1F3A] text-white flex items-center justify-center text-3xl font-bold">
                  {student.fullName.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="space-y-2">
                <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleAvatarUpload} />
                <button type="button" onClick={() => fileRef.current?.click()} className={btnPrimary}>
                  <Camera className="w-4 h-4" /> Escolher / recortar foto
                </button>
                {avatarPreview ? (
                  <button
                    type="button"
                    onClick={() => {
                      setAvatarPreview(null);
                      try {
                        localStorage.removeItem(`pear_avatar_${student.id}`);
                      } catch {
                        // ignore
                      }
                      onToast('Foto removida. Avatar padrão restaurado.');
                    }}
                    className={`${btnSecondary} text-red-600`}
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Remover foto
                  </button>
                ) : null}
                <p className="text-[11px] text-slate-500">JPG, PNG ou WebP até 2 MB. Recorte quadrado automático.</p>
              </div>
            </div>
            {settings.requireImageModeration ? (
              <p className="text-[11px] text-slate-500 pt-2 border-t border-slate-100 dark:border-slate-800">
                A escola aplica regras de moderação e proteção de imagem para estudantes menores de idade.
              </p>
            ) : null}
          </div>

          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white">Dados Oficiais (somente leitura)</h3>
              <p className="text-xs text-slate-500">Alterações em nome oficial, matrícula, turma ou notas devem ser solicitadas à secretaria.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div><span className="text-xs text-slate-500">Nome completo</span><p className="font-semibold">{student.fullName}</p></div>
              <div><span className="text-xs text-slate-500">Matrícula</span><p className="font-mono font-semibold">{student.enrollmentNumber}</p></div>
              <div><span className="text-xs text-slate-500">Turma / Série</span><p className="font-semibold">{student.className || '—'} · {student.gradeLevel || '—'}</p></div>
              <div><span className="text-xs text-slate-500">Login institucional</span><p className="font-mono font-semibold">{student.username || '—'}</p></div>
              <div><span className="text-xs text-slate-500">Escola</span><p className="font-semibold">{school.name}</p></div>
              <div><span className="text-xs text-slate-500">Situação</span><p className="font-semibold"><StatusText status={student.status} /></p></div>
            </div>
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs">
              <p className="font-bold text-slate-700 dark:text-slate-300">Preferências de notificação</p>
              <div className="flex flex-wrap gap-4">
                {Object.entries(notifPref).map(([k, v]) => (
                  <label key={k} className="flex items-center gap-1.5 capitalize">
                    <input type="checkbox" checked={v} onChange={(e) => setNotifPref({ ...notifPref, [k]: e.target.checked })} />
                    {k}
                  </label>
                ))}
              </div>
            </div>
            <form onSubmit={handleChangePassword} className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <p className="text-xs font-bold text-slate-700 dark:text-slate-300">Alterar senha de acesso</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <FieldLabel label="Senha atual">
                  <input
                    type="password"
                    className={inputCls}
                    value={curPwd}
                    onChange={(e) => setCurPwd(e.target.value)}
                    autoComplete="current-password"
                    placeholder="Opcional se recém-logado"
                  />
                </FieldLabel>
                <FieldLabel label="Nova senha" required>
                  <input
                    type="password"
                    className={inputCls}
                    value={newPwd}
                    onChange={(e) => setNewPwd(e.target.value)}
                    autoComplete="new-password"
                    minLength={6}
                    required
                  />
                </FieldLabel>
                <FieldLabel label="Confirmar nova senha" required>
                  <input
                    type="password"
                    className={inputCls}
                    value={confirmPwd}
                    onChange={(e) => setConfirmPwd(e.target.value)}
                    autoComplete="new-password"
                    minLength={6}
                    required
                  />
                </FieldLabel>
              </div>
              <div className="flex justify-end">
                <button type="submit" disabled={pwdBusy} className={btnPrimary}>
                  {pwdBusy ? 'Atualizando...' : 'Salvar nova senha'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* GRADES & EVOLUTION CHART */}
      {tab === 'grades' ? (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <h3 className="text-sm font-bold mb-4">Evolução das Médias por Período</h3>
            {evolutionData.length === 0 ? (
              <p className="text-xs text-slate-500">Ainda não há notas lançadas para gerar o gráfico.</p>
            ) : (
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={evolutionData}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="period" tick={{ fontSize: 12 }} />
                    <YAxis domain={[0, 10]} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="media" name="Média" stroke="#1D4ED8" strokeWidth={2.5} dot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-950 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="text-left px-5 py-3">Disciplina</th>
                  <th className="text-left px-4 py-3">Período / Avaliação</th>
                  <th className="text-right px-4 py-3">Faltas</th>
                  <th className="text-right px-5 py-3">Nota</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {studentGrades.map((g) => (
                  <tr key={g.id}>
                    <td className="px-5 py-3 font-semibold">{g.subjectName}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{g.period} · {g.title}</td>
                    <td className="px-4 py-3 text-xs font-mono text-right">{g.absences || 0}</td>
                    <td className="px-5 py-3 font-mono font-bold text-right text-blue-700 dark:text-blue-400">{g.score !== null ? g.score.toFixed(1) : '—'}</td>
                  </tr>
                ))}
                {studentGrades.length === 0 ? <tr><td colSpan={4} className="px-5 py-8 text-center text-xs text-slate-500">Nenhuma nota lançada.</td></tr> : null}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {/* BOLETIM PDF */}
      {tab === 'boletim' ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center space-y-4">
          <GraduationCap className="w-10 h-10 text-blue-700 dark:text-blue-400 mx-auto" />
          <h3 className="text-lg font-bold">Boletim Escolar Digital Timbrado</h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Emitido com a identidade visual e logotipo exclusivo de <strong>{school.name}</strong>, contendo notas, frequência, médias e situação acadêmica.
          </p>
          <button
            onClick={() => {
              downloadReportCardPDF(
                school,
                student,
                studentGrades,
                attPct,
                `BOL-${school.academicYear || '2026'}-${student.enrollmentNumber}`
              );
              onToast('Boletim escolar baixado em PDF.');
            }}
            className={btnPrimary}
          >
            <Download className="w-4 h-4" /> Baixar Boletim em PDF
          </button>
        </div>
      ) : null}

      {/* ATTENDANCE */}
      {tab === 'attendance' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-4">
            <KpiCell accent label="Frequência" value={`${attPct.toFixed(1)}%`} />
            <KpiCell label="Presenças" value={studentAtt.filter((a) => a.status === 'P').length} />
            <KpiCell label="Faltas" value={absencesCount} />
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-950 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr><th className="text-left px-5 py-3">Data</th><th className="text-left px-4 py-3">Disciplina</th><th className="text-left px-5 py-3">Situação</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {studentAtt.slice(0, 40).map((a) => (
                  <tr key={a.id}>
                    <td className="px-5 py-3 font-mono text-xs">{formatDateBR(a.date)}</td>
                    <td className="px-4 py-3 text-xs">{a.subjectName}</td>
                    <td className="px-5 py-3 text-xs font-semibold">{a.status === 'P' ? 'Presente' : a.status === 'J' ? 'Falta Justificada' : 'Falta'}</td>
                  </tr>
                ))}
                {studentAtt.length === 0 ? <tr><td colSpan={3} className="px-5 py-8 text-center text-xs text-slate-500">Nenhuma chamada registrada ainda.</td></tr> : null}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {/* INCIDENTS (with Ciência button) */}
      {tab === 'incidents' ? (
        studentIncidents.length === 0 ? (
          <EmptyState title="Nenhuma ocorrência registrada" description="Ocorrências, elogios e reuniões aparecerão aqui." />
        ) : (
          <div className="space-y-3">
            {studentIncidents.map((inc) => (
              <div key={inc.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-blue-700 dark:text-blue-400">{inc.type} · {formatDateBR(inc.date)}</p>
                    <p className="text-sm text-slate-800 dark:text-slate-200 mt-1">{inc.description}</p>
                  </div>
                  <StatusText status={inc.status} />
                </div>
                {inc.acknowledgedByStudent ? (
                  <p className="text-xs text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1.5 font-medium">
                    <CheckCircle2 className="w-4 h-4" /> Ciência registrada em {formatDateBR(inc.acknowledgedAt)} (não implica concordância)
                  </p>
                ) : (
                  <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    {settings.allowGuardianIncidentReply ? (
                      <input
                        className={inputCls}
                        placeholder="Observação / manifestação opcional..."
                        value={replyText[inc.id] || ''}
                        onChange={(e) => setReplyText({ ...replyText, [inc.id]: e.target.value })}
                      />
                    ) : null}
                    <button
                      onClick={async () => {
                        await updateSchoolRecord(school.id, 'incidents', inc.id, {
                          acknowledgedByStudent: true,
                          acknowledgedAt: new Date().toISOString(),
                          ...(replyText[inc.id] ? { guardianReply: replyText[inc.id] } : {}),
                        });
                        onToast('Ciência registrada com sucesso.');
                        onRefresh();
                      }}
                      className={btnPrimary}
                    >
                      <AlertTriangle className="w-3.5 h-3.5" /> Registrar ciência
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      ) : null}

      {/* PEAR SOCIAL */}
      {tab === 'social' ? (
        <PearSocialView
          school={school}
          profile={profile}
          posts={socialPosts}
          classes={classes}
          subjects={subjects}
          canPublish={false}
          onRefresh={onRefresh}
          onToast={onToast}
        />
      ) : null}

      {/* PEAR CHAT */}
      {tab === 'chat' ? (
        <PearChatView
          school={school}
          profile={profile}
          students={students}
          staff={staff}
          classes={classes}
          mode={isGuardian ? 'guardian' : 'student'}
          currentStudentId={student.id}
          onToast={onToast}
        />
      ) : null}

      {/* AVA / PEAR STUDY / PEAR TASKS */}
      {tab === 'ava' ? (
        <VirtualClassroomView
          school={school}
          profile={profile}
          classes={classes}
          subjects={subjects}
          students={students}
          materials={materials}
          assignments={assignments}
          submissions={submissions}
          studentMode={true}
          activeStudent={student}
          onRefresh={onRefresh}
          onToast={onToast}
        />
      ) : null}

      {/* INSTITUTIONAL DOCS */}
      {tab === 'docs' ? (
        institutionalDocs.length === 0 ? (
          <EmptyState title="Nenhum documento recebido" description="Regimentos, comunicados e calendários publicados pela escola aparecerão aqui." />
        ) : (
          <div className="space-y-3">
            {institutionalDocs.map((d) => (
              <div key={d.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <FileText className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                  <div>
                    <p className="font-bold text-sm">{d.title}</p>
                    <p className="text-xs text-slate-500">{d.category}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {d.url ? <a href={d.url} target="_blank" rel="noopener noreferrer" className={btnSecondary}>Abrir PDF</a> : null}
                  {!(d.acknowledgedBy || []).includes(profile.uid) ? (
                    <button
                      onClick={async () => {
                        await updateSchoolRecord(school.id, 'institutional_docs', d.id, {
                          acknowledgedBy: [...(d.acknowledgedBy || []), profile.uid],
                        });
                        onToast('Leitura confirmada.');
                        onRefresh();
                      }}
                      className={btnPrimary}
                    >
                      <FileCheck2 className="w-3.5 h-3.5" /> Confirmar
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )
      ) : null}

      {/* AGENDA */}
      {tab === 'agenda' ? (
        <div className="space-y-2">
          {events.map((ev) => (
            <div key={ev.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-center justify-between">
              <div>
                <p className="font-bold text-sm">{ev.title}</p>
                <p className="text-xs text-slate-500">{ev.category}{ev.description ? ` · ${ev.description}` : ''}</p>
              </div>
              <span className="font-mono text-xs text-slate-500">{formatDateBR(ev.startDate)}</span>
            </div>
          ))}
          {events.length === 0 ? <EmptyState title="Sem eventos futuros" description="A agenda letiva aparecerá aqui." /> : null}
        </div>
      ) : null}

      {/* PEAR REQUESTS */}
      {tab === 'requests' ? (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button onClick={() => setReqModal(true)} className={btnPrimary}><Plus className="w-4 h-4" /> Nova solicitação</button>
          </div>
          {studentRequestsFiltered.length === 0 ? (
            <EmptyState title="Nenhuma solicitação aberta" description="Solicite declarações, segunda via, revisão de nota ou justificativa de falta com protocolo automático." actionLabel="Abrir solicitação" onAction={() => setReqModal(true)} />
          ) : (
            <div className="space-y-3">
              {studentRequestsFiltered.map((req) => (
                <div key={req.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-bold text-blue-700 dark:text-blue-400">{req.protocol}</span>
                    <StatusText status={req.status} />
                  </div>
                  <p className="font-bold text-sm">{req.type}</p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{req.description}</p>
                  {req.responseText ? (
                    <p className="text-xs text-emerald-700 dark:text-emerald-400 pt-2 border-t border-slate-100 dark:border-slate-800"><strong>Resposta da escola:</strong> {req.responseText}</p>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {/* FAST PICKUP (GUARDIAN) */}
      {tab === 'pickup' && isGuardian ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await createSchoolRecord(school.id, 'pickup_queue', {
              studentId: student.id,
              studentName: student.fullName,
              className: student.className || '',
              guardianName: pickupGuardian || student.guardianSummary || profile.displayName || 'Responsável',
              vehicleInfo: pickupVehicle,
              status: 'A caminho',
              requestedAt: new Date().toISOString(),
            });
            setPickupVehicle('');
            onToast(`Aviso enviado à portaria! ${student.fullName} entrou na fila rápida de saída.`);
            onRefresh();
          }}
          className="max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
            <CarFront className="w-5 h-5 text-blue-700 dark:text-blue-400" />
            Aviso de Chegada — Fila Rápida de Saída
          </div>
          <p className="text-xs text-slate-500">Avise a portaria que você está a caminho para agilizar a saída segura de <strong>{student.fullName}</strong>.</p>
          <FieldLabel label="Nome de quem vai retirar" required>
            <input className={inputCls} value={pickupGuardian || student.guardianSummary || ''} onChange={(e) => setPickupGuardian(e.target.value)} required />
          </FieldLabel>
          <FieldLabel label="Veículo / Placa (opcional)">
            <input className={inputCls} placeholder="Ex.: HB20 branco XYZ-1234" value={pickupVehicle} onChange={(e) => setPickupVehicle(e.target.value)} />
          </FieldLabel>
          <button type="submit" className={btnPrimary}>Avisar portaria agora</button>
        </form>
      ) : null}

      {/* Modal: PEAR REQUEST */}
      <Modal open={reqModal} onClose={() => setReqModal(false)} title="Abrir Solicitação (PEAR REQUESTS)">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const protocol = `PR-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
            await createSchoolRecord(school.id, 'student_requests', {
              protocol,
              studentId: student.id,
              studentName: student.fullName,
              type: reqForm.type,
              description: reqForm.description,
              status: 'Aberto',
            });
            setReqModal(false);
            setReqForm({ type: 'Solicitação de declaração', description: '' });
            onToast(`Solicitação enviada com protocolo ${protocol}.`);
            onRefresh();
          }}
          className="space-y-4"
        >
          <FieldLabel label="Tipo de solicitação">
            <select className={inputCls} value={reqForm.type} onChange={(e) => setReqForm({ ...reqForm, type: e.target.value as StudentRequestItem['type'] })}>
              <option>Solicitação de declaração</option>
              <option>Segunda via de documento</option>
              <option>Revisão de nota</option>
              <option>Justificativa de falta</option>
              <option>Dúvida acadêmica</option>
              <option>Atendimento da coordenação</option>
              <option>Atualização cadastral</option>
            </select>
          </FieldLabel>
          <FieldLabel label="Descrição" required>
            <textarea rows={3} className={inputCls} value={reqForm.description} onChange={(e) => setReqForm({ ...reqForm, description: e.target.value })} required />
          </FieldLabel>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setReqModal(false)} className={btnSecondary}>Cancelar</button><button type="submit" className={btnPrimary}>Enviar protocolo</button></div>
        </form>
      </Modal>
    </div>
  );
};
