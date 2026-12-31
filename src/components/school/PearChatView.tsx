import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import {
  BellOff,
  Flag,
  Lock,
  MessageCircle,
  Paperclip,
  Plus,
  Reply,
  Search,
  Send,
  ShieldAlert,
  Smile,
  Users,
} from 'lucide-react';
import { db } from '../../lib/firebase';
import { createSchoolRecord, updateSchoolRecord } from '../../lib/firestoreApi';
import {
  ChatConversation,
  ChatMessage,
  DEFAULT_PORTAL_SETTINGS,
} from '../../types/expansion';
import { School, SchoolClass, StaffMember, Student, UserProfile } from '../../types/pear';
import { EmptyState, FieldLabel, Modal, SectionHeader, btnPrimary, btnSecondary, inputCls } from '../ui/PearUI';

interface PearChatViewProps {
  school: School;
  profile: UserProfile;
  students: Student[];
  staff: StaffMember[];
  classes: SchoolClass[];
  mode?: 'admin' | 'teacher' | 'student' | 'guardian';
  currentStudentId?: string;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
}

const QUICK_EMOJIS = ['👍', '👏', '📚', '✅', '🙏', '💡', '🎉', '⚠️'];

function isWithinAllowedHours(startHour: string, endHour: string): boolean {
  const now = new Date();
  const current = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  if (startHour <= endHour) return current >= startHour && current <= endHour;
  return current >= startHour || current <= endHour;
}

