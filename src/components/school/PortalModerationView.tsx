import React, { useState } from 'react';
import { CheckCircle2, FileText, Flag, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import {
  createSchoolRecord,
  deleteSchoolRecord,
  updateSchool,
  updateSchoolRecord,
} from '../../lib/firestoreApi';
import {
  DEFAULT_PORTAL_SETTINGS,
  InstitutionalDoc,
  PortalModerationSettings,
  StudentRequestItem,
} from '../../types/expansion';
import { School, UserProfile, formatDateBR } from '../../types/pear';
import { EmptyState, FieldLabel, Modal, SectionHeader, StatusText, btnPrimary, btnSecondary, inputCls } from '../ui/PearUI';

export interface ChatReportItem {
  id: string;
  schoolId: string;
  conversationId: string;
  messageId: string;
  messageText: string;
  reportedSenderName: string;
  reportedByName: string;
  reason: string;
  status: string;
  createdAt?: string;
}

interface PortalModerationViewProps {
  school: School;
  profile: UserProfile;
  institutionalDocs: InstitutionalDoc[];
  chatReports: ChatReportItem[];
  studentRequests: StudentRequestItem[];
  onSchoolUpdated: (s: School) => void;
  onRefresh: () => void;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
}

export const PortalModerationView: React.FC<PortalModerationViewProps> = ({
  school,
  profile,
  institutionalDocs,
  chatReports,
  studentRequests,
  onSchoolUpdated,
  onRefresh,
  onToast,
}) => {
  const [sub, setSub] = useState<'rules' | 'docs' | 'reports' | 'requests'>('rules');
  const [settings, setSettings] = useState<PortalModerationSettings>({
    ...DEFAULT_PORTAL_SETTINGS,
    ...(school.portalSettings || {}),
  });
  const [docModal, setDocModal] = useState(false);
  const [docForm, setDocForm] = useState({
    title: '',
    category: 'Regimento' as InstitutionalDoc['category'],
    url: '',
    mandatory: true,
  });
  const [replyTarget, setReplyTarget] = useState<StudentRequestItem | null>(null);
  const [replyText, setReplyText] = useState('');

  const handleSaveRules = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateSchool(school.id, { portalSettings: settings });
      onSchoolUpdated({ ...school, portalSettings: settings });
      onToast('Regras de moderação e comunicação dos portais atualizadas.');
    } catch {
      onToast('Erro ao salvar regras de moderação.', 'err');
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Administração e Moderação dos Portais"
        subtitle="Controle o PEAR CHAT, PEAR SOCIAL, horários permitidos, documentos institucionais, denúncias e solicitações com protocolo."
      />

      <div className="flex flex-wrap gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 w-fit">
        {[
          { id: 'rules', label: 'Regras & Moderação' },
          { id: 'docs', label: `Docs Institucionais (${institutionalDocs.length})` },
          { id: 'reports', label: `Denúncias Chat (${chatReports.length})` },
          { id: 'requests', label: `PEAR REQUESTS (${studentRequests.length})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setSub(t.id as typeof sub)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
              sub === t.id ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Rules */}
      {sub === 'rules' ? (
        <form onSubmit={handleSaveRules} className="max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white pb-2 border-b border-slate-100 dark:border-slate-800">
            <ShieldCheck className="w-4 h-4 text-blue-700 dark:text-blue-400" />
            Políticas de Segurança e Convivência Digital
          </div>
          <div className="space-y-3 text-sm">
            {[
              { key: 'chatEnabled', label: 'Ativar PEAR CHAT na instituição' },
              { key: 'studentToTeacherChat', label: 'Permitir chat direto aluno ↔ professor (sem expor telefone pessoal)' },
              { key: 'studentToStudentChat', label: 'Permitir chat entre alunos' },
              { key: 'allowStudentGroups', label: 'Permitir que alunos criem grupos no chat' },
              { key: 'allowSocialComments', label: 'Permitir comentários no PEAR SOCIAL' },
              { key: 'requireImageModeration', label: 'Exigir declaração de autorização de uso de imagem (LGPD / menores)' },
              { key: 'allowGuardianIncidentReply', label: 'Permitir manifestação do responsável nas ocorrências' },
            ].map((item) => (
              <label key={item.key} className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(settings[item.key as keyof PortalModerationSettings])}
                  onChange={(e) => setSettings({ ...settings, [item.key]: e.target.checked })}
                  className="w-4 h-4"
                />
                <span className="text-slate-700 dark:text-slate-300">{item.label}</span>
              </label>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-4 pt-2">
            <FieldLabel label="Início do horário do chat (alunos)">
              <input type="time" className={inputCls} value={settings.chatStartHour} onChange={(e) => setSettings({ ...settings, chatStartHour: e.target.value })} />
            </FieldLabel>
            <FieldLabel label="Encerramento do chat (alunos)">
              <input type="time" className={inputCls} value={settings.chatEndHour} onChange={(e) => setSettings({ ...settings, chatEndHour: e.target.value })} />
            </FieldLabel>
          </div>
          <div className="pt-2">
            <button type="submit" className={btnPrimary}>Salvar regras dos portais</button>
          </div>
        </form>
      ) : null}

      {/* Institutional Docs */}
      {sub === 'docs' ? (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button onClick={() => setDocModal(true)} className={btnPrimary}><Plus className="w-4 h-4" /> Publicar documento</button>
          </div>
          {institutionalDocs.length === 0 ? (
            <EmptyState title="Nenhum documento institucional" description="Publique regimento escolar, calendário, normas e formulários para professores e alunos." actionLabel="Publicar documento" onAction={() => setDocModal(true)} />
          ) : (
            <div className="space-y-3">
              {institutionalDocs.map((d) => (
                <div key={d.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <FileText className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">{d.title}</p>
                      <p className="text-xs text-slate-500">
                        {d.category} · {d.mandatory ? 'Leitura obrigatória' : 'Informativo'} · {(d.acknowledgedBy || []).length} confirmação(ões)
                      </p>
                    </div>
                  </div>
                  <button onClick={async () => { await deleteSchoolRecord(school.id, 'institutional_docs', d.id); onRefresh(); }} className="text-slate-400 hover:text-red-600">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {/* Chat Reports */}
      {sub === 'reports' ? (
        chatReports.length === 0 ? (
          <EmptyState title="Nenhuma denúncia pendente" description="Quando um usuário denunciar uma mensagem no PEAR CHAT, ela aparecerá aqui para análise." />
        ) : (
          <div className="space-y-3">
            {chatReports.map((r) => (
              <div key={r.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-amber-700 dark:text-amber-400 flex items-center gap-1">
                      <Flag className="w-3.5 h-3.5" /> Denúncia por {r.reportedByName} contra {r.reportedSenderName}
                    </p>
                    <p className="text-sm mt-1">"{r.messageText}"</p>
                    <p className="text-xs text-slate-500 mt-1"><strong>Motivo:</strong> {r.reason}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusText status={r.status} />
                    {r.status !== 'Resolvida' ? (
                      <button
                        onClick={async () => {
                          await updateSchoolRecord(school.id, 'chat_reports', r.id, { status: 'Resolvida' });
                          onToast('Denúncia marcada como analisada/resolvida.');
                          onRefresh();
                        }}
                        className={btnSecondary}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Resolver
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : null}

      {/* Student Requests (PEAR REQUESTS) */}
      {sub === 'requests' ? (
        studentRequests.length === 0 ? (
          <EmptyState title="Nenhuma solicitação recebida" description="Os protocolos enviados pelos estudantes no Portal do Aluno aparecerão aqui." />
        ) : (
          <div className="space-y-3">
            {studentRequests.map((req) => (
              <div key={req.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-mono text-blue-700 dark:text-blue-400">{req.protocol} · {formatDateBR(req.createdAt)}</p>
                    <h3 className="font-bold text-slate-900 dark:text-white">{req.type} — {req.studentName}</h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">{req.description}</p>
                    {req.responseText ? (
                      <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-2"><strong>Resposta:</strong> {req.responseText}</p>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusText status={req.status} />
                    <button
                      onClick={() => {
                        setReplyTarget(req);
                        setReplyText(req.responseText || '');
                      }}
                      className={btnSecondary}
                    >
                      Responder
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : null}

      <Modal open={docModal} onClose={() => setDocModal(false)} title="Publicar Documento Institucional">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await createSchoolRecord(school.id, 'institutional_docs', {
              ...docForm,
              acknowledgedBy: [],
              uploadedBy: profile.displayName || 'Direção',
            });
            setDocModal(false);
            setDocForm({ title: '', category: 'Regimento', url: '', mandatory: true });
            onToast('Documento institucional publicado.');
            onRefresh();
          }}
          className="space-y-4"
        >
          <FieldLabel label="Título" required><input className={inputCls} value={docForm.title} onChange={(e) => setDocForm({ ...docForm, title: e.target.value })} required /></FieldLabel>
          <FieldLabel label="Categoria">
            <select className={inputCls} value={docForm.category} onChange={(e) => setDocForm({ ...docForm, category: e.target.value as InstitutionalDoc['category'] })}>
              <option>Regimento</option><option>Calendário</option><option>Planejamento</option><option>Orientações</option><option>Normas</option><option>Formulários</option><option>Administrativo</option>
            </select>
          </FieldLabel>
          <FieldLabel label="Link / URL do PDF" required><input className={inputCls} placeholder="https://..." value={docForm.url} onChange={(e) => setDocForm({ ...docForm, url: e.target.value })} required /></FieldLabel>
          <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={docForm.mandatory} onChange={(e) => setDocForm({ ...docForm, mandatory: e.target.checked })} /> Exigir confirmação de leitura obrigatória</label>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setDocModal(false)} className={btnSecondary}>Cancelar</button><button type="submit" className={btnPrimary}>Publicar</button></div>
        </form>
      </Modal>

      <Modal open={Boolean(replyTarget)} onClose={() => setReplyTarget(null)} title={`Responder Protocolo ${replyTarget?.protocol || ''}`}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!replyTarget) return;
            await updateSchoolRecord(school.id, 'student_requests', replyTarget.id, {
              responseText: replyText,
              status: 'Concluído',
            });
            setReplyTarget(null);
            onToast('Resposta registrada no protocolo.');
            onRefresh();
          }}
          className="space-y-4"
        >
          <FieldLabel label="Resposta oficial da escola" required><textarea rows={4} className={inputCls} value={replyText} onChange={(e) => setReplyText(e.target.value)} required /></FieldLabel>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setReplyTarget(null)} className={btnSecondary}>Cancelar</button><button type="submit" className={btnPrimary}>Enviar resposta</button></div>
        </form>
      </Modal>
    </div>
  );
};
