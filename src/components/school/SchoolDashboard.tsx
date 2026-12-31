import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  BookOpen,
  Briefcase,
  Bus,
  Calendar,
  CalendarDays,
  ClipboardCheck,
  Clock,
  CreditCard,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  HeartHandshake,
  Laptop,
  LayoutDashboard,
  LifeBuoy,
  Lock,
  LogOut,
  Menu,
  MessageCircle,
  MessageSquare,
  Moon,
  Newspaper,
  Package,
  ScanBarcode,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sun,
  TrendingUp,
  UserCheck,
  Users,
  UtensilsCrossed,
  Wallet,
  X,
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
import {
  listPlatformMeetings,
  listSchoolCollection,
  listSupportTickets,
  updatePlatformMeeting,
} from '../../lib/firestoreApi';
import {
  Announcement,
  AttendanceRecord,
  CanteenProduct,
  CanteenSale,
  CrmLead,
  GradeEntry,
  Guardian,
  IssuedDocument,
  LessonPlan,
  LibraryBook,
  LibraryLoan,
  PlatformMeeting,
  PlatformSettings,
  ROLE_LABELS,
  ScheduleSlot,
  School,
  SchoolClass,
  SchoolEvent,
  SchoolInvoice,
  StaffMember,
  Student,
  StudentHealth,
  StudentWallet,
  Subject,
  SupportTicket,
  TranscriptRecord,
  UserProfile,
  VisitorRecord,
  buildWhatsAppHireUrl,
  formatBRL,
  getTrialDaysLeft,
} from '../../types/pear';
import { KpiCell, SectionHeader, StatusText, btnPrimary, btnSecondary, btnWhatsApp } from '../ui/PearUI';
import { DocumentStudio } from './DocumentStudio';
import {
  CanteenView,
  CommunicationView,
  CrmView,
  GatehouseView,
  LibraryView,
  ReportsView,
  SchoolFinanceView,
  SchoolSettingsView,
  SubscriptionView,
  SupportView,
} from './OperationsModules';
import {
  AccessLog,
  AssignmentSubmission,
  AssignmentTask,
  HrTimeLog,
  IncidentRecord,
  InstitutionalDoc,
  InventoryItem,
  MaintenanceTicket,
  PickupQueueItem,
  QuestionBankItem,
  SchoolAsset,
  SocialPost,
  SoeConfidentialRecord,
  StudentRequestItem,
  TransportLog,
  TransportRoute,
  VirtualMaterial,
} from '../../types/expansion';
import { HrTimeView } from './HrTimeView';
import { AccessTurnstileView } from './AccessTurnstileView';
import { computeRiskAlerts } from '../../lib/academicAnalytics';
import { canProfileAccessModule } from '../../lib/staffPermissions';
import { InventoryAssetsView } from './InventoryAssetsView';
import { LogisticsView } from './LogisticsView';
import { PearChatView } from './PearChatView';
import { PearSocialView } from './PearSocialView';
import { PortalView } from './PortalView';
import { ChatReportItem, PortalModerationView } from './PortalModerationView';
import { AcademicView, DiaryView, GradesView, SecretariatView } from './SecretariatModules';
import { SoeIncidentsView } from './SoeIncidentsView';
import { TeacherPortalView } from './TeacherPortalView';
import { VirtualClassroomView } from './VirtualClassroomView';

type SchoolTab =
  | 'dashboard'
  | 'secretariat'
  | 'documents'
  | 'academic'
  | 'diary'
  | 'grades'
  | 'teacher_portal'
  | 'ava'
  | 'social'
  | 'chat'
  | 'soe'
  | 'logistics'
  | 'inventory'
  | 'hr'
  | 'moderation'
  | 'finance'
  | 'communication'
  | 'crm'
  | 'library'
  | 'canteen'
  | 'gatehouse'
  | 'turnstile'
  | 'reports'
  | 'portal_student'
  | 'portal_guardian'
  | 'subscription'
  | 'support'
  | 'settings';

interface SchoolDashboardProps {
  school: School;
  profile: UserProfile;
  settings: PlatformSettings;
  isSuperAdminViewing: boolean;
  onBackToAdmin?: () => void;
  onSchoolUpdated: (s: School) => void;
  darkMode: boolean;
  onToggleDark: () => void;
  onSignOut: () => void;
  initialTab?: SchoolTab;
}

