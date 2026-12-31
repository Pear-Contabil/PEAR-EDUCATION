/**
 * PEAR EDUCATION — Expansion Types & Helpers
 */

export interface PortalModerationSettings {
  chatEnabled: boolean;
  studentToStudentChat: boolean;
  studentToTeacherChat: boolean;
  allowStudentGroups: boolean;
  allowSocialComments: boolean;
  requireImageModeration: boolean;
  chatStartHour: string; // "07:00"
  chatEndHour: string;   // "21:00"
  allowGuardianIncidentReply: boolean;
}

export const DEFAULT_PORTAL_SETTINGS: PortalModerationSettings = {
  chatEnabled: true,
  studentToStudentChat: true,
  studentToTeacherChat: true,
  allowStudentGroups: false,
  allowSocialComments: true,
  requireImageModeration: true,
  chatStartHour: '07:00',
  chatEndHour: '21:00',
  allowGuardianIncidentReply: true,
};

/**
 * Generates initial login credentials from full name + birthDate
 * Pattern requested: first name normalized (no accents, lowercase) + birth month (MM) as username
 * and first name + birth day (DD) as initial password. Example: "Cauã Silva", "2010-02-12" -> caua02 / caua12
 */
export function generateInitialCredentials(
  fullName: string,
  birthDate?: string
): { username: string; initialPassword: string } {
  const firstWord = (fullName || 'usuario')
    .trim()
    .split(/\s+/)[0]
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toLowerCase() || 'usuario';

  let day = '01';
  let month = '01';
  if (birthDate) {
    const clean = birthDate.split('T')[0];
    const parts = clean.split('-');
    if (parts.length === 3) {
      month = parts[1].padStart(2, '0');
      day = parts[2].padStart(2, '0');
    } else if (clean.includes('/')) {
      const br = clean.split('/');
      if (br.length === 3) {
        day = br[0].padStart(2, '0');
        month = br[1].padStart(2, '0');
      }
    }
  }
  let initialPassword = `${firstWord}${day}`;
  while (initialPassword.length < 6) {
    initialPassword += '0';
  }
  return {
    username: `${firstWord}${month}`,
    initialPassword,
  };
}

export type InstitutionCategory = 'Particular' | 'Filantrópica' | 'Pública';

export function getStaffAdmissionPolicy(institutionType?: string): {
  category: InstitutionCategory;
  ruleTitle: string;
  ruleDescription: string;
  tone: 'emerald' | 'blue' | 'slate';
} {
  const t = (institutionType || '').toLowerCase();
  if (t.includes('púb') || t.includes('pub')) {
    return {
      category: 'Pública',
      ruleTitle: 'Unidade Pública — Admissão Não Obrigatória',
      ruleDescription:
        'Para equipes de TI, limpeza, estagiários e jovem aprendiz, o registro nesta unidade é opcional e não obrigatório (facultativo para controle interno).',
      tone: 'slate',
    };
  }
  if (t.includes('filantr')) {
    return {
      category: 'Filantrópica',
      ruleTitle: 'Unidade Filantrópica — Admissão Opcional',
      ruleDescription:
        'A instituição pode admitir TI, limpeza, estagiários e jovem aprendiz caso deseje manter controle integrado de acessos e carga horária.',
      tone: 'blue',
    };
  }
  return {
    category: 'Particular',
    ruleTitle: 'Unidade Particular — Admissão Permitida',
    ruleDescription:
      'Permitida a admissão completa de TI, limpeza, estagiários, jovem aprendiz, docentes e equipe administrativa com geração automática de usuário e senha.',
    tone: 'emerald',
  };
}

export interface QuestionBankItem {
  id: string;
  schoolId: string;
  subjectName: string;
  gradeLevel: string;
  bnccCode?: string;
  difficulty: 'Fácil' | 'Média' | 'Difícil';
  type: 'Múltipla Escolha' | 'Discursiva' | 'Verdadeiro/Falso';
  statement: string;
  options?: string[];
  correctAnswer: string;
  points: number;
  authorName?: string;
  createdAt?: string;
}

