import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Building2,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  Download,
  ExternalLink,
  FileText,
  LifeBuoy,
  LogOut,
  Menu,
  MessageCircle,
  Moon,
  Plus,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { exportToExcel } from '../../lib/excelExport';
import {
  createPlatformMeeting,
  createPlatformPayment,
  createSchoolWithTrial,
  deletePlatformMeeting,
  listAuditLogs,
  listPlatformMeetings,
  listPlatformPayments,
  listSchools,
  listSupportTickets,
  logAudit,
  savePlatformSettings,
  updatePlatformMeeting,
  updatePlatformPayment,
  updateSchool,
  updateSupportTicket,
} from '../../lib/firestoreApi';
import {
  AuditLog,
  PlatformMeeting,
  PlatformMeetingStatus,
  PlatformPayment,
  PlatformPaymentStatus,
  PlatformSettings,
  School,
  SubscriptionStatus,
  SupportTicket,
  UserProfile,
  buildWhatsAppHireUrl,
  formatBRL,
  formatDateBR,
  getTrialDaysLeft,
} from '../../types/pear';
import { BrandMark } from '../ui/BrandMark';
import { AdminDocumentStudio } from './AdminDocumentStudio';
import { AdminTeamView } from './AdminTeamView';
import {
  EmptyState,
  FieldLabel,
  KpiCell,
  Modal,
  SectionHeader,
  StatusText,
  btnPrimary,
  btnSecondary,
  btnWhatsApp,
  inputCls,
} from '../ui/PearUI';

type AdminTab = 'dashboard' | 'schools' | 'meetings' | 'documents' | 'team' | 'finance' | 'support' | 'audit' | 'settings';

interface PearAdminProps {
  profile: UserProfile;
  settings: PlatformSettings;
  onSettingsUpdated: (s: PlatformSettings) => void;
  onEnterSchool: (school: School) => void;
  darkMode: boolean;
  onToggleDark: () => void;
  onSignOut: () => void;
}

const CHART_COLORS = ['#0B1F3A', '#2563EB', '#059669', '#D97706', '#DC2626', '#64748B'];

