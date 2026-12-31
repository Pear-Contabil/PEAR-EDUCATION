import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  IdCard,
  LogIn,
  LogOut,
  Printer,
  RefreshCw,
  ScanBarcode,
  Search,
  Settings2,
  ShieldCheck,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import {
  BadgePerson,
  exportBadgesPDF,
  getStaffBadgeCode,
  getStudentCardCode,
  renderBarcodeDataUrl,
  sanitizeBarcodeValue,
  staffToBadge,
  studentToBadge,
} from '../../lib/badgeGenerator';
import { exportToExcel } from '../../lib/excelExport';
import { createSchoolRecord, updateSchool, updateSchoolRecord } from '../../lib/firestoreApi';
import { AccessLog, HrTimeLog } from '../../types/expansion';
import {
  DEFAULT_TURNSTILE_CONFIG,
  School,
  SchoolClass,
  StaffMember,
  Student,
  TurnstileConfig,
  UserProfile,
  formatDateBR,
} from '../../types/pear';
import {
  EmptyState,
  FieldLabel,
  KpiCell,
  SectionHeader,
  btnPrimary,
  btnSecondary,
  inputCls,
} from '../ui/PearUI';

interface AccessTurnstileViewProps {
  school: School;
  profile: UserProfile;
  students: Student[];
  staff: StaffMember[];
  classes: SchoolClass[];
  accessLogs: AccessLog[];
  hrLogs: HrTimeLog[];
  onSchoolUpdated: (s: School) => void;
  onRefresh: () => void;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
}

function playFeedbackTone(kind: 'in' | 'out' | 'error') {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    if (kind === 'in') {
      osc.frequency.value = 880;
      osc.type = 'sine';
      gain.gain.value = 0.08;
      osc.start();
      osc.stop(ctx.currentTime + 0.14);
    } else if (kind === 'out') {
      osc.frequency.value = 620;
      osc.type = 'sine';
      gain.gain.value = 0.08;
      osc.start();
      osc.stop(ctx.currentTime + 0.16);
    } else {
      osc.frequency.value = 220;
      osc.type = 'sawtooth';
      gain.gain.value = 0.06;
      osc.start();
      osc.stop(ctx.currentTime + 0.25);
    }
  } catch {
    // ignore audio restrictions
  }
}

function isShiftLate(shift: string | undefined, cfg: TurnstileConfig, now: Date): boolean {
  const s = (shift || '').toLowerCase();
  const base = s.includes('vesp') || s.includes('tarde')
    ? cfg.afternoonStart
    : s.includes('not') || s.includes('noite')
    ? cfg.eveningStart
    : cfg.morningStart;
  const [h, m] = (base || '07:00').split(':').map((n) => parseInt(n, 10) || 0);
  const limitMinutes = h * 60 + m + (cfg.lateToleranceMinutes || 15);
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  return currentMinutes > limitMinutes;
}

const BarcodePreview: React.FC<{ code: string }> = ({ code }) => {
  const src = useMemo(() => renderBarcodeDataUrl(code), [code]);
  if (!src) return <span className="font-mono text-[10px]">{code}</span>;
  return <img src={src} alt={`Código ${code}`} className="w-full h-11 object-contain bg-white rounded" />;
};

