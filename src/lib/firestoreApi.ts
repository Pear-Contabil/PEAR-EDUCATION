import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  AuditLog,
  DEFAULT_LETTERHEAD,
  PEAR_DEFAULTS,
  PlatformAdminMember,
  PlatformDocument,
  PlatformMeeting,
  PlatformPayment,
  PlatformSettings,
  SUPERADMIN_EMAIL,
  School,
  SupportTicket,
  UserProfile,
} from '../types/pear';
import { BNCC_DEFAULT_SUBJECTS } from './documentTemplates';
import { OperationType, auth, db, handleFirestoreError } from './firebase';

export async function logAudit(entry: Omit<AuditLog, 'id' | 'actorUid' | 'createdAt'>) {
  const user = auth.currentUser;
  if (!user) return;
  try {
    await addDoc(collection(db, 'audit_logs'), {
      ...entry,
      schoolId: entry.schoolId || '',
      actorUid: user.uid,
      actorEmail: user.email || '',
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    // Audit logging must not crash user action if rules deny transient call
    console.warn('Audit log skipped:', err);
  }
}

export async function getPlatformSettings(): Promise<PlatformSettings> {
  const ref = doc(db, 'platform_settings', 'default');
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return { ...PEAR_DEFAULTS, ...(snap.data() as Partial<PlatformSettings>) };
    }
    return PEAR_DEFAULTS;
  } catch {
    return PEAR_DEFAULTS;
  }
}

