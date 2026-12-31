import React, { useState } from 'react';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  Mail,
  RefreshCw,
  School as SchoolIcon,
  ShieldCheck,
} from 'lucide-react';
import { PlatformSettings, School, UserProfile, formatBRL } from '../types/pear';
import { BrandMark } from './ui/BrandMark';
import { FieldLabel, btnPrimary, btnSecondary, inputCls } from './ui/PearUI';

export type AuthMode = 'login' | 'trial' | 'create-school' | 'verify-email';

interface AuthViewProps {
  settings: PlatformSettings;
  mode: AuthMode;
  currentUserEmail?: string | null;
  onGoogleSignIn: () => Promise<void>;
  onInstitutionalSignIn: (schoolCode: string, username: string, password: string) => Promise<void>;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onEmailSignUp: (displayName: string, email: string, password: string) => Promise<void>;
  onResetPassword: (email: string) => Promise<void>;
  onResendVerification: () => Promise<void>;
  onCheckVerification: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onCreateSchoolTrial: (data: Partial<School>) => Promise<void>;
  onBack: () => void;
  busy: boolean;
  error?: string | null;
  notice?: string | null;
  profile?: UserProfile | null;
}

type LoginTab = 'institutional' | 'email';
type EmailSubMode = 'signin' | 'signup' | 'reset';