export const PearAdmin: React.FC<PearAdminProps> = ({
  profile,
  settings,
  onSettingsUpdated,
  onEnterSchool,
  darkMode,
  onToggleDark,
  onSignOut,
}) => {
  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [schools, setSchools] = useState<School[]>([]);
  const [payments, setPayments] = useState<PlatformPayment[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [meetings, setMeetings] = useState<PlatformMeeting[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('Todos');

  // Modals
  const [newSchoolOpen, setNewSchoolOpen] = useState(false);
  const [selectedSchool, setSelectedSchool] = useState<School | null>(null);
  const [newPaymentOpen, setNewPaymentOpen] = useState(false);
  const [newMeetingOpen, setNewMeetingOpen] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const [ticketReply, setTicketReply] = useState('');

  // Forms
  const [schoolForm, setSchoolForm] = useState({
    name: '',
    corporateName: '',
    cnpj: '',
    phone: '',
    email: '',
    city: '',
    state: 'PI',
    directorName: '',
    adminName: '',
    institutionType: 'Escola Particular',
    studentCountEstimate: '100',
    notes: '',
  });

  const [paymentForm, setPaymentForm] = useState({
    schoolId: '',
    referenceMonth: new Date().toISOString().slice(0, 7),
    amount: String(settings.monthlyPrice),
    dueDate: new Date().toISOString().slice(0, 10),
    paymentMethod: 'PIX',
    receiptRef: '',
    notes: '',
    status: 'Pendente' as PlatformPaymentStatus,
  });

  const [meetingForm, setMeetingForm] = useState({
    schoolId: '',
    subject: 'Alinhamento e implantação PEAR EDUCATION',
    date: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    time: '14:00',
    channel: 'Google Meet' as PlatformMeeting['channel'],
    meetingLink: '',
    notes: '',
  });

  const [settingsForm, setSettingsForm] = useState<PlatformSettings>(settings);

  const showToast = (text: string, type: 'ok' | 'err' = 'ok') => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4000);
  };

  const loadAll = async () => {
    setLoading(true);
    try {
      const [sList, pList, tList, mList, aList] = await Promise.all([
        listSchools(),
        listPlatformPayments(),
        listSupportTickets(),
        listPlatformMeetings().catch(() => [] as PlatformMeeting[]),
        listAuditLogs(),
      ]);
      setSchools(sList);
      setPayments(pList);
      setTickets(tList);
      setMeetings(mList);
      setAuditLogs(aList);
    } catch (err) {
      showToast('Erro ao carregar dados do painel administrativo.', 'err');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    setSettingsForm(settings);
  }, [settings]);

  // Real Metrics Computed from Firestore Data
  const metrics = useMemo(() => {
    const total = schools.length;
    const trialActive = schools.filter((s) => s.subscriptionStatus === 'TESTE ATIVO' || s.subscriptionStatus === 'TESTE PRÓXIMO DO FIM').length;
    const trialExpiring = schools.filter(
      (s) => (s.subscriptionStatus === 'TESTE ATIVO' || s.subscriptionStatus === 'TESTE PRÓXIMO DO FIM') && getTrialDaysLeft(s.trialEndsAt) <= 3
    ).length;
    const activeSubs = schools.filter((s) => s.subscriptionStatus === 'ASSINATURA ATIVA').length;
    const overdue = schools.filter((s) => s.subscriptionStatus === 'PAGAMENTO ATRASADO').length;
    const suspended = schools.filter((s) => s.subscriptionStatus === 'SUSPENSA').length;
    const canceled = schools.filter((s) => s.subscriptionStatus === 'CANCELADA').length;
    const mrr = activeSubs * settings.monthlyPrice;
    const arr = mrr * 12;
    const totalReceived = payments.filter((p) => p.status === 'Confirmado').reduce((acc, p) => acc + (p.amount || 0), 0);
    const totalPending = payments
      .filter((p) => ['Pendente', 'Aguardando comprovante', 'Em análise', 'Vencido'].includes(p.status))
      .reduce((acc, p) => acc + (p.amount || 0), 0);
    const conversionRate = total > 0 ? Math.round((activeSubs / total) * 100) : 0;

    return {
      total,
      trialActive,
      trialExpiring,
      activeSubs,
      overdue,
      suspended,
      canceled,
      mrr,
      arr,
      totalReceived,
      totalPending,
      conversionRate,
    };
  }, [schools, payments, settings.monthlyPrice]);

  const statusChartData = useMemo(() => {
    const counts: Record<string, number> = {};
    schools.forEach((s) => {
      counts[s.subscriptionStatus] = (counts[s.subscriptionStatus] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [schools]);

  const revenueChartData = useMemo(() => {
    const byMonth: Record<string, { month: string; confirmado: number; pendente: number }> = {};
    payments.forEach((p) => {
      const m = p.referenceMonth || 'Sem mês';
      if (!byMonth[m]) byMonth[m] = { month: m, confirmado: 0, pendente: 0 };
      if (p.status === 'Confirmado') byMonth[m].confirmado += p.amount || 0;
      else if (['Pendente', 'Aguardando comprovante', 'Em análise', 'Vencido'].includes(p.status)) {
        byMonth[m].pendente += p.amount || 0;
      }
    });
    return Object.values(byMonth).sort((a, b) => a.month.localeCompare(b.month));
  }, [payments]);

  const filteredSchools = useMemo(() => {
    return schools.filter((s) => {
      const matchesStatus = statusFilter === 'Todos' || s.subscriptionStatus === statusFilter;
      const q = searchTerm.toLowerCase().trim();
      const matchesSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        (s.cnpj || '').toLowerCase().includes(q) ||
        s.schoolCode.toLowerCase().includes(q) ||
        (s.city || '').toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [schools, searchTerm, statusFilter]);

  const handleCreateSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolForm.name.trim()) return;
    try {
      await createSchoolWithTrial(
        {
          ...schoolForm,
          whatsapp: schoolForm.phone,
          studentCountEstimate: Number(schoolForm.studentCountEstimate) || 0,
        },
        profile.uid,
        settings.trialDays
      );
      setNewSchoolOpen(false);
      setSchoolForm({
        name: '',
        corporateName: '',
        cnpj: '',
        phone: '',
        email: '',
        city: '',
        state: 'PI',
        directorName: '',
        adminName: '',
        institutionType: 'Escola Particular',
        studentCountEstimate: '100',
        notes: '',
      });
      showToast('Escola cadastrada com período de teste gratuito iniciado.');
      loadAll();
    } catch {
      showToast('Não foi possível cadastrar a escola.', 'err');
    }
  };

  const handleChangeSchoolStatus = async (school: School, nextStatus: SubscriptionStatus) => {
    try {
      const patch: Partial<School> = { subscriptionStatus: nextStatus };
      if (nextStatus === 'ASSINATURA ATIVA') {
        const now = new Date();
        const due = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
        patch.subscriptionActivatedAt = now.toISOString();
        patch.subscriptionDueAt = due.toISOString();
      }
      await updateSchool(school.id, patch);
      await logAudit({
        schoolId: school.id,
        actorRole: 'superadmin',
        action: `Alterou status da assinatura para ${nextStatus}`,
        entityType: 'school',
        entityId: school.id,
        details: `${school.name}`,
      });
      showToast(`Status de ${school.name} atualizado para ${nextStatus}.`);
      setSelectedSchool(null);
      loadAll();
    } catch {
      showToast('Erro ao atualizar status da escola.', 'err');
    }
  };

  const handleCreatePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const school = schools.find((s) => s.id === paymentForm.schoolId);
    if (!school) return;
    try {
      const isConfirmed = paymentForm.status === 'Confirmado';
      await createPlatformPayment({
        schoolId: school.id,
        schoolName: school.name,
        referenceMonth: paymentForm.referenceMonth,
        amount: Number(paymentForm.amount) || settings.monthlyPrice,
        dueDate: paymentForm.dueDate,
        paymentMethod: paymentForm.paymentMethod,
        receiptRef: paymentForm.receiptRef,
        notes: paymentForm.notes,
        status: paymentForm.status,
        ...(isConfirmed
          ? {
              confirmedAt: new Date().toISOString(),
              confirmedByUid: profile.uid,
              confirmedByEmail: profile.email,
            }
          : {}),
      });
      if (isConfirmed) {
        await handleChangeSchoolStatus(school, 'ASSINATURA ATIVA');
      }
      await logAudit({
        schoolId: school.id,
        actorRole: 'superadmin',
        action: `Registrou pagamento (${paymentForm.status})`,
        entityType: 'platform_payment',
        details: `${school.name} · Ref: ${paymentForm.referenceMonth} · ${formatBRL(Number(paymentForm.amount))}`,
      });
      setNewPaymentOpen(false);
      showToast('Registro financeiro salvo com sucesso.');
      loadAll();
    } catch {
      showToast('Erro ao registrar pagamento.', 'err');
    }
  };

  const handleConfirmPayment = async (p: PlatformPayment) => {
    try {
      await updatePlatformPayment(p.id, {
        status: 'Confirmado',
        confirmedAt: new Date().toISOString(),
        confirmedByUid: profile.uid,
        confirmedByEmail: profile.email,
      });
      const school = schools.find((s) => s.id === p.schoolId);
      if (school) {
        await updateSchool(school.id, {
          subscriptionStatus: 'ASSINATURA ATIVA',
          subscriptionActivatedAt: new Date().toISOString(),
          subscriptionDueAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        });
      }
      await logAudit({
        schoolId: p.schoolId,
        actorRole: 'superadmin',
        action: 'Confirmou pagamento manual e ativou assinatura',
        entityType: 'platform_payment',
        entityId: p.id,
        details: `${p.schoolName} · ${p.referenceMonth} · ${formatBRL(p.amount)}`,
      });
      showToast(`Pagamento confirmado. Assinatura de ${p.schoolName} ativada.`);
      loadAll();
    } catch {
      showToast('Erro ao confirmar pagamento.', 'err');
    }
  };

  const handleReplyTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !ticketReply.trim()) return;
    const msgs = [
      ...(selectedTicket.messages || []),
      {
        id: `m-${Date.now()}`,
        authorEmail: profile.email,
        authorRole: 'PEAR BRASIL',
        text: ticketReply.trim(),
        createdAt: new Date().toISOString(),
      },
    ];
    try {
      await updateSupportTicket(selectedTicket.id, {
        messages: msgs,
        status: 'Aguardando escola',
      });
      setTicketReply('');
      setSelectedTicket({ ...selectedTicket, messages: msgs, status: 'Aguardando escola' });
      showToast('Resposta enviada ao chamado.');
      loadAll();
    } catch {
      showToast('Erro ao responder chamado.', 'err');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await savePlatformSettings(settingsForm);
      onSettingsUpdated(settingsForm);
      showToast('Configurações comerciais atualizadas e registradas em auditoria.');
    } catch {
      showToast('Erro ao salvar configurações.', 'err');
    }
  };

  const openMeetingForSchool = (school?: School) => {
    setMeetingForm((prev) => ({
      ...prev,
      schoolId: school?.id || schools[0]?.id || '',
    }));
    setNewMeetingOpen(true);
  };

  const handleCreateMeeting = async (e: React.FormEvent) => {
    e.preventDefault();
    const school = schools.find((s) => s.id === meetingForm.schoolId);
    if (!school || !meetingForm.subject.trim()) return;
    try {
      await createPlatformMeeting({
        schoolId: school.id,
        schoolName: school.name,
        schoolPhone: school.whatsapp || school.phone || '',
        subject: meetingForm.subject.trim(),
        date: meetingForm.date,
        time: meetingForm.time,
        channel: meetingForm.channel,
        meetingLink: meetingForm.meetingLink.trim(),
        notes: meetingForm.notes.trim(),
        status: 'Solicitada',
        requestedByUid: profile.uid,
        requestedByEmail: profile.email,
      });
      await logAudit({
        schoolId: school.id,
        actorRole: 'superadmin',
        action: 'Solicitou reunião com escola',
        entityType: 'platform_meeting',
        details: `${school.name} · ${meetingForm.subject} (${formatDateBR(meetingForm.date)} às ${meetingForm.time})`,
      });
      setNewMeetingOpen(false);
      setMeetingForm({
        schoolId: schools[0]?.id || '',
        subject: 'Alinhamento e implantação PEAR EDUCATION',
        date: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
        time: '14:00',
        channel: 'Google Meet',
        meetingLink: '',
        notes: '',
      });
      showToast(`Reunião solicitada para ${school.name}.`);
      setTab('meetings');
      loadAll();
    } catch {
      showToast('Erro ao solicitar reunião.', 'err');
    }
  };

  const handleUpdateMeetingStatus = async (m: PlatformMeeting, status: PlatformMeetingStatus) => {
    try {
      await updatePlatformMeeting(m.id, { status });
      showToast(`Reunião marcada como ${status}.`);
      loadAll();
    } catch {
      showToast('Erro ao atualizar status da reunião.', 'err');
    }
  };

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'dashboard', label: 'Visão Geral', icon: BarChart3 },
    { id: 'schools', label: 'Escolas', icon: Building2 },
    { id: 'meetings', label: 'Reuniões', icon: CalendarDays },
    { id: 'documents', label: 'Gerador de Docs', icon: FileText },
    { id: 'team', label: 'Equipe Admin', icon: ShieldCheck },
    { id: 'finance', label: 'Financeiro PEAR', icon: CreditCard },
    { id: 'support', label: 'Chamados', icon: LifeBuoy },
    { id: 'audit', label: 'Auditoria', icon: Activity },
    { id: 'settings', label: 'Configurações', icon: Settings },
  ];

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Mobile Sidebar Overlay */}
      {sidebarOpen ? (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      ) : null}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-64 shrink-0 bg-[#0B1F3A] text-white flex flex-col justify-between transition-transform lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
            <BrandMark inverted />
            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1 text-slate-300 hover:text-white"
              aria-label="Fechar menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="px-5 py-3 border-b border-white/10">
            <p className="text-[11px] font-semibold tracking-wide text-blue-300">PEAR ADMIN</p>
            <p className="text-xs text-slate-300 truncate">{profile.email}</p>
          </div>

          <nav className="p-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setTab(item.id);
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    active ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-3 border-t border-white/10 space-y-1">
          <button
            onClick={onToggleDark}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span>{darkMode ? 'Modo claro' : 'Modo escuro'}</span>
          </button>
          <button
            onClick={onSignOut}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:bg-red-900/40 hover:text-red-200 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Sair da conta</span>
          </button>
        </div>
      </aside>

      {/* Main Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Abrir menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm text-slate-500 dark:text-slate-400 truncate">
              <span className="font-medium text-slate-900 dark:text-white">PEAR BRASIL</span>
              <span className="mx-2">/</span>
              <span>{navItems.find((n) => n.id === tab)?.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => openMeetingForSchool()}
              className={btnSecondary}
            >
              <CalendarDays className="w-4 h-4" />
              <span className="hidden sm:inline">Pedir reunião</span>
            </button>
            <button
              onClick={() => setNewSchoolOpen(true)}
              className={btnPrimary}
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Nova escola</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {feedback ? (
            <div
              className={`mb-6 px-4 py-3 rounded-lg border text-sm font-medium ${
                feedback.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-900 dark:text-emerald-300'
                  : 'bg-red-50 border-red-200 text-red-800 dark:bg-red-950/40 dark:border-red-900 dark:text-red-300'
              }`}
            >
              {feedback.text}
            </div>
          ) : null}

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-28 rounded-xl bg-slate-200/70 dark:bg-slate-800/70 animate-pulse" />
              ))}
            </div>
          ) : null}

          {/* ================= DASHBOARD ================= */}
          {!loading && tab === 'dashboard' ? (
            <div>
              <SectionHeader
                title="Centro de Controle PEAR BRASIL"
                subtitle={`Indicadores consolidados em tempo real do banco de dados · Plano único ${formatBRL(settings.monthlyPrice)}/mês · Teste de ${settings.trialDays} dias`}
                actions={
                  <button
                    onClick={() =>
                      exportToExcel(
                        'PEAR_Escolas',
                        'Escolas',
                        schools.map((s) => ({
                          Código: s.schoolCode,
                          Escola: s.name,
                          CNPJ: s.cnpj || '',
                          Cidade: `${s.city || ''}/${s.state || ''}`,
                          Status: s.subscriptionStatus,
                          FimTeste: formatDateBR(s.trialEndsAt),
                        }))
                      )
                    }
                    className={btnSecondary}
                  >
                    <Download className="w-4 h-4" />
                    Exportar Excel
                  </button>
                }
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                <KpiCell accent label="Receita Mensal Recorrente (MRR)" value={formatBRL(metrics.mrr)} detail={`ARR estimado: ${formatBRL(metrics.arr)}`} />
                <KpiCell label="Escolas Cadastradas" value={metrics.total} detail={`${metrics.activeSubs} assinaturas ativas`} />
                <KpiCell label="Em Teste Gratuito" value={metrics.trialActive} detail={`${metrics.trialExpiring} próximo(s) do fim`} />
                <KpiCell label="Taxa de Conversão" value={`${metrics.conversionRate}%`} detail={`Recebido: ${formatBRL(metrics.totalReceived)}`} />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
                <KpiCell label="Inadimplentes" value={metrics.overdue} />
                <KpiCell label="Suspensas" value={metrics.suspended} />
                <KpiCell label="Canceladas" value={metrics.canceled} />
                <KpiCell label="Pagamentos Pendentes" value={formatBRL(metrics.totalPending)} />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-8">
                <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">Receita Mensal Confirmada x Pendente</h3>
                  {revenueChartData.length > 0 ? (
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={revenueChartData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                          <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                          <YAxis tick={{ fontSize: 12 }} />
                          <Tooltip formatter={(val) => formatBRL(Number(val))} />
                          <Bar dataKey="confirmado" name="Confirmado" fill="#0B1F3A" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="pendente" name="Pendente" fill="#D97706" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <div className="h-64 flex items-center justify-center text-sm text-slate-500">
                      Nenhuma cobrança registrada ainda. Registre pagamentos na aba Financeiro PEAR.
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">Distribuição por Status de Assinatura</h3>
                  {statusChartData.length > 0 ? (
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={statusChartData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                            {statusChartData.map((_, i) => (
                              <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <div className="h-64 flex items-center justify-center text-sm text-slate-500">
                      Sem instituições cadastradas.
                    </div>
                  )}
                </div>
              </div>

              {/* Recent Schools Quick Access */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Instituições Recentes</h3>
                  <button onClick={() => setTab('schools')} className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline">
                    Ver todas
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 dark:bg-slate-950/60 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="text-left px-6 py-3 font-medium">Instituição</th>
                        <th className="text-left px-4 py-3 font-medium">Código</th>
                        <th className="text-left px-4 py-3 font-medium">Status</th>
                        <th className="text-right px-6 py-3 font-medium">Ação</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {schools.slice(0, 6).map((s) => (
                        <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="px-6 py-3">
                            <p className="font-semibold text-slate-900 dark:text-white">{s.name}</p>
                            <p className="text-xs text-slate-500">{[s.city, s.state].filter(Boolean).join('/') || 'Local não informado'}</p>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-400">{s.schoolCode}</td>
                          <td className="px-4 py-3">
                            <StatusText status={s.subscriptionStatus} />
                          </td>
                          <td className="px-6 py-3 text-right">
                            <button
                              onClick={() => onEnterSchool(s)}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline"
                            >
                              Acessar ambiente
                              <ExternalLink className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : null}

          {/* ================= SCHOOLS ================= */}
          {!loading && tab === 'schools' ? (
            <div>
              <SectionHeader
                title="Gestão de Escolas"
                subtitle="Cadastro multi-tenant, acompanhamento de teste gratuito e acesso auditado ao ambiente de cada instituição."
                actions={
                  <button onClick={() => setNewSchoolOpen(true)} className={btnPrimary}>
                    <Plus className="w-4 h-4" />
                    Cadastrar escola
                  </button>
                }
              />

              <div className="flex flex-col sm:flex-row gap-3 mb-5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    className={`${inputCls} pl-9`}
                    placeholder="Buscar por nome, CNPJ, código ou cidade..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
                <select
                  className={`${inputCls} sm:w-56`}
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="Todos">Todos os status</option>
                  <option value="TESTE ATIVO">TESTE ATIVO</option>
                  <option value="TESTE PRÓXIMO DO FIM">TESTE PRÓXIMO DO FIM</option>
                  <option value="TESTE ENCERRADO">TESTE ENCERRADO</option>
                  <option value="AGUARDANDO PAGAMENTO">AGUARDANDO PAGAMENTO</option>
                  <option value="ASSINATURA ATIVA">ASSINATURA ATIVA</option>
                  <option value="PAGAMENTO ATRASADO">PAGAMENTO ATRASADO</option>
                  <option value="SUSPENSA">SUSPENSA</option>
                  <option value="CANCELADA">CANCELADA</option>
                </select>
              </div>

              {filteredSchools.length === 0 ? (
                <EmptyState
                  title="Nenhuma instituição encontrada"
                  description="Ajuste os filtros ou cadastre a primeira escola para iniciar o período gratuito de 7 dias."
                  actionLabel="Cadastrar escola"
                  onAction={() => setNewSchoolOpen(true)}
                />
              ) : (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-50 dark:bg-slate-950/60 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="text-left px-5 py-3 font-medium">Escola</th>
                          <th className="text-left px-4 py-3 font-medium">Código / CNPJ</th>
                          <th className="text-left px-4 py-3 font-medium">Status</th>
                          <th className="text-left px-4 py-3 font-medium">Teste / Vencimento</th>
                          <th className="text-right px-5 py-3 font-medium">Ações</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {filteredSchools.map((s) => (
                          <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                            <td className="px-5 py-3.5">
                              <p className="font-semibold text-slate-900 dark:text-white">{s.name}</p>
                              <p className="text-xs text-slate-500">
                                {s.institutionType || 'Escola'} · {[s.city, s.state].filter(Boolean).join('/') || '—'}
                                {s.isSeedDemo ? ' · Inicial' : ''}
                              </p>
                            </td>
                            <td className="px-4 py-3.5 font-mono text-xs text-slate-600 dark:text-slate-400">
                              <p>{s.schoolCode}</p>
                              <p className="text-slate-400">{s.cnpj || 'CNPJ pendente'}</p>
                            </td>
                            <td className="px-4 py-3.5">
                              <StatusText status={s.subscriptionStatus} />
                            </td>
                            <td className="px-4 py-3.5 text-xs font-mono text-slate-600 dark:text-slate-400">
                              {s.subscriptionStatus === 'ASSINATURA ATIVA'
                                ? `Vence ${formatDateBR(s.subscriptionDueAt)}`
                                : `Fim teste: ${formatDateBR(s.trialEndsAt)} (${getTrialDaysLeft(s.trialEndsAt)}d)`}
                            </td>
                            <td className="px-5 py-3.5 text-right whitespace-nowrap">
                              {s.subscriptionStatus !== 'ASSINATURA ATIVA' ? (
                                <button
                                  onClick={() => handleChangeSchoolStatus(s, 'ASSINATURA ATIVA')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold mr-3 transition-colors"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Aprovar como Ativa
                                </button>
                              ) : null}
                              <button
                                onClick={() => openMeetingForSchool(s)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline mr-3"
                              >
                                <CalendarDays className="w-3.5 h-3.5" />
                                Reunião
                              </button>
                              <button
                                onClick={() => setSelectedSchool(s)}
                                className="text-xs font-medium text-slate-700 dark:text-slate-300 hover:underline mr-3"
                              >
                                Gerenciar
                              </button>
                              <button
                                onClick={() => onEnterSchool(s)}
                                className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline"
                              >
                                Entrar
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          ) : null}

          {/* ================= MEETINGS ================= */}
          {!loading && tab === 'meetings' ? (
            <div>
              <SectionHeader
                title="Reuniões com as Escolas"
                subtitle="Solicite e acompanhe reuniões de implantação, treinamento, renovação ou alinhamento direto com cada instituição."
                actions={
                  <button onClick={() => openMeetingForSchool()} className={btnPrimary}>
                    <CalendarDays className="w-4 h-4" />
                    Solicitar reunião
                  </button>
                }
              />

              {meetings.length === 0 ? (
                <EmptyState
                  title="Nenhuma reunião solicitada"
                  description="Solicite uma reunião com qualquer escola cadastrada. O aviso aparece no painel da escola e você pode também enviar o convite pelo WhatsApp."
                  actionLabel="Solicitar primeira reunião"
                  onAction={() => openMeetingForSchool()}
                />
              ) : (
                <div className="space-y-3">
                  {meetings.map((m) => {
                    const cleanPhone = (m.schoolPhone || '').replace(/\D/g, '');
                    const waPhone = cleanPhone.length >= 10 ? (cleanPhone.startsWith('55') ? cleanPhone : `55${cleanPhone}`) : '';
                    const waText = encodeURIComponent(
                      `Olá! Aqui é da equipe PEAR BRASIL. Solicitamos uma reunião sobre "${m.subject}" para ${formatDateBR(m.date)} às ${m.time} (${m.channel})${m.meetingLink ? ` — Link: ${m.meetingLink}` : ''}. Podemos confirmar?`
                    );
                    return (
                      <div key={m.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span className="font-semibold text-blue-700 dark:text-blue-400">{m.schoolName}</span>
                            <span>·</span>
                            <span className="font-mono">{formatDateBR(m.date)} às {m.time}</span>
                            <span>·</span>
                            <span>{m.channel}</span>
                          </div>
                          <h3 className="font-bold text-slate-900 dark:text-white">{m.subject}</h3>
                          {m.notes ? <p className="text-xs text-slate-600 dark:text-slate-300">{m.notes}</p> : null}
                          {m.meetingLink ? (
                            <a href={m.meetingLink} target="_blank" rel="noopener noreferrer" className="inline-block text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline">
                              Abrir link da reunião
                            </a>
                          ) : null}
                          {m.schoolReply ? (
                            <p className="text-xs text-emerald-700 dark:text-emerald-400 pt-1">
                              <strong>Resposta da escola:</strong> {m.schoolReply}
                            </p>
                          ) : null}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <StatusText status={m.status} />
                          {waPhone ? (
                            <a
                              href={`https://wa.me/${waPhone}?text=${waText}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={btnWhatsApp}
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              Avisar WhatsApp
                            </a>
                          ) : null}
                          {m.status !== 'Confirmada' && m.status !== 'Realizada' ? (
                            <button onClick={() => handleUpdateMeetingStatus(m, 'Confirmada')} className={btnSecondary}>
                              Confirmar
                            </button>
                          ) : null}
                          {m.status !== 'Realizada' ? (
                            <button onClick={() => handleUpdateMeetingStatus(m, 'Realizada')} className={btnSecondary}>
                              Concluir
                            </button>
                          ) : null}
                          <button
                            onClick={async () => {
                              await deletePlatformMeeting(m.id);
                              showToast('Reunião removida.');
                              loadAll();
                            }}
                            className="p-2 text-slate-400 hover:text-red-600"
                            aria-label="Excluir reunião"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : null}

          {/* ================= FINANCE PEAR ================= */}
          {!loading && tab === 'finance' ? (
            <div>
              <SectionHeader
                title="Controle Financeiro PEAR BRASIL"
                subtitle="Gestão de assinaturas (R$ 359,99/mês). A assinatura somente é ativada após confirmação manual do pagamento."
                actions={
                  <button
                    onClick={() => {
                      setPaymentForm((prev) => ({ ...prev, schoolId: schools[0]?.id || '', amount: String(settings.monthlyPrice) }));
                      setNewPaymentOpen(true);
                    }}
                    className={btnPrimary}
                  >
                    <Plus className="w-4 h-4" />
                    Registrar pagamento
                  </button>
                }
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                <KpiCell accent label="Total Confirmado" value={formatBRL(metrics.totalReceived)} />
                <KpiCell label="Pendente / Em Análise" value={formatBRL(metrics.totalPending)} />
                <KpiCell label="Assinaturas Ativas" value={`${metrics.activeSubs} × ${formatBRL(settings.monthlyPrice)}`} />
              </div>

              {payments.length === 0 ? (
                <EmptyState
                  title="Nenhuma cobrança registrada"
                  description="Registre pagamentos recebidos via WhatsApp para confirmar manualmente e ativar as assinaturas das escolas."
                  actionLabel="Registrar primeira cobrança"
                  onAction={() => {
                    setPaymentForm((prev) => ({ ...prev, schoolId: schools[0]?.id || '' }));
                    setNewPaymentOpen(true);
                  }}
                />
              ) : (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-50 dark:bg-slate-950/60 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="text-left px-5 py-3 font-medium">Escola</th>
                          <th className="text-left px-4 py-3 font-medium">Competência</th>
                          <th className="text-right px-4 py-3 font-medium">Valor</th>
                          <th className="text-left px-4 py-3 font-medium">Status</th>
                          <th className="text-left px-4 py-3 font-medium">Comprovante</th>
                          <th className="text-right px-5 py-3 font-medium">Ação</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {payments.map((p) => (
                          <tr key={p.id}>
                            <td className="px-5 py-3 font-semibold">{p.schoolName}</td>
                            <td className="px-4 py-3 font-mono text-xs">{p.referenceMonth}</td>
                            <td className="px-4 py-3 font-mono text-xs text-right">{formatBRL(p.amount)}</td>
                            <td className="px-4 py-3">
                              <StatusText status={p.status} />
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-500">{p.receiptRef || p.paymentMethod || '—'}</td>
                            <td className="px-5 py-3 text-right whitespace-nowrap">
                              {p.status !== 'Confirmado' ? (
                                <button
                                  onClick={() => handleConfirmPayment(p)}
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Confirmar e ativar
                                </button>
                              ) : (
                                <span className="text-xs text-slate-400">
                                  Confirmado em {formatDateBR(p.confirmedAt)}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          ) : null}

          {/* ================= SUPPORT ================= */}
          {!loading && tab === 'support' ? (
            <div>
              <SectionHeader
                title="Chamados de Suporte"
                subtitle="Atendimento centralizado às instituições cadastradas na plataforma."
              />
              {tickets.length === 0 ? (
                <EmptyState
                  title="Nenhum chamado aberto"
                  description="Quando uma escola abrir um chamado de suporte no painel escolar, ele aparecerá aqui."
                />
              ) : (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 dark:bg-slate-950/60 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="text-left px-5 py-3 font-medium">Assunto</th>
                        <th className="text-left px-4 py-3 font-medium">Escola</th>
                        <th className="text-left px-4 py-3 font-medium">Categoria</th>
                        <th className="text-left px-4 py-3 font-medium">Status</th>
                        <th className="text-right px-5 py-3 font-medium">Ação</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {tickets.map((t) => (
                        <tr key={t.id}>
                          <td className="px-5 py-3 font-semibold">{t.subject}</td>
                          <td className="px-4 py-3 text-xs">{t.schoolName}</td>
                          <td className="px-4 py-3 text-xs text-slate-500">{t.category}</td>
                          <td className="px-4 py-3"><StatusText status={t.status} /></td>
                          <td className="px-5 py-3 text-right">
                            <button
                              onClick={() => setSelectedTicket(t)}
                              className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline"
                            >
                              Atender
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : null}

          {/* ================= AUDIT ================= */}
          {!loading && tab === 'audit' ? (
            <div>
              <SectionHeader
                title="Trilha de Auditoria"
                subtitle="Registro imutável de ações administrativas, acessos entre ambientes, confirmações financeiras e alterações comerciais."
              />
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 dark:bg-slate-950/60 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="text-left px-5 py-3 font-medium">Data</th>
                        <th className="text-left px-4 py-3 font-medium">Usuário</th>
                        <th className="text-left px-4 py-3 font-medium">Ação</th>
                        <th className="text-left px-4 py-3 font-medium">Detalhes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {auditLogs.map((a) => (
                        <tr key={a.id}>
                          <td className="px-5 py-3 font-mono text-xs text-slate-500 whitespace-nowrap">
                            {a.createdAt ? new Date(a.createdAt).toLocaleString('pt-BR') : '—'}
                          </td>
                          <td className="px-4 py-3 text-xs">{a.actorEmail || a.actorUid}</td>
                          <td className="px-4 py-3 text-xs font-medium">{a.action}</td>
                          <td className="px-4 py-3 text-xs text-slate-500">{a.details || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : null}

          {/* ================= CENTRAL DOCUMENTS ================= */}
          {!loading && tab === 'documents' ? (
            <AdminDocumentStudio
              profile={profile}
              settings={settings}
              schools={schools}
              onToast={showToast}
            />
          ) : null}

          {/* ================= ADMIN TEAM ================= */}
          {!loading && tab === 'team' ? (
            <AdminTeamView profile={profile} onToast={showToast} />
          ) : null}

          {/* ================= SETTINGS ================= */}
          {!loading && tab === 'settings' ? (
            <div className="max-w-3xl">
              <SectionHeader
                title="Configurações Comerciais Gerais"
                subtitle="Ajuste os parâmetros comerciais da PEAR BRASIL sem editar o código. Todas as alterações são auditadas."
              />
              <form
                onSubmit={handleSaveSettings}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FieldLabel label="Nome do Produto">
                    <input
                      className={inputCls}
                      value={settingsForm.productName}
                      onChange={(e) => setSettingsForm({ ...settingsForm, productName: e.target.value })}
                    />
                  </FieldLabel>
                  <FieldLabel label="Empresa Responsável">
                    <input
                      className={inputCls}
                      value={settingsForm.companyName}
                      onChange={(e) => setSettingsForm({ ...settingsForm, companyName: e.target.value })}
                    />
                  </FieldLabel>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <FieldLabel label="Valor Mensal Único (R$)">
                    <input
                      type="number"
                      step="0.01"
                      className={inputCls}
                      value={settingsForm.monthlyPrice}
                      onChange={(e) => setSettingsForm({ ...settingsForm, monthlyPrice: Number(e.target.value) })}
                    />
                  </FieldLabel>
                  <FieldLabel label="Dias de Teste Gratuito">
                    <input
                      type="number"
                      className={inputCls}
                      value={settingsForm.trialDays}
                      onChange={(e) => setSettingsForm({ ...settingsForm, trialDays: Number(e.target.value) })}
                    />
                  </FieldLabel>
                  <FieldLabel label="WhatsApp Comercial (somente dígitos)">
                    <input
                      className={inputCls}
                      value={settingsForm.whatsappNumber}
                      onChange={(e) => setSettingsForm({ ...settingsForm, whatsappNumber: e.target.value })}
                    />
                  </FieldLabel>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FieldLabel label="Exibição do WhatsApp">
                    <input
                      className={inputCls}
                      value={settingsForm.whatsappDisplay}
                      onChange={(e) => setSettingsForm({ ...settingsForm, whatsappDisplay: e.target.value })}
                    />
                  </FieldLabel>
                  <FieldLabel label="E-mail de Suporte">
                    <input
                      className={inputCls}
                      value={settingsForm.supportEmail}
                      onChange={(e) => setSettingsForm({ ...settingsForm, supportEmail: e.target.value })}
                    />
                  </FieldLabel>
                </div>

                <FieldLabel label="Política de Suspensão">
                  <textarea
                    rows={3}
                    className={inputCls}
                    value={settingsForm.suspensionPolicy}
                    onChange={(e) => setSettingsForm({ ...settingsForm, suspensionPolicy: e.target.value })}
                  />
                </FieldLabel>

                <FieldLabel label="Política de Cancelamento e Retenção (LGPD)">
                  <textarea
                    rows={3}
                    className={inputCls}
                    value={settingsForm.cancellationPolicy}
                    onChange={(e) => setSettingsForm({ ...settingsForm, cancellationPolicy: e.target.value })}
                  />
                </FieldLabel>

                <div className="pt-2">
                  <button type="submit" className={btnPrimary}>
                    Salvar configurações comerciais
                  </button>
                </div>
              </form>
            </div>
          ) : null}
        </main>
      </div>

      {/* Modal: New School */}
      <Modal open={newSchoolOpen} onClose={() => setNewSchoolOpen(false)} title="Cadastrar Nova Instituição" subtitle={`Inicia automaticamente ${settings.trialDays} dias de teste gratuito com todas as funcionalidades.`}>
        <form onSubmit={handleCreateSchool} className="space-y-4">
          <FieldLabel label="Nome da escola" required>
            <input className={inputCls} value={schoolForm.name} onChange={(e) => setSchoolForm({ ...schoolForm, name: e.target.value })} required />
          </FieldLabel>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FieldLabel label="Razão social">
              <input className={inputCls} value={schoolForm.corporateName} onChange={(e) => setSchoolForm({ ...schoolForm, corporateName: e.target.value })} />
            </FieldLabel>
            <FieldLabel label="CNPJ">
              <input className={inputCls} value={schoolForm.cnpj} onChange={(e) => setSchoolForm({ ...schoolForm, cnpj: e.target.value })} />
            </FieldLabel>
          </div>
          <FieldLabel label="Tipo de Unidade">
            <select
              className={inputCls}
              value={schoolForm.institutionType}
              onChange={(e) => setSchoolForm({ ...schoolForm, institutionType: e.target.value })}
            >
              <option>Escola Particular</option>
              <option>Escola Filantrópica</option>
              <option>Escola Pública</option>
              <option>Centro Educacional</option>
              <option>Educação Infantil</option>
              <option>Curso Profissionalizante</option>
            </select>
          </FieldLabel>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FieldLabel label="Diretor(a)">
              <input className={inputCls} value={schoolForm.directorName} onChange={(e) => setSchoolForm({ ...schoolForm, directorName: e.target.value })} />
            </FieldLabel>
            <FieldLabel label="Telefone / WhatsApp">
              <input className={inputCls} value={schoolForm.phone} onChange={(e) => setSchoolForm({ ...schoolForm, phone: e.target.value })} />
            </FieldLabel>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div className="col-span-2">
              <FieldLabel label="Cidade">
                <input className={inputCls} value={schoolForm.city} onChange={(e) => setSchoolForm({ ...schoolForm, city: e.target.value })} />
              </FieldLabel>
            </div>
            <FieldLabel label="UF">
              <input className={inputCls} maxLength={2} value={schoolForm.state} onChange={(e) => setSchoolForm({ ...schoolForm, state: e.target.value.toUpperCase() })} />
            </FieldLabel>
          </div>
          <FieldLabel label="Observações administrativas">
            <textarea rows={2} className={inputCls} value={schoolForm.notes} onChange={(e) => setSchoolForm({ ...schoolForm, notes: e.target.value })} />
          </FieldLabel>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setNewSchoolOpen(false)} className={btnSecondary}>Cancelar</button>
            <button type="submit" className={btnPrimary}>Cadastrar e iniciar teste</button>
          </div>
        </form>
      </Modal>

      {/* Modal: Manage School Details */}
      <Modal
        open={Boolean(selectedSchool)}
        onClose={() => setSelectedSchool(null)}
        title={selectedSchool?.name || ''}
        subtitle={selectedSchool ? `${selectedSchool.schoolCode} · ${selectedSchool.cnpj || 'CNPJ não informado'}` : ''}
      >
        {selectedSchool ? (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 text-xs border-b border-slate-200 dark:border-slate-800 pb-4">
              <div><span className="text-slate-500">Status atual:</span> <div className="mt-1"><StatusText status={selectedSchool.subscriptionStatus} /></div></div>
              <div><span className="text-slate-500">Fim do teste:</span> <p className="font-mono mt-1">{formatDateBR(selectedSchool.trialEndsAt)}</p></div>
              <div><span className="text-slate-500">Diretor(a):</span> <p className="mt-1">{selectedSchool.directorName || '—'}</p></div>
              <div><span className="text-slate-500">Contato:</span> <p className="mt-1">{selectedSchool.phone || selectedSchool.email || '—'}</p></div>
            </div>

            {selectedSchool.subscriptionStatus !== 'ASSINATURA ATIVA' ? (
              <button
                onClick={() => handleChangeSchoolStatus(selectedSchool, 'ASSINATURA ATIVA')}
                className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <CheckCircle2 className="w-4 h-4" />
                Aprovar como Assinatura Ativa (30 dias)
              </button>
            ) : null}

            <div>
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">Alterar estado da assinatura</p>
              <div className="flex flex-wrap gap-2">
                {(['TESTE ATIVO', 'AGUARDANDO PAGAMENTO', 'ASSINATURA ATIVA', 'PAGAMENTO ATRASADO', 'SUSPENSA', 'CANCELADA'] as SubscriptionStatus[]).map((st) => (
                  <button
                    key={st}
                    onClick={() => handleChangeSchoolStatus(selectedSchool, st)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                      selectedSchool.subscriptionStatus === st
                        ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                        : 'border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <div className="flex flex-wrap gap-2">
                <a
                  href={buildWhatsAppHireUrl(selectedSchool, 'renew', settings.whatsappNumber, settings.monthlyPrice)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={btnWhatsApp}
                >
                  <MessageCircle className="w-4 h-4" />
                  Contatar no WhatsApp
                </a>
                <button
                  onClick={() => {
                    const target = selectedSchool;
                    setSelectedSchool(null);
                    openMeetingForSchool(target);
                  }}
                  className={btnSecondary}
                >
                  <CalendarDays className="w-4 h-4" />
                  Pedir reunião
                </button>
              </div>
              <button onClick={() => onEnterSchool(selectedSchool)} className={btnPrimary}>
                <ExternalLink className="w-4 h-4" />
                Acessar ambiente da escola
              </button>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Modal: New Platform Payment */}
      <Modal open={newPaymentOpen} onClose={() => setNewPaymentOpen(false)} title="Registrar Pagamento / Cobrança" subtitle="Somente o status 'Confirmado' ativa automaticamente a assinatura da escola.">
        <form onSubmit={handleCreatePayment} className="space-y-4">
          <FieldLabel label="Instituição" required>
            <select
              className={inputCls}
              value={paymentForm.schoolId}
              onChange={(e) => setPaymentForm({ ...paymentForm, schoolId: e.target.value })}
              required
            >
              <option value="">Selecione...</option>
              {schools.map((s) => (
                <option key={s.id} value={s.id}>{s.name} ({s.schoolCode})</option>
              ))}
            </select>
          </FieldLabel>
          <div className="grid grid-cols-2 gap-4">
            <FieldLabel label="Competência">
              <input type="month" className={inputCls} value={paymentForm.referenceMonth} onChange={(e) => setPaymentForm({ ...paymentForm, referenceMonth: e.target.value })} />
            </FieldLabel>
            <FieldLabel label="Valor (R$)">
              <input type="number" step="0.01" className={inputCls} value={paymentForm.amount} onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })} />
            </FieldLabel>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FieldLabel label="Status">
              <select
                className={inputCls}
                value={paymentForm.status}
                onChange={(e) => setPaymentForm({ ...paymentForm, status: e.target.value as PlatformPaymentStatus })}
              >
                <option value="Pendente">Pendente</option>
                <option value="Aguardando comprovante">Aguardando comprovante</option>
                <option value="Em análise">Em análise</option>
                <option value="Confirmado">Confirmado (Ativa assinatura)</option>
                <option value="Recusado">Recusado</option>
                <option value="Vencido">Vencido</option>
                <option value="Estornado">Estornado</option>
              </select>
            </FieldLabel>
            <FieldLabel label="Meio informado">
              <input className={inputCls} value={paymentForm.paymentMethod} onChange={(e) => setPaymentForm({ ...paymentForm, paymentMethod: e.target.value })} />
            </FieldLabel>
          </div>
          <FieldLabel label="Referência do comprovante">
            <input className={inputCls} placeholder="Nº do comprovante ou data de envio no WhatsApp" value={paymentForm.receiptRef} onChange={(e) => setPaymentForm({ ...paymentForm, receiptRef: e.target.value })} />
          </FieldLabel>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setNewPaymentOpen(false)} className={btnSecondary}>Cancelar</button>
            <button type="submit" className={btnPrimary}>Salvar registro</button>
          </div>
        </form>
      </Modal>

      {/* Modal: Support Ticket Reply */}
      <Modal
        open={Boolean(selectedTicket)}
        onClose={() => setSelectedTicket(null)}
        title={selectedTicket?.subject || 'Atendimento'}
        subtitle={selectedTicket ? `${selectedTicket.schoolName} · ${selectedTicket.category}` : ''}
      >
        {selectedTicket ? (
          <div className="space-y-4">
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm">
              <p className="text-xs text-slate-500 mb-1">{selectedTicket.authorEmail}</p>
              <p>{selectedTicket.description}</p>
            </div>
            {(selectedTicket.messages || []).map((m) => (
              <div key={m.id} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 text-xs">
                <p className="font-semibold text-blue-700 dark:text-blue-400">{m.authorRole} · {m.authorEmail}</p>
                <p className="mt-1 text-sm text-slate-800 dark:text-slate-200">{m.text}</p>
              </div>
            ))}
            <form onSubmit={handleReplyTicket} className="space-y-3 pt-2">
              <textarea
                rows={3}
                className={inputCls}
                placeholder="Digite a resposta da equipe PEAR BRASIL..."
                value={ticketReply}
                onChange={(e) => setTicketReply(e.target.value)}
              />
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await updateSupportTicket(selectedTicket.id, { status: 'Encerrado' });
                    showToast('Chamado encerrado.');
                    setSelectedTicket(null);
                    loadAll();
                  }}
                  className={btnSecondary}
                >
                  <ShieldAlert className="w-4 h-4" />
                  Encerrar chamado
                </button>
                <button type="submit" className={btnPrimary}>Enviar resposta</button>
              </div>
            </form>
          </div>
        ) : null}
      </Modal>

      {/* Modal: Request Meeting with School */}
      <Modal
        open={newMeetingOpen}
        onClose={() => setNewMeetingOpen(false)}
        title="Solicitar Reunião com Escola"
        subtitle="A solicitação fica visível no painel da escola e permite enviar o convite diretamente pelo WhatsApp."
      >
        <form onSubmit={handleCreateMeeting} className="space-y-4">
          <FieldLabel label="Instituição" required>
            <select
              className={inputCls}
              value={meetingForm.schoolId}
              onChange={(e) => setMeetingForm({ ...meetingForm, schoolId: e.target.value })}
              required
            >
              <option value="">Selecione a escola...</option>
              {schools.map((s) => (
                <option key={s.id} value={s.id}>{s.name} ({s.schoolCode})</option>
              ))}
            </select>
          </FieldLabel>
          <FieldLabel label="Assunto / Pauta" required>
            <input
              className={inputCls}
              value={meetingForm.subject}
              onChange={(e) => setMeetingForm({ ...meetingForm, subject: e.target.value })}
              placeholder="Ex.: Treinamento da equipe e importação de alunos"
              required
            />
          </FieldLabel>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <FieldLabel label="Data" required>
              <input
                type="date"
                className={inputCls}
                value={meetingForm.date}
                onChange={(e) => setMeetingForm({ ...meetingForm, date: e.target.value })}
                required
              />
            </FieldLabel>
            <FieldLabel label="Horário" required>
              <input
                type="time"
                className={inputCls}
                value={meetingForm.time}
                onChange={(e) => setMeetingForm({ ...meetingForm, time: e.target.value })}
                required
              />
            </FieldLabel>
            <FieldLabel label="Canal">
              <select
                className={inputCls}
                value={meetingForm.channel}
                onChange={(e) => setMeetingForm({ ...meetingForm, channel: e.target.value as PlatformMeeting['channel'] })}
              >
                <option>Google Meet</option>
                <option>Zoom</option>
                <option>WhatsApp / Vídeo</option>
                <option>Presencial</option>
                <option>Telefone</option>
              </select>
            </FieldLabel>
          </div>
          <FieldLabel label="Link da reunião (opcional)">
            <input
              className={inputCls}
              placeholder="https://meet.google.com/..."
              value={meetingForm.meetingLink}
              onChange={(e) => setMeetingForm({ ...meetingForm, meetingLink: e.target.value })}
            />
          </FieldLabel>
          <FieldLabel label="Observações / Mensagem">
            <textarea
              rows={3}
              className={inputCls}
              placeholder="Detalhes da pauta ou orientações para a direção da escola..."
              value={meetingForm.notes}
              onChange={(e) => setMeetingForm({ ...meetingForm, notes: e.target.value })}
            />
          </FieldLabel>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setNewMeetingOpen(false)} className={btnSecondary}>Cancelar</button>
            <button type="submit" className={btnPrimary}>Enviar solicitação</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