export interface VirtualMaterial {
  id: string;
  schoolId: string;
  title: string;
  description?: string;
  subjectName: string;
  className: string;
  folder: string;
  type: 'Apostila / PDF' | 'Slides' | 'Videoaula' | 'Link Externo' | 'Atividade';
  url: string;
  authorName: string;
  createdAt?: string;
}

export interface AssignmentTask {
  id: string;
  schoolId: string;
  title: string;
  description: string;
  subjectName: string;
  className: string;
  dueDate: string;
  maxPoints: number;
  attachmentUrl?: string;
  authorName: string;
  status: 'Publicada' | 'Encerrada';
  createdAt?: string;
}

export interface AssignmentSubmission {
  id: string;
  schoolId: string;
  assignmentId: string;
  assignmentTitle: string;
  studentId: string;
  studentName: string;
  responseText: string;
  attachmentUrl?: string;
  submittedAt: string;
  grade?: number | null;
  feedback?: string;
  status: 'Entregue' | 'Corrigida' | 'Atrasada';
}

export interface IncidentRecord {
  id: string;
  schoolId: string;
  studentId: string;
  studentName: string;
  className?: string;
  date: string;
  type:
    | 'Ocorrência disciplinar'
    | 'Advertência'
    | 'Atraso'
    | 'Falta'
    | 'Comportamento'
    | 'Reconhecimento positivo'
    | 'Elogio'
    | 'Orientação pedagógica'
    | 'Reunião com responsáveis';
  description: string;
  actionTaken?: string;
  forwardedTo?: 'Coordenação' | 'Direção' | 'Secretaria' | 'Responsáveis' | 'Nenhum';
  authorName: string;
  sector: string;
  status: 'Pendente aprovação' | 'Registrada' | 'Encaminhada' | 'Resolvida';
  acknowledgedByStudent?: boolean;
  acknowledgedAt?: string;
  guardianReply?: string;
  createdAt?: string;
}

export interface SoeConfidentialRecord {
  id: string;
  schoolId: string;
  studentId: string;
  studentName: string;
  recordType: 'Atendimento Individual' | 'PEI (Plano Educacional Individualizado)' | 'Adaptação Curricular' | 'Evolução Comportamental';
  date: string;
  professionalName: string;
  summary: string;
  accommodations?: string;
  followUpDate?: string;
  confidential: boolean;
  createdAt?: string;
}

export interface PickupQueueItem {
  id: string;
  schoolId: string;
  studentId: string;
  studentName: string;
  className?: string;
  guardianName: string;
  vehicleInfo?: string;
  status: 'A caminho' | 'Na porta' | 'Chamado' | 'Liberado';
  requestedAt: string;
  releasedAt?: string;
}

export interface TransportRoute {
  id: string;
  schoolId: string;
  routeName: string;
  driverName: string;
  monitorName?: string;
  vehiclePlate: string;
  shift: 'Matutino' | 'Vespertino' | 'Noturno' | 'Integral';
  stops: string;
  active: boolean;
}

export interface TransportLog {
  id: string;
  schoolId: string;
  routeId: string;
  routeName: string;
  studentName: string;
  action: 'Embarque' | 'Desembarque';
  timestamp: string;
  registeredBy: string;
}

export interface InventoryItem {
  id: string;
  schoolId: string;
  name: string;
  category: 'Escritório' | 'Limpeza' | 'Livros Didáticos' | 'Fardamento / Uniforme' | 'Outros';
  quantity: number;
  minStock: number;
  unitPrice: number;
  size?: string;
  updatedAt?: string;
}

export interface SchoolAsset {
  id: string;
  schoolId: string;
  assetCode: string;
  name: string;
  category: 'Projetor' | 'Computador / TI' | 'Mobiliário' | 'Laboratório' | 'Climatização' | 'Outros';
  location: string;
  condition: 'Bom' | 'Em manutenção' | 'Inservível';
  acquiredAt?: string;
}

