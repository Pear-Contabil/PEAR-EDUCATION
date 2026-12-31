import * as XLSX from 'xlsx';
import { generateInitialCredentials } from '../types/expansion';
import { StaffMember } from '../types/pear';

export interface ParsedStudentRow {
  fullName: string;
  birthDate: string;
  cpf: string;
  rg: string;
  phone: string;
  email: string;
  className: string;
  guardianSummary: string;
  address: string;
  specialNeeds: string;
  username: string;
  initialPassword: string;
}

export interface ParsedStaffRow {
  fullName: string;
  birthDate: string;
  cpf: string;
  email: string;
  phone: string;
  roleTitle: string;
  department: StaffMember['department'];
  subjects: string;
  username: string;
  initialPassword: string;
}

const VALID_DEPARTMENTS: StaffMember['department'][] = [
  'Docência',
  'Direção',
  'Coordenação',
  'Secretaria',
  'Financeiro',
  'SOE / Psicopedagogia',
  'TI',
  'Limpeza',
  'Estagiário',
  'Jovem Aprendiz',
  'Transporte',
  'Biblioteca',
  'Cantina',
  'Portaria',
  'Apoio',
];

function normalizeHeader(key: string): string {
  return key
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function getField(normRow: Record<string, unknown>, aliases: string[]): string {
  for (const a of aliases) {
    const normA = normalizeHeader(a);
    const val = normRow[normA];
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      return String(val).trim();
    }
  }
  return '';
}

