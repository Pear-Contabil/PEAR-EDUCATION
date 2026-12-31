import React, { useEffect, useState } from 'react';
import { Copy, Plus, ShieldCheck, Trash2, UserCheck, UserX } from 'lucide-react';
import {
  createPlatformAdmin,
  deletePlatformAdmin,
  listPlatformAdmins,
  logAudit,
  updatePlatformAdmin,
} from '../../lib/firestoreApi';
import { friendlyAuthError, provisionPlatformAdminLogin } from '../../lib/institutionalAuth';
import { PlatformAdminMember, SUPERADMIN_EMAIL, UserProfile, formatDateBR } from '../../types/pear';
import {
  FieldLabel,
  Modal,
  SectionHeader,
  StatusText,
  btnPrimary,
  btnSecondary,
  inputCls,
} from '../ui/PearUI';

const ALL_PERMISSIONS = [
  'Escolas',
  'Reuniões',
  'Documentos',
  'Financeiro',
  'Chamados',
  'Equipe Admin',
  'Auditoria',
  'Configurações',
];

const ROLE_OPTIONS: PlatformAdminMember['roleTitle'][] = [
  'Superadministrador',
  'Diretor Operacional',
  'Comercial',
  'Financeiro',
  'Suporte Técnico',
  'Implantação',
];

interface AdminTeamViewProps {
  profile: UserProfile;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
}

