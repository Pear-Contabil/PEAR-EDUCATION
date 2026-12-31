import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Building2,
  Check,
  ChevronDown,
  FileText,
  GraduationCap,
  MessageCircle,
  Moon,
  ShieldCheck,
  Sun,
  Wallet,
} from 'lucide-react';
import { PlatformSettings, buildWhatsAppHireUrl, formatBRL } from '../types/pear';
import { BrandMark } from './ui/BrandMark';

interface LandingPageProps {
  settings: PlatformSettings;
  darkMode: boolean;
  onToggleDark: () => void;
  onStartTrial: () => void;
  onLogin: () => void;
}

const FAQS = [
  {
    q: 'Existem planos diferentes ou cobrança por número de alunos?',
    a: 'Não. O PEAR EDUCATION possui um único plano completo por R$ 359,99 mensais para cada escola contratante, com todas as funcionalidades liberadas e sem cobrança adicional por aluno, professor, turma ou módulo.',
  },
  {
    q: 'Como funciona o teste gratuito de 7 dias?',
    a: 'Ao cadastrar sua instituição, todo o ambiente é liberado imediatamente por 7 dias sem exigir cartão de crédito. Ao final do prazo sem confirmação de pagamento, o acesso operacional é pausado, mas nenhum dado da escola é apagado.',
  },
  {
    q: 'O logotipo da PEAR BRASIL aparece nos documentos da minha escola?',
    a: 'Nunca. O gerador supremo de documentos utiliza exclusivamente o papel timbrado personalizado da sua instituição — logotipo, razão social, CNPJ, endereço, cores, assinaturas e carimbo.',
  },
  {
    q: 'Como funciona a contratação e ativação da assinatura?',
    a: 'A negociação e o envio do comprovante acontecem diretamente pelo WhatsApp oficial da PEAR BRASIL (+55 86 99550-6463). Após a conferência, a ativação é realizada manualmente pelo PEAR ADMIN.',
  },
  {
    q: 'Os dados de alunos e informações de saúde estão isolados entre escolas?',
    a: 'Sim. A arquitetura é multi-tenant com isolamento rigoroso por instituição, controle de acesso por perfil e restrição específica para dados sensíveis em conformidade com a LGPD.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  settings,
  darkMode,
  onToggleDark,
  onStartTrial,
  onLogin,
}) => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const hireUrl = buildWhatsAppHireUrl(undefined, 'hire', settings.whatsappNumber, settings.monthlyPrice);
  const supportUrl = buildWhatsAppHireUrl(undefined, 'support', settings.whatsappNumber, settings.monthlyPrice);

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Top Bar Contract: strictly 3 zones */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-950/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a href="#topo" className="shrink-0">
            <BrandMark />
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#modulos" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Módulos
            </a>
            <a href="#documentos" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Documentos
            </a>
            <a href="#preco" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Assinatura
            </a>
            <a href="#duvidas" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Dúvidas
            </a>
          </nav>

          <button
            onClick={onLogin}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#0B1F3A] dark:bg-blue-600 rounded-lg hover:bg-[#13325C] dark:hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0"
          >
            Entrar no Sistema
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <section id="topo" className="max-w-7xl mx-auto px-6 pt-12 pb-16 lg:pt-16 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium tracking-wide text-blue-700 dark:text-blue-400 mb-4">
              {settings.companyName} · Software de Gestão Educacional
            </p>
            <h1
              className="font-extrabold tracking-tight text-slate-950 dark:text-white leading-[1.08]"
              style={{ fontSize: 'clamp(2.2rem, 4vw, 3.6rem)', textWrap: 'balance' }}
            >
              Gestão escolar completa em uma única plataforma empresarial
            </h1>
            <p className="mt-5 text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              Da secretaria ao financeiro escolar, com gerador profissional de documentos em papel timbrado, histórico escolar plurianual, boletins automáticos, diário digital e portais isolados por instituição.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                onClick={onStartTrial}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#0B1F3A] dark:bg-blue-600 rounded-lg hover:bg-[#13325C] dark:hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0"
              >
                Começar teste grátis de {settings.trialDays} dias
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href={hireUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                <MessageCircle className="w-4 h-4 text-emerald-600" />
                Contratar agora
              </a>
              <button
                onClick={onToggleDark}
                aria-label="Alternar modo claro/escuro"
                className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span>{formatBRL(settings.monthlyPrice)}/mês</span>
              <span aria-hidden="true">·</span>
              <span>Plano único completo</span>
              <span aria-hidden="true">·</span>
              <span>Sem limite de alunos</span>
              <span aria-hidden="true">·</span>
              <span>Atendimento {settings.whatsappDisplay}</span>
            </div>
          </div>

          <div className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 min-h-[340px] lg:min-h-[440px] bg-gradient-to-br from-[#0B1F3A] to-slate-800">
            <img
              src="/src/assets/images/pear_hero_campus_1798668980605.jpg"
              alt="Campus escolar moderno representado para a plataforma PEAR EDUCATION"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover lg:h-full"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B1F3A]/85 via-[#0B1F3A]/20 to-transparent" />
            <div className="absolute bottom-6 left-6 right-6 text-white">
              <p className="text-xs font-medium text-blue-200 mb-1">Arquitetura Multi-Tenant Isolada</p>
              <p className="text-lg font-bold leading-snug">
                Identidade própria para cada instituição — secretaria, acadêmico, documentos timbrados e portais em um só lugar.
              </p>
            </div>
          </div>
        </div>

        {/* Full-width 4-column institutional strip */}
        <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800 bg-slate-50 dark:bg-slate-900">
          <div className="p-6">
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">33</p>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">Modelos de documentos oficiais em PDF timbrado</p>
          </div>
          <div className="p-6">
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">13</p>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">Perfis de acesso e permissões por setor escolar</p>
          </div>
          <div className="p-6">
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">7 dias</p>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">Período experimental gratuito sem cartão</p>
          </div>
          <div className="p-6">
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">{formatBRL(settings.monthlyPrice)}</p>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">Valor mensal único por escola, tudo incluído</p>
          </div>
        </div>
      </section>

      {/* Modules Bento Grid */}
      <section id="modulos" className="py-20 bg-slate-50 dark:bg-slate-900/50 border-y border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-6">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-semibold text-blue-700 dark:text-blue-400 mb-2">Estrutura Modular Integrada</p>
            <h2 className="text-3xl font-bold tracking-tight text-slate-950 dark:text-white" style={{ textWrap: 'balance' }}>
              Três ambientes independentes desenhados para operação real
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="md:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8">
              <div className="flex items-center gap-3 mb-4">
                <FileText className="w-5 h-5 text-blue-700 dark:text-blue-400" />
                <h3 className="text-xl font-bold text-slate-900 dark:text-white">01. Gerador Supremo de Documentos e Histórico</h3>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl">
                Cada escola gera automaticamente seu próprio papel timbrado com logotipo, razão social, CNPJ, cores, marca-d&apos;água, assinaturas e carimbo. Emita declarações, atas, certificados, recibos, histórico escolar plurianual BNCC e boletins em PDF vetorial com numeração sequencial e segunda via.
              </p>
              <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4 pt-6 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">14 Secretaria</p>
                  <p className="mt-1 text-slate-500">Declarações, atas, certificados e fichas</p>
                </div>
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">7 Pedagógico</p>
                  <p className="mt-1 text-slate-500">Boletim, parecer BNCC e conselho</p>
                </div>
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">5 Financeiro</p>
                  <p className="mt-1 text-slate-500">Recibos, quitação anual e acordos</p>
                </div>
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">7 Administrativo</p>
                  <p className="mt-1 text-slate-500">Ofícios, memorandos e circulares</p>
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8">
              <div className="flex items-center gap-3 mb-4">
                <Building2 className="w-5 h-5 text-blue-700 dark:text-blue-400" />
                <h3 className="text-xl font-bold text-slate-900 dark:text-white">02. PEAR ADMIN</h3>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Superpainel central da PEAR BRASIL com gestão de escolas, assinaturas, controle de testes gratuitos de 7 dias, confirmação manual de pagamentos, chamados de suporte e trilha de auditoria.
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8">
              <div className="flex items-center gap-3 mb-4">
                <GraduationCap className="w-5 h-5 text-blue-700 dark:text-blue-400" />
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">03. Secretaria e Acadêmico</h3>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Alunos, responsáveis múltiplos, matrículas numeradas, turmas, disciplinas BNCC, grade horária com alerta de conflito, diário de classe digital, notas e boletins.
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8">
              <div className="flex items-center gap-3 mb-4">
                <Wallet className="w-5 h-5 text-blue-700 dark:text-blue-400" />
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">04. Financeiro e Portais</h3>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Mensalidades independentes, bolsas, descontos, fluxo de caixa, recibos timbrados e portais individuais do aluno e dos responsáveis com acesso estritamente isolado.
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8">
              <div className="flex items-center gap-3 mb-4">
                <BookOpen className="w-5 h-5 text-blue-700 dark:text-blue-400" />
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">05. Operações Completas</h3>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                CRM de captação, biblioteca com empréstimos, cantina com PDV e carteira pré-paga, controle de portaria, comunicação segmentada, BI com exportação Excel e suporte integrado.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Document Highlight Band */}
      <section id="documentos" className="max-w-7xl mx-auto px-6 py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold text-blue-700 dark:text-blue-400 mb-2">Segurança, LGPD e Identidade Própria</p>
            <h2 className="text-3xl font-bold tracking-tight text-slate-950 dark:text-white" style={{ textWrap: 'balance' }}>
              Cada escola emite seus documentos com sua própria marca
            </h2>
            <p className="mt-4 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              O papel timbrado é montado automaticamente a partir do cadastro da escola e pode ser ajustado em tempo real antes de gerar o PDF. Os dados de saúde ficam em coleção separada com acesso restrito à secretaria e direção.
            </p>
            <ul className="mt-6 space-y-3 text-sm text-slate-700 dark:text-slate-300">
              <li className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5" />
                <span>Isolamento multi-tenant garantido no banco de dados por escola</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5" />
                <span>Histórico Escolar plurianual com matriz BNCC e escolas anteriores</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5" />
                <span>Boletim automático com média, frequência e critério configurável</span>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-7 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8">
            {/* Realistic mini A4 preview card */}
            <div className="bg-white text-slate-900 border border-slate-200 rounded-lg p-6 sm:p-8 max-w-xl mx-auto">
              <div className="flex items-start justify-between gap-4 border-b-2 border-[#0B1F3A] pb-4 mb-5">
                <div>
                  <p className="text-sm font-extrabold tracking-tight text-[#0B1F3A]">SUA INSTITUIÇÃO DE ENSINO</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">CNPJ · Endereço Institucional · Telefone · E-mail</p>
                </div>
                <div className="text-right text-[10px] font-mono text-slate-500 shrink-0">
                  <p className="font-semibold text-blue-700">DOC-2026-0042</p>
                  <p>Emissão automática</p>
                </div>
              </div>
              <p className="text-center text-xs font-bold tracking-wide text-[#0B1F3A] mb-4">
                DECLARAÇÃO DE MATRÍCULA / HISTÓRICO ESCOLAR
              </p>
              <div className="space-y-2 text-[11px] text-slate-600 leading-relaxed">
                <p>Preenchimento automático a partir do cadastro do estudante, turma, série, turno, responsável e frequência registrada no diário digital.</p>
                <div className="mt-4 pt-4 border-t border-slate-200 grid grid-cols-2 gap-6 text-center text-[10px] text-slate-500">
                  <div>
                    <div className="border-b border-slate-400 mb-1.5 h-6" />
                    <span>Direção Geral</span>
                  </div>
                  <div>
                    <div className="border-b border-slate-400 mb-1.5 h-6" />
                    <span>Secretaria Escolar</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Section — STRICT SINGLE PLAN */}
      <section id="preco" className="py-20 bg-[#0B1F3A] text-white">
        <div className="max-w-5xl mx-auto px-6">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs font-semibold text-blue-300 mb-2">Transparência Comercial</p>
            <h2 className="text-3xl font-bold tracking-tight" style={{ textWrap: 'balance' }}>
              Um único plano. Todas as funcionalidades incluídas.
            </h2>
            <p className="mt-3 text-sm text-slate-300">
              Sem versões Start, Professional ou Enterprise. Sem taxas ocultas por aluno, turma ou módulo.
            </p>
          </div>

          <div className="bg-white text-slate-900 rounded-2xl p-8 sm:p-10 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
            <div className="md:col-span-7">
              <p className="text-xs font-semibold text-blue-700 mb-1">Plano Único</p>
              <h3 className="text-2xl font-extrabold tracking-tight text-[#0B1F3A]">PEAR EDUCATION COMPLETO</h3>
              <p className="text-sm text-slate-600 mt-2">
                Contratação direta pelo WhatsApp oficial da PEAR BRASIL. Ativação após conferência manual do pagamento pelo PEAR ADMIN.
              </p>

              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm text-slate-700">
                {[
                  'Alunos, turmas e professores ilimitados',
                  'Gerador de 33 documentos timbrados',
                  'Histórico escolar e boletim automático',
                  'Diário digital e grade horária',
                  'Financeiro escolar independente',
                  'Portais do aluno e responsáveis',
                  'CRM, biblioteca, cantina e portaria',
                  'Relatórios PDF e Excel + LGPD',
                ].map((item) => (
                  <div key={item} className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="md:col-span-5 md:border-l md:border-slate-200 md:pl-8 flex flex-col">
              <p className="text-xs text-slate-500">Valor mensal único por escola</p>
              <p className="text-4xl font-extrabold font-mono tabular-nums text-[#0B1F3A] mt-1">
                {formatBRL(settings.monthlyPrice)}
                <span className="text-sm font-normal text-slate-500"> /mês</span>
              </p>
              <p className="text-xs text-emerald-700 font-medium mt-2">
                {settings.trialDays} dias de teste gratuito sem cartão
              </p>

              <div className="mt-6 space-y-2.5">
                <button
                  onClick={onStartTrial}
                  className="w-full py-3 px-4 text-sm font-semibold rounded-lg bg-[#0B1F3A] text-white hover:bg-[#13325C] transition-colors"
                >
                  Começar teste grátis
                </button>
                <a
                  href={hireUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 text-sm font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  Contratar agora
                </a>
                <a
                  href={supportUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-medium rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  Falar com a PEAR BRASIL
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="duvidas" className="max-w-4xl mx-auto px-6 py-20">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold tracking-tight text-slate-950 dark:text-white">Perguntas frequentes</h2>
        </div>
        <div className="divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
          {FAQS.map((faq, idx) => (
            <div key={faq.q} className="py-5">
              <button
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                className="w-full flex items-center justify-between gap-4 text-left"
              >
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{faq.q}</span>
                <ChevronDown
                  className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                    openFaq === idx ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {openFaq === idx ? (
                <p className="mt-3 text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-3xl">
                  {faq.a}
                </p>
              ) : null}
            </div>
          ))}
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 py-10 bg-slate-50 dark:bg-slate-950">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <BrandMark />
            <span>· {settings.companyName}</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <a href={supportUrl} target="_blank" rel="noopener noreferrer" className="hover:text-slate-900 dark:hover:text-white">
              WhatsApp: {settings.whatsappDisplay}
            </a>
            <span>·</span>
            <span>{settings.supportEmail}</span>
            <span>·</span>
            <span>© {new Date().getFullYear()} {settings.companyName}</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