function parseDateCell(raw: unknown): string {
  if (raw === undefined || raw === null || raw === '') return '';
  if (typeof raw === 'number' && raw > 1000 && raw < 80000) {
    // Excel serial date number
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return `${String(parsed.y).padStart(4, '0')}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
    }
  }
  const s = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const br = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (br) {
    return `${br[3]}-${br[2].padStart(2, '0')}-${br[1].padStart(2, '0')}`;
  }
  return '';
}

function normalizeDepartment(raw: string): StaffMember['department'] {
  const clean = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (!clean) return 'Docência';
  const match = VALID_DEPARTMENTS.find((d) =>
    d
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .includes(clean)
  );
  if (match) return match;
  if (clean.includes('prof') || clean.includes('docent')) return 'Docência';
  if (clean.includes('diret')) return 'Direção';
  if (clean.includes('coord') || clean.includes('pedag')) return 'Coordenação';
  if (clean.includes('secret')) return 'Secretaria';
  if (clean.includes('finan')) return 'Financeiro';
  if (clean.includes('limp') || clean.includes('servic') || clean.includes('zelad')) return 'Limpeza';
  if (clean.includes('ti') || clean.includes('inform') || clean.includes('suporte')) return 'TI';
  if (clean.includes('estag')) return 'Estagiário';
  if (clean.includes('aprend')) return 'Jovem Aprendiz';
  if (clean.includes('transp') || clean.includes('motor')) return 'Transporte';
  if (clean.includes('soe') || clean.includes('psico')) return 'SOE / Psicopedagogia';
  if (clean.includes('bibl')) return 'Biblioteca';
  if (clean.includes('cant') || clean.includes('merend')) return 'Cantina';
  if (clean.includes('port') || clean.includes('vigil')) return 'Portaria';
  return 'Apoio';
}

async function readSheetRows(file: File): Promise<Array<Record<string, unknown>>> {
  const maxBytes = 5 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error('O arquivo excede o limite de 5 MB.');
  }
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) {
    throw new Error('A planilha está vazia.');
  }
  const sheet = wb.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  return rawRows.map((row) => {
    const normalized: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(row)) {
      normalized[normalizeHeader(k)] = v;
    }
    return normalized;
  });
}

export async function parseStudentsExcel(file: File): Promise<ParsedStudentRow[]> {
  const rows = await readSheetRows(file);
  const result: ParsedStudentRow[] = [];
  for (const r of rows) {
    const fullName = getField(r, ['nome', 'nomecompleto', 'aluno', 'estudante', 'fullname', 'name']);
    if (!fullName) continue;
    const rawBirth = r[normalizeHeader('datadenascimento')] ?? r[normalizeHeader('nascimento')] ?? r[normalizeHeader('dtnasc')] ?? r[normalizeHeader('birthdate')] ?? '';
    const birthDate = parseDateCell(rawBirth);
    const creds = generateInitialCredentials(fullName, birthDate);
    result.push({
      fullName,
      birthDate,
      cpf: getField(r, ['cpf', 'documento']),
      rg: getField(r, ['rg']),
      phone: getField(r, ['telefone', 'celular', 'whatsapp', 'fone', 'phone']),
      email: getField(r, ['email', 'e-mail']),
      className: getField(r, ['turma', 'classe', 'serie', 'ano']),
      guardianSummary: getField(r, ['responsavel', 'mae', 'pai', 'guardian', 'filiacao']),
      address: getField(r, ['endereco', 'rua', 'logradouro']),
      specialNeeds: getField(r, ['necessidades', 'pcd', 'observacoes', 'atendimento']),
      username: creds.username,
      initialPassword: creds.initialPassword,
    });
  }
  return result;
}

export async function parseStaffExcel(file: File): Promise<ParsedStaffRow[]> {
  const rows = await readSheetRows(file);
  const result: ParsedStaffRow[] = [];
  for (const r of rows) {
    const fullName = getField(r, ['nome', 'nomecompleto', 'funcionario', 'colaborador', 'professor', 'fullname', 'name']);
    if (!fullName) continue;
    const rawBirth = r[normalizeHeader('datadenascimento')] ?? r[normalizeHeader('nascimento')] ?? r[normalizeHeader('dtnasc')] ?? r[normalizeHeader('birthdate')] ?? '';
    const birthDate = parseDateCell(rawBirth);
    const creds = generateInitialCredentials(fullName, birthDate);
    const roleTitle = getField(r, ['cargo', 'funcao', 'role', 'ocupacao']) || 'Professor(a)';
    const deptRaw = getField(r, ['setor', 'departamento', 'equipe', 'area', 'department']) || roleTitle;
    result.push({
      fullName,
      birthDate,
      cpf: getField(r, ['cpf', 'documento']),
      email: getField(r, ['email', 'e-mail']),
      phone: getField(r, ['telefone', 'celular', 'whatsapp', 'fone', 'phone']),
      roleTitle,
      department: normalizeDepartment(deptRaw),
      subjects: getField(r, ['disciplinas', 'materias', 'subjects']),
      username: creds.username,
      initialPassword: creds.initialPassword,
    });
  }
  return result;
}

export function downloadStudentsTemplateExcel() {
  const sample = [
    {
      'Nome Completo': 'Cauã Oliveira Silva',
      'Data de Nascimento': '12/02/2010',
      CPF: '',
      RG: '',
      Turma: '9º Ano A',
      'Responsável': 'Maria Silva (Mãe)',
      Telefone: '(86) 99999-0000',
      Email: '',
      'Endereço': 'Rua Exemplo, 100',
      Observacoes: '',
    },
  ];
  const ws = XLSX.utils.json_to_sheet(sample);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Alunos');
  XLSX.writeFile(wb, 'Modelo_Importacao_Alunos_PEAR.xlsx');
}

export function downloadStaffTemplateExcel() {
  const sample = [
    {
      'Nome Completo': 'Ana Beatriz Souza',
      'Data de Nascimento': '15/08/1989',
      CPF: '',
      Cargo: 'Professor(a)',
      Setor: 'Docência',
      Disciplinas: 'Matemática',
      Telefone: '(86) 98888-0000',
      Email: 'ana.souza@escola.exemplo',
    },
    {
      'Nome Completo': 'Marcos Paulo Lima',
      'Data de Nascimento': '22/03/2004',
      CPF: '',
      Cargo: 'Auxiliar de TI',
      Setor: 'TI',
      Disciplinas: '',
      Telefone: '(86) 97777-0000',
      Email: '',
    },
  ];
  const ws = XLSX.utils.json_to_sheet(sample);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Funcionarios');
  XLSX.writeFile(wb, 'Modelo_Importacao_Funcionarios_PEAR.xlsx');
}
