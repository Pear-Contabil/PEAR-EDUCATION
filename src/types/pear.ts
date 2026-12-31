export type UserRole =
  | 'superadmin'
  | 'school_admin'
  | 'director'
  | 'vice_director'
  | 'coordinator'
  | 'secretary'
  | 'teacher'
  | 'financial'
  | 'librarian'
  | 'canteen'
  | 'gatehouse'
  | 'staff'
  | 'student'
  | 'guardian';

export type SubscriptionStatus =
  | 'TESTE ATIVO'
  | 'TESTE PRÓXIMO DO FIM'
  | 'TESTE ENCERRADO'
  | 'AGUARDANDO PAGAMENTO'
  | 'ASSINATURA ATIVA'
  | 'PAGAMENTO ATRASADO'
  | 'SUSPENSA'
  | 'CANCELADA';

export type PlatformPaymentStatus =
  | 'Pendente'
  | 'Aguardando comprovante'
  | 'Em análise'
  | 'Confirmado'
  | 'Recusado'
  | 'Vencido'
  | 'Estornado';

export interface LetterheadConfig {
  showLogo: boolean;
  logoPosition: 'left' | 'center' | 'right';
  showInstitutionalData: boolean;
  showDecorativeLine: boolean;
  lineStyle: 'solid' | 'double' | 'minimal';
  showWatermark: boolean;
  watermarkText: string;
  watermarkOpacity: number;
  showFooter: boolean;
  footerText: string;
  showPageNumber: boolean;
  showAutoDate: boolean;
  showDirectorSignature: boolean;
  directorTitle: string;
  showSecretarySignature: boolean;
  secretaryName: string;
  secretaryTitle: string;
  showStampArea: boolean;
  stampLabel: string;
  headerBgStyle: 'white' | 'subtle-band' | 'navy-bar';
}

