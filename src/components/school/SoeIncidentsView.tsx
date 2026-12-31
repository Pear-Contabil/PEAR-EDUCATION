import React, { useState } from 'react';
import {
  CheckCircle2,
  Lock,
  Plus,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import {
  createSchoolRecord,
  deleteSchoolRecord,
  updateSchoolRecord,
} from '../../lib/firestoreApi';
import { IncidentRecord, SoeConfidentialRecord } from '../../types/expansion';
import { School, Student, UserProfile, formatDateBR } from '../../types/pear';
import { EmptyState, FieldLabel, Modal, SectionHeader, StatusText, btnPrimary, btnSecondary, inputCls } from '../ui/PearUI';

interface SoeIncidentsViewProps {
  school: School;
  profile: UserProfile;
  students: Student[];
  incidents: IncidentRecord[];
  soeRecords: SoeConfidentialRecord[];
  canViewConfidential?: boolean;
  onRefresh: () => void;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
}

export const SoeIncidentsView: React.FC<SoeIncidentsViewProps> = ({
  school,
  profile,
  students,
  incidents,
  soeRecords,
  canViewConfidential = true,
  onRefresh,
  onToast,
}) => {
  const [sub, setSub] = useState<'incidents' | 'soe'>('incidents');
  const [incModal, setIncModal] = useState(false);
  const [soeModal, setSoeModal] = useState(false);

  const [incForm, setIncForm] = useState({
    studentId: '',
    date: new Date().toISOString().split('T')[0],
    type: 'Ocorrência disciplinar' as IncidentRecord['type'],
    description: '',
    actionTaken: '',
    forwardedTo: 'Coordenação' as NonNullable<IncidentRecord['forwardedTo']>,
    sector: 'Pedagógico',
    status: 'Registrada' as IncidentRecord['status'],
  });

  const [soeForm, setSoeForm] = useState({
    studentId: '',
    recordType: 'PEI (Plano Educacional Individualizado)' as SoeConfidentialRecord['recordType'],
    date: new Date().toISOString().split('T')[0],
    summary: '',
    accommodations: '',
    followUpDate: '',
  });

  const handleSaveIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    const st = students.find((s) => s.id === incForm.studentId);
    if (!st) return;
    try {
      await createSchoolRecord(school.id, 'incidents', {
        ...incForm,
        studentName: st.fullName,
        className: st.className || '',
        authorName: profile.displayName || 'Equipe Escolar',
        acknowledgedByStudent: false,
      });
      setIncModal(false);
      setIncForm({ ...incForm, description: '', actionTaken: '' });
      onToast('Ocorrência registrada com sucesso.');
      onRefresh();
    } catch {
      onToast('Erro ao registrar ocorrência.', 'err');
    }
  };

  const handleSaveSoe = async (e: React.FormEvent) => {
    e.preventDefault();
    const st = students.find((s) => s.id === soeForm.studentId);
    if (!st) return;
    try {
      await createSchoolRecord(school.id, 'soe_records', {
        ...soeForm,
        studentName: st.fullName,
        professionalName: profile.displayName || 'SOE / Psicopedagogia',
        confidential: true,
      });
      setSoeModal(false);
      setSoeForm({ ...soeForm, summary: '', accommodations: '', followUpDate: '' });
      onToast('Prontuário confidencial SOE / PEI salvo com acesso restrito.');
      onRefresh();
    } catch {
      onToast('Erro ao salvar prontuário SOE.', 'err');
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="SOE, Psicopedagogia e Ocorrências"
        subtitle="Prontuário confidencial (PEI e adaptações curriculares) e histórico disciplinar/elogios com encaminhamento e ciência."
        actions={
          <div className="flex gap-2">
            {canViewConfidential ? (
              <button onClick={() => setSoeModal(true)} className={btnSecondary}>
                <Lock className="w-4 h-4" /> Novo registro SOE / PEI
              </button>
            ) : null}
            <button onClick={() => setIncModal(true)} className={btnPrimary}>
              <Plus className="w-4 h-4" /> Nova ocorrência / elogio
            </button>
          </div>
        }
      />

      <div className="flex gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 w-fit">
        <button
          onClick={() => setSub('incidents')}
          className={`px-3 py-1.5 text-xs font-semibold rounded-md ${sub === 'incidents' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}
        >
          Ocorrências & Elogios ({incidents.length})
        </button>
        {canViewConfidential ? (
          <button
            onClick={() => setSub('soe')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md ${sub === 'soe' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}
          >
            Prontuário SOE / PEI ({soeRecords.length})
          </button>
        ) : null}
      </div>

      {sub === 'incidents' ? (
        incidents.length === 0 ? (
          <EmptyState
            title="Nenhuma ocorrência ou elogio registrado"
            description="Registre advertências, elogios, reuniões com responsáveis e encaminhamentos."
            actionLabel="Registrar primeiro item"
            onAction={() => setIncModal(true)}
          />
        ) : (
          <div className="space-y-3">
            {incidents.map((inc) => (
              <div key={inc.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className={`font-semibold ${inc.type === 'Elogio' || inc.type === 'Reconhecimento positivo' ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
                        {inc.type}
                      </span>
                      <span>·</span>
                      <span className="font-mono">{formatDateBR(inc.date)}</span>
                      {inc.forwardedTo && inc.forwardedTo !== 'Nenhum' ? (
                        <>
                          <span>·</span>
                          <span>Encaminhado: {inc.forwardedTo}</span>
                        </>
                      ) : null}
                    </div>
                    <h3 className="font-bold text-slate-900 dark:text-white mt-0.5">{inc.studentName} {inc.className ? `(${inc.className})` : ''}</h3>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusText status={inc.status} />
                    {inc.status !== 'Resolvida' ? (
                      <button
                        onClick={async () => {
                          await updateSchoolRecord(school.id, 'incidents', inc.id, { status: 'Resolvida' });
                          onToast('Ocorrência marcada como resolvida.');
                          onRefresh();
                        }}
                        className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Concluir
                      </button>
                    ) : null}
                    <button
                      onClick={async () => {
                        await deleteSchoolRecord(school.id, 'incidents', inc.id);
                        onRefresh();
                      }}
                      className="text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300">{inc.description}</p>
                {inc.actionTaken ? <p className="text-xs text-slate-500"><strong>Providência:</strong> {inc.actionTaken}</p> : null}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>Registrado por {inc.authorName} ({inc.sector})</span>
                  <span>
                    {inc.acknowledgedByStudent
                      ? `Ciência registrada em ${formatDateBR(inc.acknowledgedAt)} (ciência não implica concordância)`
                      : 'Aguardando ciência do aluno/responsável'}
                  </span>
                </div>
                {inc.guardianReply ? (
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
                    <strong>Manifestação do responsável/estudante:</strong> {inc.guardianReply}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
            Área confidencial restrita à Direção, Vice-Direção e Coordenação / SOE (LGPD). Inacessível aos alunos e responsáveis.
          </div>
          {soeRecords.length === 0 ? (
            <EmptyState
              title="Nenhum prontuário SOE / PEI"
              description="Registre atendimentos individuais, planos educacionais individualizados (PEI) e adaptações curriculares."
              actionLabel="Novo registro SOE"
              onAction={() => setSoeModal(true)}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {soeRecords.map((rec) => (
                <div key={rec.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-semibold text-blue-700 dark:text-blue-400">{rec.recordType}</p>
                      <h3 className="font-bold text-slate-900 dark:text-white">{rec.studentName}</h3>
                      <p className="text-xs text-slate-500 font-mono">{formatDateBR(rec.date)} · {rec.professionalName}</p>
                    </div>
                    <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                  </div>
                  <p className="text-sm text-slate-700 dark:text-slate-300">{rec.summary}</p>
                  {rec.accommodations ? (
                    <p className="text-xs text-slate-600 dark:text-slate-400"><strong>Adaptações / PEI:</strong> {rec.accommodations}</p>
                  ) : null}
                  {rec.followUpDate ? (
                    <p className="text-xs font-mono text-slate-500">Retorno previsto: {formatDateBR(rec.followUpDate)}</p>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modal: Incident */}
      <Modal open={incModal} onClose={() => setIncModal(false)} title="Registrar Ocorrência, Elogio ou Reunião">
        <form onSubmit={handleSaveIncident} className="space-y-4">
          <FieldLabel label="Estudante" required>
            <select className={inputCls} value={incForm.studentId} onChange={(e) => setIncForm({ ...incForm, studentId: e.target.value })} required>
              <option value="">Selecione...</option>
              {students.map((s) => <option key={s.id} value={s.id}>{s.fullName} ({s.enrollmentNumber})</option>)}
            </select>
          </FieldLabel>
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Tipo">
              <select className={inputCls} value={incForm.type} onChange={(e) => setIncForm({ ...incForm, type: e.target.value as IncidentRecord['type'] })}>
                <option>Ocorrência disciplinar</option>
                <option>Advertência</option>
                <option>Atraso</option>
                <option>Comportamento</option>
                <option>Orientação pedagógica</option>
                <option>Reunião com responsáveis</option>
                <option>Reconhecimento positivo</option>
                <option>Elogio</option>
              </select>
            </FieldLabel>
            <FieldLabel label="Data"><input type="date" className={inputCls} value={incForm.date} onChange={(e) => setIncForm({ ...incForm, date: e.target.value })} /></FieldLabel>
          </div>
          <FieldLabel label="Encaminhamento">
            <select className={inputCls} value={incForm.forwardedTo} onChange={(e) => setIncForm({ ...incForm, forwardedTo: e.target.value as NonNullable<IncidentRecord['forwardedTo']> })}>
              <option>Nenhum</option><option>Coordenação</option><option>Direção</option><option>Secretaria</option><option>Responsáveis</option>
            </select>
          </FieldLabel>
          <FieldLabel label="Descrição" required><textarea rows={3} className={inputCls} value={incForm.description} onChange={(e) => setIncForm({ ...incForm, description: e.target.value })} required /></FieldLabel>
          <FieldLabel label="Providência / orientação"><input className={inputCls} value={incForm.actionTaken} onChange={(e) => setIncForm({ ...incForm, actionTaken: e.target.value })} /></FieldLabel>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setIncModal(false)} className={btnSecondary}>Cancelar</button><button type="submit" className={btnPrimary}>Registrar</button></div>
        </form>
      </Modal>

      {/* Modal: SOE Confidential */}
      <Modal open={soeModal} onClose={() => setSoeModal(false)} title="Novo Registro Confidencial SOE / PEI">
        <form onSubmit={handleSaveSoe} className="space-y-4">
          <FieldLabel label="Estudante" required>
            <select className={inputCls} value={soeForm.studentId} onChange={(e) => setSoeForm({ ...soeForm, studentId: e.target.value })} required>
              <option value="">Selecione...</option>
              {students.map((s) => <option key={s.id} value={s.id}>{s.fullName}</option>)}
            </select>
          </FieldLabel>
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Tipo de prontuário">
              <select className={inputCls} value={soeForm.recordType} onChange={(e) => setSoeForm({ ...soeForm, recordType: e.target.value as SoeConfidentialRecord['recordType'] })}>
                <option>PEI (Plano Educacional Individualizado)</option>
                <option>Atendimento Individual</option>
                <option>Adaptação Curricular</option>
                <option>Evolução Comportamental</option>
              </select>
            </FieldLabel>
            <FieldLabel label="Data"><input type="date" className={inputCls} value={soeForm.date} onChange={(e) => setSoeForm({ ...soeForm, date: e.target.value })} /></FieldLabel>
          </div>
          <FieldLabel label="Relato confidencial / evolução" required><textarea rows={3} className={inputCls} value={soeForm.summary} onChange={(e) => setSoeForm({ ...soeForm, summary: e.target.value })} required /></FieldLabel>
          <FieldLabel label="Adaptações curriculares / estratégias PEI"><textarea rows={2} className={inputCls} value={soeForm.accommodations} onChange={(e) => setSoeForm({ ...soeForm, accommodations: e.target.value })} /></FieldLabel>
          <FieldLabel label="Data de retorno / acompanhamento"><input type="date" className={inputCls} value={soeForm.followUpDate} onChange={(e) => setSoeForm({ ...soeForm, followUpDate: e.target.value })} /></FieldLabel>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setSoeModal(false)} className={btnSecondary}>Cancelar</button><button type="submit" className={btnPrimary}>Salvar prontuário restrito</button></div>
        </form>
      </Modal>
    </div>
  );
};