export const AccessTurnstileView: React.FC<AccessTurnstileViewProps> = ({
  school,
  profile,
  students,
  staff,
  classes,
  accessLogs,
  hrLogs,
  onSchoolUpdated,
  onRefresh,
  onToast,
}) => {
  const [sub, setSub] = useState<'terminal' | 'badges' | 'history' | 'config'>('terminal');
  const cfg: TurnstileConfig = useMemo(
    () => ({ ...DEFAULT_TURNSTILE_CONFIG, ...(school.turnstileConfig || {}) }),
    [school.turnstileConfig]
  );

  // Terminal / PDV state
  const scanRef = useRef<HTMLInputElement>(null);
  const [scanCode, setScanCode] = useState('');
  const [directionMode, setDirectionMode] = useState<'auto' | 'Entrada' | 'Saída'>(
    cfg.autoToggleDirection ? 'auto' : 'Entrada'
  );
  const [scanning, setScanning] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [lastScanResult, setLastScanResult] = useState<{
    ok: boolean;
    personName: string;
    personType?: 'Aluno' | 'Funcionário';
    classOrRole?: string;
    direction?: 'Entrada' | 'Saída';
    time: string;
    code: string;
    message: string;
    isLate?: boolean;
    syncedHr?: boolean;
  } | null>(null);

  // Badges state
  const [badgeType, setBadgeType] = useState<'students' | 'staff'>('students');
  const [badgeClassFilter, setBadgeClassFilter] = useState('Todas');
  const [badgeNameQuery, setBadgeNameQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [includeBack, setIncludeBack] = useState(true);
  const [savingCodes, setSavingCodes] = useState(false);

  // History state
  const todayStr = new Date().toISOString().split('T')[0];
  const [histDate, setHistDate] = useState(todayStr);
  const [histType, setHistType] = useState<'Todos' | 'Aluno' | 'Funcionário'>('Todos');
  const [histQuery, setHistQuery] = useState('');

  // Config state
  const [cfgForm, setCfgForm] = useState<TurnstileConfig>(cfg);
  const [savingCfg, setSavingCfg] = useState(false);

  useEffect(() => {
    setCfgForm({ ...DEFAULT_TURNSTILE_CONFIG, ...(school.turnstileConfig || {}) });
  }, [school.turnstileConfig]);

  useEffect(() => {
    if (sub === 'terminal') {
      scanRef.current?.focus();
    }
  }, [sub]);

  const sortedLogs = useMemo(
    () => [...accessLogs].sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || '')),
    [accessLogs]
  );

  const todayLogs = useMemo(
    () => sortedLogs.filter((l) => (l.date || (l.timestamp || '').split('T')[0]) === todayStr),
    [sortedLogs, todayStr]
  );

  const kpis = useMemo(() => {
    const entriesToday = todayLogs.filter((l) => l.direction === 'Entrada').length;
    const exitsToday = todayLogs.filter((l) => l.direction === 'Saída').length;
    const lateToday = todayLogs.filter((l) => l.direction === 'Entrada' && l.isLate).length;

    const latestByPerson = new Map<string, AccessLog>();
    todayLogs.forEach((l) => {
      if (!latestByPerson.has(l.personId)) {
        latestByPerson.set(l.personId, l);
      }
    });
    let studentsInside = 0;
    let staffInside = 0;
    latestByPerson.forEach((l) => {
      if (l.direction === 'Entrada') {
        if (l.personType === 'Aluno') studentsInside += 1;
        else staffInside += 1;
      }
    });

    return { entriesToday, exitsToday, lateToday, studentsInside, staffInside };
  }, [todayLogs]);

  const findPersonByCode = (rawInput: string): { type: 'Aluno' | 'Funcionário'; student?: Student; member?: StaffMember; code: string } | null => {
    const clean = sanitizeBarcodeValue(rawInput);
    const digitsOnly = rawInput.replace(/\D/g, '');
    if (!clean && !digitsOnly) return null;

    // 1. Students
    const student = students.find((s) => {
      const card = sanitizeBarcodeValue(getStudentCardCode(s));
      const enroll = sanitizeBarcodeValue(s.enrollmentNumber || '');
      const rawCard = sanitizeBarcodeValue(s.cardCode || '');
      return (
        card === clean ||
        enroll === clean ||
        (rawCard && rawCard === clean) ||
        (digitsOnly.length >= 6 && (s.cpf || '').replace(/\D/g, '') === digitsOnly)
      );
    });
    if (student) return { type: 'Aluno', student, code: getStudentCardCode(student) };

    // 2. Staff
    const member = staff.find((m) => {
      const badge = sanitizeBarcodeValue(getStaffBadgeCode(m));
      const rawBadge = sanitizeBarcodeValue(m.badgeCode || '');
      const cpfDigits = (m.cpf || '').replace(/\D/g, '');
      return (
        badge === clean ||
        (rawBadge && rawBadge === clean) ||
        (digitsOnly.length >= 6 && cpfDigits && cpfDigits === digitsOnly)
      );
    });
    if (member) return { type: 'Funcionário', member, code: getStaffBadgeCode(member) };

    return null;
  };

  const handleScanSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const raw = scanCode.trim();
    if (!raw || scanning) return;
    setScanCode('');
    setScanning(true);

    const now = new Date();
    const timeLabel = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    try {
      const match = findPersonByCode(raw);
      if (!match) {
        if (soundEnabled) playFeedbackTone('error');
        setLastScanResult({
          ok: false,
          personName: 'Código não reconhecido',
          time: timeLabel,
          code: raw,
          message: 'Verifique se o cartão/crachá pertence a um aluno ou funcionário cadastrado.',
        });
        return;
      }

      const personId = match.type === 'Aluno' ? match.student!.id : match.member!.id;
      const personName = match.type === 'Aluno' ? match.student!.fullName : match.member!.fullName;
      const status = match.type === 'Aluno' ? match.student!.status : match.member!.status;
      const classOrRole =
        match.type === 'Aluno' ? match.student!.className || match.student!.gradeLevel || 'Aluno' : match.member!.roleTitle;
      const shift = match.type === 'Aluno' ? match.student!.shift : match.member!.department;

      if (match.type === 'Aluno' && (status === 'Cancelado' || status === 'Transferido')) {
        if (soundEnabled) playFeedbackTone('error');
        setLastScanResult({
          ok: false,
          personName,
          personType: 'Aluno',
          classOrRole,
          time: timeLabel,
          code: match.code,
          message: `Acesso bloqueado: situação cadastral "${status}". Encaminhar à secretaria.`,
        });
        return;
      }
      if (match.type === 'Funcionário' && status === 'Desligado') {
        if (soundEnabled) playFeedbackTone('error');
        setLastScanResult({
          ok: false,
          personName,
          personType: 'Funcionário',
          classOrRole,
          time: timeLabel,
          code: match.code,
          message: 'Acesso bloqueado: colaborador desligado.',
        });
        return;
      }

      // Auto-toggle direction based on last scan today
      let direction: 'Entrada' | 'Saída' = 'Entrada';
      if (directionMode === 'auto') {
        const lastToday = todayLogs.find((l) => l.personId === personId);
        direction = lastToday && lastToday.direction === 'Entrada' ? 'Saída' : 'Entrada';
      } else {
        direction = directionMode;
      }

      const isLate =
        direction === 'Entrada' && match.type === 'Aluno' ? isShiftLate(shift, cfg, now) : false;

      await createSchoolRecord(school.id, 'access_logs', {
        personType: match.type,
        personId,
        personName,
        codeUsed: match.code,
        classOrRole,
        shift: shift || '',
        direction,
        timestamp: now.toISOString(),
        date: todayStr,
        isLate,
        method: 'Catraca / Leitor PDV',
        operatorName: profile.displayName || profile.email,
      });

      // Automatic staff timeclock sync into RH (hr_logs)
      let syncedHr = false;
      if (match.type === 'Funcionário' && cfg.syncStaffTimeclock && match.member) {
        if (direction === 'Entrada') {
          await createSchoolRecord(school.id, 'hr_logs', {
            staffId: match.member.id,
            staffName: match.member.fullName,
            roleTitle: match.member.roleTitle,
            date: todayStr,
            entryType: 'Ponto Regular',
            hours: 0,
            clockIn: now.toISOString(),
            source: 'Catraca / Crachá',
            notes: `Entrada via leitor às ${timeLabel}`,
          });
          syncedHr = true;
        } else {
          // Pair with today's open clock-in if present
          const openEntry = hrLogs.find(
            (h) => h.staffId === match.member!.id && h.date === todayStr && h.entryType === 'Ponto Regular' && h.clockIn && !h.clockOut
          );
          if (openEntry && openEntry.clockIn) {
            const diffHrs = Math.max(0.1, (now.getTime() - new Date(openEntry.clockIn).getTime()) / (1000 * 60 * 60));
            await updateSchoolRecord(school.id, 'hr_logs', openEntry.id, {
              clockOut: now.toISOString(),
              hours: Number(diffHrs.toFixed(2)),
              notes: `${openEntry.notes || ''} · Saída às ${timeLabel} (${diffHrs.toFixed(1)}h)`.trim(),
            });
          } else {
            await createSchoolRecord(school.id, 'hr_logs', {
              staffId: match.member.id,
              staffName: match.member.fullName,
              roleTitle: match.member.roleTitle,
              date: todayStr,
              entryType: 'Ponto Regular',
              hours: 0,
              clockOut: now.toISOString(),
              source: 'Catraca / Crachá',
              notes: `Saída via leitor às ${timeLabel}`,
            });
          }
          syncedHr = true;
        }
      }

      if (soundEnabled) playFeedbackTone(direction === 'Entrada' ? 'in' : 'out');
      setLastScanResult({
        ok: true,
        personName,
        personType: match.type,
        classOrRole,
        direction,
        time: timeLabel,
        code: match.code,
        isLate,
        syncedHr,
        message:
          direction === 'Entrada'
            ? isLate
              ? `Entrada liberada com registro de atraso às ${timeLabel}.`
              : `Entrada liberada com sucesso às ${timeLabel}.`
            : `Saída registrada com sucesso às ${timeLabel}.`,
      });
      onRefresh();
    } catch {
      onToast('Erro ao registrar passagem na catraca.', 'err');
    } finally {
      setScanning(false);
      setTimeout(() => scanRef.current?.focus(), 60);
    }
  };

  // Badge list derived from active tab
  const allBadgeCandidates: BadgePerson[] = useMemo(() => {
    if (badgeType === 'students') {
      return students
        .filter((s) => s.status === 'Ativo' || s.status === 'Pré-matrícula')
        .sort((a, b) => a.fullName.localeCompare(b.fullName))
        .map(studentToBadge);
    }
    return staff
      .filter((m) => m.status !== 'Desligado')
      .sort((a, b) => a.fullName.localeCompare(b.fullName))
      .map(staffToBadge);
  }, [badgeType, students, staff]);

  const badgeCandidates: BadgePerson[] = useMemo(() => {
    const q = badgeNameQuery.trim().toLowerCase();
    return allBadgeCandidates.filter((p) => {
      if (badgeType === 'students' && badgeClassFilter !== 'Todas') {
        const student = students.find((s) => s.id === p.id);
        if ((student?.className || 'Sem turma') !== badgeClassFilter) return false;
      }
      if (q) {
        const hay = `${p.name} ${p.code} ${p.subtitle} ${p.docRef} ${p.detail}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allBadgeCandidates, badgeType, badgeClassFilter, badgeNameQuery, students]);

  const selectedBadges = useMemo(
    () => allBadgeCandidates.filter((c) => selectedIds.includes(c.id)),
    [allBadgeCandidates, selectedIds]
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handlePrintBadges = (items: BadgePerson[]) => {
    if (items.length === 0) {
      onToast('Selecione ao menos um aluno ou funcionário para gerar os crachás.', 'err');
      return;
    }
    try {
      exportBadgesPDF(school, items, { includeBack });
      onToast(`${items.length} ${badgeType === 'students' ? 'cartão(ões)' : 'crachá(s)'} gerado(s) em PDF.`);
    } catch {
      onToast('Erro ao gerar PDF dos crachás.', 'err');
    }
  };

  const handlePersistMissingCodes = async () => {
    setSavingCodes(true);
    try {
      let updated = 0;
      if (badgeType === 'students') {
        for (const s of students.filter((x) => !x.cardCode)) {
          await updateSchoolRecord(school.id, 'students', s.id, { cardCode: getStudentCardCode(s) });
          updated += 1;
        }
      } else {
        for (const m of staff.filter((x) => !x.badgeCode)) {
          await updateSchoolRecord(school.id, 'staff', m.id, { badgeCode: getStaffBadgeCode(m) });
          updated += 1;
        }
      }
      onToast(
        updated > 0
          ? `${updated} código(s) de barras gravado(s) no cadastro.`
          : 'Todos os cadastros já possuem código de barras gravado.'
      );
      onRefresh();
    } catch {
      onToast('Erro ao gravar códigos de barras.', 'err');
    } finally {
      setSavingCodes(false);
    }
  };

  const filteredHistory = useMemo(() => {
    const q = histQuery.trim().toLowerCase();
    return sortedLogs.filter((l) => {
      const d = l.date || (l.timestamp || '').split('T')[0];
      if (histDate && d !== histDate) return false;
      if (histType !== 'Todos' && l.personType !== histType) return false;
      if (q && !l.personName.toLowerCase().includes(q) && !l.codeUsed.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [sortedLogs, histDate, histType, histQuery]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCfg(true);
    try {
      await updateSchool(school.id, { turnstileConfig: cfgForm });
      onSchoolUpdated({ ...school, turnstileConfig: cfgForm });
      onToast('Configurações de catraca e ponto salvas.');
    } catch {
      onToast('Erro ao salvar configurações.', 'err');
    } finally {
      setSavingCfg(false);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Catraca, Ponto por Crachá & Cartões com Código de Barras"
        subtitle="Leitura instantânea estilo PDV (compatível com leitores USB/Bluetooth), controle de ponto automático no RH e geração de cartões/crachás imprimíveis."
        actions={
          <div className="flex gap-2">
            <button onClick={onRefresh} className={btnSecondary}>
              <RefreshCw className="w-4 h-4" /> Atualizar
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiCell accent label="Entradas Hoje" value={kpis.entriesToday} detail={`${kpis.lateToday} com atraso`} />
        <KpiCell label="Saídas Hoje" value={kpis.exitsToday} />
        <KpiCell label="Alunos na Escola" value={kpis.studentsInside} detail="Presentes agora" />
        <KpiCell label="Equipe em Ponto" value={kpis.staffInside} detail="Com entrada aberta" />
        <KpiCell label="Total de Registros" value={accessLogs.length} detail="Histórico geral" />
      </div>

      <div className="flex flex-wrap gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 w-fit">
        {[
          { id: 'terminal', label: 'Terminal Catraca / PDV', icon: ScanBarcode },
          { id: 'badges', label: 'Gerador de Crachás & Cartões', icon: IdCard },
          { id: 'history', label: `Histórico de Acessos (${todayLogs.length} hoje)`, icon: Clock },
          { id: 'config', label: 'Integração & Regras', icon: Settings2 },
        ].map((item) => {
          const Icon = item.icon;
          const active = sub === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setSub(item.id as typeof sub)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md flex items-center gap-1.5 transition-colors ${
                active
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* ============= 1. TERMINAL CATRACA / PDV ============= */}
      {sub === 'terminal' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <ScanBarcode className="w-5 h-5 text-blue-700 dark:text-blue-400" />
                  Leitor de Catraca / PDV Ativo
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Conecte qualquer leitor de código de barras USB ou Bluetooth. O leitor preenche o código e confirma automaticamente com Enter.
                </p>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={soundEnabled}
                  onChange={(e) => setSoundEnabled(e.target.checked)}
                />
                Sinal sonoro
              </label>
            </div>

            <div className="flex gap-2">
              {[
                { id: 'auto', label: 'Automático (Alterna Ent/Saí)' },
                { id: 'Entrada', label: 'Forçar Entrada' },
                { id: 'Saída', label: 'Forçar Saída' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setDirectionMode(m.id as 'auto' | 'Entrada' | 'Saída');
                    scanRef.current?.focus();
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    directionMode === m.id
                      ? 'bg-[#0B1F3A] text-white border-[#0B1F3A] dark:bg-blue-600 dark:border-blue-600'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleScanSubmit} className="space-y-3">
              <div className="flex gap-2">
                <input
                  ref={scanRef}
                  value={scanCode}
                  onChange={(e) => setScanCode(e.target.value)}
                  placeholder="Escaneie o código de barras (Ex.: ALU-2026-0001 ou FUN-123456)..."
                  className="flex-1 px-4 py-3.5 text-base font-mono rounded-xl border-2 border-blue-200 dark:border-blue-900 bg-slate-50 dark:bg-slate-950 focus:border-blue-600 focus:outline-none"
                  autoComplete="off"
                />
                <button type="submit" disabled={scanning || !scanCode.trim()} className={`${btnPrimary} px-6`}>
                  {scanning ? 'Lendo...' : 'Registrar'}
                </button>
              </div>
              <p className="text-[11px] text-slate-500">
                Aceita: código do cartão estudantil, matrícula do aluno, código do crachá funcional ou CPF (somente números).
                {cfg.syncStaffTimeclock ? ' Ponto de funcionários sincronizado automaticamente com RH Docente.' : ''}
              </p>
            </form>

            {lastScanResult ? (
              <div
                className={`p-5 rounded-xl border-2 transition-all ${
                  !lastScanResult.ok
                    ? 'bg-red-50 border-red-300 text-red-900 dark:bg-red-950/40 dark:border-red-900 dark:text-red-200'
                    : lastScanResult.isLate
                    ? 'bg-amber-50 border-amber-300 text-amber-900 dark:bg-amber-950/40 dark:border-amber-900 dark:text-amber-200'
                    : 'bg-emerald-50 border-emerald-300 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-900 dark:text-emerald-200'
                }`}
              >
                <div className="flex items-start gap-3">
                  {!lastScanResult.ok ? (
                    <XCircle className="w-8 h-8 shrink-0 text-red-600" />
                  ) : (
                    <CheckCircle2 className={`w-8 h-8 shrink-0 ${lastScanResult.isLate ? 'text-amber-600' : 'text-emerald-600'}`} />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-lg font-extrabold truncate">{lastScanResult.personName}</p>
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-white/70 dark:bg-slate-900/50">
                        {lastScanResult.direction ? `${lastScanResult.direction.toUpperCase()} · ` : ''}{lastScanResult.time}
                      </span>
                    </div>
                    <p className="text-xs font-medium mt-0.5">
                      {lastScanResult.personType ? `${lastScanResult.personType} · ` : ''}
                      {lastScanResult.classOrRole ? `${lastScanResult.classOrRole} · ` : ''}
                      Código: <span className="font-mono">{lastScanResult.code}</span>
                    </p>
                    <p className="text-sm font-semibold mt-2">{lastScanResult.message}</p>
                    {lastScanResult.syncedHr ? (
                      <p className="text-xs mt-1 flex items-center gap-1 font-semibold">
                        <UserCheck className="w-3.5 h-3.5" /> Registro de ponto salvo automaticamente em RH Docente.
                      </p>
                    ) : null}
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-8 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-500">
                Aguardando primeira leitura de crachá ou cartão na catraca...
              </div>
            )}
          </div>

          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold">Últimas Passagens Hoje</h3>
              <span className="text-xs font-mono text-slate-500">{todayLogs.length} registro(s)</span>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[380px] overflow-y-auto">
              {todayLogs.slice(0, 20).map((log) => (
                <div key={log.id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        log.direction === 'Entrada'
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                          : 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400'
                      }`}
                    >
                      {log.direction === 'Entrada' ? <LogIn className="w-4 h-4" /> : <LogOut className="w-4 h-4" />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{log.personName}</p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {log.personType} · {log.classOrRole || '—'} {log.isLate ? '· ATRASO' : ''}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-mono font-bold">
                      {new Date(log.timestamp).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                    </p>
                    <p className="text-[10px] text-slate-400">{log.direction}</p>
                  </div>
                </div>
              ))}
              {todayLogs.length === 0 ? (
                <p className="p-8 text-center text-xs text-slate-500">Nenhuma passagem registrada hoje.</p>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {/* ============= 2. GERADOR DE CRACHÁS & CARTÕES ============= */}
      {sub === 'badges' ? (
        <div className="space-y-5">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="flex flex-wrap items-end gap-3 flex-1">
                <FieldLabel label="Tipo de Identificação">
                  <select
                    className={inputCls}
                    value={badgeType}
                    onChange={(e) => {
                      setBadgeType(e.target.value as 'students' | 'staff');
                      setSelectedIds([]);
                      setBadgeNameQuery('');
                    }}
                  >
                    <option value="students">Cartões de Estudantes</option>
                    <option value="staff">Crachás de Funcionários</option>
                  </select>
                </FieldLabel>
                {badgeType === 'students' ? (
                  <FieldLabel label="Filtrar por Turma">
                    <select className={inputCls} value={badgeClassFilter} onChange={(e) => setBadgeClassFilter(e.target.value)}>
                      <option value="Todas">Todas as turmas</option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.name}>{c.name}</option>
                      ))}
                    </select>
                  </FieldLabel>
                ) : null}
                <FieldLabel label={badgeType === 'students' ? 'Escolher aluno pelo nome' : 'Escolher funcionário pelo nome'}>
                  <select
                    className={`${inputCls} min-w-[220px]`}
                    value=""
                    onChange={(e) => {
                      const pickedId = e.target.value;
                      if (!pickedId) return;
                      if (!selectedIds.includes(pickedId)) {
                        setSelectedIds((prev) => [...prev, pickedId]);
                      }
                      const picked = allBadgeCandidates.find((c) => c.id === pickedId);
                      if (picked) {
                        onToast(`${picked.name} adicionado(a) à seleção.`);
                      }
                    }}
                  >
                    <option value="">
                      + Selecionar {badgeType === 'students' ? 'aluno' : 'funcionário'} pelo nome...
                    </option>
                    {allBadgeCandidates.map((person) => (
                      <option key={person.id} value={person.id}>
                        {selectedIds.includes(person.id) ? '✓ ' : ''}{person.name} — {person.subtitle}
                      </option>
                    ))}
                  </select>
                </FieldLabel>
                <FieldLabel label="Buscar nome ou código">
                  <div className="relative min-w-[220px]">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      className={`${inputCls} pl-9 pr-8`}
                      placeholder={badgeType === 'students' ? 'Digite o nome do aluno...' : 'Digite o nome do funcionário...'}
                      value={badgeNameQuery}
                      onChange={(e) => setBadgeNameQuery(e.target.value)}
                    />
                    {badgeNameQuery ? (
                      <button
                        type="button"
                        onClick={() => setBadgeNameQuery('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                        aria-label="Limpar busca"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    ) : null}
                  </div>
                </FieldLabel>
                <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 h-10 cursor-pointer">
                  <input type="checkbox" checked={includeBack} onChange={(e) => setIncludeBack(e.target.checked)} />
                  Incluir verso (frente e verso)
                </label>
              </div>

              <div className="flex flex-wrap gap-2 shrink-0">
                <button onClick={handlePersistMissingCodes} disabled={savingCodes} className={btnSecondary}>
                  <ShieldCheck className="w-4 h-4" />
                  {savingCodes ? 'Gravando...' : 'Gravar códigos no cadastro'}
                </button>
                <button
                  onClick={() => {
                    const visibleIds = badgeCandidates.map((c) => c.id);
                    const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
                    if (allVisibleSelected) {
                      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
                    } else {
                      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
                    }
                  }}
                  className={btnSecondary}
                >
                  {badgeCandidates.length > 0 && badgeCandidates.every((c) => selectedIds.includes(c.id))
                    ? 'Desmarcar visíveis'
                    : 'Selecionar visíveis'}
                </button>
                <button
                  onClick={() =>
                    handlePrintBadges(selectedBadges.length > 0 ? selectedBadges : badgeCandidates)
                  }
                  className={btnPrimary}
                >
                  <Printer className="w-4 h-4" />
                  Gerar PDF ({selectedBadges.length > 0 ? selectedBadges.length : badgeCandidates.length})
                </button>
              </div>
            </div>

            {selectedBadges.length > 0 ? (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Selecionados ({selectedBadges.length}):
                </span>
                {selectedBadges.map((person) => (
                  <button
                    key={person.id}
                    type="button"
                    onClick={() => toggleSelect(person.id)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-900 text-xs font-medium text-blue-900 dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-900/60"
                  >
                    <span>{person.name}</span>
                    <X className="w-3 h-3" />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="text-xs text-slate-500 hover:text-red-600 underline ml-1"
                >
                  Limpar seleção
                </button>
              </div>
            ) : null}
          </div>

          {badgeCandidates.length === 0 ? (
            <EmptyState
              title={badgeNameQuery ? 'Nenhum nome encontrado' : 'Nenhum cadastro disponível'}
              description={
                badgeNameQuery
                  ? `Não encontramos ${badgeType === 'students' ? 'alunos' : 'funcionários'} para "${badgeNameQuery}".`
                  : 'Cadastre alunos ou funcionários na Secretaria para gerar cartões e crachás com código de barras.'
              }
              actionLabel={badgeNameQuery ? 'Limpar busca' : undefined}
              onAction={badgeNameQuery ? () => setBadgeNameQuery('') : undefined}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {badgeCandidates.map((person) => {
                const selected = selectedIds.includes(person.id);
                const initials = person.name
                  .split(/\s+/)
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((w) => w[0]?.toUpperCase() || '')
                  .join('');
                return (
                  <div
                    key={person.id}
                    onClick={() => toggleSelect(person.id)}
                    className={`cursor-pointer rounded-xl border-2 transition-all bg-white dark:bg-slate-900 overflow-hidden ${
                      selected
                        ? 'border-blue-600 ring-2 ring-blue-200 dark:ring-blue-900/50'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                    }`}
                  >
                    <div
                      className="px-4 py-2.5 text-white flex items-center justify-between gap-2"
                      style={{ backgroundColor: school.primaryColor || '#0B1F3A' }}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {school.logoUrl ? (
                          <img
                            src={school.logoUrl}
                            alt={school.name}
                            referrerPolicy="no-referrer"
                            className="w-7 h-7 rounded bg-white p-0.5 object-contain shrink-0"
                          />
                        ) : null}
                        <div className="min-w-0">
                          <p className="text-xs font-bold truncate">{school.name}</p>
                          <p className="text-[10px] text-white/80">
                            {person.type === 'Aluno' ? 'CARTÃO DE ACESSO ESTUDANTIL' : 'CRACHÁ FUNCIONAL'}
                          </p>
                        </div>
                      </div>
                      <input type="checkbox" checked={selected} onChange={() => {}} className="w-4 h-4 accent-blue-500" />
                    </div>

                    <div className="p-4 space-y-3">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-14 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center font-bold text-slate-700 dark:text-slate-200 overflow-hidden shrink-0">
                          {person.photoUrl ? (
                            <img src={person.photoUrl} alt={person.name} className="w-full h-full object-cover" />
                          ) : (
                            initials || 'ID'
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{person.name}</p>
                          <p className="text-xs font-semibold text-blue-700 dark:text-blue-400 truncate">{person.subtitle}</p>
                          <p className="text-[11px] text-slate-500 truncate">{person.detail} · {person.docRef}</p>
                        </div>
                      </div>
                      <div className="p-2 rounded-lg border border-slate-100 dark:border-slate-800 bg-white">
                        <BarcodePreview code={person.code} />
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handlePrintBadges([person]);
                          }}
                          className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Gerar PDF deste {person.type === 'Aluno' ? 'cartão' : 'crachá'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {/* ============= 3. HISTÓRICO DE ACESSOS ============= */}
      {sub === 'history' ? (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap items-end gap-3">
              <FieldLabel label="Data">
                <input type="date" className={inputCls} value={histDate} onChange={(e) => setHistDate(e.target.value)} />
              </FieldLabel>
              <FieldLabel label="Tipo">
                <select className={inputCls} value={histType} onChange={(e) => setHistType(e.target.value as typeof histType)}>
                  <option value="Todos">Todos</option>
                  <option value="Aluno">Alunos</option>
                  <option value="Funcionário">Funcionários</option>
                </select>
              </FieldLabel>
              <FieldLabel label="Buscar nome ou código">
                <input
                  className={inputCls}
                  placeholder="Ex.: Helena ou ALU-"
                  value={histQuery}
                  onChange={(e) => setHistQuery(e.target.value)}
                />
              </FieldLabel>
              {histDate ? (
                <button onClick={() => setHistDate('')} className={`${btnSecondary} h-10`}>
                  Todas as datas
                </button>
              ) : null}
            </div>
            <button
              onClick={() =>
                exportToExcel(
                  `Acessos_Catraca_${school.name}`,
                  'Acessos',
                  filteredHistory.map((l) => ({
                    Data: formatDateBR(l.date || l.timestamp),
                    Hora: new Date(l.timestamp).toLocaleTimeString('pt-BR'),
                    Tipo: l.personType,
                    Nome: l.personName,
                    Turma_Cargo: l.classOrRole || '',
                    Codigo: l.codeUsed,
                    Movimento: l.direction,
                    Atraso: l.isLate ? 'Sim' : 'Não',
                    Metodo: l.method,
                  }))
                )
              }
              className={btnSecondary}
            >
              <Download className="w-4 h-4" /> Exportar Excel
            </button>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-950 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="text-left px-5 py-3">Data / Hora</th>
                    <th className="text-left px-4 py-3">Pessoa</th>
                    <th className="text-left px-4 py-3">Código</th>
                    <th className="text-left px-4 py-3">Movimento</th>
                    <th className="text-left px-5 py-3">Método</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredHistory.map((l) => (
                    <tr key={l.id}>
                      <td className="px-5 py-3 font-mono text-xs">{new Date(l.timestamp).toLocaleString('pt-BR')}</td>
                      <td className="px-4 py-3">
                        <p className="font-semibold">{l.personName}</p>
                        <p className="text-xs text-slate-500">{l.personType} · {l.classOrRole || '—'}</p>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">{l.codeUsed}</td>
                      <td className="px-4 py-3 text-xs font-semibold">
                        <span className={l.direction === 'Entrada' ? 'text-emerald-700 dark:text-emerald-400' : 'text-blue-700 dark:text-blue-400'}>
                          {l.direction}
                        </span>
                        {l.isLate ? <span className="ml-2 text-amber-700 dark:text-amber-400">· Atraso</span> : null}
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-500">{l.method}</td>
                    </tr>
                  ))}
                  {filteredHistory.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-8 text-center text-xs text-slate-500">
                        Nenhum registro encontrado para os filtros selecionados.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}

      {/* ============= 4. INTEGRAÇÃO & REGRAS DA CATRACA ============= */}
      {sub === 'config' ? (
        <form onSubmit={handleSaveConfig} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 max-w-3xl space-y-5">
          <div>
            <h3 className="text-base font-bold">Configurações de Integração — Catraca &amp; Ponto</h3>
            <p className="text-xs text-slate-500 mt-1">
              O modo <strong>HID USB / PDV</strong> funciona imediatamente com qualquer leitor de código de barras ou RFID conectado ao computador da portaria. Para catracas físicas (Control iD, Henry, Topdata, Intelbras, Hikvision), informe o endereço da ponte local HTTP se utilizar.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FieldLabel label="Modo de leitura">
              <select
                className={inputCls}
                value={cfgForm.readerMode}
                onChange={(e) => setCfgForm({ ...cfgForm, readerMode: e.target.value as TurnstileConfig['readerMode'] })}
              >
                <option value="HID USB / PDV">HID USB / Bluetooth (Leitor tipo PDV)</option>
                <option value="Bridge HTTP / Webhook">Bridge HTTP / Catraca Física em Rede</option>
              </select>
            </FieldLabel>
            <FieldLabel label="Tolerância de atraso (minutos)">
              <input
                type="number"
                min={0}
                max={60}
                className={inputCls}
                value={cfgForm.lateToleranceMinutes}
                onChange={(e) => setCfgForm({ ...cfgForm, lateToleranceMinutes: Number(e.target.value) })}
              />
            </FieldLabel>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <FieldLabel label="Início Matutino">
              <input type="time" className={inputCls} value={cfgForm.morningStart} onChange={(e) => setCfgForm({ ...cfgForm, morningStart: e.target.value })} />
            </FieldLabel>
            <FieldLabel label="Início Vespertino">
              <input type="time" className={inputCls} value={cfgForm.afternoonStart} onChange={(e) => setCfgForm({ ...cfgForm, afternoonStart: e.target.value })} />
            </FieldLabel>
            <FieldLabel label="Início Noturno">
              <input type="time" className={inputCls} value={cfgForm.eveningStart} onChange={(e) => setCfgForm({ ...cfgForm, eveningStart: e.target.value })} />
            </FieldLabel>
          </div>

          <FieldLabel label="Endpoint HTTP / Webhook da Catraca (opcional)">
            <input
              className={inputCls}
              placeholder="Ex.: http://192.168.0.50:8080/catraca/liberar"
              value={cfgForm.webhookEndpoint || ''}
              onChange={(e) => setCfgForm({ ...cfgForm, webhookEndpoint: e.target.value })}
            />
          </FieldLabel>

          <div className="space-y-2.5 pt-1 text-sm">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={cfgForm.autoToggleDirection}
                onChange={(e) => setCfgForm({ ...cfgForm, autoToggleDirection: e.target.checked })}
              />
              <span>Alternar automaticamente entre <strong>Entrada</strong> e <strong>Saída</strong> por pessoa no mesmo dia</span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={cfgForm.syncStaffTimeclock}
                onChange={(e) => setCfgForm({ ...cfgForm, syncStaffTimeclock: e.target.checked })}
              />
              <span>Sincronizar automaticamente leitura de crachás de funcionários com o <strong>Ponto em RH Docente</strong> (com cálculo de horas)</span>
            </label>
          </div>

          <div className="pt-2">
            <button type="submit" disabled={savingCfg} className={btnPrimary}>
              {savingCfg ? 'Salvando...' : 'Salvar configurações de catraca'}
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
};