export const AuthView: React.FC<AuthViewProps> = ({
  settings,
  mode,
  currentUserEmail,
  onGoogleSignIn,
  onInstitutionalSignIn,
  onEmailSignIn,
  onEmailSignUp,
  onResetPassword,
  onResendVerification,
  onCheckVerification,
  onSignOut,
  onCreateSchoolTrial,
  onBack,
  busy,
  error,
  notice,
}) => {
  // Default to email tab on trial registration, institutional tab on normal login
  const [loginTab, setLoginTab] = useState<LoginTab>(mode === 'trial' ? 'email' : 'institutional');
  const [emailMode, setEmailMode] = useState<EmailSubMode>(mode === 'trial' ? 'signup' : 'signin');

  // Institutional login (School code + username + password)
  const [schoolCode, setSchoolCode] = useState('');
  const [username, setUsername] = useState('');
  const [instPassword, setInstPassword] = useState('');
  const [showInstPwd, setShowInstPwd] = useState(false);

  // Email / password login & signup
  const [emailName, setEmailName] = useState('');
  const [email, setEmail] = useState('');
  const [emailPassword, setEmailPassword] = useState('');
  const [showEmailPwd, setShowEmailPwd] = useState(false);

  // School creation form (trial)
  const [name, setName] = useState('');
  const [cnpj, setCnpj] = useState('');
  const [directorName, setDirectorName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('PI');
  const [institutionType, setInstitutionType] = useState('Escola Particular');
  const [studentCount, setStudentCount] = useState('150');
  const [localError, setLocalError] = useState('');

  const handleSubmitSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setLocalError('Informe o nome da instituição.');
      return;
    }
    setLocalError('');
    await onCreateSchoolTrial({
      name: name.trim(),
      tradeName: name.trim(),
      cnpj: cnpj.trim(),
      directorName: directorName.trim(),
      adminName: directorName.trim(),
      phone: phone.trim(),
      whatsapp: phone.trim(),
      email: currentUserEmail || '',
      city: city.trim(),
      state: state.trim().toUpperCase(),
      institutionType,
      studentCountEstimate: Number(studentCount) || 0,
    });
  };

  const handleSubmitInstitutional = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolCode.trim() || !username.trim() || !instPassword) {
      setLocalError('Preencha o código da escola, usuário e senha.');
      return;
    }
    setLocalError('');
    await onInstitutionalSignIn(schoolCode.trim(), username.trim(), instPassword);
  };

  const handleSubmitEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    if (!email.trim()) {
      setLocalError('Informe seu e-mail.');
      return;
    }
    if (emailMode === 'reset') {
      await onResetPassword(email.trim());
      return;
    }
    if (emailPassword.length < 6) {
      setLocalError('A senha deve ter pelo menos 6 caracteres.');
      return;
    }
    if (emailMode === 'signup') {
      if (!emailName.trim()) {
        setLocalError('Informe seu nome completo.');
        return;
      }
      await onEmailSignUp(emailName.trim(), email.trim(), emailPassword);
    } else {
      await onEmailSignIn(email.trim(), emailPassword);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-slate-50 dark:bg-slate-950">
      {/* Visual Executive Side Panel */}
      <div className="hidden lg:flex lg:col-span-5 relative flex-col justify-between p-10 bg-[#0B1F3A] text-white overflow-hidden">
        <img
          src="/src/assets/images/pear_auth_panel_1798668981401.jpg"
          alt="Ambiente institucional PEAR EDUCATION"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B1F3A] via-[#0B1F3A]/75 to-[#0B1F3A]/60" />

        <div className="relative z-10">
          <BrandMark inverted />
        </div>

        <div className="relative z-10 space-y-5">
          <h2 className="text-3xl font-bold leading-tight">
            Administração escolar com padrão corporativo.
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Ambiente isolado por instituição, com gerador de documentos timbrados, histórico escolar, boletins automáticos, financeiro independente e portais integrados.
          </p>
          <div className="pt-4 border-t border-white/15 flex items-center gap-3 text-xs text-blue-200">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Acesso institucional, e-mail/senha ou Google · Isolamento multi-tenant</span>
          </div>
        </div>

        <div className="relative z-10 text-xs text-slate-400">
          {settings.companyName} · {formatBRL(settings.monthlyPrice)}/mês · Teste gratuito de {settings.trialDays} dias
        </div>
      </div>

      {/* Form Panel */}
      <div className="lg:col-span-7 flex flex-col justify-center p-6 sm:p-12">
        <div className="max-w-lg w-full mx-auto">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white mb-8 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Voltar à página inicial
          </button>

          <div className="lg:hidden mb-6">
            <BrandMark />
          </div>

          {error || localError ? (
            <div className="mb-5 p-3.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
              {error || localError}
            </div>
          ) : null}

          {notice ? (
            <div className="mb-5 p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-200">
              {notice}
            </div>
          ) : null}

          {mode === 'verify-email' ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 space-y-5">
              <div className="flex items-center gap-2.5 text-blue-700 dark:text-blue-400 text-xs font-semibold">
                <Mail className="w-4 h-4" />
                <span>Confirmação de e-mail obrigatória</span>
              </div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Verifique sua caixa de entrada</h1>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Enviamos um link de confirmação para{' '}
                <span className="font-semibold text-slate-900 dark:text-white">{currentUserEmail}</span>.
                Clique no link recebido para ativar sua conta e liberar o acesso ao sistema.
              </p>
              <div className="space-y-2.5 pt-2">
                <button
                  type="button"
                  onClick={onCheckVerification}
                  disabled={busy}
                  className={`${btnPrimary} w-full py-2.5`}
                >
                  <RefreshCw className="w-4 h-4" />
                  {busy ? 'Verificando...' : 'Já confirmei meu e-mail, continuar'}
                </button>
                <button
                  type="button"
                  onClick={onResendVerification}
                  disabled={busy}
                  className={`${btnSecondary} w-full py-2.5`}
                >
                  Reenviar link de confirmação
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="w-full py-2 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
                >
                  Sair e usar outra conta
                </button>
              </div>
            </div>
          ) : mode === 'create-school' && currentUserEmail ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-7">
              <div className="flex items-center gap-2.5 text-blue-700 dark:text-blue-400 text-xs font-semibold mb-2">
                <Building2 className="w-4 h-4" />
                <span>Início do Teste Gratuito ({settings.trialDays} dias)</span>
              </div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Cadastrar sua instituição</h1>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 mb-6">
                Conectado como <span className="font-medium text-slate-900 dark:text-slate-200">{currentUserEmail}</span>. Seu ambiente exclusivo será liberado agora.
              </p>

              <form onSubmit={handleSubmitSchool} className="space-y-4">
                <FieldLabel label="Nome da escola / instituição" required>
                  <input
                    className={inputCls}
                    placeholder="Ex.: Colégio Horizonte Educacional"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </FieldLabel>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FieldLabel label="CNPJ (opcional no teste)">
                    <input
                      className={inputCls}
                      placeholder="00.000.000/0001-00"
                      value={cnpj}
                      onChange={(e) => setCnpj(e.target.value)}
                    />
                  </FieldLabel>
                  <FieldLabel label="Tipo de instituição">
                    <select
                      className={inputCls}
                      value={institutionType}
                      onChange={(e) => setInstitutionType(e.target.value)}
                    >
                      <option>Escola Particular</option>
                      <option>Escola Filantrópica</option>
                      <option>Escola Pública</option>
                      <option>Educação Infantil</option>
                      <option>Centro Educacional</option>
                      <option>Curso Profissionalizante</option>
                      <option>Rede de Ensino</option>
                    </select>
                  </FieldLabel>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FieldLabel label="Nome do diretor(a) / responsável">
                    <input
                      className={inputCls}
                      placeholder="Nome completo"
                      value={directorName}
                      onChange={(e) => setDirectorName(e.target.value)}
                    />
                  </FieldLabel>
                  <FieldLabel label="WhatsApp / Telefone">
                    <input
                      className={inputCls}
                      placeholder="(00) 90000-0000"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </FieldLabel>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div className="col-span-2">
                    <FieldLabel label="Cidade">
                      <input className={inputCls} placeholder="Ex.: Teresina" value={city} onChange={(e) => setCity(e.target.value)} />
                    </FieldLabel>
                  </div>
                  <FieldLabel label="UF">
                    <input className={inputCls} maxLength={2} value={state} onChange={(e) => setState(e.target.value.toUpperCase())} />
                  </FieldLabel>
                </div>

                <FieldLabel label="Estimativa de alunos">
                  <input type="number" min={0} className={inputCls} value={studentCount} onChange={(e) => setStudentCount(e.target.value)} />
                </FieldLabel>

                <div className="pt-2 flex items-center gap-3">
                  <button type="submit" disabled={busy} className={`${btnPrimary} w-full py-2.5`}>
                    {busy ? 'Criando ambiente isolado...' : 'Liberar ambiente gratuito por 7 dias'}
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-7 sm:p-8">
              <p className="text-xs font-semibold text-blue-700 dark:text-blue-400 mb-2">
                {mode === 'trial' ? 'Novo cadastro institucional' : 'Acesso Seguro à Plataforma'}
              </p>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                {mode === 'trial' ? 'Inicie seu teste gratuito de 7 dias' : 'Entrar no PEAR EDUCATION'}
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                {mode === 'trial'
                  ? 'Crie sua conta com e-mail e senha ou entre com o Google para liberar o ambiente da sua escola.'
                  : 'Escolha entrar com o acesso escolar (alunos, professores e equipe), e-mail/senha ou conta Google.'}
              </p>

              {/* Login Method Tabs */}
              <div className="mt-5 grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => { setLoginTab('institutional'); setLocalError(''); }}
                  className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-colors ${
                    loginTab === 'institutional'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <SchoolIcon className="w-3.5 h-3.5" />
                  Acesso Escolar
                </button>
                <button
                  type="button"
                  onClick={() => { setLoginTab('email'); setLocalError(''); }}
                  className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-colors ${
                    loginTab === 'email'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Mail className="w-3.5 h-3.5" />
                  E-mail e Senha
                </button>
              </div>

              {loginTab === 'institutional' ? (
                <form onSubmit={handleSubmitInstitutional} className="mt-5 space-y-3.5">
                  <div className="p-3 rounded-lg bg-blue-50/70 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/60 text-xs text-blue-900 dark:text-blue-200">
                    Para <strong>alunos, professores, responsáveis e equipe</strong>. Use o código da escola, o usuário (ex.: <span className="font-mono font-semibold">caua02</span>) e a senha entregue pela secretaria.
                  </div>
                  <FieldLabel label="Código da escola" required>
                    <input
                      className={`${inputCls} font-mono uppercase`}
                      placeholder="Ex.: PEAR-2026-482"
                      value={schoolCode}
                      onChange={(e) => setSchoolCode(e.target.value.toUpperCase())}
                      autoComplete="organization"
                      required
                    />
                  </FieldLabel>
                  <FieldLabel label="Usuário" required>
                    <input
                      className={`${inputCls} font-mono lowercase`}
                      placeholder="Ex.: caua02"
                      value={username}
                      onChange={(e) => setUsername(e.target.value.trim().toLowerCase())}
                      autoComplete="username"
                      required
                    />
                  </FieldLabel>
                  <FieldLabel label="Senha" required>
                    <div className="relative">
                      <input
                        type={showInstPwd ? 'text' : 'password'}
                        className={`${inputCls} pr-10`}
                        placeholder="Digite sua senha"
                        value={instPassword}
                        onChange={(e) => setInstPassword(e.target.value)}
                        autoComplete="current-password"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowInstPwd((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                        aria-label="Mostrar ou ocultar senha"
                      >
                        {showInstPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </FieldLabel>
                  <button type="submit" disabled={busy} className={`${btnPrimary} w-full py-2.5 mt-1`}>
                    <KeyRound className="w-4 h-4" />
                    {busy ? 'Entrando...' : 'Entrar no meu portal'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleSubmitEmail} className="mt-5 space-y-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={() => { setEmailMode('signin'); setLocalError(''); }}
                        className={`font-semibold pb-0.5 border-b-2 transition-colors ${
                          emailMode === 'signin'
                            ? 'border-blue-700 text-blue-700 dark:text-blue-400'
                            : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                        }`}
                      >
                        Já tenho conta
                      </button>
                      <button
                        type="button"
                        onClick={() => { setEmailMode('signup'); setLocalError(''); }}
                        className={`font-semibold pb-0.5 border-b-2 transition-colors ${
                          emailMode === 'signup'
                            ? 'border-blue-700 text-blue-700 dark:text-blue-400'
                            : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                        }`}
                      >
                        Criar conta
                      </button>
                    </div>
                    {emailMode !== 'reset' ? (
                      <button
                        type="button"
                        onClick={() => { setEmailMode('reset'); setLocalError(''); }}
                        className="text-slate-500 hover:text-blue-700 dark:hover:text-blue-400"
                      >
                        Esqueci a senha
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => { setEmailMode('signin'); setLocalError(''); }}
                        className="text-blue-700 dark:text-blue-400 hover:underline"
                      >
                        Voltar ao login
                      </button>
                    )}
                  </div>

                  {emailMode === 'signup' ? (
                    <FieldLabel label="Nome completo" required>
                      <input
                        className={inputCls}
                        placeholder="Ex.: Maria Oliveira"
                        value={emailName}
                        onChange={(e) => setEmailName(e.target.value)}
                        autoComplete="name"
                        required
                      />
                    </FieldLabel>
                  ) : null}

                  <FieldLabel label="E-mail" required>
                    <input
                      type="email"
                      className={inputCls}
                      placeholder="voce@escola.com.br"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      autoComplete="email"
                      required
                    />
                  </FieldLabel>

                  {emailMode !== 'reset' ? (
                    <FieldLabel label="Senha" required>
                      <div className="relative">
                        <input
                          type={showEmailPwd ? 'text' : 'password'}
                          className={`${inputCls} pr-10`}
                          placeholder={emailMode === 'signup' ? 'Mínimo 6 caracteres' : 'Digite sua senha'}
                          value={emailPassword}
                          onChange={(e) => setEmailPassword(e.target.value)}
                          autoComplete={emailMode === 'signup' ? 'new-password' : 'current-password'}
                          minLength={6}
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowEmailPwd((v) => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                          aria-label="Mostrar ou ocultar senha"
                        >
                          {showEmailPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </FieldLabel>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Enviaremos um link de redefinição de senha para o e-mail informado.
                    </p>
                  )}

                  <button type="submit" disabled={busy} className={`${btnPrimary} w-full py-2.5 mt-1`}>
                    <Mail className="w-4 h-4" />
                    {busy
                      ? 'Processando...'
                      : emailMode === 'signup'
                      ? 'Criar conta com e-mail'
                      : emailMode === 'reset'
                      ? 'Enviar link de recuperação'
                      : 'Entrar com e-mail'}
                  </button>
                </form>
              )}

              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                <span className="text-[11px] uppercase tracking-wider text-slate-400 font-medium">ou</span>
                <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
              </div>

              <button
                type="button"
                onClick={onGoogleSignIn}
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-3 py-2.5 px-5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white font-semibold text-sm hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-60"
              >
                <LogIn className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                {busy ? 'Autenticando...' : 'Continuar com conta Google'}
              </button>

              <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Plano único {formatBRL(settings.monthlyPrice)}/mês · todas as funcionalidades</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Isolamento multi-tenant entre todas as instituições cadastradas</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Contratação direta via WhatsApp {settings.whatsappDisplay}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
