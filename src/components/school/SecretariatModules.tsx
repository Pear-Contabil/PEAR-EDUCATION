import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  KeyRound,
  Plus,
  Search,
  Shield,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { exportToExcel } from '../../lib/excelExport';
import {
  ParsedStaffRow,
  ParsedStudentRow,
  downloadStaffTemplateExcel,
  downloadStudentsTemplateExcel,
  parseStaffExcel,
  parseStudentsExcel,
} from '../../lib/excelImport';
import {
  friendlyAuthError,
  mapStaffToUserRole,
  provisionInstitutionalLogin,
  updateStaffUserPermissions,
} from '../../lib/institutionalAuth';
import {
  ALL_SCHOOL_MODULE_IDS,
  MODULE_GROUPS,
  SCHOOL_MODULES,
  getDefaultModulesForDepartment,
} from '../../lib/staffPermissions';
import {
  generateInitialCredentials,
  getStaffAdmissionPolicy,
} from '../../types/expansion';
import { BNCC_DEFAULT_SUBJECTS } from '../../lib/documentTemplates';
import {
  createSchoolRecord,
  deleteSchoolRecord,
  updateSchool,
  updateSchoolRecord,
} from '../../lib/firestoreApi';
import {
  AttendanceRecord,
  DEFAULT_EVALUATION_CONFIG,
  EvaluationComponent,
  EvaluationConfig,
  GradeEntry,
  Guardian,
  LessonPlan,
  ScheduleSlot,
  School,
  SchoolClass,
  SchoolEvent,
  StaffMember,
  Student,
  StudentHealth,
  Subject,
  formatDateBR,
} from '../../types/pear';
import {
  EmptyState,
  FieldLabel,
  Modal,
  SectionHeader,
  StatusText,
  btnDanger,
  btnPrimary,
  btnSecondary,
  inputCls,
} from '../ui/PearUI';

interface CommonProps {
  school: School;
  students: Student[];
  guardians: Guardian[];
  staff: StaffMember[];
  classes: SchoolClass[];
  subjects: Subject[];
  schedules: ScheduleSlot[];
  events: SchoolEvent[];
  attendance: AttendanceRecord[];
  grades: GradeEntry[];
  lessonPlans: LessonPlan[];
  healthRecords: StudentHealth[];
  onRefresh: () => void;
  onSchoolUpdated: (s: School) => void;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
}

