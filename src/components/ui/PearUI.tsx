import React from 'react';
import { X } from 'lucide-react';

export const StatusText: React.FC<{ status: string; className?: string }> = ({ status, className = '' }) => {
  const s = (status || '').toUpperCase();
  let color = 'text-slate-600 dark:text-slate-300';
  if (['ASSINATURA ATIVA', 'ATIVO', 'ATIVA', 'CONFIRMADO', 'PAGO', 'APROVADO', 'RESOLVIDO', 'MATRÍCULA CONCLUÍDA', 'DEVOLVIDO', 'CRÉDITO CONFIRMADO', 'NO LOCAL'].includes(s)) {
    color = 'text-emerald-700 dark:text-emerald-400';
  } else if (['TESTE ATIVO', 'EM ATENDIMENTO', 'EM ANÁLISE', 'EMPRESTADO', 'EM CURSO', 'VISITA AGENDADA', 'VISITA REALIZADA'].includes(s)) {
    color = 'text-blue-700 dark:text-blue-400';
  } else if (['TESTE PRÓXIMO DO FIM', 'AGUARDANDO PAGAMENTO', 'AGUARDANDO COMPROVANTE', 'PENDENTE', 'ABERTO', 'ATENÇÃO', 'RECUPERAÇÃO', 'AGUARDANDO ESCOLA', 'PRÉ-MATRÍCULA', 'RESERVADO'].includes(s)) {
    color = 'text-amber-700 dark:text-amber-400';
  } else if (['TESTE ENCERRADO', 'PAGAMENTO ATRASADO', 'VENCIDO', 'SUSPENSA', 'CANCELADA', 'CANCELADO', 'RECUSADO', 'ESTORNADO', 'PERDIDO', 'ATRASADO', 'DESLIGADO'].includes(s)) {
    color = 'text-red-700 dark:text-red-400';
  }
  return <span className={`font-medium text-xs whitespace-nowrap ${color} ${className}`}>{status}</span>;
};

export const KpiCell: React.FC<{
  label: string;
  value: string | number;
  detail?: string;
  accent?: boolean;
}> = ({ label, value, detail, accent = false }) => (
  <div className={`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between min-h-[112px] ${accent ? 'bg-[#0B1F3A] dark:bg-[#0F2748] text-white border-[#0B1F3A] dark:border-[#1E3A5F]' : ''}`}>
    <span className={`text-xs font-medium ${accent ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'}`}>
      {label}
    </span>
    <span className={`text-2xl font-bold tracking-tight tabular-nums mt-2 font-mono ${accent ? 'text-white' : 'text-slate-900 dark:text-slate-100'}`}>
      {value}
    </span>
    {detail ? (
      <span className={`text-xs mt-1.5 ${accent ? 'text-blue-200' : 'text-slate-500 dark:text-slate-400'}`}>
        {detail}
      </span>
    ) : null}
  </div>
);

export const SectionHeader: React.FC<{
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}> = ({ title, subtitle, actions }) => (
  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800 mb-6">
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">{title}</h1>
      {subtitle ? (
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">{subtitle}</p>
      ) : null}
    </div>
    {actions ? <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div> : null}
  </div>
);

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}> = ({ open, onClose, title, subtitle, children, maxWidth = 'max-w-2xl' }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4 overflow-y-auto no-print">
      <div className={`w-full ${maxWidth} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden my-8`}>
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">{title}</h3>
            {subtitle ? <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p> : null}
          </div>
          <button
            onClick={onClose}
            aria-label="Fechar"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 max-h-[78vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};

export const EmptyState: React.FC<{
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, description, actionLabel, onAction }) => (
  <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-10 text-center">
    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5 max-w-md mx-auto">{description}</p>
    {actionLabel && onAction ? (
      <button
        onClick={onAction}
        className="mt-5 px-4 py-2 text-sm font-medium bg-[#0B1F3A] text-white dark:bg-blue-600 rounded-lg hover:bg-[#13325C] dark:hover:bg-blue-500 transition-colors"
      >
        {actionLabel}
      </button>
    ) : null}
  </div>
);

export const FieldLabel: React.FC<{ label: string; required?: boolean; children: React.ReactNode }> = ({
  label,
  required,
  children,
}) => (
  <label className="block">
    <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
      {label} {required ? <span className="text-red-500">*</span> : null}
    </span>
    {children}
  </label>
);

export const inputCls =
  'w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 transition-colors';

export const btnPrimary =
  'inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-[#0B1F3A] text-white hover:bg-[#13325C] dark:bg-blue-600 dark:hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50';

export const btnSecondary =
  'inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50';

export const btnDanger =
  'inline-flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors whitespace-nowrap shrink-0';

export const btnWhatsApp =
  'inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0';
