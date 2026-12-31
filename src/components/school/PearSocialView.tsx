import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  Heart,
  MessageSquare,
  Pin,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  createSchoolRecord,
  deleteSchoolRecord,
  updateSchoolRecord,
} from '../../lib/firestoreApi';
import { DEFAULT_PORTAL_SETTINGS, SocialPost } from '../../types/expansion';
import { School, SchoolClass, Subject, UserProfile } from '../../types/pear';
import { EmptyState, FieldLabel, Modal, SectionHeader, btnPrimary, btnSecondary, inputCls } from '../ui/PearUI';

interface PearSocialViewProps {
  school: School;
  profile: UserProfile;
  posts: SocialPost[];
  classes: SchoolClass[];
  subjects: Subject[];
  canPublish?: boolean;
  onRefresh: () => void;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
}

const CATEGORIES: SocialPost['category'][] = [
  'Comunicado',
  'Atividade',
  'Material',
  'Aviso',
  'Evento',
  'Projeto',
  'Avaliação',
  'Conquista',
];

export const PearSocialView: React.FC<PearSocialViewProps> = ({
  school,
  profile,
  posts,
  classes,
  subjects,
  canPublish = true,
  onRefresh,
  onToast,
}) => {
  const settings = { ...DEFAULT_PORTAL_SETTINGS, ...(school.portalSettings || {}) };
  const [catFilter, setCatFilter] = useState<'Todos' | 'Salvos' | SocialPost['category']>('Todos');
  const [openNew, setOpenNew] = useState(false);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});

  const [form, setForm] = useState({
    title: '',
    category: 'Comunicado' as SocialPost['category'],
    audience: 'Toda a escola' as SocialPost['audience'],
    targetDetail: '',
    subjectName: '',
    content: '',
    attachmentUrl: '',
    pinned: false,
    commentsEnabled: true,
    imageAuthorized: true,
  });

  const orderedPosts = useMemo(() => {
    return [...posts]
      .filter((p) => {
        if (catFilter === 'Todos') return true;
        if (catFilter === 'Salvos') return (p.savedBy || []).includes(profile.uid);
        return p.category === catFilter;
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      });
  }, [posts, catFilter, profile.uid]);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.content.trim()) return;
    if (form.attachmentUrl.trim() && settings.requireImageModeration && !form.imageAuthorized) {
      onToast('Confirme a autorização de uso de imagem conforme as regras da escola.', 'err');
      return;
    }
    try {
      await createSchoolRecord(school.id, 'social_posts', {
        ...form,
        authorUid: profile.uid,
        authorName: profile.displayName || 'Equipe Escolar',
        authorRole: profile.role === 'teacher' ? 'Professor(a)' : 'Coordenação / Gestão',
        likes: [],
        savedBy: [],
        comments: [],
        createdAt: new Date().toISOString(),
      });
      setOpenNew(false);
      setForm({
        title: '',
        category: 'Comunicado',
        audience: 'Toda a escola',
        targetDetail: '',
        subjectName: '',
        content: '',
        attachmentUrl: '',
        pinned: false,
        commentsEnabled: true,
        imageAuthorized: true,
      });
      onToast('Publicação enviada ao PEAR SOCIAL.');
      onRefresh();
    } catch {
      onToast('Erro ao publicar no feed escolar.', 'err');
    }
  };

  const handleToggleLike = async (post: SocialPost) => {
    const likes = post.likes || [];
    const next = likes.includes(profile.uid)
      ? likes.filter((id) => id !== profile.uid)
      : [...likes, profile.uid];
    await updateSchoolRecord(school.id, 'social_posts', post.id, { likes: next });
    onRefresh();
  };

  const handleToggleSave = async (post: SocialPost) => {
    const saved = post.savedBy || [];
    const next = saved.includes(profile.uid)
      ? saved.filter((id) => id !== profile.uid)
      : [...saved, profile.uid];
    await updateSchoolRecord(school.id, 'social_posts', post.id, { savedBy: next });
    onRefresh();
  };

  const handleAddComment = async (post: SocialPost) => {
    const text = (commentDrafts[post.id] || '').trim();
    if (!text) return;
    const next = [
      ...(post.comments || []),
      {
        id: `c-${Date.now()}`,
        authorName: profile.displayName || 'Usuário',
        text,
        createdAt: new Date().toISOString(),
      },
    ];
    await updateSchoolRecord(school.id, 'social_posts', post.id, { comments: next });
    setCommentDrafts((prev) => ({ ...prev, [post.id]: '' }));
    onToast('Comentário publicado.');
    onRefresh();
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="PEAR SOCIAL & Mural de Conquistas"
        subtitle="Feed institucional para comunicados, projetos, atividades, materiais e conquistas acadêmicas da comunidade escolar."
        actions={
          canPublish ? (
            <button onClick={() => setOpenNew(true)} className={btnPrimary}>
              <Plus className="w-4 h-4" />
              Nova publicação
            </button>
          ) : null
        }
      />

      {/* Filter Bar */}
      <div className="flex flex-wrap gap-1.5">
        {(['Todos', 'Salvos', ...CATEGORIES] as const).map((cat) => (
          <button
            key={cat}
            onClick={() => setCatFilter(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              catFilter === cat
                ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Feed */}
      {orderedPosts.length === 0 ? (
        <EmptyState
          title="Nenhuma publicação neste filtro"
          description="Professores e coordenadores podem publicar avisos, projetos e conquistas para a comunidade escolar."
          actionLabel={canPublish ? 'Criar primeira publicação' : undefined}
          onAction={canPublish ? () => setOpenNew(true) : undefined}
        />
      ) : (
        <div className="max-w-3xl space-y-5">
          {orderedPosts.map((post) => {
            const liked = (post.likes || []).includes(profile.uid);
            const saved = (post.savedBy || []).includes(profile.uid);
            const canComment = settings.allowSocialComments && post.commentsEnabled;
            return (
              <article
                key={post.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-blue-700 dark:text-blue-400">{post.category}</span>
                      <span>·</span>
                      <span>{post.audience}{post.targetDetail ? ` (${post.targetDetail})` : ''}</span>
                      {post.subjectName ? (
                        <>
                          <span>·</span>
                          <span>{post.subjectName}</span>
                        </>
                      ) : null}
                      {post.pinned ? (
                        <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-semibold">
                          <Pin className="w-3 h-3" /> Fixado
                        </span>
                      ) : null}
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-1">{post.title}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {post.authorName} · {post.authorRole} · {post.createdAt ? new Date(post.createdAt).toLocaleString('pt-BR') : ''}
                    </p>
                  </div>
                  {canPublish ? (
                    <button
                      onClick={async () => {
                        await deleteSchoolRecord(school.id, 'social_posts', post.id);
                        onToast('Publicação removida.');
                        onRefresh();
                      }}
                      className="text-slate-400 hover:text-red-600 p-1"
                      aria-label="Excluir publicação"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  ) : null}
                </div>

                <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                  {post.content}
                </p>

                {post.attachmentUrl ? (
                  <div className="space-y-1.5">
                    {/\.(jpg|jpeg|png|webp|gif)(\?|$)/i.test(post.attachmentUrl) ? (
                      <img
                        src={post.attachmentUrl}
                        alt={post.title}
                        referrerPolicy="no-referrer"
                        className="w-full max-h-96 object-cover rounded-xl border border-slate-200 dark:border-slate-800"
                      />
                    ) : (
                      <a
                        href={post.attachmentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline"
                      >
                        Abrir material / link anexado
                      </a>
                    )}
                    {post.imageAuthorized ? (
                      <p className="text-[11px] text-slate-400 flex items-center gap-1">
                        <ShieldCheck className="w-3 h-3 text-emerald-600" /> Uso de imagem verificado pela instituição
                      </p>
                    ) : null}
                  </div>
                ) : null}

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-5">
                    <button
                      onClick={() => handleToggleLike(post)}
                      className={`inline-flex items-center gap-1.5 font-medium ${liked ? 'text-red-600' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'}`}
                    >
                      <Heart className={`w-4 h-4 ${liked ? 'fill-current' : ''}`} />
                      {(post.likes || []).length}
                    </button>
                    <span className="inline-flex items-center gap-1.5 text-slate-500">
                      <MessageSquare className="w-4 h-4" />
                      {(post.comments || []).length}
                    </span>
                  </div>
                  <button
                    onClick={() => handleToggleSave(post)}
                    className={`inline-flex items-center gap-1.5 font-medium ${saved ? 'text-blue-700 dark:text-blue-400' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'}`}
                  >
                    <Bookmark className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
                    {saved ? 'Salvo' : 'Salvar'}
                  </button>
                </div>

                {/* Comments */}
                {canComment ? (
                  <div className="space-y-2 pt-2">
                    {(post.comments || []).map((c) => (
                      <div key={c.id} className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 text-xs">
                        <span className="font-semibold text-slate-900 dark:text-white">{c.authorName}</span>
                        <span className="text-slate-400 ml-2">{new Date(c.createdAt).toLocaleDateString('pt-BR')}</span>
                        <p className="text-slate-600 dark:text-slate-300 mt-0.5">{c.text}</p>
                      </div>
                    ))}
                    <div className="flex gap-2 pt-1">
                      <input
                        className={inputCls}
                        placeholder="Escreva um comentário..."
                        value={commentDrafts[post.id] || ''}
                        onChange={(e) => setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))}
                      />
                      <button type="button" onClick={() => handleAddComment(post)} className={btnSecondary}>
                        <Send className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-400">Comentários desativados para esta publicação.</p>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Modal: Publish */}
      <Modal open={openNew} onClose={() => setOpenNew(false)} title="Publicar no PEAR SOCIAL">
        <form onSubmit={handlePublish} className="space-y-4">
          <FieldLabel label="Título" required>
            <input className={inputCls} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </FieldLabel>
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Categoria">
              <select className={inputCls} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as SocialPost['category'] })}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </FieldLabel>
            <FieldLabel label="Público-alvo">
              <select className={inputCls} value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value as SocialPost['audience'] })}>
                <option>Toda a escola</option>
                <option>Série</option>
                <option>Turma</option>
                <option>Disciplina</option>
                <option>Professores</option>
                <option>Responsáveis</option>
                <option>Aluno</option>
              </select>
            </FieldLabel>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Turma / detalhe (opcional)">
              <input list="pear-classes-list" className={inputCls} value={form.targetDetail} onChange={(e) => setForm({ ...form, targetDetail: e.target.value })} placeholder="Ex.: 9º Ano A" />
              <datalist id="pear-classes-list">
                {classes.map((c) => <option key={c.id} value={c.name} />)}
              </datalist>
            </FieldLabel>
            <FieldLabel label="Disciplina (opcional)">
              <select className={inputCls} value={form.subjectName} onChange={(e) => setForm({ ...form, subjectName: e.target.value })}>
                <option value="">Geral</option>
                {subjects.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
              </select>
            </FieldLabel>
          </div>
          <FieldLabel label="Conteúdo" required>
            <textarea rows={4} className={inputCls} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} required />
          </FieldLabel>
          <FieldLabel label="URL de imagem ou link de apoio (opcional)">
            <input className={inputCls} placeholder="https://..." value={form.attachmentUrl} onChange={(e) => setForm({ ...form, attachmentUrl: e.target.value })} />
          </FieldLabel>
          <div className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.pinned} onChange={(e) => setForm({ ...form, pinned: e.target.checked })} /> Fixar no topo do feed</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.commentsEnabled} onChange={(e) => setForm({ ...form, commentsEnabled: e.target.checked })} /> Permitir comentários nesta publicação</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.imageAuthorized} onChange={(e) => setForm({ ...form, imageAuthorized: e.target.checked })} /> Confirmo autorização institucional / LGPD para exibição de mídia</label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpenNew(false)} className={btnSecondary}>Cancelar</button>
            <button type="submit" className={btnPrimary}>Publicar</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