export const PearChatView: React.FC<PearChatViewProps> = ({
  school,
  profile,
  students,
  staff,
  classes,
  mode = 'admin',
  currentStudentId,
  onToast,
}) => {
  const settings = { ...DEFAULT_PORTAL_SETTINGS, ...(school.portalSettings || {}) };
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string>('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [searchConv, setSearchConv] = useState('');
  const [draft, setDraft] = useState('');
  const [attachUrl, setAttachUrl] = useState('');
  const [showAttach, setShowAttach] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [newConvOpen, setNewConvOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<ChatMessage | null>(null);
  const [reportReason, setReportReason] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [convForm, setConvForm] = useState({
    type: 'group' as 'direct' | 'group',
    name: '',
    groupCategory: 'Turma' as NonNullable<ChatConversation['groupCategory']>,
    targetId: '',
    targetKind: 'teacher' as 'teacher' | 'student',
  });

  const isStudentMode = mode === 'student' || mode === 'guardian';
  const withinHours = isWithinAllowedHours(settings.chatStartHour, settings.chatEndHour);
  const chatBlockedByRule = !settings.chatEnabled || (isStudentMode && !withinHours);

  // Real-time conversations listener (bounded)
  useEffect(() => {
    const q = query(
      collection(db, 'schools', school.id, 'chat_conversations'),
      orderBy('lastMessageAt', 'desc'),
      limit(50)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChatConversation, 'id'>) }));
        setConversations(list);
        setActiveConvId((prev) => prev || list[0]?.id || '');
      },
      () => {
        // Fallback if index or empty order field
        const qFallback = query(collection(db, 'schools', school.id, 'chat_conversations'), limit(50));
        onSnapshot(qFallback, (s2) => {
          const list = s2.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChatConversation, 'id'>) }));
          setConversations(list);
          setActiveConvId((prev) => prev || list[0]?.id || '');
        });
      }
    );
    return () => unsub();
  }, [school.id]);

  // Real-time messages listener for active conversation (bounded)
  useEffect(() => {
    if (!activeConvId) {
      setMessages([]);
      return;
    }
    const q = query(
      collection(db, 'schools', school.id, 'chat_messages'),
      where('conversationId', '==', activeConvId),
      limit(80)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ChatMessage, 'id'>) }))
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        setMessages(list);
        setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
      },
      (err) => {
        console.warn('Chat messages listener error:', err);
      }
    );
    return () => unsub();
  }, [school.id, activeConvId]);

  const activeConv = useMemo(
    () => conversations.find((c) => c.id === activeConvId) || null,
    [conversations, activeConvId]
  );

  const visibleConversations = useMemo(() => {
    const q = searchConv.trim().toLowerCase();
    return conversations.filter((c) => {
      if (q && !c.name.toLowerCase().includes(q) && !(c.lastMessageText || '').toLowerCase().includes(q)) {
        return false;
      }
      // Hide staff-only channels from student/guardian views
      if (isStudentMode && c.type === 'group' && (c.groupCategory === 'Professores' || c.groupCategory === 'Coordenação')) {
        return false;
      }
      return true;
    });
  }, [conversations, searchConv, isStudentMode]);

  const handleCreateConversation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (convForm.type === 'group' && isStudentMode && !settings.allowStudentGroups) {
      onToast('A escola restringiu a criação de grupos por alunos.', 'err');
      return;
    }
    if (convForm.type === 'direct' && convForm.targetKind === 'student' && isStudentMode && !settings.studentToStudentChat) {
      onToast('Chat entre alunos está desativado nas configurações da escola.', 'err');
      return;
    }
    if (convForm.type === 'direct' && convForm.targetKind === 'teacher' && isStudentMode && !settings.studentToTeacherChat) {
      onToast('Chat aluno–professor está desativado nas configurações da escola.', 'err');
      return;
    }

    let name = convForm.name.trim();
    const participantIds = [profile.uid];
    const participantLabels = [profile.displayName || 'Usuário'];

    if (convForm.type === 'direct') {
      if (convForm.targetKind === 'teacher') {
        const t = staff.find((s) => s.id === convForm.targetId);
        if (!t) return;
        // Strict privacy rule: never store or show teacher private phone/email in student chat label
        name = `${t.fullName} (${t.roleTitle})`;
        participantIds.push(t.id);
        participantLabels.push(t.fullName);
      } else {
        const st = students.find((s) => s.id === convForm.targetId);
        if (!st) return;
        name = `${st.fullName}${st.className ? ` · ${st.className}` : ''}`;
        participantIds.push(st.id);
        participantLabels.push(st.fullName);
      }
    } else if (!name) {
      name = `${convForm.groupCategory} — ${classes[0]?.name || 'Geral'}`;
    }

    try {
      const now = new Date().toISOString();
      const id = await createSchoolRecord(school.id, 'chat_conversations', {
        name,
        type: convForm.type,
        ...(convForm.type === 'group' ? { groupCategory: convForm.groupCategory } : {}),
        participantIds,
        participantLabels,
        lastMessageText: 'Conversa iniciada',
        lastMessageAt: now,
        muted: false,
        createdByUid: profile.uid,
      });
      setActiveConvId(id);
      setNewConvOpen(false);
      setConvForm({ type: 'group', name: '', groupCategory: 'Turma', targetId: '', targetKind: 'teacher' });
      onToast('Conversa criada no PEAR CHAT.');
    } catch {
      onToast('Não foi possível criar a conversa.', 'err');
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || (!draft.trim() && !attachUrl.trim())) return;
    if (chatBlockedByRule) {
      onToast('O envio de mensagens está fora do horário permitido ou desativado pela escola.', 'err');
      return;
    }

    const text = draft.trim() || 'Anexo enviado';
    const now = new Date().toISOString();
    const senderLabel =
      isStudentMode && currentStudentId
        ? students.find((s) => s.id === currentStudentId)?.fullName || profile.displayName
        : profile.displayName || 'Equipe Escolar';

    try {
      await addDoc(collection(db, 'schools', school.id, 'chat_messages'), {
        schoolId: school.id,
        conversationId: activeConv.id,
        senderUid: profile.uid,
        senderName: senderLabel,
        senderRole: mode === 'teacher' ? 'Professor(a)' : mode === 'student' ? 'Estudante' : mode === 'guardian' ? 'Responsável' : 'Equipe Escolar',
        text,
        ...(attachUrl.trim() ? { attachmentUrl: attachUrl.trim(), attachmentType: 'link' as const } : {}),
        ...(replyTo ? { replyToText: `${replyTo.senderName}: ${replyTo.text.slice(0, 80)}` } : {}),
        readBy: [profile.uid],
        reported: false,
        createdAt: now,
      });
      await updateSchoolRecord(school.id, 'chat_conversations', activeConv.id, {
        lastMessageText: text.slice(0, 100),
        lastMessageAt: now,
      });
      setDraft('');
      setAttachUrl('');
      setShowAttach(false);
      setShowEmoji(false);
      setReplyTo(null);
    } catch {
      onToast('Erro ao enviar mensagem.', 'err');
    }
  };

  const handleReportMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget) return;
    try {
      await createSchoolRecord(school.id, 'chat_reports', {
        conversationId: reportTarget.conversationId,
        messageId: reportTarget.id,
        messageText: reportTarget.text,
        reportedSenderName: reportTarget.senderName,
        reportedByUid: profile.uid,
        reportedByName: profile.displayName,
        reason: reportReason.trim() || 'Conteúdo inadequado',
        status: 'Pendente',
      });
      await updateSchoolRecord(school.id, 'chat_messages', reportTarget.id, {
        reported: true,
      });
      setReportTarget(null);
      setReportReason('');
      onToast('Mensagem denunciada e encaminhada à moderação da escola.');
    } catch {
      onToast('Erro ao registrar denúncia.', 'err');
    }
  };

  return (
    <div className="space-y-4">
      <SectionHeader
        title="PEAR CHAT — Comunicação Escolar em Tempo Real"
        subtitle={`Horário permitido aos estudantes: ${settings.chatStartHour} às ${settings.chatEndHour} · Dados pessoais de docentes protegidos`}
        actions={
          <button onClick={() => setNewConvOpen(true)} className={btnPrimary}>
            <Plus className="w-4 h-4" />
            Nova conversa / grupo
          </button>
        }
      />

      {!settings.chatEnabled ? (
        <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2">
          <Lock className="w-4 h-4 shrink-0" />
          O PEAR CHAT está temporariamente desativado pela administração da escola nas regras de moderação.
        </div>
      ) : null}

      {isStudentMode && settings.chatEnabled && !withinHours ? (
        <div className="p-4 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0 text-amber-600" />
          Envio de mensagens em pausa fora do horário escolar ({settings.chatStartHour} às {settings.chatEndHour}). Você ainda pode consultar o histórico.
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-12 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden bg-white dark:bg-slate-900 min-h-[540px]">
        {/* Sidebar: Conversations */}
        <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 flex flex-col">
          <div className="p-3 border-b border-slate-200 dark:border-slate-800">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                className={`${inputCls} pl-9`}
                placeholder="Buscar conversa ou grupo..."
                value={searchConv}
                onChange={(e) => setSearchConv(e.target.value)}
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 max-h-[470px]">
            {visibleConversations.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                Nenhuma conversa iniciada ainda. Clique em "Nova conversa / grupo".
              </div>
            ) : (
              visibleConversations.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setActiveConvId(c.id)}
                  className={`w-full text-left px-4 py-3.5 transition-colors flex items-start justify-between gap-2 ${
                    activeConvId === c.id
                      ? 'bg-blue-50 dark:bg-blue-950/30'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      {c.type === 'group' ? (
                        <Users className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                      ) : (
                        <MessageCircle className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      )}
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{c.name}</p>
                      {c.muted ? <BellOff className="w-3 h-3 text-slate-400 shrink-0" /> : null}
                    </div>
                    <p className="text-xs text-slate-500 truncate mt-0.5">
                      {c.groupCategory ? `${c.groupCategory} · ` : ''}
                      {c.lastMessageText || 'Sem mensagens'}
                    </p>
                  </div>
                  {c.lastMessageAt ? (
                    <span className="text-[10px] font-mono text-slate-400 shrink-0">
                      {new Date(c.lastMessageAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  ) : null}
                </button>
              ))
            )}
          </div>
        </div>

        {/* Main Chat Area */}
        <div className="lg:col-span-8 flex flex-col">
          {!activeConv ? (
            <div className="flex-1 flex items-center justify-center p-8">
              <EmptyState
                title="Selecione uma conversa"
                description="Escolha um canal à esquerda ou crie um grupo por turma, disciplina, projeto ou conversa direta."
                actionLabel="Nova conversa"
                onAction={() => setNewConvOpen(true)}
              />
            </div>
          ) : (
            <>
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{activeConv.name}</p>
                  <p className="text-[11px] text-slate-500">
                    {activeConv.type === 'group' ? `Grupo · ${activeConv.groupCategory || 'Escolar'}` : 'Conversa direta institucional (telefone e contato pessoal ocultos)'}
                  </p>
                </div>
                <button
                  onClick={async () => {
                    await updateSchoolRecord(school.id, 'chat_conversations', activeConv.id, { muted: !activeConv.muted });
                    onToast(activeConv.muted ? 'Notificações reativadas.' : 'Conversa silenciada.');
                  }}
                  className={btnSecondary}
                >
                  <BellOff className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{activeConv.muted ? 'Reativar' : 'Silenciar'}</span>
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-slate-50/60 dark:bg-slate-950/40 max-h-[380px]">
                {messages.length === 0 ? (
                  <p className="text-center text-xs text-slate-400 py-10">Nenhuma mensagem ainda. Envie a primeira mensagem abaixo.</p>
                ) : (
                  messages.map((m) => {
                    const isMine = m.senderUid === profile.uid;
                    return (
                      <div key={m.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                        <div
                          className={`max-w-[82%] rounded-2xl px-4 py-2.5 border text-sm ${
                            isMine
                              ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                              : 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border-slate-200 dark:border-slate-800'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3 mb-1">
                            <span className={`text-[11px] font-semibold ${isMine ? 'text-blue-200' : 'text-blue-700 dark:text-blue-400'}`}>
                              {m.senderName} · {m.senderRole}
                            </span>
                            <span className={`text-[10px] font-mono ${isMine ? 'text-white/60' : 'text-slate-400'}`}>
                              {new Date(m.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          {m.replyToText ? (
                            <p className={`text-[11px] italic mb-1.5 pl-2 border-l ${isMine ? 'border-white/40 text-white/80' : 'border-slate-300 text-slate-500'}`}>
                              {m.replyToText}
                            </p>
                          ) : null}
                          <p className="whitespace-pre-wrap break-words">{m.text}</p>
                          {m.attachmentUrl ? (
                            <a
                              href={m.attachmentUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`inline-block mt-1.5 text-xs underline break-all ${isMine ? 'text-blue-200' : 'text-blue-700 dark:text-blue-400'}`}
                            >
                              Abrir link / anexo
                            </a>
                          ) : null}
                          <div className="mt-1.5 flex items-center justify-end gap-3 text-[10px] opacity-80">
                            <button type="button" onClick={() => setReplyTo(m)} className="inline-flex items-center gap-1 hover:underline">
                              <Reply className="w-3 h-3" /> Responder
                            </button>
                            {!isMine ? (
                              <button type="button" onClick={() => setReportTarget(m)} className="inline-flex items-center gap-1 hover:underline text-amber-600 dark:text-amber-400">
                                <Flag className="w-3 h-3" /> {m.reported ? 'Reportada' : 'Denunciar'}
                              </button>
                            ) : (
                              <span>Lida</span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              <form onSubmit={handleSendMessage} className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                {replyTo ? (
                  <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs">
                    <span className="truncate">Respondendo a <strong>{replyTo.senderName}</strong>: {replyTo.text}</span>
                    <button type="button" onClick={() => setReplyTo(null)} className="text-slate-500 hover:text-slate-900">Cancelar</button>
                  </div>
                ) : null}
                {showAttach ? (
                  <input
                    className={inputCls}
                    placeholder="Cole o link do material, PDF ou atividade (https://...)"
                    value={attachUrl}
                    onChange={(e) => setAttachUrl(e.target.value)}
                  />
                ) : null}
                {showEmoji ? (
                  <div className="flex flex-wrap gap-1.5 px-1">
                    {QUICK_EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setDraft((d) => d + em)}
                        className="px-2 py-1 text-base rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                ) : null}
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setShowEmoji((v) => !v)} className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Emojis">
                    <Smile className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={() => setShowAttach((v) => !v)} className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Anexar link">
                    <Paperclip className="w-4 h-4" />
                  </button>
                  <input
                    className={`${inputCls} flex-1`}
                    placeholder={chatBlockedByRule ? 'Chat indisponível no momento...' : 'Escreva sua mensagem...'}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    disabled={chatBlockedByRule}
                  />
                  <button type="submit" disabled={chatBlockedByRule} className={btnPrimary}>
                    <Send className="w-4 h-4" />
                    <span className="hidden sm:inline">Enviar</span>
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>

      {/* Modal: New Conversation */}
      <Modal open={newConvOpen} onClose={() => setNewConvOpen(false)} title="Iniciar Conversa ou Grupo no PEAR CHAT">
        <form onSubmit={handleCreateConversation} className="space-y-4">
          <FieldLabel label="Tipo de canal">
            <select
              className={inputCls}
              value={convForm.type}
              onChange={(e) => setConvForm({ ...convForm, type: e.target.value as 'direct' | 'group' })}
            >
              <option value="group">Grupo Escolar</option>
              <option value="direct">Conversa Direta</option>
            </select>
          </FieldLabel>

          {convForm.type === 'group' ? (
            <>
              <FieldLabel label="Categoria do grupo">
                <select
                  className={inputCls}
                  value={convForm.groupCategory}
                  onChange={(e) => setConvForm({ ...convForm, groupCategory: e.target.value as NonNullable<ChatConversation['groupCategory']> })}
                >
                  <option>Turma</option>
                  <option>Disciplina</option>
                  <option>Projeto</option>
                  <option>Atividade</option>
                  {!isStudentMode ? <option>Professores</option> : null}
                  {!isStudentMode ? <option>Coordenação</option> : null}
                </select>
              </FieldLabel>
              <FieldLabel label="Nome do grupo" required>
                <input
                  className={inputCls}
                  placeholder="Ex.: Turma 9º Ano A — Matemática"
                  value={convForm.name}
                  onChange={(e) => setConvForm({ ...convForm, name: e.target.value })}
                  required
                />
              </FieldLabel>
            </>
          ) : (
            <>
              <FieldLabel label="Conversar com">
                <select
                  className={inputCls}
                  value={convForm.targetKind}
                  onChange={(e) => setConvForm({ ...convForm, targetKind: e.target.value as 'teacher' | 'student', targetId: '' })}
                >
                  <option value="teacher">Professor(a) / Coordenação</option>
                  <option value="student">Estudante</option>
                </select>
              </FieldLabel>
              <FieldLabel label={convForm.targetKind === 'teacher' ? 'Selecione o docente' : 'Selecione o estudante'} required>
                <select
                  className={inputCls}
                  value={convForm.targetId}
                  onChange={(e) => setConvForm({ ...convForm, targetId: e.target.value })}
                  required
                >
                  <option value="">Selecione...</option>
                  {convForm.targetKind === 'teacher'
                    ? staff.map((s) => (
                        <option key={s.id} value={s.id}>{s.fullName} — {s.roleTitle}</option>
                      ))
                    : students.map((s) => (
                        <option key={s.id} value={s.id}>{s.fullName} {s.className ? `(${s.className})` : ''}</option>
                      ))}
                </select>
              </FieldLabel>
            </>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setNewConvOpen(false)} className={btnSecondary}>Cancelar</button>
            <button type="submit" className={btnPrimary}>Criar canal</button>
          </div>
        </form>
      </Modal>

      {/* Modal: Report Message */}
      <Modal open={Boolean(reportTarget)} onClose={() => setReportTarget(null)} title="Denunciar Mensagem à Moderação">
        <form onSubmit={handleReportMessage} className="space-y-4">
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
            <p className="font-semibold">{reportTarget?.senderName}</p>
            <p className="mt-1 text-slate-600 dark:text-slate-300">{reportTarget?.text}</p>
          </div>
          <FieldLabel label="Motivo da denúncia" required>
            <textarea
              rows={3}
              className={inputCls}
              placeholder="Descreva o motivo (ex.: linguagem inadequada, desrespeito, spam)..."
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              required
            />
          </FieldLabel>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReportTarget(null)} className={btnSecondary}>Cancelar</button>
            <button type="submit" className={btnPrimary}>Enviar para moderação</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