export interface PlatformSettings {
  productName: string;
  companyName: string;
  monthlyPrice: number;
  trialDays: number;
  whatsappNumber: string;
  whatsappDisplay: string;
  supportEmail: string;
  cancellationPolicy: string;
  suspensionPolicy: string;
  updatedAt?: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  schoolId: string;
  linkedStudentIds?: string[];
  allowedModules?: string[];
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface School {
  id: string;
  schoolCode: string;
  name: string;
  tradeName?: string;
  corporateName?: string;
  cnpj?: string;
  stateRegistration?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  website?: string;
  address?: string;
  cep?: string;
  city?: string;
  state?: string;
  directorName?: string;
  adminName?: string;
  ownerUid: string;
  logoUrl?: string;
  primaryColor?: string;
  secondaryColor?: string;
  institutionType?: string;
  teachingStages?: string[];
  studentCountEstimate?: number;
  academicYear?: string;
  gradingSystem?: 'numeric' | 'concept' | 'descriptive';
  minPassingGrade?: number;
  minAttendancePct?: number;
  evaluationConfig?: EvaluationConfig;
  subscriptionStatus: SubscriptionStatus;
  trialStartedAt?: string;
  trialEndsAt?: string;
  subscriptionActivatedAt?: string;
  subscriptionDueAt?: string;
  archived: boolean;
  notes?: string;
  isSeedDemo?: boolean;
  docCounter?: number;
  enrollmentCounter?: number;
  letterheadConfig?: LetterheadConfig;
  portalSettings?: {
    chatEnabled?: boolean;
    studentToStudentChat?: boolean;
    studentToTeacherChat?: boolean;
    allowStudentGroups?: boolean;
    allowSocialComments?: boolean;
    requireImageModeration?: boolean;
    chatStartHour?: string;
    chatEndHour?: string;
    allowGuardianIncidentReply?: boolean;
  };
  turnstileConfig?: TurnstileConfig;
  createdAt?: string;
  updatedAt?: string;
}

export interface TurnstileConfig {
  enabled: boolean;
  readerMode: 'HID USB / PDV' | 'Bridge HTTP / Webhook';
  autoToggleDirection: boolean;
  syncStaffTimeclock: boolean;
  morningStart: string;
  afternoonStart: string;
  eveningStart: string;
  lateToleranceMinutes: number;
  webhookEndpoint?: string;
}

export const DEFAULT_TURNSTILE_CONFIG: TurnstileConfig = {
  enabled: true,
  readerMode: 'HID USB / PDV',
  autoToggleDirection: true,
  syncStaffTimeclock: true,
  morningStart: '07:00',
  afternoonStart: '13:00',
  eveningStart: '19:00',
  lateToleranceMinutes: 15,
  webhookEndpoint: '',
};

export interface PlatformPayment {
  id: string;
  schoolId: string;
  schoolName: string;
  referenceMonth: string;
  amount: number;
  dueDate?: string;
  confirmedAt?: string;
  confirmedByUid?: string;
  confirmedByEmail?: string;
  status: PlatformPaymentStatus;
  paymentMethod?: string;
  receiptRef?: string;
  notes?: string;
  createdByUid?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface TicketMessage {
  id: string;
  authorEmail: string;
  authorRole: string;
  text: string;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  schoolId: string;
  schoolName: string;
  authorUid: string;
  authorEmail: string;
  category: 'Financeiro' | 'Secretaria' | 'Acadêmico' | 'Técnico' | 'Acesso' | 'Documentos' | 'Outros';
  subject: string;
  description: string;
  status: 'Aberto' | 'Em atendimento' | 'Aguardando escola' | 'Resolvido' | 'Encerrado';
  priority: 'Baixa' | 'Média' | 'Alta' | 'Urgente';
  messages?: TicketMessage[];
  createdAt?: string;
  updatedAt?: string;
}

export type PlatformMeetingStatus = 'Solicitada' | 'Confirmada' | 'Reagendada' | 'Realizada' | 'Cancelada';

export interface PlatformMeeting {
  id: string;
  schoolId: string;
  schoolName: string;
  schoolPhone?: string;
  subject: string;
  date: string;
  time: string;
  channel: 'Google Meet' | 'Zoom' | 'WhatsApp / Vídeo' | 'Presencial' | 'Telefone';
  meetingLink?: string;
  notes?: string;
  status: PlatformMeetingStatus;
  requestedByUid: string;
  requestedByEmail?: string;
  schoolReply?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AuditLog {
  id: string;
  schoolId?: string;
  actorUid: string;
  actorEmail?: string;
  actorRole?: string;
  action: string;
  entityType: string;
  entityId?: string;
  details?: string;
  createdAt?: string;
}

export interface Student {
  id: string;
  schoolId: string;
  enrollmentNumber: string;
  fullName: string;
  socialName?: string;
  birthDate?: string;
  cpf?: string;
  rg?: string;
  gender?: string;
  nationality?: string;
  birthCity?: string;
  birthState?: string;
  address?: string;
  phone?: string;
  email?: string;
  classId?: string;
  className?: string;
  gradeLevel?: string;
  shift?: string;
  enrollmentType?: 'Presencial' | 'Pré-matrícula Online' | 'Digital' | 'Rematrícula' | 'Transferência';
  enrollmentDate?: string;
  status: 'Ativo' | 'Pré-matrícula' | 'Transferido' | 'Cancelado' | 'Concluído';
  specialNeeds?: string;
  photoUrl?: string;
  guardianIds?: string[];
  guardianSummary?: string;
  username?: string;
  authUid?: string;
  authEmail?: string;
  mustChangePassword?: boolean;
  cardCode?: string;
  isDemo?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface StudentHealth {
  id: string;
  schoolId: string;
  studentId: string;
  bloodType?: string;
  allergies?: string;
  medications?: string;
  medicalConditions?: string;
  emergencyContact?: string;
  healthPlan?: string;
  observations?: string;
  updatedAt?: string;
}

export interface Guardian {
  id: string;
  schoolId: string;
  fullName: string;
  cpf?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  address?: string;
  relationship: string;
  isFinancialResponsible: boolean;
  isLegalResponsible: boolean;
  emergencyContact?: string;
  studentIds?: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface StaffMember {
  id: string;
  schoolId: string;
  fullName: string;
  birthDate?: string;
  cpf?: string;
  email?: string;
  phone?: string;
  roleTitle: string;
  department: 'Docência' | 'Direção' | 'Coordenação' | 'Secretaria' | 'Financeiro' | 'Biblioteca' | 'Cantina' | 'Portaria' | 'TI' | 'Limpeza' | 'Estagiário' | 'Jovem Aprendiz' | 'Transporte' | 'SOE / Psicopedagogia' | 'Apoio';
  specialization?: string;
  subjects?: string;
  username?: string;
  authUid?: string;
  authEmail?: string;
  mustChangePassword?: boolean;
  badgeCode?: string;
  allowedModules?: string[];
  status: 'Ativo' | 'Licença' | 'Desligado';
  hireDate?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface SchoolClass {
  id: string;
  schoolId: string;
  name: string;
  gradeLevel: string;
  stage: 'Educação Infantil' | 'Ensino Fundamental I' | 'Ensino Fundamental II' | 'Ensino Médio' | 'Curso Profissionalizante' | 'Educação Complementar';
  shift: 'Matutino' | 'Vespertino' | 'Noturno' | 'Integral';
  room?: string;
  capacity: number;
  academicYear: string;
  mainTeacherName?: string;
  status: 'Ativa' | 'Encerrada';
  createdAt?: string;
  updatedAt?: string;
}

export interface Subject {
  id: string;
  schoolId: string;
  name: string;
  code: string;
  workloadHours: number;
  teacherName?: string;
  gradeLevel?: string;
  stage?: string;
  area: 'Linguagens' | 'Matemática' | 'Ciências da Natureza' | 'Ciências Humanas' | 'Ensino Religioso' | 'Parte Diversificada';
  createdAt?: string;
}

export interface ScheduleSlot {
  id: string;
  schoolId: string;
  classId: string;
  className: string;
  dayOfWeek: 'Segunda' | 'Terça' | 'Quarta' | 'Quinta' | 'Sexta' | 'Sábado';
  timeSlot: string;
  subjectName: string;
  teacherName: string;
  room: string;
}

export interface SchoolEvent {
  id: string;
  schoolId: string;
  title: string;
  category: 'Início/Fim' | 'Feriado' | 'Recesso' | 'Férias' | 'Avaliação' | 'Evento' | 'Reunião' | 'Recuperação';
  startDate: string;
  endDate?: string;
  description?: string;
}

export interface AttendanceRecord {
  id: string;
  schoolId: string;
  classId: string;
  className: string;
  subjectName: string;
  date: string;
  studentId: string;
  studentName: string;
  status: 'P' | 'F' | 'J';
  contentTaught?: string;
  observation?: string;
  teacherName?: string;
  createdAt?: string;
}

export interface GradeEntry {
  id: string;
  schoolId: string;
  studentId: string;
  studentName: string;
  classId: string;
  className: string;
  subjectName: string;
  academicYear: string;
  period: '1º Bimestre' | '2º Bimestre' | '3º Bimestre' | '4º Bimestre' | 'Recuperação Final';
  assessmentType: 'Prova' | 'Trabalho' | 'Atividade' | 'Qualitativo' | 'Recuperação' | 'Média Bimestral';
  title: string;
  score: number | null;
  maxScore: number;
  concept?: string;
  descriptiveOpinion?: string;
  qualitativeNote?: string;
  componentScores?: Record<string, number>;
  absences?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface TranscriptSubjectRow {
  subject: string;
  area: 'Base Nacional Comum' | 'Parte Diversificada';
  grades: Record<string, string>; // year/grade column -> score/concept
  workload: Record<string, number>;
}

export interface TranscriptSchoolHistory {
  year: string;
  grade: string;
  schoolName: string;
  cityState: string;
  result: string;
}

export interface TranscriptRecord {
  id: string;
  schoolId: string;
  docNumber: string;
  studentId: string;
  studentName: string;
  birthDate?: string;
  birthPlace?: string;
  cpf?: string;
  rg?: string;
  parentage?: string;
  stage: 'Ensino Fundamental' | 'Ensino Médio';
  courseName?: string;
  issueDate: string;
  columns: string[]; // e.g., ["6º Ano", "7º Ano", "8º Ano", "9º Ano"] or ["1ª Série", "2ª Série", "3ª Série"]
  rows: TranscriptSubjectRow[];
  previousSchools: TranscriptSchoolHistory[];
  totalWorkload: number;
  finalSituation: string;
  legalNotes: string;
  observations: string;
  createdAt?: string;
}

export interface IssuedDocument {
  id: string;
  schoolId: string;
  docNumber: string;
  templateId: string;
  templateTitle: string;
  category: 'Secretaria' | 'Pedagógico' | 'Financeiro' | 'Administrativo';
  studentId?: string;
  studentName?: string;
  recipientName?: string;
  bodyText: string;
  issueDate: string;
  city?: string;
  copyNumber: number;
  issuedByEmail?: string;
  createdAt?: string;
}

export interface LessonPlan {
  id: string;
  schoolId: string;
  title: string;
  className: string;
  subjectName: string;
  teacherName: string;
  bnccCode?: string;
  date: string;
  objectives: string;
  methodology: string;
  resources?: string;
  assessment?: string;
  type: 'Plano de Aula' | 'Parecer Descritivo' | 'Conselho de Classe' | 'Plano de Recuperação';
  studentName?: string;
  createdAt?: string;
}

export interface SchoolInvoice {
  id: string;
  schoolId: string;
  type: 'Receita' | 'Despesa';
  category: 'Mensalidade' | 'Matrícula' | 'Taxa' | 'Material' | 'Negociação' | 'Folha' | 'Estrutura' | 'Fornecedor' | 'Outros';
  description: string;
  studentId?: string;
  studentName?: string;
  guardianName?: string;
  referenceMonth: string;
  amount: number;
  discountAmount?: number;
  scholarshipPct?: number;
  fineAmount?: number;
  interestAmount?: number;
  netAmount: number;
  dueDate: string;
  paidAt?: string;
  status: 'Pendente' | 'Pago' | 'Vencido' | 'Cancelado' | 'Negociado';
  paymentMethod?: string;
  notes?: string;
  createdAt?: string;
}

export interface Announcement {
  id: string;
  schoolId: string;
  title: string;
  message: string;
  audience: 'Toda a escola' | 'Turma específica' | 'Professores' | 'Responsáveis' | 'Funcionários' | 'Aluno';
  targetDetail?: string;
  priority: 'Normal' | 'Importante' | 'Urgente';
  authorName: string;
  readByUids?: string[];
  createdAt?: string;
}

export interface CrmLead {
  id: string;
  schoolId: string;
  studentName: string;
  guardianName: string;
  phone: string;
  email?: string;
  desiredStage: string;
  source: string;
  stage: 'Novo interessado' | 'Primeiro contato' | 'Visita agendada' | 'Visita realizada' | 'Matrícula em negociação' | 'Matrícula concluída' | 'Perdido';
  nextActivity?: string;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface LibraryBook {
  id: string;
  schoolId: string;
  title: string;
  author: string;
  isbn?: string;
  publisher?: string;
  category: string;
  totalCopies: number;
  availableCopies: number;
  shelfLocation?: string;
  createdAt?: string;
}

export interface LibraryLoan {
  id: string;
  schoolId: string;
  bookId: string;
  bookTitle: string;
  borrowerName: string;
  borrowerType: 'Aluno' | 'Professor' | 'Funcionário';
  loanDate: string;
  dueDate: string;
  returnDate?: string;
  fineAmount?: number;
  status: 'Emprestado' | 'Reservado' | 'Devolvido' | 'Atrasado';
}

export interface CanteenProduct {
  id: string;
  schoolId: string;
  name: string;
  category: string;
  price: number;
  stock: number;
  supplier?: string;
  active: boolean;
}

export interface CanteenSale {
  id: string;
  schoolId: string;
  itemsSummary: string;
  totalAmount: number;
  paymentMethod: 'Carteira Digital' | 'Dinheiro' | 'PIX (registrado)' | 'Cartão (registrado)';
  studentId?: string;
  studentName?: string;
  cashierName?: string;
  createdAt?: string;
}

export interface StudentWallet {
  id: string;
  schoolId: string;
  studentId: string;
  studentName: string;
  balance: number;
  dailyLimit: number;
  blocked: boolean;
  updatedAt?: string;
}

export interface WalletTransaction {
  id: string;
  schoolId: string;
  studentId: string;
  studentName: string;
  type: 'Crédito confirmado' | 'Compra' | 'Ajuste';
  amount: number;
  description: string;
  balanceAfter: number;
  createdAt?: string;
}

export interface VisitorRecord {
  id: string;
  schoolId: string;
  visitorName: string;
  document?: string;
  phone?: string;
  type: 'Visitante' | 'Retirada autorizada' | 'Fornecedor' | 'Responsável';
  relatedStudent?: string;
  purpose: string;
  entryTime: string;
  exitTime?: string;
  authorizedBy?: string;
  observation?: string;
  status: 'No local' | 'Saída registrada';
}

export interface ConsentRecord {
  id: string;
  schoolId: string;
  studentName: string;
  guardianName: string;
  consentType: 'Uso de imagem' | 'Saída desacompanhada' | 'Atividades externas' | 'Tratamento de dados LGPD';
  granted: boolean;
  date: string;
  notes?: string;
}

// ==========================================
// MANDATORY COMMERCIAL CONSTANTS (PEAR BRASIL)
// ==========================================
export const PEAR_DEFAULTS: PlatformSettings = {
  productName: 'PEAR EDUCATION',
  companyName: 'PEAR BRASIL',
  monthlyPrice: 359.99,
  trialDays: 7,
  whatsappNumber: '5586995506463',
  whatsappDisplay: '+55 86 99550-6463',
  supportEmail: 'pearcontabil@gmail.com',
  suspensionPolicy: 'Ao término do período experimental de 7 dias sem confirmação manual de pagamento, o acesso operacional é restrito preservando todos os dados da escola, mantendo disponíveis a tela de contratação via WhatsApp, suporte e exportação de dados.',
  cancellationPolicy: 'Os dados da instituição permanecem retidos conforme a política de retenção e LGPD, nunca sendo excluídos automaticamente por encerramento de teste ou atraso.',
};

export const SUPERADMIN_EMAIL = 'pearcontabil@gmail.com';

export interface EvaluationComponent {
  id: string;
  name: string;
  maxPoints: number;
  category: 'Qualitativo' | 'Trabalho' | 'Atividade' | 'Prova' | 'Participação' | 'Outros';
}

export interface EvaluationConfig {
  periodCount: number; // 4 = Bimestral, 3 = Trimestral, 2 = Semestral
  periodMaxPoints: number; // e.g., 10
  annualPassingPoints: number; // e.g., 24 (4 x 6.0)
  calcMode: 'sum' | 'weighted';
  recoveryEnabled: boolean;
  recoveryMaxPoints: number;
  components: EvaluationComponent[];
}

export const DEFAULT_EVALUATION_CONFIG: EvaluationConfig = {
  periodCount: 4,
  periodMaxPoints: 10,
  annualPassingPoints: 24,
  calcMode: 'sum',
  recoveryEnabled: true,
  recoveryMaxPoints: 10,
  components: [
    { id: 'comp-qual', name: 'Qualitativo / Participação', maxPoints: 2, category: 'Qualitativo' },
    { id: 'comp-trab', name: 'Trabalho', maxPoints: 3, category: 'Trabalho' },
    { id: 'comp-ativ', name: 'Atividade / Caderno', maxPoints: 1, category: 'Atividade' },
    { id: 'comp-prova', name: 'Prova', maxPoints: 4, category: 'Prova' },
  ],
};

export const DEFAULT_LETTERHEAD: LetterheadConfig = {
  showLogo: true,
  logoPosition: 'left',
  showInstitutionalData: true,
  showDecorativeLine: true,
  lineStyle: 'double',
  showWatermark: false,
  watermarkText: 'DOCUMENTO INSTITUCIONAL',
  watermarkOpacity: 0.05,
  showFooter: true,
  footerText: 'Documento gerado pelo sistema institucional da escola.',
  showPageNumber: true,
  showAutoDate: true,
  showDirectorSignature: true,
  directorTitle: 'Direção Geral',
  showSecretarySignature: true,
  secretaryName: '',
  secretaryTitle: 'Secretaria Escolar',
  showStampArea: true,
  stampLabel: 'Carimbo da Instituição',
  headerBgStyle: 'subtle-band',
};

export const ROLE_LABELS: Record<UserRole, string> = {
  superadmin: 'Superadministrador PEAR',
  school_admin: 'Administrador da Escola',
  director: 'Diretor(a)',
  vice_director: 'Vice-diretor(a)',
  coordinator: 'Coordenador(a)',
  secretary: 'Secretário(a)',
  teacher: 'Professor(a)',
  financial: 'Financeiro',
  librarian: 'Bibliotecário(a)',
  canteen: 'Cantina',
  gatehouse: 'Portaria',
  staff: 'Funcionário(a)',
  student: 'Aluno(a)',
  guardian: 'Responsável',
};

export function buildWhatsAppHireUrl(school?: Partial<School>, type: 'hire' | 'renew' | 'support' = 'hire', phone = PEAR_DEFAULTS.whatsappNumber, price = PEAR_DEFAULTS.monthlyPrice): string {
  const formattedPrice = price.toFixed(2).replace('.', ',');
  let message = '';
  if (type === 'hire') {
    message = `Olá! Tenho interesse em contratar o PEAR EDUCATION.

Nome da escola: ${school?.name || '[NOME DA ESCOLA]'}

CNPJ: ${school?.cnpj || '[CNPJ]'}

Responsável: ${school?.adminName || school?.directorName || '[NOME DO RESPONSÁVEL]'}

Plano: PEAR EDUCATION COMPLETO

Valor: R$ ${formattedPrice} mensais.

Gostaria de receber as informações para contratação.`;
  } else if (type === 'renew') {
    message = `Olá! Gostaria de renovar a assinatura do PEAR EDUCATION.

Nome da escola: ${school?.name || '[NOME DA ESCOLA]'}
Código: ${school?.schoolCode || '[CÓDIGO]'}
CNPJ: ${school?.cnpj || '[CNPJ]'}
Valor mensal: R$ ${formattedPrice}`;
  } else {
    message = `Olá! Preciso de suporte comercial para o PEAR EDUCATION.

Instituição: ${school?.name || 'Interessado / Nova escola'}
Responsável: ${school?.adminName || school?.directorName || '[NOME]'}`;
  }
  return `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`;
}

export function formatBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);
}

export function formatDateBR(dateStr?: string): string {
  if (!dateStr) return '—';
  const parts = dateStr.split('T')[0].split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dateStr;
}

export function getTrialDaysLeft(trialEndsAt?: string): number {
  if (!trialEndsAt) return 0;
  const end = new Date(trialEndsAt).getTime();
  const now = Date.now();
  return Math.max(0, Math.ceil((end - now) / (1000 * 60 * 60 * 24)));
}

export interface PlatformAdminMember {
  id: string;
  authUid?: string;
  fullName: string;
  email: string;
  phone?: string;
  roleTitle: 'Superadministrador' | 'Diretor Operacional' | 'Comercial' | 'Financeiro' | 'Suporte Técnico' | 'Implantação';
  permissions: string[];
  status: 'Ativo' | 'Inativo';
  isMaster?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface PlatformDocument {
  id: string;
  docNumber: string;
  templateId: string;
  templateTitle: string;
  schoolId?: string;
  recipientName: string;
  recipientCnpj?: string;
  recipientCity?: string;
  bodyText: string;
  signatureMode?: 'official' | 'typed';
  signatureText?: string;
  signatureRole?: string;
  issuedBy: string;
  issuedAt: string;
}