export interface MaintenanceTicket {
  id: string;
  schoolId: string;
  title: string;
  location: string;
  priority: 'Baixa' | 'Média' | 'Alta' | 'Urgente';
  description: string;
  reportedBy: string;
  status: 'Aberto' | 'Em execução' | 'Concluído';
  createdAt?: string;
}

export interface HrTimeLog {
  id: string;
  schoolId: string;
  staffId: string;
  staffName: string;
  roleTitle: string;
  date: string;
  entryType: 'Ponto Regular' | 'Hora-Aula' | 'Janela' | 'Hora-Atividade' | 'Substituição';
  hours: number;
  clockIn?: string;
  clockOut?: string;
  source?: 'Manual' | 'Catraca / Crachá';
  substitutedTeacher?: string;
  notes?: string;
  createdAt?: string;
}

export interface AccessLog {
  id: string;
  schoolId: string;
  personType: 'Aluno' | 'Funcionário';
  personId: string;
  personName: string;
  codeUsed: string;
  classOrRole?: string;
  shift?: string;
  direction: 'Entrada' | 'Saída';
  timestamp: string;
  date: string;
  isLate?: boolean;
  method: 'Catraca / Leitor PDV' | 'Manual' | 'API / Webhook';
  operatorName?: string;
  notes?: string;
  createdAt?: string;
}

export interface ChatConversation {
  id: string;
  schoolId: string;
  name: string;
  type: 'direct' | 'group';
  groupCategory?: 'Turma' | 'Disciplina' | 'Projeto' | 'Atividade' | 'Professores' | 'Coordenação';
  participantIds: string[];
  participantLabels: string[];
  lastMessageText?: string;
  lastMessageAt?: string;
  muted?: boolean;
  createdByUid?: string;
  createdAt?: string;
}

export interface ChatMessage {
  id: string;
  schoolId: string;
  conversationId: string;
  senderUid: string;
  senderName: string;
  senderRole: string;
  text: string;
  attachmentUrl?: string;
  attachmentType?: 'image' | 'pdf' | 'file' | 'link';
  replyToText?: string;
  readBy?: string[];
  reported?: boolean;
  createdAt: string;
}

export interface SocialPost {
  id: string;
  schoolId: string;
  authorUid: string;
  authorName: string;
  authorRole: string;
  authorPhoto?: string;
  subjectName?: string;
  category: 'Comunicado' | 'Atividade' | 'Material' | 'Aviso' | 'Evento' | 'Projeto' | 'Avaliação' | 'Conquista';
  audience: 'Toda a escola' | 'Série' | 'Turma' | 'Disciplina' | 'Professores' | 'Responsáveis' | 'Aluno';
  targetDetail?: string;
  title: string;
  content: string;
  attachmentUrl?: string;
  pinned: boolean;
  commentsEnabled: boolean;
  imageAuthorized: boolean;
  likes: string[];
  savedBy: string[];
  comments: Array<{ id: string; authorName: string; text: string; createdAt: string }>;
  createdAt: string;
}

export interface StudentRequestItem {
  id: string;
  schoolId: string;
  protocol: string;
  studentId: string;
  studentName: string;
  type:
    | 'Segunda via de documento'
    | 'Revisão de nota'
    | 'Justificativa de falta'
    | 'Solicitação de declaração'
    | 'Dúvida acadêmica'
    | 'Atendimento da coordenação'
    | 'Atualização cadastral';
  description: string;
  status: 'Aberto' | 'Em análise' | 'Respondido' | 'Concluído';
  responseText?: string;
  createdAt: string;
}

export interface InstitutionalDoc {
  id: string;
  schoolId: string;
  title: string;
  category: 'Regimento' | 'Calendário' | 'Planejamento' | 'Orientações' | 'Normas' | 'Formulários' | 'Administrativo';
  url: string;
  mandatory: boolean;
  acknowledgedBy: string[];
  uploadedBy: string;
  createdAt: string;
}