export const SchoolDashboard: React.FC<SchoolDashboardProps> = ({
  school,
  profile,
  settings,
  isSuperAdminViewing,
  onBackToAdmin,
  onSchoolUpdated,
  darkMode,
  onToggleDark,
  onSignOut,
  initialTab = 'dashboard',
}) => {
  const [tab, setTab] = useState<SchoolTab>(initialTab);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // School-scoped isolated collections
  const [students, setStudents] = useState<Student[]>([]);
  const [guardians, setGuardians] = useState<Guardian[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [schedules, setSchedules] = useState<ScheduleSlot[]>([]);
  const [events, setEvents] = useState<SchoolEvent[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [grades, setGrades] = useState<GradeEntry[]>([]);
  const [transcripts, setTranscripts] = useState<TranscriptRecord[]>([]);
  const [lessonPlans, setLessonPlans] = useState<LessonPlan[]>([]);
  const [issuedDocs, setIssuedDocs] = useState<IssuedDocument[]>([]);
  const [invoices, setInvoices] = useState<SchoolInvoice[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [leads, setLeads] = useState<CrmLead[]>([]);
  const [books, setBooks] = useState<LibraryBook[]>([]);
  const [loans, setLoans] = useState<LibraryLoan[]>([]);
  const [products, setProducts] = useState<CanteenProduct[]>([]);
  const [sales, setSales] = useState<CanteenSale[]>([]);
  const [wallets, setWallets] = useState<StudentWallet[]>([]);
  const [visitors, setVisitors] = useState<VisitorRecord[]>([]);
  const [healthRecords, setHealthRecords] = useState<StudentHealth[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [platformMeetings, setPlatformMeetings] = useState<PlatformMeeting[]>([]);

  // Expansion school-scoped collections
  const [questions, setQuestions] = useState<QuestionBankItem[]>([]);
  const [virtualMaterials, setVirtualMaterials] = useState<VirtualMaterial[]>([]);
  const [assignments, setAssignments] = useState<AssignmentTask[]>([]);
  const [submissions, setSubmissions] = useState<AssignmentSubmission[]>([]);
  const [incidents, setIncidents] = useState<IncidentRecord[]>([]);
  const [soeRecords, setSoeRecords] = useState<SoeConfidentialRecord[]>([]);
  const [pickupQueue, setPickupQueue] = useState<PickupQueueItem[]>([]);
  const [transportRoutes, setTransportRoutes] = useState<TransportRoute[]>([]);
  const [transportLogs, setTransportLogs] = useState<TransportLog[]>([]);
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [assets, setAssets] = useState<SchoolAsset[]>([]);
  const [maintenanceTickets, setMaintenanceTickets] = useState<MaintenanceTicket[]>([]);
  const [hrLogs, setHrLogs] = useState<HrTimeLog[]>([]);
  const [socialPosts, setSocialPosts] = useState<SocialPost[]>([]);
  const [institutionalDocs, setInstitutionalDocs] = useState<InstitutionalDoc[]>([]);
  const [chatReports, setChatReports] = useState<ChatReportItem[]>([]);
  const [studentRequests, setStudentRequests] = useState<StudentRequestItem[]>([]);
  const [accessLogs, setAccessLogs] = useState<AccessLog[]>([]);

  const showToast = useCallback((text: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  }, []);

  const loadSchoolData = useCallback(async () => {
    setLoading(true);
    try {
      const safe = <T extends { id: string }>(col: string, max = 60) =>
        listSchoolCollection<T>(school.id, col, max).catch(() => [] as T[]);

      const [
        st, gd, sf, cl, sb, sc, ev, at, gr, tr, lp, dc, inv, an, ld, bk, ln, pr, sl, wl, vs, hl, tk,
      ] = await Promise.all([
        safe<Student>('students', 100),
        safe<Guardian>('guardians', 100),
        safe<StaffMember>('staff', 100),
        safe<SchoolClass>('classes', 100),
        safe<Subject>('subjects', 100),
        safe<ScheduleSlot>('schedules', 100),
        safe<SchoolEvent>('events', 100),
        safe<AttendanceRecord>('attendance', 200),
        safe<GradeEntry>('grades', 200),
        safe<TranscriptRecord>('transcripts', 100),
        safe<LessonPlan>('lesson_plans', 100),
        safe<IssuedDocument>('documents', 100),
        safe<SchoolInvoice>('invoices', 100),
        safe<Announcement>('announcements', 100),
        safe<CrmLead>('leads', 100),
        safe<LibraryBook>('library_books', 100),
        safe<LibraryLoan>('library_loans', 100),
        safe<CanteenProduct>('canteen_products', 100),
        safe<CanteenSale>('canteen_sales', 100),
        safe<StudentWallet>('wallets', 100),
        safe<VisitorRecord>('visitors', 100),
        safe<StudentHealth>('student_health', 100),
        listSupportTickets(school.id).catch(() => [] as SupportTicket[]),
      ]);
      setStudents(st);
      setGuardians(gd);
      setStaff(sf);
      setClasses(cl);
      setSubjects(sb);
      setSchedules(sc);
      setEvents(ev);
      setAttendance(at);
      setGrades(gr);
      setTranscripts(tr);
      setLessonPlans(lp);
      setIssuedDocs(dc);
      setInvoices(inv);
      setAnnouncements(an);
      setLeads(ld);
      setBooks(bk);
      setLoans(ln);
      setProducts(pr);
      setSales(sl);
      setWallets(wl);
      setVisitors(vs);
      setHealthRecords(hl);
      setTickets(tk);

      // Load expansion collections gracefully (quota-bounded, role-safe)

      const [
        qb, vm, asg, sub, inc, soe, pk, trt, tlg, invt, ast, mt, hrl, soc, idoc, crp, srq, pmt, acl,
      ] = await Promise.all([
        safe<QuestionBankItem>('question_bank'),
        safe<VirtualMaterial>('virtual_materials'),
        safe<AssignmentTask>('assignments'),
        safe<AssignmentSubmission>('submissions'),
        safe<IncidentRecord>('incidents'),
        safe<SoeConfidentialRecord>('soe_records'),
        safe<PickupQueueItem>('pickup_queue'),
        safe<TransportRoute>('transport_routes'),
        safe<TransportLog>('transport_logs'),
        safe<InventoryItem>('inventory_items'),
        safe<SchoolAsset>('assets'),
        safe<MaintenanceTicket>('maintenance_tickets'),
        safe<HrTimeLog>('hr_logs'),
        safe<SocialPost>('social_posts'),
        safe<InstitutionalDoc>('institutional_docs'),
        safe<ChatReportItem>('chat_reports'),
        safe<StudentRequestItem>('student_requests'),
        listPlatformMeetings(school.id).catch(() => [] as PlatformMeeting[]),
        safe<AccessLog>('access_logs', 200),
      ]);
      setQuestions(qb);
      setVirtualMaterials(vm);
      setAssignments(asg);
      setSubmissions(sub);
      setIncidents(inc);
      setSoeRecords(soe);
      setPickupQueue(pk);
      setTransportRoutes(trt);
      setTransportLogs(tlg);
      setInventoryItems(invt);
      setAssets(ast);
      setMaintenanceTickets(mt);
      setHrLogs(hrl);
      setSocialPosts(soc);
      setInstitutionalDocs(idoc);
      setChatReports(crp);
      setStudentRequests(srq);
      setPlatformMeetings(pmt);
      setAccessLogs(acl);
    } catch (err) {
      console.error(err);
      showToast('Erro ao sincronizar dados da escola.', 'err');
    } finally {
      setLoading(false);
    }
  }, [school.id, showToast]);

  useEffect(() => {
    loadSchoolData();
  }, [loadSchoolData]);

  // Commercial lock check: NEVER delete data; only pause operational access when expired/suspended
  const daysLeft = getTrialDaysLeft(school.trialEndsAt);
  const isBlocked =
    !isSuperAdminViewing &&
    (school.subscriptionStatus === 'TESTE ENCERRADO' ||
      school.subscriptionStatus === 'SUSPENSA' ||
      school.subscriptionStatus === 'CANCELADA' ||
      ((school.subscriptionStatus === 'TESTE ATIVO' || school.subscriptionStatus === 'TESTE PRÓXIMO DO FIM') &&
        daysLeft <= 0 &&
        Boolean(school.trialEndsAt)));

  const isModuleAllowed = useCallback(
    (t: SchoolTab) => canProfileAccessModule(profile, t, isSuperAdminViewing),
    [profile, isSuperAdminViewing]
  );

  const canAccessTab = useCallback(
    (t: SchoolTab) => {
      if (isBlocked) {
        return t === 'subscription' || t === 'support' || (t === 'reports' && isModuleAllowed('reports'));
      }
      return isModuleAllowed(t);
    },
    [isBlocked, isModuleAllowed]
  );

  const kpis = useMemo(() => {
    const revPaid = invoices.filter((i) => i.type === 'Receita' && i.status === 'Pago').reduce((a, b) => a + b.netAmount, 0);
    const revPend = invoices.filter((i) => i.type === 'Receita' && ['Pendente', 'Vencido'].includes(i.status)).reduce((a, b) => a + b.netAmount, 0);
    const avgAtt =
      attendance.length > 0
        ? (attendance.filter((a) => a.status === 'P' || a.status === 'J').length / attendance.length) * 100
        : 100;
    return { revPaid, revPend, avgAtt };
  }, [invoices, attendance]);

  const riskAlerts = useMemo(
    () => computeRiskAlerts(school, students, grades, attendance),
    [school, students, grades, attendance]
  );

  const navGroups: Array<{ label: string; items: Array<{ id: SchoolTab; label: string; icon: React.ComponentType<{ className?: string }> }> }> = useMemo(() => [
    {
      label: 'Principal',
      items: [
        { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { id: 'documents', label: 'Documentos & Histórico', icon: FileText },
        { id: 'secretariat', label: 'Secretaria & Matrículas', icon: Users },
      ],
    },
    {
      label: 'Acadêmico & Portais',
      items: [
        { id: 'teacher_portal', label: 'Portal do Professor', icon: Briefcase },
        { id: 'academic', label: 'Turmas & Grade', icon: Calendar },
        { id: 'diary', label: 'Diário de Classe', icon: ClipboardCheck },
        { id: 'grades', label: 'Notas & Pedagógico', icon: GraduationCap },
        { id: 'ava', label: 'AVA / PEAR STUDY', icon: Laptop },
        { id: 'social', label: 'PEAR SOCIAL', icon: Newspaper },
        { id: 'chat', label: 'PEAR CHAT', icon: MessageCircle },
        { id: 'soe', label: 'SOE & Ocorrências', icon: HeartHandshake },
      ],
    },
    {
      label: 'Operação & Logística',
      items: [
        { id: 'finance', label: 'Financeiro Escolar', icon: Wallet },
        { id: 'logistics', label: 'Logística & Saída', icon: Bus },
        { id: 'inventory', label: 'Estoque & Patrimônio', icon: Package },
        { id: 'hr', label: 'RH Docente', icon: Clock },
        { id: 'communication', label: 'Comunicação', icon: MessageSquare },
        { id: 'crm', label: 'CRM & Captação', icon: TrendingUp },
        { id: 'library', label: 'Biblioteca', icon: BookOpen },
        { id: 'canteen', label: 'Cantina & Carteira', icon: UtensilsCrossed },
        { id: 'turnstile', label: 'Catraca & Crachás', icon: ScanBarcode },
        { id: 'gatehouse', label: 'Portaria', icon: UserCheck },
        { id: 'reports', label: 'Relatórios & BI', icon: BarChart3 },
      ],
    },
    {
      label: 'Portais & Conta',
      items: [
        { id: 'portal_student', label: 'Portal do Aluno', icon: GraduationCap },
        { id: 'portal_guardian', label: 'Portal Responsável', icon: ShieldCheck },
        { id: 'moderation', label: 'Moderação Portais', icon: ShieldAlert },
        { id: 'subscription', label: 'Assinatura PEAR', icon: CreditCard },
        { id: 'support', label: 'Suporte', icon: LifeBuoy },
        { id: 'settings', label: 'Configurações', icon: Settings },
      ],
    },
  ], []);

  const visibleNavGroups = useMemo(
    () =>
      navGroups
        .map((group) => ({
          ...group,
          items: group.items.filter((item) =>
            isModuleAllowed(item.id) || (isBlocked && (item.id === 'subscription' || item.id === 'support'))
          ),
        }))
        .filter((group) => group.items.length > 0),
    [navGroups, isModuleAllowed, isBlocked]
  );

  useEffect(() => {
    if (canAccessTab(tab)) return;
    if (isBlocked) {
      setTab('subscription');
      return;
    }
    const firstAllowed = visibleNavGroups.flatMap((g) => g.items)[0]?.id;
    if (firstAllowed && firstAllowed !== tab) {
      setTab(firstAllowed);
    }
  }, [tab, canAccessTab, isBlocked, visibleNavGroups]);

  const commonProps = {
    school,
    students,
    guardians,
    staff,
    classes,
    subjects,
    schedules,
    events,
    attendance,
    grades,
    lessonPlans,
    healthRecords,
    onRefresh: loadSchoolData,
    onSchoolUpdated,
    onToast: showToast,
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {sidebarOpen ? (
        <div className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden no-print" onClick={() => setSidebarOpen(false)} />
      ) : null}

      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-64 shrink-0 text-white flex flex-col justify-between transition-transform lg:translate-x-0 no-print ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        style={{ backgroundColor: school.primaryColor || '#0B1F3A' }}
      >
        <div className="overflow-y-auto flex-1">
          <div className="h-16 px-4 flex items-center justify-between border-b border-white/15">
            <div className="flex items-center gap-2.5 min-w-0">
              {school.logoUrl ? (
                <img
                  src={school.logoUrl}
                  alt={school.name}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-lg object-contain bg-white p-0.5 shrink-0"
                />
              ) : null}
              <div className="min-w-0">
                <p className="text-sm font-bold truncate">{school.name}</p>
                <p className="text-[10px] font-mono text-white/70 truncate">{school.schoolCode}</p>
              </div>
            </div>
            <button onClick={() => setSidebarOpen(false)} className="lg:hidden p-1 text-white/70 hover:text-white">
              <X className="w-5 h-5" />
            </button>
          </div>

          {isSuperAdminViewing && onBackToAdmin ? (
            <button
              onClick={onBackToAdmin}
              className="w-full px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-xs font-semibold flex items-center gap-2 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Voltar ao PEAR ADMIN
            </button>
          ) : null}

          <nav className="p-3 space-y-4">
            {visibleNavGroups.map((group) => (
              <div key={group.label}>
                <p className="px-3 mb-1.5 text-[10px] font-semibold tracking-wider text-white/50 uppercase">
                  {group.label}
                </p>
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = tab === item.id;
                    const locked = !canAccessTab(item.id);
                    return (
                      <button
                        key={item.id}
                        onClick={() => {
                          setTab(locked ? 'subscription' : item.id);
                          setSidebarOpen(false);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                          active ? 'bg-white/20 text-white' : 'text-white/80 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 truncate">
                          <Icon className="w-4 h-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {locked ? <Lock className="w-3 h-3 shrink-0 opacity-70" /> : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>

        <div className="p-3 border-t border-white/15 space-y-1">
          <div className="px-3 py-1.5 text-[11px] text-white/70 truncate">
            {ROLE_LABELS[profile.role] || profile.role}
          </div>
          <button onClick={onToggleDark} className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-white/80 hover:bg-white/10">
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            {darkMode ? 'Modo claro' : 'Modo escuro'}
          </button>
          <button onClick={onSignOut} className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-white/80 hover:bg-red-900/40">
            <LogOut className="w-4 h-4" />
            Sair
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-500 truncate">
              <span className="font-bold text-slate-900 dark:text-white truncate">{school.name}</span>
              <span>·</span>
              <StatusText status={school.subscriptionStatus} />
              {school.subscriptionStatus.includes('TESTE') ? (
                <span className="hidden sm:inline font-mono text-xs text-slate-400">({daysLeft}d)</span>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {school.subscriptionStatus !== 'ASSINATURA ATIVA' ? (
              <a
                href={buildWhatsAppHireUrl(school, 'hire', settings.whatsappNumber, settings.monthlyPrice)}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 whitespace-nowrap"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                Assinar ({formatBRL(settings.monthlyPrice)})
              </a>
            ) : null}
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {toast ? (
            <div
              className={`mb-6 px-4 py-3 rounded-lg border text-sm font-medium no-print ${
                toast.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-900 dark:text-emerald-300'
                  : 'bg-red-50 border-red-200 text-red-800 dark:bg-red-950/40 dark:border-red-900 dark:text-red-300'
              }`}
            >
              {toast.text}
            </div>
          ) : null}

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => <div key={i} className="h-28 rounded-xl bg-slate-200/70 dark:bg-slate-800/70 animate-pulse" />)}
            </div>
          ) : null}

          {/* Trial Expired Restricted Banner */}
          {!loading && isBlocked && tab === 'subscription' ? (
            <div className="mb-6 p-5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-sm text-amber-900 dark:text-amber-200">
              <strong>Acesso operacional temporariamente restrito.</strong> Todos os dados da sua instituição permanecem salvos e protegidos. Para reativar imediatamente, conclua a contratação pelo WhatsApp oficial da PEAR BRASIL.
            </div>
          ) : null}

          {!loading && tab === 'dashboard' && canAccessTab('dashboard') ? (
            <div>
              <SectionHeader
                title={`Painel Escolar — ${school.name}`}
                subtitle={`Ano Letivo ${school.academicYear || '2026'} · Visão consolidada da secretaria, acadêmico, documentos e financeiro.`}
                actions={
                  <div className="flex flex-wrap gap-2">
                    {canAccessTab('secretariat') ? (
                      <button
                        onClick={() => setTab('secretariat')}
                        className={btnSecondary}
                      >
                        <FileSpreadsheet className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                        Importar Alunos / Equipe (Excel)
                      </button>
                    ) : null}
                    {canAccessTab('documents') ? (
                      <button onClick={() => setTab('documents')} className={btnPrimary}>
                        <FileText className="w-4 h-4" />
                        Gerar documento timbrado
                      </button>
                    ) : null}
                  </div>
                }
              />

              {platformMeetings.filter((m) => m.status === 'Solicitada' || m.status === 'Confirmada').length > 0 ? (
                <div className="mb-6 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 rounded-xl p-5 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-blue-900 dark:text-blue-200">
                    <CalendarDays className="w-4 h-4" />
                    Reuniões Solicitadas pela PEAR BRASIL
                  </div>
                  <div className="space-y-2">
                    {platformMeetings
                      .filter((m) => m.status === 'Solicitada' || m.status === 'Confirmada')
                      .map((m) => (
                        <div key={m.id} className="bg-white dark:bg-slate-900 border border-blue-100 dark:border-blue-900/50 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="space-y-0.5 text-xs">
                            <p className="text-sm font-bold text-slate-900 dark:text-white">{m.subject}</p>
                            <p className="text-slate-600 dark:text-slate-300">
                              <span className="font-mono">{m.date.split('-').reverse().join('/')} às {m.time}</span> · {m.channel}
                              {m.meetingLink ? (
                                <>
                                  {' · '}
                                  <a href={m.meetingLink} target="_blank" rel="noopener noreferrer" className="text-blue-700 dark:text-blue-400 underline">Abrir link</a>
                                </>
                              ) : null}
                            </p>
                            {m.notes ? <p className="text-slate-500">{m.notes}</p> : null}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <StatusText status={m.status} />
                            {m.status === 'Solicitada' ? (
                              <button
                                onClick={async () => {
                                  await updatePlatformMeeting(m.id, { status: 'Confirmada', schoolReply: 'Confirmada pela direção no painel.' });
                                  showToast('Presença na reunião confirmada!');
                                  loadSchoolData();
                                }}
                                className={btnPrimary}
                              >
                                Confirmar presença
                              </button>
                            ) : null}
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              ) : null}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                <KpiCell accent label="Estudantes Matriculados" value={students.length} detail={`${classes.length} turma(s) ativa(s)`} />
                <KpiCell label="Frequência Média" value={`${kpis.avgAtt.toFixed(1)}%`} detail={`${attendance.length} chamada(s) registrada(s)`} />
                <KpiCell label="Documentos Emitidos" value={issuedDocs.length + transcripts.length} detail={`${transcripts.length} histórico(s) salvo(s)`} />
                <KpiCell label="Receitas Recebidas" value={formatBRL(kpis.revPaid)} detail={`A receber: ${formatBRL(kpis.revPend)}`} />
              </div>

              {riskAlerts.length > 0 ? (
                <div className="mb-6 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-sm font-bold text-amber-900 dark:text-amber-200">
                      <AlertTriangle className="w-4 h-4 text-amber-600" />
                      Alertas Automáticos de Risco Escolar: {riskAlerts.length} estudante(s) em atenção
                    </div>
                    <p className="text-xs text-amber-800 dark:text-amber-300">
                      {riskAlerts.filter((r) => r.level === 'Crítico').length} crítico(s) ·{' '}
                      {riskAlerts.filter((r) => r.level === 'Notas').length} abaixo da média ·{' '}
                      {riskAlerts.filter((r) => r.level === 'Frequência').length} próximos/abaixo do limite de faltas.
                    </p>
                    <p className="text-[11px] text-amber-900/80 dark:text-amber-200/80">
                      Destaques: {riskAlerts.slice(0, 4).map((r) => `${r.studentName} (${r.level})`).join(' · ')}
                      {riskAlerts.length > 4 ? ` e mais ${riskAlerts.length - 4}...` : ''}
                    </p>
                  </div>
                  {canAccessTab('reports') ? (
                    <button onClick={() => setTab('reports')} className={`${btnPrimary} shrink-0`}>
                      Ver painel de risco
                    </button>
                  ) : null}
                </div>
              ) : null}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
                  <h3 className="text-sm font-bold mb-4">Resumo de Operação da Escola</h3>
                  <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={[
                          { name: 'Alunos', total: students.length },
                          { name: 'Turmas', total: classes.length },
                          { name: 'Equipe', total: staff.length },
                          { name: 'Notas', total: grades.length },
                          { name: 'Docs', total: issuedDocs.length + transcripts.length },
                          { name: 'Livros', total: books.length },
                        ]}
                      >
                        <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                        <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                        <Tooltip />
                        <Bar dataKey="total" fill={school.secondaryColor || '#1D4ED8'} radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between">
                  <div>
                    <h3 className="text-sm font-bold mb-3">Acesso Rápido</h3>
                    <div className="grid grid-cols-2 gap-2.5">
                      {([
                        { id: 'documents', label: 'Documentos (33)' },
                        { id: 'secretariat', label: 'Matrículas' },
                        { id: 'diary', label: 'Chamada rápida' },
                        { id: 'grades', label: 'Lançar notas' },
                        { id: 'finance', label: 'Mensalidades' },
                        { id: 'turnstile', label: 'Catraca & Crachás' },
                        { id: 'reports', label: 'Relatórios & Ata' },
                        { id: 'settings', label: 'Papel Timbrado' },
                      ] as Array<{ id: SchoolTab; label: string }>)
                        .filter((q) => canAccessTab(q.id))
                        .map((q) => (
                          <button key={q.id} onClick={() => setTab(q.id)} className={`${btnSecondary} justify-start text-xs`}>
                            {q.label}
                          </button>
                        ))}
                    </div>
                  </div>
                  {school.subscriptionStatus !== 'ASSINATURA ATIVA' ? (
                    <a
                      href={buildWhatsAppHireUrl(school, 'hire', settings.whatsappNumber, settings.monthlyPrice)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`${btnWhatsApp} w-full mt-5`}
                    >
                      <MessageCircle className="w-4 h-4" />
                      Contratar PEAR EDUCATION
                    </a>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}

          {!loading && tab === 'documents' && canAccessTab('documents') ? (
            <DocumentStudio
              school={school}
              students={students}
              guardians={guardians}
              grades={grades}
              attendance={attendance}
              issuedDocs={issuedDocs}
              transcripts={transcripts}
              userEmail={profile.email}
              onSchoolUpdated={onSchoolUpdated}
              onRefresh={loadSchoolData}
              onToast={showToast}
            />
          ) : null}

          {!loading && tab === 'secretariat' && canAccessTab('secretariat') ? <SecretariatView {...commonProps} /> : null}
          {!loading && tab === 'academic' && canAccessTab('academic') ? <AcademicView {...commonProps} /> : null}
          {!loading && tab === 'diary' && canAccessTab('diary') ? <DiaryView {...commonProps} /> : null}
          {!loading && tab === 'grades' && canAccessTab('grades') ? <GradesView {...commonProps} /> : null}
          {!loading && tab === 'teacher_portal' && canAccessTab('teacher_portal') ? (
            <TeacherPortalView
              school={school}
              profile={profile}
              staff={staff}
              classes={classes}
              subjects={subjects}
              events={events}
              lessonPlans={lessonPlans}
              questions={questions}
              institutionalDocs={institutionalDocs}
              onNavigateTab={(t) => {
                const target = t as SchoolTab;
                if (canAccessTab(target)) setTab(target);
                else showToast('Você não tem permissão para acessar este módulo.', 'err');
              }}
              onRefresh={loadSchoolData}
              onToast={showToast}
            />
          ) : null}
          {!loading && tab === 'ava' && canAccessTab('ava') ? (
            <VirtualClassroomView
              school={school}
              profile={profile}
              classes={classes}
              subjects={subjects}
              students={students}
              materials={virtualMaterials}
              assignments={assignments}
              submissions={submissions}
              onRefresh={loadSchoolData}
              onToast={showToast}
            />
          ) : null}
          {!loading && tab === 'social' && canAccessTab('social') ? (
            <PearSocialView
              school={school}
              profile={profile}
              posts={socialPosts}
              classes={classes}
              subjects={subjects}
              canPublish={true}
              onRefresh={loadSchoolData}
              onToast={showToast}
            />
          ) : null}
          {!loading && tab === 'chat' && canAccessTab('chat') ? (
            <PearChatView
              school={school}
              profile={profile}
              students={students}
              staff={staff}
              classes={classes}
              mode="admin"
              onToast={showToast}
            />
          ) : null}
          {!loading && tab === 'soe' && canAccessTab('soe') ? (
            <SoeIncidentsView
              school={school}
              profile={profile}
              students={students}
              incidents={incidents}
              soeRecords={soeRecords}
              canViewConfidential={true}
              onRefresh={loadSchoolData}
              onToast={showToast}
            />
          ) : null}
          {!loading && tab === 'logistics' && canAccessTab('logistics') ? (
            <LogisticsView
              school={school}
              profile={profile}
              students={students}
              pickupQueue={pickupQueue}
              routes={transportRoutes}
              transportLogs={transportLogs}
              onRefresh={loadSchoolData}
              onToast={showToast}
            />
          ) : null}
          {!loading && tab === 'inventory' && canAccessTab('inventory') ? (
            <InventoryAssetsView
              school={school}
              profile={profile}
              items={inventoryItems}
              assets={assets}
              tickets={maintenanceTickets}
              onRefresh={loadSchoolData}
              onToast={showToast}
            />
          ) : null}
          {!loading && tab === 'hr' && canAccessTab('hr') ? (
            <HrTimeView
              school={school}
              staff={staff}
              logs={hrLogs}
              onRefresh={loadSchoolData}
              onToast={showToast}
              onOpenTurnstile={() => {
                if (canAccessTab('turnstile')) setTab('turnstile');
                else showToast('Você não tem permissão para acessar Catraca & Crachás.', 'err');
              }}
            />
          ) : null}
          {!loading && tab === 'moderation' && canAccessTab('moderation') ? (
            <PortalModerationView
              school={school}
              profile={profile}
              institutionalDocs={institutionalDocs}
              chatReports={chatReports}
              studentRequests={studentRequests}
              onSchoolUpdated={onSchoolUpdated}
              onRefresh={loadSchoolData}
              onToast={showToast}
            />
          ) : null}
          {!loading && tab === 'finance' && canAccessTab('finance') ? (
            <SchoolFinanceView
              school={school}
              students={students}
              guardians={guardians}
              invoices={invoices}
              onRefresh={loadSchoolData}
              onToast={showToast}
            />
          ) : null}
          {!loading && tab === 'communication' && canAccessTab('communication') ? <CommunicationView school={school} announcements={announcements} authorName={profile.displayName} onRefresh={loadSchoolData} onToast={showToast} /> : null}
          {!loading && tab === 'crm' && canAccessTab('crm') ? <CrmView school={school} leads={leads} onRefresh={loadSchoolData} onToast={showToast} /> : null}
          {!loading && tab === 'library' && canAccessTab('library') ? <LibraryView school={school} books={books} loans={loans} onRefresh={loadSchoolData} onToast={showToast} /> : null}
          {!loading && tab === 'canteen' && canAccessTab('canteen') ? <CanteenView school={school} products={products} sales={sales} wallets={wallets} students={students} onRefresh={loadSchoolData} onToast={showToast} /> : null}
          {!loading && tab === 'turnstile' && canAccessTab('turnstile') ? (
            <AccessTurnstileView
              school={school}
              profile={profile}
              students={students}
              staff={staff}
              classes={classes}
              accessLogs={accessLogs}
              hrLogs={hrLogs}
              onSchoolUpdated={onSchoolUpdated}
              onRefresh={loadSchoolData}
              onToast={showToast}
            />
          ) : null}
          {!loading && tab === 'gatehouse' && canAccessTab('gatehouse') ? <GatehouseView school={school} visitors={visitors} onRefresh={loadSchoolData} onToast={showToast} /> : null}
          {!loading && tab === 'reports' && canAccessTab('reports') ? (
            <ReportsView
              school={school}
              students={students}
              classes={classes}
              subjects={subjects}
              invoices={invoices}
              grades={grades}
              attendance={attendance}
              onToast={showToast}
            />
          ) : null}
          {!loading && tab === 'portal_student' && canAccessTab('portal_student') ? (
            <PortalView
              school={school}
              profile={profile}
              students={students}
              staff={staff}
              classes={classes}
              subjects={subjects}
              grades={grades}
              attendance={attendance}
              events={events}
              announcements={announcements}
              invoices={invoices}
              wallets={wallets}
              incidents={incidents}
              socialPosts={socialPosts}
              materials={virtualMaterials}
              assignments={assignments}
              submissions={submissions}
              institutionalDocs={institutionalDocs}
              studentRequests={studentRequests}
              isGuardian={false}
              onRefresh={loadSchoolData}
              onToast={showToast}
            />
          ) : null}
          {!loading && tab === 'portal_guardian' && canAccessTab('portal_guardian') ? (
            <PortalView
              school={school}
              profile={profile}
              students={students}
              staff={staff}
              classes={classes}
              subjects={subjects}
              grades={grades}
              attendance={attendance}
              events={events}
              announcements={announcements}
              invoices={invoices}
              wallets={wallets}
              incidents={incidents}
              socialPosts={socialPosts}
              materials={virtualMaterials}
              assignments={assignments}
              submissions={submissions}
              institutionalDocs={institutionalDocs}
              studentRequests={studentRequests}
              isGuardian={true}
              onRefresh={loadSchoolData}
              onToast={showToast}
            />
          ) : null}
          {!loading && tab === 'subscription' && canAccessTab('subscription') ? <SubscriptionView school={school} settings={settings} onToast={showToast} /> : null}
          {!loading && tab === 'support' && canAccessTab('support') ? <SupportView school={school} profile={profile} tickets={tickets} onRefresh={loadSchoolData} onToast={showToast} /> : null}
          {!loading && tab === 'settings' && canAccessTab('settings') ? <SchoolSettingsView school={school} onSchoolUpdated={onSchoolUpdated} onToast={showToast} /> : null}
          {!loading && visibleNavGroups.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center">
              <p className="text-sm font-bold text-slate-900 dark:text-white">Nenhum módulo liberado</p>
              <p className="text-xs text-slate-500 mt-1">Solicite à direção da escola a liberação dos módulos para o seu acesso.</p>
            </div>
          ) : null}
        </main>
      </div>
    </div>
  );
};