export async function savePlatformSettings(settings: PlatformSettings): Promise<void> {
  const path = 'platform_settings/default';
  try {
    await setDoc(
      doc(db, 'platform_settings', 'default'),
      { ...settings, updatedAt: new Date().toISOString() },
      { merge: true }
    );
    await logAudit({
      action: 'Atualizou configurações comerciais',
      entityType: 'platform_settings',
      entityId: 'default',
      details: `Valor: R$ ${settings.monthlyPrice.toFixed(2)} | Teste: ${settings.trialDays} dias | WhatsApp: ${settings.whatsappNumber}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function ensureUserProfile(
  uid: string,
  email: string,
  displayName: string
): Promise<UserProfile> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const isSuper = email.toLowerCase() === SUPERADMIN_EMAIL.toLowerCase();
    const profile: UserProfile = {
      uid,
      email,
      displayName: displayName || email.split('@')[0] || 'Usuário',
      role: isSuper ? 'superadmin' : 'school_admin',
      schoolId: '',
      linkedStudentIds: [],
      active: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await setDoc(ref, profile);
    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listSchools(): Promise<School[]> {
  const path = 'schools';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<School, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getSchool(schoolId: string): Promise<School | null> {
  const path = `schools/${schoolId}`;
  try {
    const snap = await getDoc(doc(db, 'schools', schoolId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<School, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createSchoolWithTrial(
  data: Partial<School>,
  ownerUid: string,
  trialDays = PEAR_DEFAULTS.trialDays,
  customId?: string
): Promise<School> {
  const now = new Date();
  const trialEnd = new Date(now.getTime() + trialDays * 24 * 60 * 60 * 1000);
  const id = customId || `esc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const schoolCode = data.schoolCode || `PEAR-${now.getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;

  const school: Omit<School, 'id'> = {
    schoolCode,
    name: data.name || 'Nova Instituição',
    tradeName: data.tradeName || data.name || '',
    corporateName: data.corporateName || '',
    cnpj: data.cnpj || '',
    stateRegistration: data.stateRegistration || '',
    phone: data.phone || '',
    whatsapp: data.whatsapp || data.phone || '',
    email: data.email || '',
    website: data.website || '',
    address: data.address || '',
    cep: data.cep || '',
    city: data.city || '',
    state: data.state || '',
    directorName: data.directorName || '',
    adminName: data.adminName || data.directorName || '',
    ownerUid,
    logoUrl: data.logoUrl || '',
    primaryColor: data.primaryColor || '#0B1F3A',
    secondaryColor: data.secondaryColor || '#1D4ED8',
    institutionType: data.institutionType || 'Escola Particular',
    teachingStages: data.teachingStages || ['Ensino Fundamental'],
    studentCountEstimate: Number(data.studentCountEstimate) || 0,
    academicYear: data.academicYear || String(now.getFullYear()),
    gradingSystem: data.gradingSystem || 'numeric',
    minPassingGrade: data.minPassingGrade ?? 6.0,
    minAttendancePct: data.minAttendancePct ?? 75,
    subscriptionStatus: data.subscriptionStatus || 'TESTE ATIVO',
    trialStartedAt: now.toISOString(),
    trialEndsAt: trialEnd.toISOString(),
    archived: false,
    notes: data.notes || '',
    isSeedDemo: Boolean(data.isSeedDemo),
    docCounter: 1,
    enrollmentCounter: 1,
    letterheadConfig: data.letterheadConfig || { ...DEFAULT_LETTERHEAD },
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };

  const path = `schools/${id}`;
  try {
    await setDoc(doc(db, 'schools', id), school);
    await logAudit({
      schoolId: id,
      action: 'Cadastrou instituição e iniciou teste gratuito',
      entityType: 'school',
      entityId: id,
      details: `${school.name} (${schoolCode}) · Teste até ${trialEnd.toLocaleDateString('pt-BR')}`,
    });
    return { id, ...school };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSchool(schoolId: string, patch: Partial<School>): Promise<void> {
  const path = `schools/${schoolId}`;
  try {
    const cleanPatch = { ...patch, updatedAt: new Date().toISOString() };
    delete (cleanPatch as Partial<School> & { id?: string }).id;
    await updateDoc(doc(db, 'schools', schoolId), cleanPatch);
    await logAudit({
      schoolId,
      action: 'Atualizou dados da instituição',
      entityType: 'school',
      entityId: schoolId,
      details: Object.keys(patch).join(', '),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function ensurePearEschoolExists(superadminUid: string): Promise<School | null> {
  const id = 'pear-eschool-001';
  const existing = await getSchool(id);
  if (existing) return existing;

  const school = await createSchoolWithTrial(
    {
      schoolCode: 'PEAR-ESCHOOL-001',
      name: 'Pear Eschool',
      tradeName: 'Pear Eschool — Instituição Inicial',
      corporateName: 'Pear Eschool [Ambiente Inicial Demonstrativo]',
      cnpj: '',
      phone: '',
      email: 'secretaria@peareschool.exemplo',
      city: 'Teresina',
      state: 'PI',
      directorName: 'Direção Pear Eschool',
      adminName: 'Administração Pear Eschool',
      logoUrl: '/src/assets/images/pear_eschool_crest_1798668981855.jpg',
      primaryColor: '#0B1F3A',
      secondaryColor: '#2563EB',
      institutionType: 'Centro Educacional',
      teachingStages: ['Educação Infantil', 'Ensino Fundamental I', 'Ensino Fundamental II', 'Ensino Médio'],
      notes: 'Primeira instituição cadastrada automaticamente na plataforma PEAR EDUCATION. Atualize CNPJ, endereço, telefone e logotipo nas configurações da escola.',
      isSeedDemo: true,
    },
    superadminUid,
    7,
    id
  );

  // Seed default BNCC subjects once for Pear Eschool (<= 10 docs)
  for (const subj of BNCC_DEFAULT_SUBJECTS.slice(0, 8)) {
    try {
      await addDoc(collection(db, 'schools', id, 'subjects'), {
        schoolId: id,
        ...subj,
        gradeLevel: 'Ensino Fundamental',
        stage: 'Ensino Fundamental II',
        createdAt: new Date().toISOString(),
      });
    } catch {
      // ignore if already exists
    }
  }

  // Ensure platform default settings doc exists
  try {
    await setDoc(doc(db, 'platform_settings', 'default'), {
      ...PEAR_DEFAULTS,
      updatedAt: new Date().toISOString(),
    });
  } catch {
    // ignore
  }

  return school;
}

export async function seedPearEschoolSampleData(schoolId: string): Promise<void> {
  const now = new Date().toISOString();
  const classRef1 = doc(db, 'schools', schoolId, 'classes', 'turma-9a');
  const classRef2 = doc(db, 'schools', schoolId, 'classes', 'turma-1em');

  await setDoc(classRef1, {
    schoolId,
    name: '9º Ano A',
    gradeLevel: '9º Ano',
    stage: 'Ensino Fundamental II',
    shift: 'Matutino',
    room: 'Sala 104',
    capacity: 32,
    academicYear: '2026',
    mainTeacherName: 'Prof. Ricardo Mendes [Demo]',
    status: 'Ativa',
    createdAt: now,
  });

  await setDoc(classRef2, {
    schoolId,
    name: '1ª Série EM A',
    gradeLevel: '1ª Série EM',
    stage: 'Ensino Médio',
    shift: 'Matutino',
    room: 'Sala 201',
    capacity: 35,
    academicYear: '2026',
    mainTeacherName: 'Profa. Fernanda Duarte [Demo]',
    status: 'Ativa',
    createdAt: now,
  });

  const sampleStudents = [
    { id: 'est-demo-1', enrollmentNumber: '2026-0001', fullName: 'Helena Oliveira Santos [Demo]', classId: 'turma-9a', className: '9º Ano A', gradeLevel: '9º Ano', shift: 'Matutino', guardianSummary: 'Mariana Oliveira (Mãe)' },
    { id: 'est-demo-2', enrollmentNumber: '2026-0002', fullName: 'Lucas Andrade Ferreira [Demo]', classId: 'turma-9a', className: '9º Ano A', gradeLevel: '9º Ano', shift: 'Matutino', guardianSummary: 'Carlos Ferreira (Pai)' },
    { id: 'est-demo-3', enrollmentNumber: '2026-0003', fullName: 'Beatriz Costa Lima [Demo]', classId: 'turma-1em', className: '1ª Série EM A', gradeLevel: '1ª Série EM', shift: 'Matutino', guardianSummary: 'Fernanda Costa (Mãe)' },
  ];

  for (const st of sampleStudents) {
    await setDoc(doc(db, 'schools', schoolId, 'students', st.id), {
      schoolId,
      ...st,
      birthDate: '2011-05-14',
      cpf: '',
      status: 'Ativo',
      enrollmentType: 'Presencial',
      enrollmentDate: now.split('T')[0],
      isDemo: true,
      createdAt: now,
    });
  }

  // Sample Grades for Helena so Boletim works out of the box
  const subjects = ['Língua Portuguesa', 'Matemática', 'Ciências', 'História'];
  for (const sub of subjects) {
    await setDoc(doc(db, 'schools', schoolId, 'grades', `nota-demo-${sub.toLowerCase().replace(/[^a-z]/g, '')}`), {
      schoolId,
      studentId: 'est-demo-1',
      studentName: 'Helena Oliveira Santos [Demo]',
      classId: 'turma-9a',
      className: '9º Ano A',
      subjectName: sub,
      academicYear: '2026',
      period: '1º Bimestre',
      assessmentType: 'Média Bimestral',
      title: 'Avaliação 1º Bimestre',
      score: sub === 'Matemática' ? 8.5 : sub === 'Ciências' ? 9.0 : 8.8,
      maxScore: 10,
      absences: sub === 'Matemática' ? 2 : 0,
      createdAt: now,
    });
  }

  await logAudit({
    schoolId,
    action: 'Carregou dados demonstrativos iniciais',
    entityType: 'school',
    entityId: schoolId,
    details: '2 turmas, 3 alunos demonstrativos e notas iniciais do 1º bimestre.',
  });
}

// Generic school-scoped CRUD helpers
export async function listSchoolCollection<T extends { id: string }>(
  schoolId: string,
  subcollection: string,
  maxItems = 100
): Promise<T[]> {
  const path = `schools/${schoolId}/${subcollection}`;
  try {
    const q = query(collection(db, 'schools', schoolId, subcollection), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) } as T));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createSchoolRecord<T extends Record<string, unknown>>(
  schoolId: string,
  subcollection: string,
  data: T,
  customId?: string
): Promise<string> {
  const path = `schools/${schoolId}/${subcollection}`;
  try {
    const payload = {
      ...data,
      schoolId,
      createdAt: data.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    if (customId) {
      await setDoc(doc(db, 'schools', schoolId, subcollection, customId), payload);
      return customId;
    }
    const ref = await addDoc(collection(db, 'schools', schoolId, subcollection), payload);
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSchoolRecord(
  schoolId: string,
  subcollection: string,
  id: string,
  patch: Record<string, unknown>
): Promise<void> {
  const path = `schools/${schoolId}/${subcollection}/${id}`;
  try {
    await updateDoc(doc(db, 'schools', schoolId, subcollection, id), {
      ...patch,
      schoolId,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSchoolRecord(
  schoolId: string,
  subcollection: string,
  id: string
): Promise<void> {
  const path = `schools/${schoolId}/${subcollection}/${id}`;
  try {
    await deleteDoc(doc(db, 'schools', schoolId, subcollection, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Platform Payments (PEAR BRASIL SaaS billing)
export async function listPlatformPayments(schoolId?: string): Promise<PlatformPayment[]> {
  const path = 'platform_payments';
  try {
    const q = schoolId
      ? query(collection(db, path), where('schoolId', '==', schoolId), limit(100))
      : query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PlatformPayment, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createPlatformPayment(data: Omit<PlatformPayment, 'id'>): Promise<string> {
  const path = 'platform_payments';
  try {
    const ref = await addDoc(collection(db, path), {
      ...data,
      createdByUid: auth.currentUser?.uid || '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePlatformPayment(id: string, patch: Partial<PlatformPayment>): Promise<void> {
  const path = `platform_payments/${id}`;
  try {
    await updateDoc(doc(db, 'platform_payments', id), {
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// Support Tickets
export async function listSupportTickets(schoolId?: string): Promise<SupportTicket[]> {
  const path = 'support_tickets';
  try {
    const q = schoolId
      ? query(collection(db, path), where('schoolId', '==', schoolId), limit(100))
      : query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SupportTicket, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createSupportTicket(data: Omit<SupportTicket, 'id'>): Promise<string> {
  const path = 'support_tickets';
  try {
    const ref = await addDoc(collection(db, path), {
      ...data,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSupportTicket(id: string, patch: Partial<SupportTicket>): Promise<void> {
  const path = `support_tickets/${id}`;
  try {
    await updateDoc(doc(db, 'support_tickets', id), {
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listAuditLogs(schoolId?: string): Promise<AuditLog[]> {
  const path = 'audit_logs';
  try {
    const q = schoolId
      ? query(collection(db, path), where('schoolId', '==', schoolId), limit(80))
      : query(collection(db, path), orderBy('createdAt', 'desc'), limit(80));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLog, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listUsers(schoolId?: string): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = schoolId
      ? query(collection(db, path), where('schoolId', '==', schoolId), limit(100))
      : query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// Platform Meetings (PEAR ADMIN <-> Escolas)
export async function listPlatformMeetings(schoolId?: string): Promise<PlatformMeeting[]> {
  const path = 'platform_meetings';
  try {
    const q = schoolId
      ? query(collection(db, path), where('schoolId', '==', schoolId), limit(80))
      : query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PlatformMeeting, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createPlatformMeeting(data: Omit<PlatformMeeting, 'id'>): Promise<string> {
  const path = 'platform_meetings';
  try {
    const ref = await addDoc(collection(db, path), {
      ...data,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePlatformMeeting(id: string, patch: Partial<PlatformMeeting>): Promise<void> {
  const path = `platform_meetings/${id}`;
  try {
    await updateDoc(doc(db, 'platform_meetings', id), {
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePlatformMeeting(id: string): Promise<void> {
  const path = `platform_meetings/${id}`;
  try {
    await deleteDoc(doc(db, 'platform_meetings', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Platform Admin Team (PEAR BRASIL internal team)
export async function listPlatformAdmins(): Promise<PlatformAdminMember[]> {
  const path = 'platform_admins';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PlatformAdminMember, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createPlatformAdmin(data: Omit<PlatformAdminMember, 'id'>): Promise<string> {
  const path = 'platform_admins';
  try {
    const ref = await addDoc(collection(db, path), {
      ...data,
      createdAt: data.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    if (data.authUid && data.status === 'Ativo') {
      await setDoc(doc(db, 'superadmins', data.authUid), {
        uid: data.authUid,
        email: data.email,
        displayName: data.fullName,
        role: 'superadmin',
        active: true,
        updatedAt: new Date().toISOString(),
      });
    }
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePlatformAdmin(
  admin: PlatformAdminMember,
  patch: Partial<PlatformAdminMember>
): Promise<void> {
  const path = `platform_admins/${admin.id}`;
  try {
    await updateDoc(doc(db, 'platform_admins', admin.id), {
      ...patch,
      updatedAt: new Date().toISOString(),
    });
    if (admin.authUid && patch.status) {
      if (patch.status === 'Inativo') {
        await deleteDoc(doc(db, 'superadmins', admin.authUid)).catch(() => undefined);
      } else {
        await setDoc(doc(db, 'superadmins', admin.authUid), {
          uid: admin.authUid,
          email: admin.email,
          displayName: admin.fullName,
          role: 'superadmin',
          active: true,
          updatedAt: new Date().toISOString(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePlatformAdmin(admin: PlatformAdminMember): Promise<void> {
  const path = `platform_admins/${admin.id}`;
  try {
    await deleteDoc(doc(db, 'platform_admins', admin.id));
    if (admin.authUid) {
      await deleteDoc(doc(db, 'superadmins', admin.authUid)).catch(() => undefined);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Platform Central Documents (PEAR BRASIL corporate docs)
export async function listPlatformDocuments(): Promise<PlatformDocument[]> {
  const path = 'platform_documents';
  try {
    const q = query(collection(db, path), orderBy('issuedAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PlatformDocument, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createPlatformDocument(data: Omit<PlatformDocument, 'id'>): Promise<string> {
  const path = 'platform_documents';
  try {
    const ref = await addDoc(collection(db, path), data);
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deletePlatformDocument(id: string): Promise<void> {
  const path = `platform_documents/${id}`;
  try {
    await deleteDoc(doc(db, 'platform_documents', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

