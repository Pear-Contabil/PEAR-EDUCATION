import React, { useMemo, useState } from 'react';
import { Download, Plus, ScanBarcode } from 'lucide-react';
import { exportToExcel } from '../../lib/excelExport';
import { createSchoolRecord } from '../../lib/firestoreApi';
import { HrTimeLog } from '../../types/expansion';
import { School, StaffMember, formatDateBR } from '../../types/pear';
import { EmptyState, FieldLabel, KpiCell, Modal, SectionHeader, btnPrimary, btnSecondary, inputCls } from '../ui/PearUI';

interface HrTimeViewProps {
  school: School;
  staff: StaffMember[];
  logs: HrTimeLog[];
  onRefresh: () => void;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
  onOpenTurnstile?: () => void;
}

export const HrTimeView: React.FC<HrTimeViewProps> = ({
  school,
  staff,
  logs,
  onRefresh,
  onToast,
  onOpenTurnstile,
}) => {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    staffId: '',
    date: new Date().toISOString().split('T')[0],
    entryType: 'Hora-Aula' as HrTimeLog['entryType'],
    hours: 4,
    substitutedTeacher: '',
    notes: '',
  });

  const totals = useMemo(() => {
    const aula = logs.filter((l) => l.entryType === 'Hora-Aula').reduce((a, b) => a + b.hours, 0);
    const atividade = logs.filter((l) => l.entryType === 'Hora-Atividade').reduce((a, b) => a + b.hours, 0);
    const janela = logs.filter((l) => l.entryType === 'Janela').reduce((a, b) => a + b.hours, 0);
    const subst = logs.filter((l) => l.entryType === 'Substituição').reduce((a, b) => a + b.hours, 0);
    return { aula, atividade, janela, subst };
  }, [logs]);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Recursos Humanos (RH) Escolar — Ponto & Carga Horária Docente"
        subtitle="Controle especializado de horas-aula, janelas, horas-atividade, ponto regular e substituições de professores faltantes."
        actions={
          <div className="flex flex-wrap gap-2">
            {onOpenTurnstile ? (
              <button onClick={onOpenTurnstile} className={btnSecondary}>
                <ScanBarcode className="w-4 h-4 text-blue-700 dark:text-blue-400" /> Ponto por Crachá / Catraca
              </button>
            ) : null}
            <button
              onClick={() =>
                exportToExcel(
                  'PEAR_RH_CargaHoraria',
                  'Ponto',
                  logs.map((l) => ({
                    Data: formatDateBR(l.date),
                    Colaborador: l.staffName,
                    Cargo: l.roleTitle,
                    Tipo: l.entryType,
                    Origem: l.source || 'Manual',
                    Entrada: l.clockIn ? new Date(l.clockIn).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '',
                    Saida: l.clockOut ? new Date(l.clockOut).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '',
                    Horas: l.hours,
                    Substituído: l.substitutedTeacher || '',
                    Observações: l.notes || '',
                  }))
                )
              }
              className={btnSecondary}
            >
              <Download className="w-4 h-4" /> Exportar Excel
            </button>
            <button onClick={() => setOpen(true)} className={btnPrimary}>
              <Plus className="w-4 h-4" /> Lançar ponto / horas
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCell accent label="Horas-Aula" value={`${totals.aula.toFixed(1)}h`} />
        <KpiCell label="Horas-Atividade" value={`${totals.atividade.toFixed(1)}h`} />
        <KpiCell label="Janelas" value={`${totals.janela.toFixed(1)}h`} />
        <KpiCell label="Substituições" value={`${totals.subst.toFixed(1)}h`} />
      </div>

      {logs.length === 0 ? (
        <EmptyState
          title="Nenhum lançamento de ponto docente"
          description="Registre horas-aula, janelas, horas-atividade e substituições para fechar a folha mensal."
          actionLabel="Registrar horas"
          onAction={() => setOpen(true)}
        />
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-950 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="text-left px-5 py-3">Data</th>
                <th className="text-left px-4 py-3">Colaborador</th>
                <th className="text-left px-4 py-3">Tipo</th>
                <th className="text-right px-4 py-3">Horas</th>
                <th className="text-left px-5 py-3">Substituição / Obs.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="px-5 py-3 font-mono text-xs">{formatDateBR(l.date)}</td>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{l.staffName}</p>
                    <p className="text-xs text-slate-500">{l.roleTitle}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <p className="font-medium text-blue-700 dark:text-blue-400">{l.entryType}</p>
                    {l.source === 'Catraca / Crachá' ? (
                      <p className="text-[10px] text-emerald-700 dark:text-emerald-400">
                        Catraca {l.clockIn ? `· Ent ${new Date(l.clockIn).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : ''}
                        {l.clockOut ? ` · Saí ${new Date(l.clockOut).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : ''}
                      </p>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-right font-bold">{l.hours}h</td>
                  <td className="px-5 py-3 text-xs text-slate-500">
                    {l.substitutedTeacher ? `Subst. de ${l.substitutedTeacher} · ` : ''}
                    {l.notes || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Lançar Ponto / Carga Horária">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const m = staff.find((s) => s.id === form.staffId);
            if (!m) return;
            await createSchoolRecord(school.id, 'hr_logs', {
              staffId: m.id,
              staffName: m.fullName,
              roleTitle: m.roleTitle,
              date: form.date,
              entryType: form.entryType,
              hours: Number(form.hours) || 0,
              substitutedTeacher: form.substitutedTeacher,
              notes: form.notes,
            });
            setOpen(false);
            setForm({ ...form, substitutedTeacher: '', notes: '' });
            onToast('Carga horária registrada no RH.');
            onRefresh();
          }}
          className="space-y-4"
        >
          <FieldLabel label="Colaborador / Docente" required>
            <select className={inputCls} value={form.staffId} onChange={(e) => setForm({ ...form, staffId: e.target.value })} required>
              <option value="">Selecione...</option>
              {staff.map((m) => <option key={m.id} value={m.id}>{m.fullName} ({m.department})</option>)}
            </select>
          </FieldLabel>
          <div className="grid grid-cols-3 gap-3">
            <FieldLabel label="Data"><input type="date" className={inputCls} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></FieldLabel>
            <FieldLabel label="Tipo">
              <select className={inputCls} value={form.entryType} onChange={(e) => setForm({ ...form, entryType: e.target.value as HrTimeLog['entryType'] })}>
                <option>Hora-Aula</option><option>Hora-Atividade</option><option>Janela</option><option>Substituição</option><option>Ponto Regular</option>
              </select>
            </FieldLabel>
            <FieldLabel label="Horas"><input type="number" step="0.5" className={inputCls} value={form.hours} onChange={(e) => setForm({ ...form, hours: Number(e.target.value) })} /></FieldLabel>
          </div>
          {form.entryType === 'Substituição' ? (
            <FieldLabel label="Professor substituído"><input className={inputCls} value={form.substitutedTeacher} onChange={(e) => setForm({ ...form, substitutedTeacher: e.target.value })} /></FieldLabel>
          ) : null}
          <FieldLabel label="Observações"><input className={inputCls} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></FieldLabel>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setOpen(false)} className={btnSecondary}>Cancelar</button><button type="submit" className={btnPrimary}>Salvar lançamento</button></div>
        </form>
      </Modal>
    </div>
  );
};