export const AdminTeamView: React.FC<AdminTeamViewProps> = ({ profile, onToast }) => {
  const [team, setTeam] = useState<PlatformAdminMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [createdInfo, setCreatedInfo] = useState<{ name: string; email: string; password?: string } | null>(null);

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    roleTitle: 'Comercial' as PlatformAdminMember['roleTitle'],
    initialPassword: '',
    permissions: ['Escolas', 'Reuniões', 'Documentos', 'Chamados'],
  });

  const loadTeam = async () => {
    setLoading(true);
    try {
      const list = await listPlatformAdmins();
      setTeam(list);
    } catch {
      onToast('Erro ao carregar equipe administrativa.', 'err');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTeam();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const togglePerm = (perm: string) => {
    setForm((prev) => ({
      ...prev,
      permissions: prev.permissions.includes(perm)
        ? prev.permissions.filter((p) => p !== perm)
        : [...prev.permissions, perm],
    }));
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim() || !form.email.trim()) {
      onToast('Informe nome e e-mail do administrador.', 'err');
      return;
    }
    setSaving(true);
    try {
      let authUid = '';
      let authMsg = '';
      if (form.initialPassword.trim()) {
        if (form.initialPassword.trim().length < 6) {
          onToast('A senha inicial deve ter pelo menos 6 caracteres.', 'err');
          setSaving(false);
          return;
        }
        try {
          const prov = await provisionPlatformAdminLogin({
            email: form.email.trim(),
            password: form.initialPassword.trim(),
            displayName: form.fullName.trim(),
          });
          authUid = prov.authUid;
        } catch (err) {
          authMsg = friendlyAuthError(err);
        }
      }

      await createPlatformAdmin({
        authUid: authUid || undefined,
        fullName: form.fullName.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        roleTitle: form.roleTitle,
        permissions: form.permissions,
        status: 'Ativo',
        isMaster: false,
        createdAt: new Date().toISOString(),
      });

      await logAudit({
        actorRole: 'superadmin',
        action: 'Adicionou membro à equipe administrativa central',
        entityType: 'platform_admins',
        entityId: form.email.trim().toLowerCase(),
        details: `${form.fullName} (${form.roleTitle})`,
      });

      setCreatedInfo({
        name: form.fullName.trim(),
        email: form.email.trim().toLowerCase(),
        password: authUid ? form.initialPassword.trim() : undefined,
      });
      setModalOpen(false);
      setForm({
        fullName: '',
        email: '',
        phone: '',
        roleTitle: 'Comercial',
        initialPassword: '',
        permissions: ['Escolas', 'Reuniões', 'Documentos', 'Chamados'],
      });
      if (authMsg) {
        onToast(`Membro adicionado à lista, mas o login não foi criado: ${authMsg}`, 'err');
      } else {
        onToast(
          authUid
            ? 'Administrador cadastrado com acesso criado e link de verificação enviado!'
            : 'Administrador cadastrado na equipe central.'
        );
      }
      loadTeam();
    } catch {
      onToast('Erro ao cadastrar administrador.', 'err');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (m: PlatformAdminMember) => {
    if (m.isMaster) return;
    const next = m.status === 'Ativo' ? 'Inativo' : 'Ativo';
    try {
      await updatePlatformAdmin(m, { status: next });
      await logAudit({
        actorRole: 'superadmin',
        action: `${next === 'Ativo' ? 'Reativou' : 'Desativou'} administrador central`,
        entityType: 'platform_admins',
        entityId: m.id,
        details: m.email,
      });
      onToast(`${m.fullName} marcado como ${next}.`);
      loadTeam();
    } catch {
      onToast('Erro ao atualizar status.', 'err');
    }
  };

  const handleDelete = async (m: PlatformAdminMember) => {
    if (m.isMaster) return;
    try {
      await deletePlatformAdmin(m);
      await logAudit({
        actorRole: 'superadmin',
        action: 'Removeu administrador da equipe central',
        entityType: 'platform_admins',
        entityId: m.id,
        details: m.email,
      });
      onToast('Administrador removido da equipe central.');
      loadTeam();
    } catch {
      onToast('Erro ao remover administrador.', 'err');
    }
  };

  return (
    <div>
      <SectionHeader
        title="Equipe de Administradores — PEAR. EDUCATION"
        subtitle="Gerencie sócios, diretores, equipe comercial, financeiro e suporte com acesso ao Painel Central."
        actions={
          <button onClick={() => setModalOpen(true)} className={btnPrimary}>
            <Plus className="w-4 h-4" />
            Adicionar administrador
          </button>
        }
      />

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-950 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="text-left px-5 py-3">Administrador</th>
                <th className="text-left px-4 py-3">Função</th>
                <th className="text-left px-4 py-3">Permissões</th>
                <th className="text-left px-4 py-3">Status</th>
                <th className="text-right px-5 py-3">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {/* Permanent Master Admin row */}
              <tr className="bg-blue-50/40 dark:bg-blue-950/20">
                <td className="px-5 py-3.5">
                  <p className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                    Administrador Principal (Master)
                  </p>
                  <p className="text-xs font-mono text-slate-500">{SUPERADMIN_EMAIL}</p>
                </td>
                <td className="px-4 py-3 text-xs font-semibold">Superadministrador Master</td>
                <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">Acesso total irrestrito</td>
                <td className="px-4 py-3"><StatusText status="Ativo" /></td>
                <td className="px-5 py-3 text-right text-[11px] text-slate-400">
                  {profile.email.toLowerCase() === SUPERADMIN_EMAIL.toLowerCase() ? 'Você · Protegido' : 'Protegido'}
                </td>
              </tr>

              {loading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-xs text-slate-500">
                    Carregando equipe...
                  </td>
                </tr>
              ) : team.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-xs text-slate-500">
                    Nenhum outro administrador adicionado ainda. Clique em &quot;Adicionar administrador&quot; para convidar sua equipe.
                  </td>
                </tr>
              ) : (
                team.map((m) => (
                  <tr key={m.id}>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900 dark:text-white">{m.fullName}</p>
                      <p className="text-xs font-mono text-slate-500">{m.email}</p>
                      {m.phone ? <p className="text-[11px] text-slate-400">{m.phone}</p> : null}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="font-medium">{m.roleTitle}</p>
                      <p className="text-[11px] text-slate-400">Desde {formatDateBR(m.createdAt)}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400 max-w-xs">
                      {m.permissions?.join(', ') || '—'}
                    </td>
                    <td className="px-4 py-3"><StatusText status={m.status} /></td>
                    <td className="px-5 py-3 text-right whitespace-nowrap space-x-3">
                      {!m.isMaster ? (
                        <>
                          <button
                            onClick={() => handleToggleStatus(m)}
                            className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
                          >
                            {m.status === 'Ativo' ? (
                              <><UserX className="w-3.5 h-3.5 inline mr-1" />Desativar</>
                            ) : (
                              <><UserCheck className="w-3.5 h-3.5 inline mr-1" />Reativar</>
                            )}
                          </button>
                          <button
                            onClick={() => handleDelete(m)}
                            className="text-xs text-red-600 hover:underline"
                            aria-label="Excluir administrador"
                          >
                            <Trash2 className="w-3.5 h-3.5 inline" />
                          </button>
                        </>
                      ) : null}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Add Admin */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Adicionar Administrador ao Painel Central"
        subtitle="Informe uma senha inicial para criar o login automaticamente (sem deslogar você) ou deixe em branco para registrar apenas na equipe."
      >
        <form onSubmit={handleAddAdmin} className="space-y-4">
          <FieldLabel label="Nome completo" required>
            <input
              className={inputCls}
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              required
            />
          </FieldLabel>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FieldLabel label="E-mail de acesso" required>
              <input
                type="email"
                className={inputCls}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="nome@pearbrasil.com.br"
                required
              />
            </FieldLabel>
            <FieldLabel label="WhatsApp / Telefone">
              <input
                className={inputCls}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="(86) 99999-9999"
              />
            </FieldLabel>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FieldLabel label="Cargo / Função">
              <select
                className={inputCls}
                value={form.roleTitle}
                onChange={(e) => setForm({ ...form, roleTitle: e.target.value as PlatformAdminMember['roleTitle'] })}
              >
                {ROLE_OPTIONS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </FieldLabel>
            <FieldLabel label="Senha inicial (opcional)">
              <input
                type="password"
                className={inputCls}
                value={form.initialPassword}
                onChange={(e) => setForm({ ...form, initialPassword: e.target.value })}
                placeholder="Mín. 6 caracteres"
              />
            </FieldLabel>
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">Áreas autorizadas</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              {ALL_PERMISSIONS.map((perm) => (
                <label
                  key={perm}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={form.permissions.includes(perm)}
                    onChange={() => togglePerm(perm)}
                  />
                  <span>{perm}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondary}>Cancelar</button>
            <button type="submit" disabled={saving} className={btnPrimary}>
              {saving ? 'Salvando...' : 'Adicionar à equipe'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Created Admin Access */}
      <Modal
        open={Boolean(createdInfo)}
        onClose={() => setCreatedInfo(null)}
        title="Administrador Adicionado"
        subtitle="A senha inicial não fica armazenada no banco de dados. Compartilhe com segurança."
      >
        {createdInfo ? (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2 text-sm">
              <p className="font-bold">{createdInfo.name}</p>
              <p className="text-xs font-mono text-blue-700 dark:text-blue-400">E-mail: {createdInfo.email}</p>
              {createdInfo.password ? (
                <p className="text-xs font-mono">Senha inicial: <strong>{createdInfo.password}</strong></p>
              ) : (
                <p className="text-xs text-slate-500">Registrado na equipe. Caso não tenha definido senha, o acesso será liberado ao vincular uma conta.</p>
              )}
              <p className="text-xs text-slate-500 pt-1">
                O novo administrador deve confirmar o e-mail recebido e entrar na aba <strong>E-mail e Senha</strong>.
              </p>
            </div>
            <div className="flex justify-end gap-2">
              {createdInfo.password ? (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(
                        `Acesso Painel Central PEAR. EDUCATION\nNome: ${createdInfo.name}\nE-mail: ${createdInfo.email}\nSenha inicial: ${createdInfo.password}`
                      );
                      onToast('Dados copiados.');
                    } catch {
                      onToast('Copie manualmente.', 'err');
                    }
                  }}
                  className={btnSecondary}
                >
                  <Copy className="w-4 h-4" />
                  Copiar dados
                </button>
              ) : null}
              <button type="button" onClick={() => setCreatedInfo(null)} className={btnPrimary}>Concluir</button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
};
