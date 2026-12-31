import React, { useState } from 'react';
import { Bus, CarFront, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { createSchoolRecord, deleteSchoolRecord, updateSchoolRecord } from '../../lib/firestoreApi';
import { PickupQueueItem, TransportLog, TransportRoute } from '../../types/expansion';
import { School, Student, UserProfile } from '../../types/pear';
import { EmptyState, FieldLabel, Modal, SectionHeader, StatusText, btnPrimary, btnSecondary, inputCls } from '../ui/PearUI';

interface LogisticsViewProps {
  school: School;
  profile: UserProfile;
  students: Student[];
  pickupQueue: PickupQueueItem[];
  routes: TransportRoute[];
  transportLogs: TransportLog[];
  onRefresh: () => void;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
}

export const LogisticsView: React.FC<LogisticsViewProps> = ({
  school,
  profile,
  students,
  pickupQueue,
  routes,
  transportLogs,
  onRefresh,
  onToast,
}) => {
  const [sub, setSub] = useState<'pickup' | 'routes' | 'logs'>('pickup');
  const [pickupModal, setPickupModal] = useState(false);
  const [routeModal, setRouteModal] = useState(false);
  const [logModal, setLogModal] = useState(false);

  const [pkForm, setPkForm] = useState({ studentId: '', guardianName: '', vehicleInfo: '', status: 'Na porta' as PickupQueueItem['status'] });
  const [rtForm, setRtForm] = useState({ routeName: '', driverName: '', monitorName: '', vehiclePlate: '', shift: 'Matutino' as TransportRoute['shift'], stops: '' });
  const [lgForm, setLgForm] = useState({ routeId: '', studentName: '', action: 'Embarque' as TransportLog['action'] });

  const advancePickup = async (item: PickupQueueItem, next: PickupQueueItem['status']) => {
    await updateSchoolRecord(school.id, 'pickup_queue', item.id, {
      status: next,
      ...(next === 'Liberado' ? { releasedAt: new Date().toISOString() } : {}),
    });
    onToast(`${item.studentName}: status alterado para ${next}.`);
    onRefresh();
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Logística, Transporte e Saída Segura"
        subtitle="Fila rápida de retirada de alunos na portaria e controle de rotas, motoristas, monitores e check-in de embarque."
        actions={
          <div className="flex gap-2">
            {sub === 'pickup' ? (
              <button onClick={() => setPickupModal(true)} className={btnPrimary}><Plus className="w-4 h-4" /> Registrar chegada</button>
            ) : sub === 'routes' ? (
              <button onClick={() => setRouteModal(true)} className={btnPrimary}><Plus className="w-4 h-4" /> Nova rota</button>
            ) : (
              <button onClick={() => setLogModal(true)} className={btnPrimary}><Plus className="w-4 h-4" /> Check-in / Check-out</button>
            )}
          </div>
        }
      />

      <div className="flex gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 w-fit">
        <button onClick={() => setSub('pickup')} className={`px-3 py-1.5 text-xs font-semibold rounded-md ${sub === 'pickup' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}>
          Fila Rápida ({pickupQueue.length})
        </button>
        <button onClick={() => setSub('routes')} className={`px-3 py-1.5 text-xs font-semibold rounded-md ${sub === 'routes' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}>
          Rotas & Veículos ({routes.length})
        </button>
        <button onClick={() => setSub('logs')} className={`px-3 py-1.5 text-xs font-semibold rounded-md ${sub === 'logs' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}>
          Embarque / Desembarque ({transportLogs.length})
        </button>
      </div>

      {sub === 'pickup' ? (
        pickupQueue.length === 0 ? (
          <EmptyState title="Fila de saída vazia" description="Quando um responsável avisar pelo portal ou na portaria, o aluno aparecerá aqui para liberação rápida." actionLabel="Registrar chegada" onAction={() => setPickupModal(true)} />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {pickupQueue.map((item) => (
              <div key={item.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] text-slate-500 flex items-center gap-1"><CarFront className="w-3.5 h-3.5" /> {item.className || 'Turma não inf.'}</p>
                    <h3 className="font-bold text-slate-900 dark:text-white mt-0.5">{item.studentName}</h3>
                    <p className="text-xs text-slate-500">Resp.: {item.guardianName}{item.vehicleInfo ? ` · ${item.vehicleInfo}` : ''}</p>
                  </div>
                  <StatusText status={item.status} />
                </div>
                <p className="text-[11px] font-mono text-slate-400">
                  Aviso: {item.requestedAt ? new Date(item.requestedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '—'}
                </p>
                {item.status !== 'Liberado' ? (
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    {item.status === 'A caminho' ? (
                      <button onClick={() => advancePickup(item, 'Na porta')} className={btnSecondary}>Marcar na porta</button>
                    ) : null}
                    {item.status !== 'Chamado' ? (
                      <button onClick={() => advancePickup(item, 'Chamado')} className={btnSecondary}>Chamar aluno</button>
                    ) : null}
                    <button onClick={() => advancePickup(item, 'Liberado')} className={btnPrimary}>
                      <CheckCircle2 className="w-3.5 h-3.5" /> Liberar
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-emerald-700 dark:text-emerald-400 font-semibold pt-2 border-t border-slate-100 dark:border-slate-800">
                    Liberado às {item.releasedAt ? new Date(item.releasedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '—'}
                  </p>
                )}
              </div>
            ))}
          </div>
        )
      ) : null}

      {sub === 'routes' ? (
        routes.length === 0 ? (
          <EmptyState title="Nenhuma rota cadastrada" description="Cadastre vans, ônibus escolares, motoristas, monitores e pontos de parada." actionLabel="Nova rota" onAction={() => setRouteModal(true)} />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {routes.map((r) => (
              <div key={r.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-blue-700 dark:text-blue-400 flex items-center gap-1"><Bus className="w-3.5 h-3.5" /> {r.shift} · Placa {r.vehiclePlate}</p>
                  <h3 className="font-bold text-slate-900 dark:text-white">{r.routeName}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300">Motorista: {r.driverName}{r.monitorName ? ` · Monitor(a): ${r.monitorName}` : ''}</p>
                  <p className="text-xs text-slate-500">Paradas: {r.stops}</p>
                </div>
                <button onClick={async () => { await deleteSchoolRecord(school.id, 'transport_routes', r.id); onRefresh(); }} className="text-slate-400 hover:text-red-600"><Trash2 className="w-4 h-4" /></button>
              </div>
            ))}
          </div>
        )
      ) : null}

      {sub === 'logs' ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-950 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="text-left px-5 py-3">Data/Hora</th>
                <th className="text-left px-4 py-3">Estudante</th>
                <th className="text-left px-4 py-3">Rota</th>
                <th className="text-left px-4 py-3">Movimento</th>
                <th className="text-left px-5 py-3">Registrado por</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {transportLogs.map((l) => (
                <tr key={l.id}>
                  <td className="px-5 py-3 font-mono text-xs">{new Date(l.timestamp).toLocaleString('pt-BR')}</td>
                  <td className="px-4 py-3 font-semibold">{l.studentName}</td>
                  <td className="px-4 py-3 text-xs">{l.routeName}</td>
                  <td className="px-4 py-3 text-xs font-semibold text-blue-700 dark:text-blue-400">{l.action}</td>
                  <td className="px-5 py-3 text-xs text-slate-500">{l.registeredBy}</td>
                </tr>
              ))}
              {transportLogs.length === 0 ? <tr><td colSpan={5} className="px-5 py-8 text-center text-xs text-slate-500">Nenhum check-in/check-out registrado.</td></tr> : null}
            </tbody>
          </table>
        </div>
      ) : null}

      <Modal open={pickupModal} onClose={() => setPickupModal(false)} title="Registrar Chegada na Fila Rápida">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const st = students.find((s) => s.id === pkForm.studentId);
            if (!st) return;
            await createSchoolRecord(school.id, 'pickup_queue', {
              studentId: st.id,
              studentName: st.fullName,
              className: st.className || '',
              guardianName: pkForm.guardianName,
              vehicleInfo: pkForm.vehicleInfo,
              status: pkForm.status,
              requestedAt: new Date().toISOString(),
            });
            setPickupModal(false);
            setPkForm({ studentId: '', guardianName: '', vehicleInfo: '', status: 'Na porta' });
            onToast('Aluno incluído na fila rápida de saída.');
            onRefresh();
          }}
          className="space-y-4"
        >
          <FieldLabel label="Estudante" required>
            <select className={inputCls} value={pkForm.studentId} onChange={(e) => setPkForm({ ...pkForm, studentId: e.target.value })} required>
              <option value="">Selecione...</option>
              {students.map((s) => <option key={s.id} value={s.id}>{s.fullName}</option>)}
            </select>
          </FieldLabel>
          <FieldLabel label="Responsável que veio buscar" required><input className={inputCls} value={pkForm.guardianName} onChange={(e) => setPkForm({ ...pkForm, guardianName: e.target.value })} required /></FieldLabel>
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Veículo / Placa"><input className={inputCls} placeholder="Ex.: Corolla prata ABC-1234" value={pkForm.vehicleInfo} onChange={(e) => setPkForm({ ...pkForm, vehicleInfo: e.target.value })} /></FieldLabel>
            <FieldLabel label="Status">
              <select className={inputCls} value={pkForm.status} onChange={(e) => setPkForm({ ...pkForm, status: e.target.value as PickupQueueItem['status'] })}>
                <option>A caminho</option><option>Na porta</option><option>Chamado</option>
              </select>
            </FieldLabel>
          </div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setPickupModal(false)} className={btnSecondary}>Cancelar</button><button type="submit" className={btnPrimary}>Adicionar à fila</button></div>
        </form>
      </Modal>

      <Modal open={routeModal} onClose={() => setRouteModal(false)} title="Cadastrar Rota de Transporte Escolar">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await createSchoolRecord(school.id, 'transport_routes', { ...rtForm, active: true });
            setRouteModal(false);
            setRtForm({ routeName: '', driverName: '', monitorName: '', vehiclePlate: '', shift: 'Matutino', stops: '' });
            onToast('Rota cadastrada.');
            onRefresh();
          }}
          className="space-y-4"
        >
          <FieldLabel label="Nome da rota" required><input className={inputCls} value={rtForm.routeName} onChange={(e) => setRtForm({ ...rtForm, routeName: e.target.value })} required /></FieldLabel>
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Motorista" required><input className={inputCls} value={rtForm.driverName} onChange={(e) => setRtForm({ ...rtForm, driverName: e.target.value })} required /></FieldLabel>
            <FieldLabel label="Monitor(a)"><input className={inputCls} value={rtForm.monitorName} onChange={(e) => setRtForm({ ...rtForm, monitorName: e.target.value })} /></FieldLabel>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Placa"><input className={inputCls} value={rtForm.vehiclePlate} onChange={(e) => setRtForm({ ...rtForm, vehiclePlate: e.target.value.toUpperCase() })} /></FieldLabel>
            <FieldLabel label="Turno">
              <select className={inputCls} value={rtForm.shift} onChange={(e) => setRtForm({ ...rtForm, shift: e.target.value as TransportRoute['shift'] })}>
                <option>Matutino</option><option>Vespertino</option><option>Noturno</option><option>Integral</option>
              </select>
            </FieldLabel>
          </div>
          <FieldLabel label="Pontos de parada"><input className={inputCls} value={rtForm.stops} onChange={(e) => setRtForm({ ...rtForm, stops: e.target.value })} /></FieldLabel>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setRouteModal(false)} className={btnSecondary}>Cancelar</button><button type="submit" className={btnPrimary}>Salvar rota</button></div>
        </form>
      </Modal>

      <Modal open={logModal} onClose={() => setLogModal(false)} title="Check-in / Check-out de Transporte">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const r = routes.find((x) => x.id === lgForm.routeId);
            await createSchoolRecord(school.id, 'transport_logs', {
              routeId: r?.id || '',
              routeName: r?.routeName || 'Rota Escolar',
              studentName: lgForm.studentName,
              action: lgForm.action,
              timestamp: new Date().toISOString(),
              registeredBy: profile.displayName || 'Monitor',
            });
            setLogModal(false);
            setLgForm({ routeId: '', studentName: '', action: 'Embarque' });
            onToast('Registro de embarque/desembarque salvo.');
            onRefresh();
          }}
          className="space-y-4"
        >
          <FieldLabel label="Rota" required>
            <select className={inputCls} value={lgForm.routeId} onChange={(e) => setLgForm({ ...lgForm, routeId: e.target.value })} required>
              <option value="">Selecione...</option>
              {routes.map((r) => <option key={r.id} value={r.id}>{r.routeName} ({r.vehiclePlate})</option>)}
            </select>
          </FieldLabel>
          <FieldLabel label="Nome do estudante" required><input list="transp-students" className={inputCls} value={lgForm.studentName} onChange={(e) => setLgForm({ ...lgForm, studentName: e.target.value })} required /></FieldLabel>
          <datalist id="transp-students">{students.map((s) => <option key={s.id} value={s.fullName} />)}</datalist>
          <FieldLabel label="Ação">
            <select className={inputCls} value={lgForm.action} onChange={(e) => setLgForm({ ...lgForm, action: e.target.value as TransportLog['action'] })}>
              <option>Embarque</option><option>Desembarque</option>
            </select>
          </FieldLabel>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setLogModal(false)} className={btnSecondary}>Cancelar</button><button type="submit" className={btnPrimary}>Confirmar</button></div>
        </form>
      </Modal>
    </div>
  );
};