// ================= SECRETARIA (ALUNOS, RESPONSÁVEIS, EQUIPE) =================
export const SecretariatView: React.FC<CommonProps> = ({
  school,
  students,
  guardians,
  staff,
  classes,
  healthRecords,
  onRefresh,
  onSchoolUpdated,
  onToast,
}) => {
  const [sub, setSub] = useState<'students' | 'guardians' | 'staff'>('students');
  const [search, setSearch] = useState('');
  const [openModal, setOpenModal] = useState<null | 'student' | 'guardian' | 'staff' | 'staff_permissions' | 'health' | 'credentials' | 'excel_import'>(null);
  const [importKind, setImportKind] = useState<'students' | 'staff'>('students');
  const [parsedStudents, setParsedStudents] = useState<ParsedStudentRow[]>([]);
  const [parsedStaff, setParsedStaff] = useState<ParsedStaffRow[]>([]);
  const [importing, setImporting] = useState(false);
  const [healthStudent, setHealthStudent] = useState<Student | null>(null);
  const [issuedCreds, setIssuedCreds] = useState<{
    name: string;
    role: string;
    enrollment?: string;
    username: string;
    initialPassword: string;
  } | null>(null);
  const admissionPolicy = useMemo(() => getStaffAdmissionPolicy(school.institutionType), [school.institutionType]);

  const [stForm, setStForm] = useState({
    fullName: '',
    socialName: '',
    birthDate: '',
    cpf: '',
    rg: '',
    phone: '',
    email: '',
    address: '',
    classId: '',
    enrollmentType: 'Presencial' as Student['enrollmentType'],
    guardianSummary: '',
    specialNeeds: '',
  });

  const [gdForm, setGdForm] = useState({
    fullName: '',
    cpf: '',
    phone: '',
    whatsapp: '',
    email: '',
    relationship: 'Mãe',
    isFinancialResponsible: true,
    isLegalResponsible: true,
    emergencyContact: '',
    studentId: '',
  });

  const [sfForm, setSfForm] = useState({
    fullName: '',
    birthDate: '',
    cpf: '',
    email: '',
    phone: '',
    roleTitle: 'Professor(a)',
    department: 'Docência' as StaffMember['department'],
    subjects: '',
  });
  const [staffModules, setStaffModules] = useState<string[]>(() =>
    getDefaultModulesForDepartment('Docência', 'Professor(a)')
  );
  const [staffModulesCustomized, setStaffModulesCustomized] = useState(false);
  const [editingStaffPerms, setEditingStaffPerms] = useState<StaffMember | null>(null);
  const [editPermModules, setEditPermModules] = useState<string[]>([]);
  const [savingPerms, setSavingPerms] = useState(false);

  const [hlForm, setHlForm] = useState({
    bloodType: '',
    allergies: '',
    medications: '',
    medicalConditions: '',
    emergencyContact: '',
    healthPlan: '',
    observations: '',
  });

  const filteredStudents = students.filter(
    (s) =>
      !search.trim() ||
      s.fullName.toLowerCase().includes(search.toLowerCase()) ||
      s.enrollmentNumber.toLowerCase().includes(search.toLowerCase()) ||
      (s.className || '').toLowerCase().includes(search.toLowerCase())
  );

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    const cls = classes.find((c) => c.id === stForm.classId);
    const seq = String(school.enrollmentCounter || students.length + 1).padStart(4, '0');
    const enrollmentNumber = `${school.academicYear || '2026'}-${seq}`;
    const creds = generateInitialCredentials(stForm.fullName, stForm.birthDate);
    try {
      const studentId = await createSchoolRecord(school.id, 'students', {
        ...stForm,
        enrollmentNumber,
        username: creds.username,
        mustChangePassword: true,
        className: cls?.name || '',
        gradeLevel: cls?.gradeLevel || '',
        shift: cls?.shift || 'Matutino',
        enrollmentDate: new Date().toISOString().split('T')[0],
        status: 'Ativo',
      });
      await updateSchool(school.id, { enrollmentCounter: (school.enrollmentCounter || 1) + 1 });
      onSchoolUpdated({ ...school, enrollmentCounter: (school.enrollmentCounter || 1) + 1 });

      let finalUsername = creds.username;
      let finalPassword = creds.initialPassword;
      let loginActivated = false;
      try {
        const provisioned = await provisionInstitutionalLogin({
          schoolId: school.id,
          schoolCode: school.schoolCode,
          displayName: stForm.fullName,
          username: creds.username,
          initialPassword: creds.initialPassword,
          role: 'student',
          linkedStudentIds: [studentId],
        });
        finalUsername = provisioned.username;
        finalPassword = provisioned.initialPassword;
        loginActivated = true;
        await updateSchoolRecord(school.id, 'students', studentId, {
          username: provisioned.username,
          authUid: provisioned.authUid,
          authEmail: provisioned.authEmail,
        });
      } catch (authErr) {
        onToast(`Matrícula salva, mas não foi possível ativar o login: ${friendlyAuthError(authErr)}`, 'err');
      }

      setIssuedCreds({
        name: stForm.fullName,
        role: 'Estudante',
        enrollment: enrollmentNumber,
        username: finalUsername,
        initialPassword: finalPassword,
      });
      setOpenModal('credentials');
      setStForm({ fullName: '', socialName: '', birthDate: '', cpf: '', rg: '', phone: '', email: '', address: '', classId: '', enrollmentType: 'Presencial', guardianSummary: '', specialNeeds: '' });
      if (loginActivated) {
        onToast(`Estudante matriculado sob nº ${enrollmentNumber} com login ativo.`);
      }
      onRefresh();
    } catch {
      onToast('Erro ao cadastrar estudante.', 'err');
    }
  };

  const handleSaveGuardian = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createSchoolRecord(school.id, 'guardians', {
        ...gdForm,
        studentIds: gdForm.studentId ? [gdForm.studentId] : [],
      });
      setOpenModal(null);
      onToast('Responsável cadastrado com sucesso.');
      onRefresh();
    } catch {
      onToast('Erro ao cadastrar responsável.', 'err');
    }
  };

  const handleSaveStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    const creds = generateInitialCredentials(sfForm.fullName, sfForm.birthDate);
    const chosenModules = staffModules.length > 0 ? Array.from(new Set(staffModules)) : ['dashboard', 'support'];
    try {
      const staffId = await createSchoolRecord(school.id, 'staff', {
        ...sfForm,
        username: creds.username,
        mustChangePassword: true,
        status: 'Ativo',
        hireDate: new Date().toISOString().split('T')[0],
        allowedModules: chosenModules,
      });

      let finalUsername = creds.username;
      let finalPassword = creds.initialPassword;
      let loginActivated = false;
      try {
        const provisioned = await provisionInstitutionalLogin({
          schoolId: school.id,
          schoolCode: school.schoolCode,
          displayName: sfForm.fullName,
          username: creds.username,
          initialPassword: creds.initialPassword,
          role: mapStaffToUserRole(sfForm.department, sfForm.roleTitle),
          allowedModules: chosenModules,
        });
        finalUsername = provisioned.username;
        finalPassword = provisioned.initialPassword;
        loginActivated = true;
        await updateSchoolRecord(school.id, 'staff', staffId, {
          username: provisioned.username,
          authUid: provisioned.authUid,
          authEmail: provisioned.authEmail,
        });
      } catch (authErr) {
        onToast(`Cadastro salvo, mas não foi possível ativar o login: ${friendlyAuthError(authErr)}`, 'err');
      }

      setIssuedCreds({
        name: sfForm.fullName,
        role: `${sfForm.roleTitle} (${sfForm.department})`,
        username: finalUsername,
        initialPassword: finalPassword,
      });
      setOpenModal('credentials');
      setSfForm({ fullName: '', birthDate: '', cpf: '', email: '', phone: '', roleTitle: 'Professor(a)', department: 'Docência', subjects: '' });
      setStaffModules(getDefaultModulesForDepartment('Docência', 'Professor(a)'));
      setStaffModulesCustomized(false);
      if (loginActivated) {
        onToast('Colaborador admitido com login institucional e permissões configuradas.');
      }
      onRefresh();
    } catch {
      onToast('Erro ao cadastrar colaborador.', 'err');
    }
  };

  const handleActivateStudentLogin = async (s: Student) => {
    const creds = generateInitialCredentials(s.fullName, s.birthDate);
    try {
      const provisioned = await provisionInstitutionalLogin({
        schoolId: school.id,
        schoolCode: school.schoolCode,
        displayName: s.fullName,
        username: s.username || creds.username,
        initialPassword: creds.initialPassword,
        role: 'student',
        linkedStudentIds: [s.id],
      });
      await updateSchoolRecord(school.id, 'students', s.id, {
        username: provisioned.username,
        authUid: provisioned.authUid,
        authEmail: provisioned.authEmail,
        mustChangePassword: true,
      });
      setIssuedCreds({
        name: s.fullName,
        role: 'Estudante',
        enrollment: s.enrollmentNumber,
        username: provisioned.username,
        initialPassword: provisioned.initialPassword,
      });
      setOpenModal('credentials');
      onToast(`Login ativado para ${s.fullName}.`);
      onRefresh();
    } catch (err) {
      onToast(friendlyAuthError(err), 'err');
    }
  };

  const handleActivateStaffLogin = async (m: StaffMember) => {
    const creds = generateInitialCredentials(m.fullName, m.birthDate);
    const effectiveModules =
      m.allowedModules && m.allowedModules.length > 0
        ? m.allowedModules
        : getDefaultModulesForDepartment(m.department, m.roleTitle);
    try {
      const provisioned = await provisionInstitutionalLogin({
        schoolId: school.id,
        schoolCode: school.schoolCode,
        displayName: m.fullName,
        username: m.username || creds.username,
        initialPassword: creds.initialPassword,
        role: mapStaffToUserRole(m.department, m.roleTitle),
        allowedModules: effectiveModules,
      });
      await updateSchoolRecord(school.id, 'staff', m.id, {
        username: provisioned.username,
        authUid: provisioned.authUid,
        authEmail: provisioned.authEmail,
        mustChangePassword: true,
        allowedModules: effectiveModules,
      });
      setIssuedCreds({
        name: m.fullName,
        role: `${m.roleTitle} (${m.department})`,
        username: provisioned.username,
        initialPassword: provisioned.initialPassword,
      });
      setOpenModal('credentials');
      onToast(`Login ativado para ${m.fullName}.`);
      onRefresh();
    } catch (err) {
      onToast(friendlyAuthError(err), 'err');
    }
  };

  const handleOpenStaffPermissions = (m: StaffMember) => {
    setEditingStaffPerms(m);
    const initial =
      m.allowedModules && m.allowedModules.length > 0
        ? [...m.allowedModules]
        : getDefaultModulesForDepartment(m.department, m.roleTitle);
    setEditPermModules(initial);
    setOpenModal('staff_permissions');
  };

  const handleSaveStaffPermissions = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStaffPerms) return;
    const cleanModules = Array.from(new Set(editPermModules));
    if (cleanModules.length === 0) {
      onToast('Selecione pelo menos 1 módulo para o colaborador acessar.', 'err');
      return;
    }
    setSavingPerms(true);
    try {
      await updateSchoolRecord(school.id, 'staff', editingStaffPerms.id, {
        allowedModules: cleanModules,
      });
      if (editingStaffPerms.authUid) {
        try {
          await updateStaffUserPermissions(
            editingStaffPerms.authUid,
            cleanModules,
            mapStaffToUserRole(editingStaffPerms.department, editingStaffPerms.roleTitle)
          );
          onToast(`Permissões de ${editingStaffPerms.fullName} atualizadas e aplicadas ao login.`);
        } catch (syncErr) {
          console.error(syncErr);
          onToast('Permissões salvas na ficha, mas não foi possível sincronizar o perfil de login.', 'err');
        }
      } else {
        onToast(`Permissões salvas para ${editingStaffPerms.fullName}. Serão aplicadas ao ativar o login.`);
      }
      setOpenModal(null);
      setEditingStaffPerms(null);
      onRefresh();
    } catch {
      onToast('Erro ao salvar permissões do colaborador.', 'err');
    } finally {
      setSavingPerms(false);
    }
  };

  const renderPermissionsPicker = (
    selected: string[],
    onChange: (next: string[]) => void,
    department: string,
    roleTitle: string
  ) => {
    const selectedSet = new Set(selected);
    const toggle = (id: string) => {
      const next = new Set(selected);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      onChange(Array.from(next));
    };

    return (
      <div className="space-y-2.5 border border-slate-200 dark:border-slate-800 rounded-xl p-3 bg-slate-50/70 dark:bg-slate-950/60">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-blue-700 dark:text-blue-400" />
            Módulos liberados ({selected.length}/{ALL_SCHOOL_MODULE_IDS.length})
          </p>
          <div className="flex flex-wrap gap-1.5 text-[11px]">
            <button
              type="button"
              onClick={() => onChange(getDefaultModulesForDepartment(department, roleTitle))}
              className="px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
            >
              Padrão do setor
            </button>
            <button
              type="button"
              onClick={() => onChange([...ALL_SCHOOL_MODULE_IDS])}
              className="px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
            >
              Marcar tudo
            </button>
            <button
              type="button"
              onClick={() => onChange(['dashboard', 'support'])}
              className="px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
            >
              Limpar
            </button>
          </div>
        </div>
        <div className="max-h-60 overflow-y-auto space-y-3 pr-1">
          {MODULE_GROUPS.map((groupName) => {
            const mods = SCHOOL_MODULES.filter((m) => m.group === groupName);
            const allChecked = mods.every((m) => selectedSet.has(m.id));
            return (
              <div key={groupName}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    {groupName}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const next = new Set(selected);
                      if (allChecked) {
                        mods.forEach((m) => next.delete(m.id));
                      } else {
                        mods.forEach((m) => next.add(m.id));
                      }
                      onChange(Array.from(next));
                    }}
                    className="text-[10px] font-semibold text-blue-700 dark:text-blue-400 hover:underline"
                  >
                    {allChecked ? 'Desmarcar grupo' : 'Marcar grupo'}
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {mods.map((mod) => {
                    const checked = selectedSet.has(mod.id);
                    return (
                      <label
                        key={mod.id}
                        className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                          checked
                            ? 'bg-blue-50 border-blue-200 text-blue-950 dark:bg-blue-950/40 dark:border-blue-900 dark:text-blue-100'
                            : 'bg-white border-slate-200 text-slate-600 dark:bg-slate-900 dark:border-slate-800 dark:text-slate-400'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggle(mod.id)}
                          className="accent-blue-700"
                        />
                        <span className="truncate">{mod.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const handleOpenHealth = (st: Student) => {
    setHealthStudent(st);
    const existing = healthRecords.find((h) => h.studentId === st.id);
    setHlForm({
      bloodType: existing?.bloodType || '',
      allergies: existing?.allergies || '',
      medications: existing?.medications || '',
      medicalConditions: existing?.medicalConditions || '',
      emergencyContact: existing?.emergencyContact || '',
      healthPlan: existing?.healthPlan || '',
      observations: existing?.observations || '',
    });
    setOpenModal('health');
  };

  const handleSaveHealth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!healthStudent) return;
    try {
      await createSchoolRecord(
        school.id,
        'student_health',
        { studentId: healthStudent.id, ...hlForm },
        healthStudent.id
      );
      setOpenModal(null);
      onToast('Ficha de saúde atualizada com acesso restrito (LGPD).');
      onRefresh();
    } catch {
      onToast('Erro ao salvar dados de saúde.', 'err');
    }
  };

  const handleOpenImport = (kind: 'students' | 'staff') => {
    setImportKind(kind);
    setParsedStudents([]);
    setParsedStaff([]);
    setOpenModal('excel_import');
  };

  const handleSelectExcelFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      if (importKind === 'students') {
        const rows = await parseStudentsExcel(file);
        if (rows.length === 0) {
          onToast('Nenhum aluno válido encontrado na planilha. Verifique se existe a coluna "Nome".', 'err');
          return;
        }
        setParsedStudents(rows);
        onToast(`${rows.length} aluno(s) pronto(s) para importar.`);
      } else {
        const rows = await parseStaffExcel(file);
        if (rows.length === 0) {
          onToast('Nenhum funcionário válido encontrado na planilha. Verifique se existe a coluna "Nome".', 'err');
          return;
        }
        setParsedStaff(rows);
        onToast(`${rows.length} funcionário(s) pronto(s) para importar.`);
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Erro ao ler planilha Excel.', 'err');
    } finally {
      e.target.value = '';
    }
  };

  const handleConfirmExcelImport = async () => {
    setImporting(true);
    try {
      let authWarning = '';
      if (importKind === 'students') {
        let counter = school.enrollmentCounter || students.length + 1;
        const credentialsExport: Record<string, unknown>[] = [];
        const today = new Date().toISOString().split('T')[0];
        let loginsOk = 0;
        for (const row of parsedStudents) {
          const enrollmentNumber = `${school.academicYear || '2026'}-${String(counter).padStart(4, '0')}`;
          const matchedClass = classes.find((c) => c.name.toLowerCase() === row.className.toLowerCase());
          const studentId = await createSchoolRecord(school.id, 'students', {
            fullName: row.fullName,
            birthDate: row.birthDate,
            cpf: row.cpf,
            rg: row.rg,
            phone: row.phone,
            email: row.email,
            address: row.address,
            specialNeeds: row.specialNeeds,
            guardianSummary: row.guardianSummary,
            enrollmentNumber,
            username: row.username,
            mustChangePassword: true,
            classId: matchedClass?.id || '',
            className: matchedClass?.name || row.className || '',
            gradeLevel: matchedClass?.gradeLevel || '',
            shift: matchedClass?.shift || 'Matutino',
            enrollmentType: 'Presencial',
            enrollmentDate: today,
            status: 'Ativo',
          });
          let finalUser = row.username;
          let finalPwd = row.initialPassword;
          let loginStatus = 'Pendente';
          if (!authWarning) {
            try {
              const p = await provisionInstitutionalLogin({
                schoolId: school.id,
                schoolCode: school.schoolCode,
                displayName: row.fullName,
                username: row.username,
                initialPassword: row.initialPassword,
                role: 'student',
                linkedStudentIds: [studentId],
              });
              finalUser = p.username;
              finalPwd = p.initialPassword;
              loginStatus = 'Ativo';
              loginsOk++;
              await updateSchoolRecord(school.id, 'students', studentId, {
                username: p.username,
                authUid: p.authUid,
                authEmail: p.authEmail,
              });
            } catch (authErr) {
              authWarning = friendlyAuthError(authErr);
            }
          }
          credentialsExport.push({
            'Codigo da Escola': school.schoolCode,
            Matricula: enrollmentNumber,
            Nome: row.fullName,
            Turma: matchedClass?.name || row.className || '',
            Usuario: finalUser,
            'Senha Inicial': finalPwd,
            'Status Login': loginStatus,
          });
          counter++;
        }
        await updateSchool(school.id, { enrollmentCounter: counter });
        onSchoolUpdated({ ...school, enrollmentCounter: counter });
        exportToExcel(`Credenciais_Alunos_${school.name}`, 'Credenciais', credentialsExport);
        if (authWarning) {
          onToast(`${parsedStudents.length} aluno(s) importado(s). Planilha baixada, mas logins ficaram pendentes: ${authWarning}`, 'err');
        } else {
          onToast(`${parsedStudents.length} aluno(s) importado(s) e ${loginsOk} login(s) ativado(s)! Planilha baixada.`);
        }
      } else {
        const credentialsExport: Record<string, unknown>[] = [];
        const today = new Date().toISOString().split('T')[0];
        let loginsOk = 0;
        for (const row of parsedStaff) {
          const defaultMods = getDefaultModulesForDepartment(row.department, row.roleTitle);
          const staffId = await createSchoolRecord(school.id, 'staff', {
            fullName: row.fullName,
            birthDate: row.birthDate,
            cpf: row.cpf,
            email: row.email,
            phone: row.phone,
            roleTitle: row.roleTitle,
            department: row.department,
            subjects: row.subjects,
            username: row.username,
            mustChangePassword: true,
            status: 'Ativo',
            hireDate: today,
            allowedModules: defaultMods,
          });
          let finalUser = row.username;
          let finalPwd = row.initialPassword;
          let loginStatus = 'Pendente';
          if (!authWarning) {
            try {
              const p = await provisionInstitutionalLogin({
                schoolId: school.id,
                schoolCode: school.schoolCode,
                displayName: row.fullName,
                username: row.username,
                initialPassword: row.initialPassword,
                role: mapStaffToUserRole(row.department, row.roleTitle),
                allowedModules: defaultMods,
              });
              finalUser = p.username;
              finalPwd = p.initialPassword;
              loginStatus = 'Ativo';
              loginsOk++;
              await updateSchoolRecord(school.id, 'staff', staffId, {
                username: p.username,
                authUid: p.authUid,
                authEmail: p.authEmail,
              });
            } catch (authErr) {
              authWarning = friendlyAuthError(authErr);
            }
          }
          credentialsExport.push({
            'Codigo da Escola': school.schoolCode,
            Nome: row.fullName,
            Cargo: row.roleTitle,
            Setor: row.department,
            Usuario: finalUser,
            'Senha Inicial': finalPwd,
            'Status Login': loginStatus,
          });
        }
        exportToExcel(`Credenciais_Equipe_${school.name}`, 'Credenciais', credentialsExport);
        if (authWarning) {
          onToast(`${parsedStaff.length} funcionário(s) importado(s). Planilha baixada, mas logins ficaram pendentes: ${authWarning}`, 'err');
        } else {
          onToast(`${parsedStaff.length} funcionário(s) importado(s) e ${loginsOk} login(s) ativado(s)! Planilha baixada.`);
        }
      }
      setOpenModal(null);
      setParsedStudents([]);
      setParsedStaff([]);
      onRefresh();
    } catch {
      onToast('Erro ao importar registros da planilha.', 'err');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div>
      <SectionHeader
        title="Secretaria e Matrículas"
        subtitle="Numeração automática de matrículas, importação em massa por Excel (.xlsx/.csv), múltiplos responsáveis, equipe escolar e dados de saúde LGPD."
        actions={
          <div className="flex flex-wrap gap-2">
            {sub !== 'guardians' ? (
              <button
                onClick={() => handleOpenImport(sub === 'staff' ? 'staff' : 'students')}
                className={btnSecondary}
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                Importar {sub === 'staff' ? 'equipe' : 'alunos'} (Excel)
              </button>
            ) : null}
            <button
              onClick={() => {
                if (sub === 'staff') {
                  setStaffModules(getDefaultModulesForDepartment(sfForm.department, sfForm.roleTitle));
                  setStaffModulesCustomized(false);
                }
                setOpenModal(sub === 'students' ? 'student' : sub === 'guardians' ? 'guardian' : 'staff');
              }}
              className={btnPrimary}
            >
              <Plus className="w-4 h-4" />
              {sub === 'students' ? 'Nova matrícula' : sub === 'guardians' ? 'Novo responsável' : 'Novo colaborador'}
            </button>
          </div>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
          {[
            { id: 'students', label: `Alunos (${students.length})` },
            { id: 'guardians', label: `Responsáveis (${guardians.length})` },
            { id: 'staff', label: `Professores e Equipe (${staff.length})` },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setSub(t.id as 'students' | 'guardians' | 'staff')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                sub === t.id ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {sub === 'students' ? (
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input className={`${inputCls} pl-9`} placeholder="Buscar aluno ou matrícula..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        ) : null}
      </div>

      {sub === 'students' ? (
        filteredStudents.length === 0 ? (
          <EmptyState title="Nenhum estudante matriculado" description="Realize a primeira matrícula para liberar boletins, diário digital e documentos timbrados." actionLabel="Nova matrícula" onAction={() => setOpenModal('student')} />
        ) : (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-950 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="text-left px-5 py-3 font-medium">Matrícula</th>
                    <th className="text-left px-4 py-3 font-medium">Estudante</th>
                    <th className="text-left px-4 py-3 font-medium">Turma / Turno</th>
                    <th className="text-left px-4 py-3 font-medium">Responsável</th>
                    <th className="text-left px-4 py-3 font-medium">Status</th>
                    <th className="text-right px-5 py-3 font-medium">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredStudents.map((s) => (
                    <tr key={s.id}>
                      <td className="px-5 py-3 font-mono text-xs">
                        <p>{s.enrollmentNumber}</p>
                        {s.username ? <p className="text-[11px] text-blue-700 dark:text-blue-400">@{s.username}</p> : null}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900 dark:text-white">{s.fullName}</p>
                        <p className="text-xs text-slate-500">{s.cpf || 'CPF não informado'} · {formatDateBR(s.birthDate)}</p>
                      </td>
                      <td className="px-4 py-3 text-xs">{s.className || '—'} · {s.shift || '—'}</td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">{s.guardianSummary || '—'}</td>
                      <td className="px-4 py-3"><StatusText status={s.status} /></td>
                      <td className="px-5 py-3 text-right whitespace-nowrap space-x-3">
                        {!s.authUid ? (
                          <button onClick={() => handleActivateStudentLogin(s)} className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline">
                            <KeyRound className="w-3.5 h-3.5 inline mr-1" />Ativar login
                          </button>
                        ) : (
                          <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">Login ativo</span>
                        )}
                        <button onClick={() => handleOpenHealth(s)} className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline">
                          <Shield className="w-3.5 h-3.5 inline mr-1" />Saúde (LGPD)
                        </button>
                        <button onClick={async () => { await deleteSchoolRecord(school.id, 'students', s.id); onRefresh(); onToast('Matrícula removida.'); }} className="text-xs text-red-600 hover:underline">
                          Excluir
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : null}

      {sub === 'guardians' ? (
        guardians.length === 0 ? (
          <EmptyState title="Nenhum responsável cadastrado" description="Cadastre pais, responsáveis legais e financeiros." actionLabel="Novo responsável" onAction={() => setOpenModal('guardian')} />
        ) : (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-950 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="text-left px-5 py-3 font-medium">Nome</th>
                  <th className="text-left px-4 py-3 font-medium">Parentesco</th>
                  <th className="text-left px-4 py-3 font-medium">Contato</th>
                  <th className="text-left px-4 py-3 font-medium">Vínculo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {guardians.map((g) => (
                  <tr key={g.id}>
                    <td className="px-5 py-3 font-semibold">{g.fullName}</td>
                    <td className="px-4 py-3 text-xs">{g.relationship}</td>
                    <td className="px-4 py-3 text-xs font-mono">{g.whatsapp || g.phone || g.email || '—'}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {[g.isLegalResponsible && 'Legal', g.isFinancialResponsible && 'Financeiro'].filter(Boolean).join(' · ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : null}

      {sub === 'staff' ? (
        <div className="space-y-4">
          <div
            className={`p-4 rounded-xl border text-xs ${
              admissionPolicy.tone === 'emerald'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/30 dark:border-emerald-900 dark:text-emerald-200'
                : admissionPolicy.tone === 'blue'
                ? 'bg-blue-50 border-blue-200 text-blue-900 dark:bg-blue-950/30 dark:border-blue-900 dark:text-blue-200'
                : 'bg-slate-100 border-slate-200 text-slate-800 dark:bg-slate-900 dark:border-slate-800 dark:text-slate-200'
            }`}
          >
            <p className="font-bold">{admissionPolicy.ruleTitle}</p>
            <p className="mt-0.5 opacity-90">{admissionPolicy.ruleDescription}</p>
          </div>
          {staff.length === 0 ? (
            <EmptyState title="Nenhum colaborador cadastrado" description="Adicione professores, coordenadores, secretaria, TI, limpeza, estagiários ou jovem aprendiz." actionLabel="Novo colaborador" onAction={() => setOpenModal('staff')} />
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-950 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="text-left px-5 py-3 font-medium">Nome / Login</th>
                      <th className="text-left px-4 py-3 font-medium">Cargo</th>
                      <th className="text-left px-4 py-3 font-medium">Setor</th>
                      <th className="text-left px-4 py-3 font-medium">Permissões</th>
                      <th className="text-left px-4 py-3 font-medium">Status</th>
                      <th className="text-right px-5 py-3 font-medium">Acesso</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {staff.map((m) => {
                      const effective =
                        m.allowedModules && m.allowedModules.length > 0
                          ? m.allowedModules
                          : getDefaultModulesForDepartment(m.department, m.roleTitle);
                      const isFull = effective.length >= ALL_SCHOOL_MODULE_IDS.length;
                      return (
                        <tr key={m.id}>
                          <td className="px-5 py-3">
                            <p className="font-semibold">{m.fullName}</p>
                            {m.username ? <p className="text-[11px] font-mono text-blue-700 dark:text-blue-400">@{m.username}</p> : null}
                          </td>
                          <td className="px-4 py-3 text-xs">{m.roleTitle}</td>
                          <td className="px-4 py-3 text-xs text-slate-500">{m.department}</td>
                          <td className="px-4 py-3 text-xs">
                            <span className={isFull ? 'font-semibold text-emerald-700 dark:text-emerald-400' : 'text-slate-700 dark:text-slate-300'}>
                              {isFull ? 'Acesso total' : `${effective.length} módulo(s)`}
                            </span>
                            {!m.allowedModules?.length ? (
                              <span className="block text-[10px] text-slate-400">Padrão do setor</span>
                            ) : null}
                          </td>
                          <td className="px-4 py-3"><StatusText status={m.status} /></td>
                          <td className="px-5 py-3 text-right whitespace-nowrap space-x-3">
                            <button
                              onClick={() => handleOpenStaffPermissions(m)}
                              className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
                            >
                              <ShieldCheck className="w-3.5 h-3.5 inline mr-1" />Editar acessos
                            </button>
                            {!m.authUid ? (
                              <button onClick={() => handleActivateStaffLogin(m)} className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline">
                                <KeyRound className="w-3.5 h-3.5 inline mr-1" />Ativar login
                              </button>
                            ) : (
                              <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">Login ativo</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      ) : null}

      {/* Modal: New Student */}
      <Modal open={openModal === 'student'} onClose={() => setOpenModal(null)} title="Nova Matrícula de Estudante">
        <form onSubmit={handleSaveStudent} className="space-y-4">
          <FieldLabel label="Nome completo" required>
            <input className={inputCls} value={stForm.fullName} onChange={(e) => setStForm({ ...stForm, fullName: e.target.value })} required />
          </FieldLabel>
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Nome social">
              <input className={inputCls} value={stForm.socialName} onChange={(e) => setStForm({ ...stForm, socialName: e.target.value })} />
            </FieldLabel>
            <FieldLabel label="Data de nascimento">
              <input type="date" className={inputCls} value={stForm.birthDate} onChange={(e) => setStForm({ ...stForm, birthDate: e.target.value })} />
            </FieldLabel>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="CPF">
              <input className={inputCls} value={stForm.cpf} onChange={(e) => setStForm({ ...stForm, cpf: e.target.value })} />
            </FieldLabel>
            <FieldLabel label="RG">
              <input className={inputCls} value={stForm.rg} onChange={(e) => setStForm({ ...stForm, rg: e.target.value })} />
            </FieldLabel>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Turma">
              <select className={inputCls} value={stForm.classId} onChange={(e) => setStForm({ ...stForm, classId: e.target.value })}>
                <option value="">Sem turma definida</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} ({c.shift})</option>
                ))}
              </select>
            </FieldLabel>
            <FieldLabel label="Modalidade">
              <select className={inputCls} value={stForm.enrollmentType} onChange={(e) => setStForm({ ...stForm, enrollmentType: e.target.value as Student['enrollmentType'] })}>
                <option>Presencial</option>
                <option>Pré-matrícula Online</option>
                <option>Digital</option>
                <option>Rematrícula</option>
                <option>Transferência</option>
              </select>
            </FieldLabel>
          </div>
          <FieldLabel label="Responsável principal (resumo)">
            <input className={inputCls} placeholder="Ex.: Maria Souza (Mãe)" value={stForm.guardianSummary} onChange={(e) => setStForm({ ...stForm, guardianSummary: e.target.value })} />
          </FieldLabel>
          <FieldLabel label="Necessidades de atendimento educacional">
            <input className={inputCls} value={stForm.specialNeeds} onChange={(e) => setStForm({ ...stForm, specialNeeds: e.target.value })} />
          </FieldLabel>
          {stForm.fullName.trim() ? (() => {
            const prev = generateInitialCredentials(stForm.fullName, stForm.birthDate);
            return (
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  <KeyRound className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
                  <span>Acesso inicial automático:</span>
                </div>
                <span className="font-mono font-semibold text-slate-900 dark:text-white">
                  {prev.username} / {prev.initialPassword}
                </span>
              </div>
            );
          })() : null}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpenModal(null)} className={btnSecondary}>Cancelar</button>
            <button type="submit" className={btnPrimary}>Confirmar matrícula</button>
          </div>
        </form>
      </Modal>

      {/* Modal: Guardian */}
      <Modal open={openModal === 'guardian'} onClose={() => setOpenModal(null)} title="Cadastrar Responsável">
        <form onSubmit={handleSaveGuardian} className="space-y-4">
          <FieldLabel label="Nome completo" required>
            <input className={inputCls} value={gdForm.fullName} onChange={(e) => setGdForm({ ...gdForm, fullName: e.target.value })} required />
          </FieldLabel>
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="CPF"><input className={inputCls} value={gdForm.cpf} onChange={(e) => setGdForm({ ...gdForm, cpf: e.target.value })} /></FieldLabel>
            <FieldLabel label="Parentesco"><input className={inputCls} value={gdForm.relationship} onChange={(e) => setGdForm({ ...gdForm, relationship: e.target.value })} /></FieldLabel>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="WhatsApp / Telefone"><input className={inputCls} value={gdForm.whatsapp} onChange={(e) => setGdForm({ ...gdForm, whatsapp: e.target.value })} /></FieldLabel>
            <FieldLabel label="E-mail"><input type="email" className={inputCls} value={gdForm.email} onChange={(e) => setGdForm({ ...gdForm, email: e.target.value })} /></FieldLabel>
          </div>
          <FieldLabel label="Aluno vinculado">
            <select className={inputCls} value={gdForm.studentId} onChange={(e) => setGdForm({ ...gdForm, studentId: e.target.value })}>
              <option value="">Selecione...</option>
              {students.map((s) => <option key={s.id} value={s.id}>{s.fullName}</option>)}
            </select>
          </FieldLabel>
          <div className="flex gap-5 text-xs">
            <label className="flex items-center gap-2"><input type="checkbox" checked={gdForm.isLegalResponsible} onChange={(e) => setGdForm({ ...gdForm, isLegalResponsible: e.target.checked })} />Responsável Legal</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={gdForm.isFinancialResponsible} onChange={(e) => setGdForm({ ...gdForm, isFinancialResponsible: e.target.checked })} />Responsável Financeiro</label>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpenModal(null)} className={btnSecondary}>Cancelar</button>
            <button type="submit" className={btnPrimary}>Salvar</button>
          </div>
        </form>
      </Modal>

      {/* Modal: Staff */}
      <Modal open={openModal === 'staff'} onClose={() => setOpenModal(null)} title="Admissão de Professor / Colaborador" subtitle={admissionPolicy.ruleTitle}>
        <form onSubmit={handleSaveStaff} className="space-y-4">
          <FieldLabel label="Nome completo" required>
            <input className={inputCls} value={sfForm.fullName} onChange={(e) => setSfForm({ ...sfForm, fullName: e.target.value })} required />
          </FieldLabel>
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Data de nascimento (gera login/senha)">
              <input type="date" className={inputCls} value={sfForm.birthDate} onChange={(e) => setSfForm({ ...sfForm, birthDate: e.target.value })} />
            </FieldLabel>
            <FieldLabel label="Cargo">
              <input
                className={inputCls}
                value={sfForm.roleTitle}
                onChange={(e) => {
                  const nextRole = e.target.value;
                  setSfForm({ ...sfForm, roleTitle: nextRole });
                  if (!staffModulesCustomized) {
                    setStaffModules(getDefaultModulesForDepartment(sfForm.department, nextRole));
                  }
                }}
              />
            </FieldLabel>
          </div>
          <FieldLabel label="Setor / Equipe">
            <select
              className={inputCls}
              value={sfForm.department}
              onChange={(e) => {
                const nextDept = e.target.value as StaffMember['department'];
                setSfForm({ ...sfForm, department: nextDept });
                if (!staffModulesCustomized) {
                  setStaffModules(getDefaultModulesForDepartment(nextDept, sfForm.roleTitle));
                }
              }}
            >
              <option>Docência</option>
              <option>Direção</option>
              <option>Coordenação</option>
              <option>Secretaria</option>
              <option>Financeiro</option>
              <option>SOE / Psicopedagogia</option>
              <option>TI</option>
              <option>Limpeza</option>
              <option>Estagiário</option>
              <option>Jovem Aprendiz</option>
              <option>Transporte</option>
              <option>Biblioteca</option>
              <option>Cantina</option>
              <option>Portaria</option>
              <option>Apoio</option>
            </select>
          </FieldLabel>
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="E-mail"><input type="email" className={inputCls} value={sfForm.email} onChange={(e) => setSfForm({ ...sfForm, email: e.target.value })} /></FieldLabel>
            <FieldLabel label="Telefone"><input className={inputCls} value={sfForm.phone} onChange={(e) => setSfForm({ ...sfForm, phone: e.target.value })} /></FieldLabel>
          </div>
          {renderPermissionsPicker(
            staffModules,
            (next) => {
              setStaffModules(next);
              setStaffModulesCustomized(true);
            },
            sfForm.department,
            sfForm.roleTitle
          )}
          {sfForm.fullName.trim() ? (() => {
            const prev = generateInitialCredentials(sfForm.fullName, sfForm.birthDate);
            return (
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  <KeyRound className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
                  <span>Credencial inicial prevista:</span>
                </div>
                <span className="font-mono font-semibold text-slate-900 dark:text-white">
                  {prev.username} / {prev.initialPassword}
                </span>
              </div>
            );
          })() : null}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpenModal(null)} className={btnSecondary}>Cancelar</button>
            <button type="submit" className={btnPrimary}>Confirmar admissão</button>
          </div>
        </form>
      </Modal>

      {/* Modal: Edit Staff Permissions */}
      <Modal
        open={openModal === 'staff_permissions' && Boolean(editingStaffPerms)}
        onClose={() => { setOpenModal(null); setEditingStaffPerms(null); }}
        title={`Permissões de Acesso — ${editingStaffPerms?.fullName || ''}`}
        subtitle={editingStaffPerms ? `${editingStaffPerms.roleTitle} · ${editingStaffPerms.department}` : ''}
      >
        {editingStaffPerms ? (
          <form onSubmit={handleSaveStaffPermissions} className="space-y-4">
            <p className="text-xs text-slate-500">
              Marque exatamente quais áreas do painel escolar este funcionário poderá ver e acessar ao entrar com o login dele.
            </p>
            {renderPermissionsPicker(
              editPermModules,
              setEditPermModules,
              editingStaffPerms.department,
              editingStaffPerms.roleTitle
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => { setOpenModal(null); setEditingStaffPerms(null); }} className={btnSecondary}>Cancelar</button>
              <button type="submit" disabled={savingPerms} className={btnPrimary}>
                {savingPerms ? 'Salvando...' : 'Salvar permissões'}
              </button>
            </div>
          </form>
        ) : null}
      </Modal>

      {/* Modal: Generated Credentials Confirmation */}
      <Modal
        open={openModal === 'credentials' && Boolean(issuedCreds)}
        onClose={() => setOpenModal(null)}
        title="Credenciais Iniciais Geradas"
        subtitle="Entregue ao usuário para o primeiro acesso. A senha inicial não fica salva em texto aberto no banco de dados."
      >
        {issuedCreds ? (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2 text-sm">
              <p className="text-xs text-slate-500">{issuedCreds.role}{issuedCreds.enrollment ? ` · Matrícula ${issuedCreds.enrollment}` : ''}</p>
              <p className="font-bold text-slate-900 dark:text-white">{issuedCreds.name}</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <div>
                  <span className="text-[11px] text-slate-500 uppercase">Código da Escola</span>
                  <p className="font-mono text-sm font-bold text-slate-900 dark:text-white">{school.schoolCode}</p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 uppercase">Usuário</span>
                  <p className="font-mono text-base font-bold text-blue-700 dark:text-blue-400">{issuedCreds.username}</p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 uppercase">Senha Inicial</span>
                  <p className="font-mono text-base font-bold text-slate-900 dark:text-white">{issuedCreds.initialPassword}</p>
                </div>
              </div>
            </div>
            <p className="text-xs text-slate-500">
              Para entrar, o usuário deve escolher a aba <strong>Acesso Escolar</strong> na tela de login e informar o código da escola, usuário e senha acima.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={async () => {
                  const text = `Acesso PEAR EDUCATION — ${school.name}\nCódigo da escola: ${school.schoolCode}\nNome: ${issuedCreds.name}\nUsuário: ${issuedCreds.username}\nSenha inicial: ${issuedCreds.initialPassword}`;
                  try {
                    await navigator.clipboard.writeText(text);
                    onToast('Credenciais copiadas para a área de transferência.');
                  } catch {
                    onToast('Copie manualmente os dados acima.', 'err');
                  }
                }}
                className={btnSecondary}
              >
                <Copy className="w-4 h-4" />
                Copiar dados
              </button>
              <button type="button" onClick={() => setOpenModal(null)} className={btnPrimary}>
                Concluir
              </button>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Modal: Excel Import (Students or Staff) */}
      <Modal
        open={openModal === 'excel_import'}
        onClose={() => setOpenModal(null)}
        title={importKind === 'students' ? 'Importar Alunos do Excel (.xlsx / .csv)' : 'Importar Funcionários e Professores do Excel'}
        subtitle="O sistema gera automaticamente matrícula, usuário (nome + mês) e senha inicial (nome + dia). A planilha de credenciais é baixada ao concluir e senhas não ficam salvas em texto aberto no banco."
      >
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => { setImportKind('students'); setParsedStudents([]); setParsedStaff([]); }}
              className={importKind === 'students' ? btnPrimary : btnSecondary}
            >
              Alunos
            </button>
            <button
              type="button"
              onClick={() => { setImportKind('staff'); setParsedStudents([]); setParsedStaff([]); }}
              className={importKind === 'staff' ? btnPrimary : btnSecondary}
            >
              Funcionários / Professores
            </button>
            <button
              type="button"
              onClick={() => importKind === 'students' ? downloadStudentsTemplateExcel() : downloadStaffTemplateExcel()}
              className={`${btnSecondary} ml-auto`}
            >
              <Download className="w-4 h-4" />
              Baixar modelo Excel
            </button>
          </div>

          <label className="block border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-6 text-center cursor-pointer hover:border-blue-500 transition-colors">
            <Upload className="w-6 h-6 text-blue-700 dark:text-blue-400 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              Clique para selecionar sua planilha Excel (.xlsx, .xls ou .csv)
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {importKind === 'students'
                ? 'Colunas aceitas: Nome Completo, Data de Nascimento, CPF, RG, Turma, Responsável, Telefone, Email (máx. 5 MB).'
                : 'Colunas aceitas: Nome Completo, Data de Nascimento, CPF, Cargo, Setor, Disciplinas, Telefone, Email (máx. 5 MB).'}
            </p>
            <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleSelectExcelFile} />
          </label>

          {importKind === 'students' && parsedStudents.length > 0 ? (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Prévia: {parsedStudents.length} aluno(s) identificado(s)
              </p>
              <div className="max-h-56 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-950 sticky top-0 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="text-left px-3 py-2">Nome</th>
                      <th className="text-left px-3 py-2">Turma</th>
                      <th className="text-left px-3 py-2">Nascimento</th>
                      <th className="text-left px-3 py-2">Usuário / Senha Inicial</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {parsedStudents.slice(0, 50).map((r, i) => (
                      <tr key={i}>
                        <td className="px-3 py-2 font-medium">{r.fullName}</td>
                        <td className="px-3 py-2 text-slate-500">{r.className || '—'}</td>
                        <td className="px-3 py-2 font-mono">{r.birthDate ? formatDateBR(r.birthDate) : '—'}</td>
                        <td className="px-3 py-2 font-mono text-blue-700 dark:text-blue-400">{r.username} / {r.initialPassword}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {importKind === 'staff' && parsedStaff.length > 0 ? (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Prévia: {parsedStaff.length} funcionário(s) identificado(s)
              </p>
              <div className="max-h-56 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-950 sticky top-0 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="text-left px-3 py-2">Nome</th>
                      <th className="text-left px-3 py-2">Cargo / Setor</th>
                      <th className="text-left px-3 py-2">Nascimento</th>
                      <th className="text-left px-3 py-2">Usuário / Senha Inicial</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {parsedStaff.slice(0, 50).map((r, i) => (
                      <tr key={i}>
                        <td className="px-3 py-2 font-medium">{r.fullName}</td>
                        <td className="px-3 py-2 text-slate-500">{r.roleTitle} · {r.department}</td>
                        <td className="px-3 py-2 font-mono">{r.birthDate ? formatDateBR(r.birthDate) : '—'}</td>
                        <td className="px-3 py-2 font-mono text-blue-700 dark:text-blue-400">{r.username} / {r.initialPassword}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpenModal(null)} className={btnSecondary}>Cancelar</button>
            <button
              type="button"
              disabled={importing || (importKind === 'students' ? parsedStudents.length === 0 : parsedStaff.length === 0)}
              onClick={handleConfirmExcelImport}
              className={btnPrimary}
            >
              {importing
                ? 'Importando...'
                : `Confirmar importação (${importKind === 'students' ? parsedStudents.length : parsedStaff.length})`}
            </button>
          </div>
        </div>
      </Modal>

      {/* Modal: LGPD Health Data */}
      <Modal open={openModal === 'health'} onClose={() => setOpenModal(null)} title={`Ficha de Saúde Restrita (LGPD) — ${healthStudent?.fullName || ''}`} subtitle="Armazenada em coleção separada com acesso exclusivo da secretaria e direção.">
        <form onSubmit={handleSaveHealth} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Tipo sanguíneo"><input className={inputCls} value={hlForm.bloodType} onChange={(e) => setHlForm({ ...hlForm, bloodType: e.target.value })} placeholder="Ex.: O+" /></FieldLabel>
            <FieldLabel label="Plano de saúde"><input className={inputCls} value={hlForm.healthPlan} onChange={(e) => setHlForm({ ...hlForm, healthPlan: e.target.value })} /></FieldLabel>
          </div>
          <FieldLabel label="Alergias conhecidas"><input className={inputCls} value={hlForm.allergies} onChange={(e) => setHlForm({ ...hlForm, allergies: e.target.value })} /></FieldLabel>
          <FieldLabel label="Medicações de uso contínuo / emergência"><input className={inputCls} value={hlForm.medications} onChange={(e) => setHlForm({ ...hlForm, medications: e.target.value })} /></FieldLabel>
          <FieldLabel label="Contato de emergência"><input className={inputCls} value={hlForm.emergencyContact} onChange={(e) => setHlForm({ ...hlForm, emergencyContact: e.target.value })} /></FieldLabel>
          <FieldLabel label="Observações estritamente necessárias"><textarea rows={2} className={inputCls} value={hlForm.observations} onChange={(e) => setHlForm({ ...hlForm, observations: e.target.value })} /></FieldLabel>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpenModal(null)} className={btnSecondary}>Cancelar</button>
            <button type="submit" className={btnPrimary}>Salvar com proteção LGPD</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

// ================= ACADÊMICO (TURMAS, DISCIPLINAS, GRADE, CALENDÁRIO) =================
export const AcademicView: React.FC<CommonProps> = ({
  school,
  classes,
  subjects,
  schedules,
  events,
  onRefresh,
  onToast,
}) => {
  const [sub, setSub] = useState<'classes' | 'subjects' | 'schedules' | 'events'>('classes');
  const [modal, setModal] = useState<null | 'class' | 'subject' | 'schedule' | 'event'>(null);

  const [clsForm, setClsForm] = useState({
    name: '',
    gradeLevel: '9º Ano',
    stage: 'Ensino Fundamental II' as SchoolClass['stage'],
    shift: 'Matutino' as SchoolClass['shift'],
    room: 'Sala 101',
    capacity: 30,
    mainTeacherName: '',
  });
  const [subForm, setSubForm] = useState({ name: '', code: '', workloadHours: 80, area: 'Linguagens' as Subject['area'], teacherName: '' });
  const [schForm, setSchForm] = useState({ classId: '', dayOfWeek: 'Segunda' as ScheduleSlot['dayOfWeek'], timeSlot: '07:30 - 08:20', subjectName: '', teacherName: '', room: '' });
  const [evForm, setEvForm] = useState({ title: '', category: 'Evento' as SchoolEvent['category'], startDate: new Date().toISOString().split('T')[0], description: '' });

  // Detect real schedule conflicts (same teacher OR same room at same day & timeSlot)
  const scheduleConflicts = useMemo(() => {
    const conflicts: string[] = [];
    for (let i = 0; i < schedules.length; i++) {
      for (let j = i + 1; j < schedules.length; j++) {
        const a = schedules[i];
        const b = schedules[j];
        if (a.dayOfWeek === b.dayOfWeek && a.timeSlot === b.timeSlot) {
          if (a.teacherName && a.teacherName === b.teacherName) {
            conflicts.push(`Professor(a) ${a.teacherName} em conflito: ${a.className} e ${b.className} (${a.dayOfWeek} ${a.timeSlot}).`);
          }
          if (a.room && a.room === b.room) {
            conflicts.push(`Sala ${a.room} em conflito: ${a.className} e ${b.className} (${a.dayOfWeek} ${a.timeSlot}).`);
          }
        }
      }
    }
    return conflicts;
  }, [schedules]);

  return (
    <div>
      <SectionHeader
        title="Gestão Acadêmica"
        subtitle="Turmas, matriz curricular BNCC, construtor de grade horária com detecção de conflitos e calendário letivo."
        actions={
          <div className="flex gap-2">
            {sub === 'subjects' && subjects.length === 0 ? (
              <button
                onClick={async () => {
                  for (const s of BNCC_DEFAULT_SUBJECTS) {
                    await createSchoolRecord(school.id, 'subjects', { ...s, stage: 'Ensino Fundamental' });
                  }
                  onToast('Disciplinas padrão BNCC carregadas.');
                  onRefresh();
                }}
                className={btnSecondary}
              >
                Importar BNCC padrão
              </button>
            ) : null}
            <button onClick={() => setModal(sub === 'classes' ? 'class' : sub === 'subjects' ? 'subject' : sub === 'schedules' ? 'schedule' : 'event')} className={btnPrimary}>
              <Plus className="w-4 h-4" />
              {sub === 'classes' ? 'Nova turma' : sub === 'subjects' ? 'Nova disciplina' : sub === 'schedules' ? 'Novo horário' : 'Novo evento'}
            </button>
          </div>
        }
      />

      <div className="flex flex-wrap gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 mb-5 w-fit">
        {[
          { id: 'classes', label: `Turmas (${classes.length})` },
          { id: 'subjects', label: `Disciplinas (${subjects.length})` },
          { id: 'schedules', label: `Grade Horária (${schedules.length})` },
          { id: 'events', label: `Calendário (${events.length})` },
        ].map((t) => (
          <button key={t.id} onClick={() => setSub(t.id as typeof sub)} className={`px-3 py-1.5 text-xs font-semibold rounded-md ${sub === t.id ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {sub === 'schedules' && scheduleConflicts.length > 0 ? (
        <div className="mb-4 p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-300 space-y-1">
          <p className="font-bold flex items-center gap-1.5"><AlertTriangle className="w-4 h-4" />Conflitos detectados na grade horária:</p>
          {scheduleConflicts.map((c, i) => <p key={i}>• {c}</p>)}
        </div>
      ) : null}

      {sub === 'classes' ? (
        classes.length === 0 ? (
          <EmptyState title="Nenhuma turma cadastrada" description="Crie as turmas do ano letivo." actionLabel="Nova turma" onAction={() => setModal('class')} />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {classes.map((c) => (
              <div key={c.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold text-slate-900 dark:text-white">{c.name}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">{c.stage} · {c.shift}</p>
                  </div>
                  <StatusText status={c.status} />
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
                  <span>{c.room || 'Sala —'} · {c.capacity} vagas</span>
                  <button onClick={async () => { await deleteSchoolRecord(school.id, 'classes', c.id); onRefresh(); }} className="text-red-600 hover:underline">Remover</button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : null}

      {sub === 'subjects' ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-950 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="text-left px-5 py-3">Código</th>
                <th className="text-left px-4 py-3">Disciplina</th>
                <th className="text-left px-4 py-3">Área BNCC</th>
                <th className="text-right px-5 py-3">Carga Horária</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {subjects.map((s) => (
                <tr key={s.id}>
                  <td className="px-5 py-3 font-mono text-xs">{s.code}</td>
                  <td className="px-4 py-3 font-semibold">{s.name}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">{s.area}</td>
                  <td className="px-5 py-3 font-mono text-xs text-right">{s.workloadHours}h</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {sub === 'schedules' ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-950 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="text-left px-5 py-3">Dia / Horário</th>
                <th className="text-left px-4 py-3">Turma</th>
                <th className="text-left px-4 py-3">Disciplina</th>
                <th className="text-left px-4 py-3">Professor / Sala</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {schedules.map((s) => (
                <tr key={s.id}>
                  <td className="px-5 py-3 font-mono text-xs">{s.dayOfWeek} · {s.timeSlot}</td>
                  <td className="px-4 py-3 text-xs font-medium">{s.className}</td>
                  <td className="px-4 py-3 text-xs">{s.subjectName}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">{s.teacherName || '—'} · {s.room || '—'}</td>
                  <td className="px-5 py-3 text-right">
                    <button onClick={async () => { await deleteSchoolRecord(school.id, 'schedules', s.id); onRefresh(); }} className={btnDanger}><Trash2 className="w-3 h-3" /></button>
                  </td>
                </tr>
              ))}
              {schedules.length === 0 ? <tr><td colSpan={5} className="px-5 py-8 text-center text-xs text-slate-500">Nenhum horário cadastrado.</td></tr> : null}
            </tbody>
          </table>
        </div>
      ) : null}

      {sub === 'events' ? (
        <div className="space-y-3">
          {events.map((ev) => (
            <div key={ev.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">{ev.title}</p>
                <p className="text-xs text-slate-500">{ev.category} · {formatDateBR(ev.startDate)}{ev.description ? ` — ${ev.description}` : ''}</p>
              </div>
              <button onClick={async () => { await deleteSchoolRecord(school.id, 'events', ev.id); onRefresh(); }} className="text-xs text-red-600 hover:underline">Remover</button>
            </div>
          ))}
          {events.length === 0 ? <EmptyState title="Calendário vazio" description="Adicione feriados, avaliações, reuniões e recessos." actionLabel="Novo evento" onAction={() => setModal('event')} /> : null}
        </div>
      ) : null}

      <Modal open={modal === 'class'} onClose={() => setModal(null)} title="Nova Turma">
        <form onSubmit={async (e) => { e.preventDefault(); await createSchoolRecord(school.id, 'classes', { ...clsForm, academicYear: school.academicYear || '2026', status: 'Ativa' }); setModal(null); onToast('Turma criada.'); onRefresh(); }} className="space-y-4">
          <FieldLabel label="Nome da turma" required><input className={inputCls} placeholder="Ex.: 9º Ano A" value={clsForm.name} onChange={(e) => setClsForm({ ...clsForm, name: e.target.value })} required /></FieldLabel>
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Série/Ano"><input className={inputCls} value={clsForm.gradeLevel} onChange={(e) => setClsForm({ ...clsForm, gradeLevel: e.target.value })} /></FieldLabel>
            <FieldLabel label="Turno">
              <select className={inputCls} value={clsForm.shift} onChange={(e) => setClsForm({ ...clsForm, shift: e.target.value as SchoolClass['shift'] })}>
                <option>Matutino</option><option>Vespertino</option><option>Noturno</option><option>Integral</option>
              </select>
            </FieldLabel>
          </div>
          <FieldLabel label="Etapa de ensino">
            <select className={inputCls} value={clsForm.stage} onChange={(e) => setClsForm({ ...clsForm, stage: e.target.value as SchoolClass['stage'] })}>
              <option>Educação Infantil</option><option>Ensino Fundamental I</option><option>Ensino Fundamental II</option><option>Ensino Médio</option><option>Curso Profissionalizante</option><option>Educação Complementar</option>
            </select>
          </FieldLabel>
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Sala"><input className={inputCls} value={clsForm.room} onChange={(e) => setClsForm({ ...clsForm, room: e.target.value })} /></FieldLabel>
            <FieldLabel label="Capacidade"><input type="number" className={inputCls} value={clsForm.capacity} onChange={(e) => setClsForm({ ...clsForm, capacity: Number(e.target.value) })} /></FieldLabel>
          </div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setModal(null)} className={btnSecondary}>Cancelar</button><button type="submit" className={btnPrimary}>Salvar turma</button></div>
        </form>
      </Modal>

      <Modal open={modal === 'subject'} onClose={() => setModal(null)} title="Nova Disciplina">
        <form onSubmit={async (e) => { e.preventDefault(); await createSchoolRecord(school.id, 'subjects', subForm); setModal(null); onToast('Disciplina adicionada.'); onRefresh(); }} className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2"><FieldLabel label="Nome" required><input className={inputCls} value={subForm.name} onChange={(e) => setSubForm({ ...subForm, name: e.target.value })} required /></FieldLabel></div>
            <FieldLabel label="Código"><input className={inputCls} value={subForm.code} onChange={(e) => setSubForm({ ...subForm, code: e.target.value.toUpperCase() })} /></FieldLabel>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Carga horária (h)"><input type="number" className={inputCls} value={subForm.workloadHours} onChange={(e) => setSubForm({ ...subForm, workloadHours: Number(e.target.value) })} /></FieldLabel>
            <FieldLabel label="Área BNCC">
              <select className={inputCls} value={subForm.area} onChange={(e) => setSubForm({ ...subForm, area: e.target.value as Subject['area'] })}>
                <option>Linguagens</option><option>Matemática</option><option>Ciências da Natureza</option><option>Ciências Humanas</option><option>Ensino Religioso</option><option>Parte Diversificada</option>
              </select>
            </FieldLabel>
          </div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setModal(null)} className={btnSecondary}>Cancelar</button><button type="submit" className={btnPrimary}>Salvar</button></div>
        </form>
      </Modal>

      <Modal open={modal === 'schedule'} onClose={() => setModal(null)} title="Adicionar Horário na Grade">
        <form onSubmit={async (e) => { e.preventDefault(); const c = classes.find((x) => x.id === schForm.classId); await createSchoolRecord(school.id, 'schedules', { ...schForm, className: c?.name || '—' }); setModal(null); onToast('Horário adicionado.'); onRefresh(); }} className="space-y-4">
          <FieldLabel label="Turma" required>
            <select className={inputCls} value={schForm.classId} onChange={(e) => setSchForm({ ...schForm, classId: e.target.value })} required>
              <option value="">Selecione...</option>
              {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </FieldLabel>
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Dia">
              <select className={inputCls} value={schForm.dayOfWeek} onChange={(e) => setSchForm({ ...schForm, dayOfWeek: e.target.value as ScheduleSlot['dayOfWeek'] })}>
                <option>Segunda</option><option>Terça</option><option>Quarta</option><option>Quinta</option><option>Sexta</option><option>Sábado</option>
              </select>
            </FieldLabel>
            <FieldLabel label="Horário"><input className={inputCls} value={schForm.timeSlot} onChange={(e) => setSchForm({ ...schForm, timeSlot: e.target.value })} /></FieldLabel>
          </div>
          <FieldLabel label="Disciplina" required><input className={inputCls} value={schForm.subjectName} onChange={(e) => setSchForm({ ...schForm, subjectName: e.target.value })} required /></FieldLabel>
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Professor(a)"><input className={inputCls} value={schForm.teacherName} onChange={(e) => setSchForm({ ...schForm, teacherName: e.target.value })} /></FieldLabel>
            <FieldLabel label="Sala"><input className={inputCls} value={schForm.room} onChange={(e) => setSchForm({ ...schForm, room: e.target.value })} /></FieldLabel>
          </div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setModal(null)} className={btnSecondary}>Cancelar</button><button type="submit" className={btnPrimary}>Salvar</button></div>
        </form>
      </Modal>

      <Modal open={modal === 'event'} onClose={() => setModal(null)} title="Novo Evento no Calendário Letivo">
        <form onSubmit={async (e) => { e.preventDefault(); await createSchoolRecord(school.id, 'events', evForm); setModal(null); onToast('Evento adicionado ao calendário.'); onRefresh(); }} className="space-y-4">
          <FieldLabel label="Título" required><input className={inputCls} value={evForm.title} onChange={(e) => setEvForm({ ...evForm, title: e.target.value })} required /></FieldLabel>
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Categoria">
              <select className={inputCls} value={evForm.category} onChange={(e) => setEvForm({ ...evForm, category: e.target.value as SchoolEvent['category'] })}>
                <option>Início/Fim</option><option>Feriado</option><option>Recesso</option><option>Férias</option><option>Avaliação</option><option>Evento</option><option>Reunião</option><option>Recuperação</option>
              </select>
            </FieldLabel>
            <FieldLabel label="Data"><input type="date" className={inputCls} value={evForm.startDate} onChange={(e) => setEvForm({ ...evForm, startDate: e.target.value })} /></FieldLabel>
          </div>
          <FieldLabel label="Descrição"><textarea rows={2} className={inputCls} value={evForm.description} onChange={(e) => setEvForm({ ...evForm, description: e.target.value })} /></FieldLabel>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setModal(null)} className={btnSecondary}>Cancelar</button><button type="submit" className={btnPrimary}>Salvar</button></div>
        </form>
      </Modal>
    </div>
  );
};

// ================= DIÁRIO DE CLASSE DIGITAL =================
export const DiaryView: React.FC<CommonProps> = ({ school, classes, students, subjects, attendance, onRefresh, onToast }) => {
  const [classId, setClassId] = useState(classes[0]?.id || '');
  const [subjectName, setSubjectName] = useState(subjects[0]?.name || 'Língua Portuguesa');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [contentTaught, setContentTaught] = useState('');
  const [marks, setMarks] = useState<Record<string, 'P' | 'F' | 'J'>>({});
  const [saving, setSaving] = useState(false);

  const classStudents = students.filter((s) => s.classId === classId || (!classId && students.length > 0));

  const handleSaveRoll = async () => {
    if (classStudents.length === 0) return;
    setSaving(true);
    try {
      const cls = classes.find((c) => c.id === classId);
      for (const st of classStudents) {
        await createSchoolRecord(school.id, 'attendance', {
          classId: cls?.id || '',
          className: cls?.name || st.className || '',
          subjectName,
          date,
          studentId: st.id,
          studentName: st.fullName,
          status: marks[st.id] || 'P',
          contentTaught,
        });
      }
      setContentTaught('');
      onToast(`Chamada registrada para ${classStudents.length} estudante(s).`);
      onRefresh();
    } catch {
      onToast('Erro ao salvar chamada.', 'err');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <SectionHeader
        title="Diário de Classe Digital"
        subtitle="Chamada rápida otimizada para celular e computador, com registro de conteúdo ministrado."
      />
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <FieldLabel label="Turma">
            <select className={inputCls} value={classId} onChange={(e) => setClassId(e.target.value)}>
              <option value="">Todas</option>
              {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </FieldLabel>
          <FieldLabel label="Disciplina">
            <select className={inputCls} value={subjectName} onChange={(e) => setSubjectName(e.target.value)}>
              {subjects.length > 0 ? subjects.map((s) => <option key={s.id} value={s.name}>{s.name}</option>) : <option>Língua Portuguesa</option>}
            </select>
          </FieldLabel>
          <FieldLabel label="Data da aula">
            <input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} />
          </FieldLabel>
        </div>

        <FieldLabel label="Conteúdo ministrado">
          <input className={inputCls} placeholder="Ex.: Frações equivalentes e resolução de problemas (BNCC EF06MA07)" value={contentTaught} onChange={(e) => setContentTaught(e.target.value)} />
        </FieldLabel>

        <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
          {classStudents.map((st) => {
            const val = marks[st.id] || 'P';
            return (
              <div key={st.id} className="flex items-center justify-between px-4 py-3 gap-4">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-white">{st.fullName}</p>
                  <p className="text-xs font-mono text-slate-500">{st.enrollmentNumber}</p>
                </div>
                <div className="flex items-center gap-1">
                  {(['P', 'F', 'J'] as const).map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setMarks({ ...marks, [st.id]: code })}
                      className={`w-9 h-9 text-xs font-bold rounded-lg border transition-colors ${
                        val === code
                          ? code === 'P'
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : code === 'F'
                            ? 'bg-red-600 text-white border-red-600'
                            : 'bg-amber-500 text-white border-amber-500'
                          : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {code}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
          {classStudents.length === 0 ? <p className="p-6 text-center text-xs text-slate-500">Nenhum estudante nesta turma.</p> : null}
        </div>

        <button disabled={saving || classStudents.length === 0} onClick={handleSaveRoll} className={btnPrimary}>
          <Check className="w-4 h-4" />
          Registrar chamada ({classStudents.length} alunos)
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 text-sm font-bold">Últimos Registros ({attendance.length})</div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500">
              <tr><th className="text-left px-5 py-2.5">Data</th><th className="text-left px-4 py-2.5">Estudante</th><th className="text-left px-4 py-2.5">Disciplina</th><th className="text-center px-4 py-2.5">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {attendance.slice(0, 15).map((a) => (
                <tr key={a.id}>
                  <td className="px-5 py-2.5 font-mono">{formatDateBR(a.date)}</td>
                  <td className="px-4 py-2.5 font-medium">{a.studentName}</td>
                  <td className="px-4 py-2.5 text-slate-500">{a.subjectName}</td>
                  <td className="px-4 py-2.5 text-center font-bold">{a.status === 'P' ? 'Presente' : a.status === 'F' ? 'Falta' : 'Justificada'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// ================= AVALIAÇÕES, NOTAS & PEDAGÓGICO =================
export const GradesView: React.FC<CommonProps> = ({
  school,
  students,
  subjects,
  grades,
  lessonPlans,
  onRefresh,
  onSchoolUpdated,
  onToast,
}) => {
  const [sub, setSub] = useState<'grades' | 'criteria' | 'pedagogical'>('grades');
  const [openGrade, setOpenGrade] = useState(false);
  const [openPlan, setOpenPlan] = useState(false);
  const [savingCriteria, setSavingCriteria] = useState(false);

  const activeConfig: EvaluationConfig = school.evaluationConfig?.components?.length
    ? school.evaluationConfig
    : {
        ...DEFAULT_EVALUATION_CONFIG,
        annualPassingPoints:
          school.evaluationConfig?.annualPassingPoints ??
          Number(((school.minPassingGrade ?? 6) * 4).toFixed(1)),
      };

  const [evalDraft, setEvalDraft] = useState<EvaluationConfig>(activeConfig);
  const [minPassDraft, setMinPassDraft] = useState<number>(school.minPassingGrade ?? 6.0);
  const [minAttDraft, setMinAttDraft] = useState<number>(school.minAttendancePct ?? 75);
  const [newCompName, setNewCompName] = useState('');
  const [newCompPoints, setNewCompPoints] = useState('1.0');
  const [newCompCat, setNewCompCat] = useState<EvaluationComponent['category']>('Trabalho');

  const [entryMode, setEntryMode] = useState<'composite' | 'direct'>('composite');
  const [compScores, setCompScores] = useState<Record<string, string>>({});

  const [gForm, setGForm] = useState({
    studentId: students[0]?.id || '',
    subjectName: subjects[0]?.name || 'Língua Portuguesa',
    period: '1º Bimestre' as GradeEntry['period'],
    assessmentType: 'Média Bimestral' as GradeEntry['assessmentType'],
    title: 'Avaliação Bimestral',
    score: '8.0',
    concept: 'A',
    absences: '0',
    descriptiveOpinion: '',
    qualitativeNote: '',
  });
  const [pForm, setPForm] = useState({
    type: 'Plano de Aula' as LessonPlan['type'],
    title: '',
    className: '',
    subjectName: '',
    teacherName: '',
    bnccCode: '',
    date: new Date().toISOString().split('T')[0],
    objectives: '',
    methodology: '',
  });

  const criteriaTotal = useMemo(
    () => evalDraft.components.reduce((acc, c) => acc + (Number(c.maxPoints) || 0), 0),
    [evalDraft.components]
  );

  const compositeTotal = useMemo(
    () =>
      activeConfig.components.reduce((acc, c) => {
        const val = parseFloat(compScores[c.name] || '0');
        return acc + (Number.isFinite(val) ? val : 0);
      }, 0),
    [activeConfig.components, compScores]
  );

  const handleSaveCriteria = async () => {
    if (evalDraft.components.length === 0) {
      onToast('Adicione pelo menos um critério de avaliação.', 'err');
      return;
    }
    setSavingCriteria(true);
    try {
      const cleaned: EvaluationConfig = {
        ...evalDraft,
        periodCount: Number(evalDraft.periodCount) || 4,
        periodMaxPoints: Number(evalDraft.periodMaxPoints) || 10,
        annualPassingPoints: Number(evalDraft.annualPassingPoints) || 24,
        recoveryMaxPoints: Number(evalDraft.recoveryMaxPoints) || 10,
        components: evalDraft.components.map((c) => ({
          ...c,
          name: c.name.trim() || 'Critério',
          maxPoints: Math.max(0, Number(c.maxPoints) || 0),
        })),
      };
      await updateSchool(school.id, {
        evaluationConfig: cleaned,
        minPassingGrade: Number(minPassDraft) || 6,
        minAttendancePct: Number(minAttDraft) || 75,
      });
      onSchoolUpdated({
        ...school,
        evaluationConfig: cleaned,
        minPassingGrade: Number(minPassDraft) || 6,
        minAttendancePct: Number(minAttDraft) || 75,
      });
      onToast('Regras de avaliação, qualitativos e pontuação anual salvas!');
    } catch {
      onToast('Erro ao salvar regras de avaliação.', 'err');
    } finally {
      setSavingCriteria(false);
    }
  };

  const handleAddComponent = () => {
    if (!newCompName.trim()) {
      onToast('Digite o nome do critério (ex.: Seminário, Caderno, Qualitativo).', 'err');
      return;
    }
    const pts = Math.max(0, Number(newCompPoints) || 0);
    setEvalDraft((prev) => ({
      ...prev,
      components: [
        ...prev.components,
        {
          id: `comp-${Date.now()}`,
          name: newCompName.trim(),
          maxPoints: pts,
          category: newCompCat,
        },
      ],
    }));
    setNewCompName('');
    setNewCompPoints('1.0');
  };

  const handleSaveGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    const st = students.find((s) => s.id === gForm.studentId);
    if (!st) return;

    let finalScore = Number(gForm.score) || 0;
    let breakdown: Record<string, number> | undefined;
    let maxScore = activeConfig.periodMaxPoints || 10;

    if (entryMode === 'composite') {
      breakdown = {};
      let sum = 0;
      for (const c of activeConfig.components) {
        const raw = Math.max(0, Number(compScores[c.name] || 0));
        const capped = Math.min(raw, Number(c.maxPoints) || raw);
        breakdown[c.name] = Number(capped.toFixed(2));
        sum += capped;
      }
      finalScore = Number(sum.toFixed(2));
      maxScore = activeConfig.components.reduce((a, b) => a + (Number(b.maxPoints) || 0), 0) || 10;
    }

    await createSchoolRecord(school.id, 'grades', {
      studentId: st.id,
      studentName: st.fullName,
      classId: st.classId || '',
      className: st.className || '',
      subjectName: gForm.subjectName,
      academicYear: school.academicYear || '2026',
      period: gForm.period,
      assessmentType: entryMode === 'composite' ? 'Média Bimestral' : gForm.assessmentType,
      title: entryMode === 'composite' ? `Nota composta (${gForm.period})` : gForm.title,
      score: finalScore,
      maxScore,
      concept: gForm.concept,
      absences: Number(gForm.absences) || 0,
      descriptiveOpinion: gForm.descriptiveOpinion,
      qualitativeNote: gForm.qualitativeNote,
      ...(breakdown ? { componentScores: breakdown } : {}),
    });
    setOpenGrade(false);
    setCompScores({});
    onToast('Nota lançada e sincronizada com o Boletim Escolar.');
    onRefresh();
  };

  return (
    <div>
      <SectionHeader
        title="Avaliações, Notas e Critérios (Qualitativos)"
        subtitle={`Mínimo ${(school.minPassingGrade ?? 6).toFixed(1)}/período · ${activeConfig.annualPassingPoints.toFixed(1)} pts no ano para aprovação · Frequência mín. ${school.minAttendancePct ?? 75}%`}
        actions={
          <div className="flex flex-wrap gap-2">
            {sub !== 'criteria' ? (
              <button onClick={() => setSub('criteria')} className={btnSecondary}>
                Configurar pontos / qualitativos
              </button>
            ) : null}
            <button onClick={() => (sub === 'pedagogical' ? setOpenPlan(true) : setOpenGrade(true))} className={btnPrimary}>
              <Plus className="w-4 h-4" />
              {sub === 'pedagogical' ? 'Novo plano / parecer' : 'Lançar nota'}
            </button>
          </div>
        }
      />

      <div className="flex flex-wrap gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 mb-5 w-fit">
        <button
          onClick={() => setSub('grades')}
          className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
            sub === 'grades' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Notas Lançadas ({grades.length})
        </button>
        <button
          onClick={() => setSub('criteria')}
          className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
            sub === 'criteria' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Critérios e Pontos ({activeConfig.components.length})
        </button>
        <button
          onClick={() => setSub('pedagogical')}
          className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
            sub === 'pedagogical' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Planos e Pareceres BNCC ({lessonPlans.length})
        </button>
      </div>

      {sub === 'grades' ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-950 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="text-left px-5 py-3">Estudante</th>
                  <th className="text-left px-4 py-3">Disciplina / Período</th>
                  <th className="text-left px-4 py-3">Composição (Qualitativo / Trabalho / Prova)</th>
                  <th className="text-right px-4 py-3">Total</th>
                  <th className="text-right px-4 py-3">Faltas</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {grades.map((g) => {
                  const minG = school.minPassingGrade ?? 6;
                  const low = g.score !== null && g.score < minG;
                  const breakdownEntries = g.componentScores ? Object.entries(g.componentScores) : [];
                  return (
                    <tr key={g.id}>
                      <td className="px-5 py-3 font-medium">
                        <p>{g.studentName}</p>
                        {g.qualitativeNote ? (
                          <p className="text-[11px] text-slate-500 italic">{g.qualitativeNote}</p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <p className="font-medium">{g.subjectName}</p>
                        <p className="text-slate-500">{g.period} · {g.assessmentType}</p>
                      </td>
                      <td className="px-4 py-3 text-[11px] text-slate-600 dark:text-slate-400">
                        {breakdownEntries.length > 0
                          ? breakdownEntries.map(([k, v]) => `${k}: ${Number(v).toFixed(1)}`).join(' · ')
                          : g.title || 'Nota direta'}
                      </td>
                      <td className={`px-4 py-3 font-mono text-xs text-right font-bold ${low ? 'text-red-600' : 'text-emerald-700 dark:text-emerald-400'}`}>
                        {g.score !== null ? g.score.toFixed(1) : g.concept || '—'}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-right">{g.absences || 0}</td>
                      <td className="px-5 py-3 text-right">
                        <button onClick={async () => { await deleteSchoolRecord(school.id, 'grades', g.id); onRefresh(); }} className="text-xs text-red-600 hover:underline">Excluir</button>
                      </td>
                    </tr>
                  );
                })}
                {grades.length === 0 ? <tr><td colSpan={6} className="px-5 py-8 text-center text-xs text-slate-500">Nenhuma nota lançada ainda.</td></tr> : null}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {sub === 'criteria' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Passing rules */}
          <div className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Regras para Passar de Ano</h3>
              <p className="text-xs text-slate-500">Defina quantos pontos o aluno precisa por período e no ano todo para aprovação.</p>
            </div>
            <FieldLabel label="Regime de períodos">
              <select
                className={inputCls}
                value={evalDraft.periodCount}
                onChange={(e) => {
                  const count = Number(e.target.value);
                  setEvalDraft({
                    ...evalDraft,
                    periodCount: count,
                    annualPassingPoints: Number((minPassDraft * count).toFixed(1)),
                  });
                }}
              >
                <option value={4}>Bimestral (4 períodos/ano)</option>
                <option value={3}>Trimestral (3 períodos/ano)</option>
                <option value={2}>Semestral (2 períodos/ano)</option>
              </select>
            </FieldLabel>
            <div className="grid grid-cols-2 gap-3">
              <FieldLabel label="Total de pontos no período">
                <input
                  type="number"
                  step="0.5"
                  min="1"
                  className={inputCls}
                  value={evalDraft.periodMaxPoints}
                  onChange={(e) => setEvalDraft({ ...evalDraft, periodMaxPoints: Number(e.target.value) })}
                />
              </FieldLabel>
              <FieldLabel label="Média mínima p/ período">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  className={inputCls}
                  value={minPassDraft}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setMinPassDraft(v);
                    setEvalDraft((prev) => ({
                      ...prev,
                      annualPassingPoints: Number((v * prev.periodCount).toFixed(1)),
                    }));
                  }}
                />
              </FieldLabel>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <FieldLabel label="Pontos p/ passar no ano">
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  className={inputCls}
                  value={evalDraft.annualPassingPoints}
                  onChange={(e) => setEvalDraft({ ...evalDraft, annualPassingPoints: Number(e.target.value) })}
                />
              </FieldLabel>
              <FieldLabel label="Frequência mínima (%)">
                <input
                  type="number"
                  min="0"
                  max="100"
                  className={inputCls}
                  value={minAttDraft}
                  onChange={(e) => setMinAttDraft(Number(e.target.value))}
                />
              </FieldLabel>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
              <label className="flex items-center gap-2 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={evalDraft.recoveryEnabled}
                  onChange={(e) => setEvalDraft({ ...evalDraft, recoveryEnabled: e.target.checked })}
                />
                Permitir recuperação final
              </label>
              {evalDraft.recoveryEnabled ? (
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500">Máx.:</span>
                  <input
                    type="number"
                    step="0.5"
                    className="w-16 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                    value={evalDraft.recoveryMaxPoints}
                    onChange={(e) => setEvalDraft({ ...evalDraft, recoveryMaxPoints: Number(e.target.value) })}
                  />
                </div>
              ) : null}
            </div>
            <div className="p-3 rounded-lg bg-blue-50/70 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/60 text-xs text-blue-900 dark:text-blue-200">
              Resumo: <strong>{evalDraft.periodCount}</strong> períodos de até{' '}
              <strong>{Number(evalDraft.periodMaxPoints).toFixed(1)} pts</strong> ={' '}
              <strong>{(evalDraft.periodCount * evalDraft.periodMaxPoints).toFixed(1)} pts/ano</strong>. Para aprovação direta o aluno precisa atingir{' '}
              <strong>{Number(evalDraft.annualPassingPoints).toFixed(1)} pts</strong> e <strong>{minAttDraft}%</strong> de frequência.
            </div>
            <button onClick={handleSaveCriteria} disabled={savingCriteria} className={`${btnPrimary} w-full`}>
              {savingCriteria ? 'Salvando regras...' : 'Salvar regras de avaliação'}
            </button>
          </div>

          {/* Qualitative & work components */}
          <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Composição da Nota (Qualitativos, Trabalhos e Provas)</h3>
                <p className="text-xs text-slate-500">Configure quanto vale cada item na nota do período.</p>
              </div>
              <div
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold border ${
                  Math.abs(criteriaTotal - evalDraft.periodMaxPoints) < 0.01
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-900 dark:text-emerald-300'
                    : 'bg-amber-50 border-amber-200 text-amber-800 dark:bg-amber-950/40 dark:border-amber-900 dark:text-amber-300'
                }`}
              >
                Soma: {criteriaTotal.toFixed(1)} / {Number(evalDraft.periodMaxPoints).toFixed(1)} pts
              </div>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              {evalDraft.components.map((comp) => (
                <div key={comp.id} className="p-3.5 grid grid-cols-12 gap-2.5 items-center bg-white dark:bg-slate-900">
                  <div className="col-span-5 sm:col-span-5">
                    <input
                      className={inputCls}
                      value={comp.name}
                      onChange={(e) =>
                        setEvalDraft((prev) => ({
                          ...prev,
                          components: prev.components.map((item) =>
                            item.id === comp.id ? { ...item, name: e.target.value } : item
                          ),
                        }))
                      }
                    />
                  </div>
                  <div className="col-span-4 sm:col-span-3">
                    <select
                      className={inputCls}
                      value={comp.category}
                      onChange={(e) =>
                        setEvalDraft((prev) => ({
                          ...prev,
                          components: prev.components.map((item) =>
                            item.id === comp.id
                              ? { ...item, category: e.target.value as EvaluationComponent['category'] }
                              : item
                          ),
                        }))
                      }
                    >
                      <option>Qualitativo</option>
                      <option>Participação</option>
                      <option>Trabalho</option>
                      <option>Atividade</option>
                      <option>Prova</option>
                      <option>Outros</option>
                    </select>
                  </div>
                  <div className="col-span-2 sm:col-span-3">
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      className={`${inputCls} font-mono text-right`}
                      value={comp.maxPoints}
                      onChange={(e) =>
                        setEvalDraft((prev) => ({
                          ...prev,
                          components: prev.components.map((item) =>
                            item.id === comp.id ? { ...item, maxPoints: Number(e.target.value) } : item
                          ),
                        }))
                      }
                    />
                  </div>
                  <div className="col-span-1 text-right">
                    <button
                      type="button"
                      onClick={() =>
                        setEvalDraft((prev) => ({
                          ...prev,
                          components: prev.components.filter((item) => item.id !== comp.id),
                        }))
                      }
                      className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg"
                      aria-label="Remover critério"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {Math.abs(criteriaTotal - evalDraft.periodMaxPoints) >= 0.01 ? (
              <p className="text-xs text-amber-700 dark:text-amber-300">
                A soma dos critérios ({criteriaTotal.toFixed(1)} pts) está diferente do total máximo do período ({Number(evalDraft.periodMaxPoints).toFixed(1)} pts). Ajuste os valores para fechar a nota certinha.
              </p>
            ) : null}

            {/* Add new criterion */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <p className="text-xs font-bold text-slate-700 dark:text-slate-300">Adicionar novo critério avaliativo</p>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <input
                  className={`${inputCls} sm:col-span-5`}
                  placeholder="Ex.: Seminário, Caderno, Simulado"
                  value={newCompName}
                  onChange={(e) => setNewCompName(e.target.value)}
                />
                <select
                  className={`${inputCls} sm:col-span-3`}
                  value={newCompCat}
                  onChange={(e) => setNewCompCat(e.target.value as EvaluationComponent['category'])}
                >
                  <option>Qualitativo</option>
                  <option>Participação</option>
                  <option>Trabalho</option>
                  <option>Atividade</option>
                  <option>Prova</option>
                  <option>Outros</option>
                </select>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  className={`${inputCls} sm:col-span-2 font-mono`}
                  placeholder="Pts"
                  value={newCompPoints}
                  onChange={(e) => setNewCompPoints(e.target.value)}
                />
                <button type="button" onClick={handleAddComponent} className={`${btnSecondary} sm:col-span-2`}>
                  <Plus className="w-4 h-4" />
                  Incluir
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {sub === 'pedagogical' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {lessonPlans.map((lp) => (
            <div key={lp.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs text-blue-700 dark:text-blue-400 font-semibold">{lp.type} {lp.bnccCode ? `· ${lp.bnccCode}` : ''}</p>
                  <h4 className="font-bold text-slate-900 dark:text-white mt-0.5">{lp.title}</h4>
                  <p className="text-xs text-slate-500">{lp.subjectName} · {lp.className} · {formatDateBR(lp.date)}</p>
                </div>
                <button onClick={async () => { await deleteSchoolRecord(school.id, 'lesson_plans', lp.id); onRefresh(); }} className="text-xs text-red-600">Excluir</button>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-3">{lp.objectives}</p>
            </div>
          ))}
          {lessonPlans.length === 0 ? <div className="md:col-span-2"><EmptyState title="Nenhum plano pedagógico" description="Cadastre planos de aula BNCC, atas de conselho de classe ou pareceres descritivos." actionLabel="Novo plano / parecer" onAction={() => setOpenPlan(true)} /></div> : null}
        </div>
      ) : null}

      <Modal open={openGrade} onClose={() => setOpenGrade(false)} title="Lançar Nota / Qualitativo">
        <form onSubmit={handleSaveGrade} className="space-y-4">
          <FieldLabel label="Estudante" required>
            <select className={inputCls} value={gForm.studentId} onChange={(e) => setGForm({ ...gForm, studentId: e.target.value })} required>
              <option value="">Selecione...</option>
              {students.map((s) => <option key={s.id} value={s.id}>{s.fullName}</option>)}
            </select>
          </FieldLabel>
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Disciplina">
              <select className={inputCls} value={gForm.subjectName} onChange={(e) => setGForm({ ...gForm, subjectName: e.target.value })}>
                {(subjects.length > 0 ? subjects : BNCC_DEFAULT_SUBJECTS).map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
              </select>
            </FieldLabel>
            <FieldLabel label="Período">
              <select className={inputCls} value={gForm.period} onChange={(e) => setGForm({ ...gForm, period: e.target.value as GradeEntry['period'] })}>
                <option>1º Bimestre</option><option>2º Bimestre</option><option>3º Bimestre</option><option>4º Bimestre</option><option>Recuperação Final</option>
              </select>
            </FieldLabel>
          </div>

          <div className="flex gap-1 p-1 bg-slate-100 dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-800 text-xs">
            <button
              type="button"
              onClick={() => setEntryMode('composite')}
              className={`flex-1 py-1.5 rounded-md font-semibold ${entryMode === 'composite' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'}`}
            >
              Nota composta (Qualitativo + Trabalho + Prova)
            </button>
            <button
              type="button"
              onClick={() => setEntryMode('direct')}
              className={`flex-1 py-1.5 rounded-md font-semibold ${entryMode === 'direct' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'}`}
            >
              Nota direta
            </button>
          </div>

          {entryMode === 'composite' ? (
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {activeConfig.components.map((c) => (
                  <FieldLabel key={c.id} label={`${c.name} (máx. ${Number(c.maxPoints).toFixed(1)})`}>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max={c.maxPoints}
                      className={`${inputCls} font-mono`}
                      placeholder={`0.0 a ${Number(c.maxPoints).toFixed(1)}`}
                      value={compScores[c.name] ?? ''}
                      onChange={(e) => setCompScores({ ...compScores, [c.name]: e.target.value })}
                    />
                  </FieldLabel>
                ))}
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800 text-sm">
                <span className="text-xs text-slate-500">Total calculado automaticamente:</span>
                <span
                  className={`font-mono font-bold ${
                    compositeTotal < (school.minPassingGrade ?? 6) ? 'text-red-600' : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {compositeTotal.toFixed(1)} / {Number(activeConfig.periodMaxPoints).toFixed(1)} pts
                </span>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <FieldLabel label="Tipo">
                <select className={inputCls} value={gForm.assessmentType} onChange={(e) => setGForm({ ...gForm, assessmentType: e.target.value as GradeEntry['assessmentType'] })}>
                  <option>Média Bimestral</option>
                  <option>Prova</option>
                  <option>Trabalho</option>
                  <option>Atividade</option>
                  <option>Qualitativo</option>
                  <option>Recuperação</option>
                </select>
              </FieldLabel>
              <FieldLabel label="Nota">
                <input type="number" step="0.1" min="0" max={activeConfig.periodMaxPoints || 10} className={inputCls} value={gForm.score} onChange={(e) => setGForm({ ...gForm, score: e.target.value })} />
              </FieldLabel>
              <FieldLabel label="Conceito">
                <input className={inputCls} value={gForm.concept} onChange={(e) => setGForm({ ...gForm, concept: e.target.value })} />
              </FieldLabel>
              <FieldLabel label="Faltas">
                <input type="number" min="0" className={inputCls} value={gForm.absences} onChange={(e) => setGForm({ ...gForm, absences: e.target.value })} />
              </FieldLabel>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <FieldLabel label="Observação qualitativa (opcional)">
                <input
                  className={inputCls}
                  placeholder="Ex.: Boa participação, entregou trabalho no prazo..."
                  value={gForm.qualitativeNote}
                  onChange={(e) => setGForm({ ...gForm, qualitativeNote: e.target.value })}
                />
              </FieldLabel>
            </div>
            {entryMode === 'composite' ? (
              <FieldLabel label="Faltas no período">
                <input type="number" min="0" className={inputCls} value={gForm.absences} onChange={(e) => setGForm({ ...gForm, absences: e.target.value })} />
              </FieldLabel>
            ) : null}
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpenGrade(false)} className={btnSecondary}>Cancelar</button>
            <button type="submit" className={btnPrimary}>Salvar nota</button>
          </div>
        </form>
      </Modal>

      <Modal open={openPlan} onClose={() => setOpenPlan(false)} title="Novo Planejamento Pedagógico / Parecer">
        <form onSubmit={async (e) => { e.preventDefault(); await createSchoolRecord(school.id, 'lesson_plans', pForm); setOpenPlan(false); onToast('Registro pedagógico salvo.'); onRefresh(); }} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Tipo">
              <select className={inputCls} value={pForm.type} onChange={(e) => setPForm({ ...pForm, type: e.target.value as LessonPlan['type'] })}>
                <option>Plano de Aula</option><option>Parecer Descritivo</option><option>Conselho de Classe</option><option>Plano de Recuperação</option>
              </select>
            </FieldLabel>
            <FieldLabel label="Código BNCC"><input className={inputCls} placeholder="Ex.: EF09LP01" value={pForm.bnccCode} onChange={(e) => setPForm({ ...pForm, bnccCode: e.target.value })} /></FieldLabel>
          </div>
          <FieldLabel label="Título" required><input className={inputCls} value={pForm.title} onChange={(e) => setPForm({ ...pForm, title: e.target.value })} required /></FieldLabel>
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Turma"><input className={inputCls} value={pForm.className} onChange={(e) => setPForm({ ...pForm, className: e.target.value })} /></FieldLabel>
            <FieldLabel label="Disciplina"><input className={inputCls} value={pForm.subjectName} onChange={(e) => setPForm({ ...pForm, subjectName: e.target.value })} /></FieldLabel>
          </div>
          <FieldLabel label="Objetivos / Parecer"><textarea rows={3} className={inputCls} value={pForm.objectives} onChange={(e) => setPForm({ ...pForm, objectives: e.target.value })} /></FieldLabel>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setOpenPlan(false)} className={btnSecondary}>Cancelar</button><button type="submit" className={btnPrimary}>Salvar</button></div>
        </form>
      </Modal>
    </div>
  );
};
