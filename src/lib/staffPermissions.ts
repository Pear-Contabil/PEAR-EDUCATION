import { UserProfile, UserRole } from '../types/pear';

export interface SchoolModuleDefinition {
  id: string;
  label: string;
  group: 'Principal' | 'Acadêmico & Portais' | 'Operação & Logística' | 'Portais & Conta';
}

export const SCHOOL_MODULES: SchoolModuleDefinition[] = [
  // Principal
  { id: 'dashboard', label: 'Dashboard', group: 'Principal' },
  { id: 'documents', label: 'Documentos & Histórico', group: 'Principal' },
  { id: 'secretariat', label: 'Secretaria & Matrículas', group: 'Principal' },

  // Acadêmico & Portais
  { id: 'teacher_portal', label: 'Portal do Professor', group: 'Acadêmico & Portais' },
  { id: 'academic', label: 'Turmas & Grade', group: 'Acadêmico & Portais' },
  { id: 'diary', label: 'Diário de Classe', group: 'Acadêmico & Portais' },
  { id: 'grades', label: 'Notas & Pedagógico', group: 'Acadêmico & Portais' },
  { id: 'ava', label: 'AVA / PEAR STUDY', group: 'Acadêmico & Portais' },
  { id: 'social', label: 'PEAR SOCIAL', group: 'Acadêmico & Portais' },
  { id: 'chat', label: 'PEAR CHAT', group: 'Acadêmico & Portais' },
  { id: 'soe', label: 'SOE & Ocorrências', group: 'Acadêmico & Portais' },

  // Operação & Logística
  { id: 'finance', label: 'Financeiro Escolar', group: 'Operação & Logística' },
  { id: 'logistics', label: 'Logística & Saída', group: 'Operação & Logística' },
  { id: 'inventory', label: 'Estoque & Patrimônio', group: 'Operação & Logística' },
  { id: 'hr', label: 'RH Docente', group: 'Operação & Logística' },
  { id: 'communication', label: 'Comunicação', group: 'Operação & Logística' },
  { id: 'crm', label: 'CRM & Captação', group: 'Operação & Logística' },
  { id: 'library', label: 'Biblioteca', group: 'Operação & Logística' },
  { id: 'canteen', label: 'Cantina & Carteira', group: 'Operação & Logística' },
  { id: 'turnstile', label: 'Catraca & Crachás', group: 'Operação & Logística' },
  { id: 'gatehouse', label: 'Portaria', group: 'Operação & Logística' },
  { id: 'reports', label: 'Relatórios & BI', group: 'Operação & Logística' },

  // Portais & Conta
  { id: 'portal_student', label: 'Portal do Aluno', group: 'Portais & Conta' },
  { id: 'portal_guardian', label: 'Portal Responsável', group: 'Portais & Conta' },
  { id: 'moderation', label: 'Moderação Portais', group: 'Portais & Conta' },
  { id: 'subscription', label: 'Assinatura PEAR', group: 'Portais & Conta' },
  { id: 'support', label: 'Suporte', group: 'Portais & Conta' },
  { id: 'settings', label: 'Configurações', group: 'Portais & Conta' },
];

export const ALL_SCHOOL_MODULE_IDS = SCHOOL_MODULES.map((m) => m.id);

export const MODULE_GROUPS: Array<SchoolModuleDefinition['group']> = [
  'Principal',
  'Acadêmico & Portais',
  'Operação & Logística',
  'Portais & Conta',
];

export function getDefaultModulesForRole(role: UserRole): string[] {
  switch (role) {
    case 'superadmin':
    case 'school_admin':
    case 'director':
    case 'vice_director':
      return [...ALL_SCHOOL_MODULE_IDS];
    case 'coordinator':
      return [
        'dashboard', 'documents', 'secretariat', 'teacher_portal', 'academic',
        'diary', 'grades', 'ava', 'social', 'chat', 'soe', 'communication',
        'reports', 'moderation', 'support',
      ];
    case 'secretary':
      return [
        'dashboard', 'documents', 'secretariat', 'academic', 'diary', 'grades',
        'communication', 'crm', 'turnstile', 'gatehouse', 'reports', 'support',
      ];
    case 'teacher':
      return [
        'dashboard', 'teacher_portal', 'academic', 'diary', 'grades', 'ava',
        'social', 'chat', 'soe', 'communication', 'support',
      ];
    case 'financial':
      return ['dashboard', 'finance', 'documents', 'crm', 'reports', 'communication', 'support'];
    case 'librarian':
      return ['dashboard', 'library', 'communication', 'social', 'chat', 'support'];
    case 'canteen':
      return ['dashboard', 'canteen', 'communication', 'support'];
    case 'gatehouse':
      return ['dashboard', 'turnstile', 'gatehouse', 'logistics', 'communication', 'support'];
    case 'staff':
    default:
      return ['dashboard', 'communication', 'inventory', 'social', 'chat', 'support'];
  }
}

export function getDefaultModulesForDepartment(department?: string, roleTitle?: string): string[] {
  const dept = (department || '').toLowerCase();
  const title = (roleTitle || '').toLowerCase();

  if (title.includes('diretor') || dept.includes('direção') || dept.includes('direcao')) {
    return getDefaultModulesForRole('director');
  }
  if (title.includes('coorden') || dept.includes('coordena')) {
    return getDefaultModulesForRole('coordinator');
  }
  if (title.includes('secret') || dept.includes('secretaria')) {
    return getDefaultModulesForRole('secretary');
  }
  if (title.includes('financ') || dept.includes('financeiro')) {
    return getDefaultModulesForRole('financial');
  }
  if (dept.includes('soe') || dept.includes('psico')) {
    return ['dashboard', 'soe', 'secretariat', 'grades', 'diary', 'communication', 'chat', 'reports', 'support'];
  }
  if (dept.includes('rh')) {
    return ['dashboard', 'hr', 'turnstile', 'secretariat', 'reports', 'support'];
  }
  if (title.includes('biblio') || dept.includes('biblioteca')) {
    return getDefaultModulesForRole('librarian');
  }
  if (title.includes('cantin') || dept.includes('cantina')) {
    return getDefaultModulesForRole('canteen');
  }
  if (title.includes('port') || dept.includes('portaria') || dept.includes('transporte')) {
    return getDefaultModulesForRole('gatehouse');
  }
  if (dept.includes('ti')) {
    return ['dashboard', 'turnstile', 'inventory', 'secretariat', 'moderation', 'settings', 'support'];
  }
  if (dept.includes('limpeza') || dept.includes('apoio')) {
    return ['dashboard', 'inventory', 'communication', 'support'];
  }
  if (title.includes('prof') || title.includes('docente') || dept.includes('docência') || dept.includes('docencia')) {
    return getDefaultModulesForRole('teacher');
  }
  return getDefaultModulesForRole('staff');
}

export function getEffectiveAllowedModules(
  profile: Pick<UserProfile, 'role' | 'allowedModules'>,
  isSuperAdminViewing = false
): Set<string> {
  if (isSuperAdminViewing || profile.role === 'superadmin') {
    return new Set(ALL_SCHOOL_MODULE_IDS);
  }
  if (Array.isArray(profile.allowedModules) && profile.allowedModules.length > 0) {
    return new Set(profile.allowedModules);
  }
  return new Set(getDefaultModulesForRole(profile.role));
}

export function canProfileAccessModule(
  profile: Pick<UserProfile, 'role' | 'allowedModules'>,
  moduleId: string,
  isSuperAdminViewing = false
): boolean {
  return getEffectiveAllowedModules(profile, isSuperAdminViewing).has(moduleId);
}
