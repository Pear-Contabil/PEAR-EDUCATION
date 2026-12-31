import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpenCheck,
  CheckCircle2,
  ClipboardList,
  Download,
  FileSpreadsheet,
  FileText,
  Filter,
  MessageCircle,
  Plus,
  ShoppingCart,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { exportToExcel } from '../../lib/excelExport';
import {
  createPlatformPayment,
  createSchoolRecord,
  createSupportTicket,
  deleteSchoolRecord,
  updateSchool,
  updateSchoolRecord,
} from '../../lib/firestoreApi';
import { downloadDocumentPDF } from '../../lib/pdfGenerator';
import { SchoolLogoInput } from '../ui/SchoolLogoInput';
import {
  computeGeneralReportSummary,
  exportGeneralReportExcel,
  exportGeneralReportPDF,
} from '../../lib/generalReportExport';
import {
  RiskLevel,
  buildInvoiceReminderMessage,
  buildWhatsAppInvoiceReminderUrl,
  computeRiskAlerts,
  resolveInvoicePhone,
} from '../../lib/academicAnalytics';
import { exportClassDiaryPDF, exportCouncilMinutesPDF } from '../../lib/pedagogicalPdf';
import {
  Announcement,
  AttendanceRecord,
  CanteenProduct,
  CanteenSale,
  CrmLead,
  GradeEntry,
  Guardian,
  LibraryBook,
  LibraryLoan,
  PlatformSettings,
  School,
  SchoolClass,
  SchoolInvoice,
  Student,
  StudentWallet,
  Subject,
  SupportTicket,
  UserProfile,
  VisitorRecord,
  buildWhatsAppHireUrl,
  formatBRL,
  formatDateBR,
  getTrialDaysLeft,
} from '../../types/pear';
import {
  EmptyState,
  FieldLabel,
  KpiCell,
  Modal,
  SectionHeader,
  StatusText,
  btnPrimary,
  btnSecondary,
  btnWhatsApp,
  inputCls,
} from '../ui/PearUI';

// ================= FINANCEIRO ESCOLAR =================
export const SchoolFinanceView: React.FC<{
  school: School;
  students: Student[];
  guardians?: Guardian[];
  invoices: SchoolInvoice[];
  onRefresh: () => void;
  onToast: (m: string, t?: 'ok' | 'err') => void;
}> = ({ school, students, guardians = [], invoices, onRefresh, onToast }) => {
  const [open, setOpen] = useState(false);
  const [waModalInv, setWaModalInv] = useState<SchoolInvoice | null>(null);
  const [waPhoneInput, setWaPhoneInput] = useState('');
  const [form, setForm] = useState({
    type: 'Receita' as SchoolInvoice['type'],
    category: 'Mensalidade' as SchoolInvoice['category'],
    description: 'Mensalidade Escolar',
    studentId: '',
    guardianName: '',
    referenceMonth: new Date().toISOString().slice(0, 7),
    amount: '550',
    discountAmount: '0',
    dueDate: new Date().toISOString().slice(0, 10),
    status: 'Pendente' as SchoolInvoice['status'],
  });

  const totals = useMemo(() => {
    const revPaid = invoices.filter((i) => i.type === 'Receita' && i.status === 'Pago').reduce((a, b) => a + b.netAmount, 0);
    const revPending = invoices.filter((i) => i.type === 'Receita' && ['Pendente', 'Vencido'].includes(i.status)).reduce((a, b) => a + b.netAmount, 0);
    const expenses = invoices.filter((i) => i.type === 'Despesa' && i.status !== 'Cancelado').reduce((a, b) => a + b.netAmount, 0);
    return { revPaid, revPending, expenses, balance: revPaid - expenses };
  }, [invoices]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const st = students.find((s) => s.id === form.studentId);
    const netAmount = Math.max(0, (Number(form.amount) || 0) - (Number(form.discountAmount) || 0));
    await createSchoolRecord(school.id, 'invoices', {
      ...form,
      studentName: st?.fullName || '',
      guardianName: form.guardianName || st?.guardianSummary || '',
      amount: Number(form.amount) || 0,
      discountAmount: Number(form.discountAmount) || 0,
      netAmount,
      ...(form.status === 'Pago' ? { paidAt: new Date().toISOString() } : {}),
    });
    setOpen(false);
    onToast('Lançamento financeiro escolar registrado.');
    onRefresh();
  };

  return (
    <div>
      <SectionHeader
        title="Financeiro Escolar"
        subtitle="Gestão financeira independente da escola (mensalidades, bolsas, contas a pagar/receber e recibos timbrados). Não é a assinatura da PEAR BRASIL."
        actions={
          <div className="flex gap-2">
            <button onClick={() => exportToExcel(`Financeiro_${school.name}`, 'Financeiro', invoices.map((i) => ({ Tipo: i.type, Categoria: i.category, Descrição: i.description, Aluno: i.studentName || '', Competência: i.referenceMonth, Valor: i.netAmount, Vencimento: i.dueDate, Status: i.status })))} className={btnSecondary}>
              <Download className="w-4 h-4" />Excel
            </button>
            <button onClick={() => setOpen(true)} className={btnPrimary}>
              <Plus className="w-4 h-4" />Novo lançamento
            </button>
          </div>
        }
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <KpiCell accent label="Receitas Recebidas" value={formatBRL(totals.revPaid)} />
        <KpiCell label="A Receber / Vencido" value={formatBRL(totals.revPending)} />
        <KpiCell label="Despesas" value={formatBRL(totals.expenses)} />
        <KpiCell label="Saldo de Caixa" value={formatBRL(totals.balance)} />
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-950 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="text-left px-5 py-3">Descrição</th>
                <th className="text-left px-4 py-3">Estudante / Resp.</th>
                <th className="text-left px-4 py-3">Vencimento</th>
                <th className="text-right px-4 py-3">Valor Líq.</th>
                <th className="text-left px-4 py-3">Status</th>
                <th className="text-right px-5 py-3">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {invoices.map((inv) => (
                <tr key={inv.id}>
                  <td className="px-5 py-3">
                    <p className="font-semibold">{inv.description}</p>
                    <p className="text-xs text-slate-500">{inv.type} · {inv.category} · {inv.referenceMonth}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">{inv.studentName || inv.guardianName || '—'}</td>
                  <td className="px-4 py-3 font-mono text-xs">{formatDateBR(inv.dueDate)}</td>
                  <td className={`px-4 py-3 font-mono text-xs text-right font-bold ${inv.type === 'Despesa' ? 'text-red-600' : 'text-emerald-700 dark:text-emerald-400'}`}>
                    {inv.type === 'Despesa' ? '-' : ''}{formatBRL(inv.netAmount)}
                  </td>
                  <td className="px-4 py-3"><StatusText status={inv.status} /></td>
                  <td className="px-5 py-3 text-right whitespace-nowrap space-x-2">
                    {inv.type === 'Receita' && (inv.status === 'Pendente' || inv.status === 'Vencido') ? (() => {
                      const autoPhone = resolveInvoicePhone(inv, students, guardians);
                      return autoPhone ? (
                        <a
                          href={buildWhatsAppInvoiceReminderUrl(school, inv, autoPhone)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-900"
                          title="Enviar lembrete amigável no WhatsApp"
                        >
                          <MessageCircle className="w-3 h-3" />
                          WhatsApp
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setWaModalInv(inv);
                            setWaPhoneInput('');
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-900"
                          title="Informar número e enviar lembrete no WhatsApp"
                        >
                          <MessageCircle className="w-3 h-3" />
                          WhatsApp
                        </button>
                      );
                    })() : null}
                    {inv.status !== 'Pago' ? (
                      <button onClick={async () => { await updateSchoolRecord(school.id, 'invoices', inv.id, { status: 'Pago', paidAt: new Date().toISOString() }); onToast('Baixa registrada.'); onRefresh(); }} className="text-xs font-semibold text-emerald-700 hover:underline">
                        Marcar Pago
                      </button>
                    ) : (
                      <button
                        onClick={() =>
                          downloadDocumentPDF(school, {
                            id: inv.id,
                            schoolId: school.id,
                            docNumber: `REC-${inv.referenceMonth.replace('-', '')}`,
                            templateId: 'recibo_pagamento',
                            templateTitle: 'Recibo de Pagamento',
                            category: 'Financeiro',
                            studentName: inv.studentName,
                            recipientName: inv.guardianName,
                            bodyText: `RECIBO DE PAGAMENTO\n\nRecebemos de ${inv.guardianName || 'Responsável Financeiro'}, referente ao(à) estudante ${inv.studentName || '—'}, a importância de ${formatBRL(inv.netAmount)}, correspondente a ${inv.description} (Competência ${inv.referenceMonth}).\n\nQuitado em ${formatDateBR(inv.paidAt)}.`,
                            issueDate: new Date().toISOString().split('T')[0],
                            copyNumber: 1,
                          })
                        }
                        className="text-xs font-semibold text-blue-700 hover:underline"
                      >
                        Recibo PDF
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {invoices.length === 0 ? <tr><td colSpan={6} className="px-5 py-8 text-center text-xs text-slate-500">Nenhum lançamento financeiro registrado.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Novo Lançamento Financeiro Escolar">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Tipo"><select className={inputCls} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as SchoolInvoice['type'] })}><option>Receita</option><option>Despesa</option></select></FieldLabel>
            <FieldLabel label="Categoria"><select className={inputCls} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as SchoolInvoice['category'] })}><option>Mensalidade</option><option>Matrícula</option><option>Taxa</option><option>Material</option><option>Folha</option><option>Estrutura</option><option>Fornecedor</option><option>Outros</option></select></FieldLabel>
          </div>
          <FieldLabel label="Descrição" required><input className={inputCls} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required /></FieldLabel>
          {form.type === 'Receita' ? (
            <FieldLabel label="Estudante">
              <select className={inputCls} value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })}>
                <option value="">Sem vínculo</option>
                {students.map((s) => <option key={s.id} value={s.id}>{s.fullName}</option>)}
              </select>
            </FieldLabel>
          ) : null}
          <div className="grid grid-cols-3 gap-3">
            <FieldLabel label="Valor (R$)"><input type="number" step="0.01" className={inputCls} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></FieldLabel>
            <FieldLabel label="Desconto/Bolsa"><input type="number" step="0.01" className={inputCls} value={form.discountAmount} onChange={(e) => setForm({ ...form, discountAmount: e.target.value })} /></FieldLabel>
            <FieldLabel label="Vencimento"><input type="date" className={inputCls} value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} /></FieldLabel>
          </div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setOpen(false)} className={btnSecondary}>Cancelar</button><button type="submit" className={btnPrimary}>Salvar</button></div>
        </form>
      </Modal>

      <Modal
        open={Boolean(waModalInv)}
        onClose={() => setWaModalInv(null)}
        title="Enviar Lembrete de Mensalidade no WhatsApp"
      >
        {waModalInv ? (
          <div className="space-y-4">
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Não encontramos WhatsApp cadastrado para <strong>{waModalInv.studentName || waModalInv.guardianName || 'este lançamento'}</strong>. Informe o número com DDD abaixo ou copie a mensagem pronta.
            </p>
            <FieldLabel label="WhatsApp do Responsável (com DDD)">
              <input
                className={inputCls}
                placeholder="Ex.: (86) 99999-8888"
                value={waPhoneInput}
                onChange={(e) => setWaPhoneInput(e.target.value)}
              />
            </FieldLabel>
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs whitespace-pre-wrap text-slate-700 dark:text-slate-300">
              {buildInvoiceReminderMessage(school, waModalInv)}
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(buildInvoiceReminderMessage(school, waModalInv));
                    onToast('Mensagem copiada!');
                  } catch {
                    onToast('Não foi possível copiar automaticamente.', 'err');
                  }
                }}
                className={btnSecondary}
              >
                Copiar mensagem
              </button>
              <a
                href={buildWhatsAppInvoiceReminderUrl(school, waModalInv, waPhoneInput)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => {
                  if (waPhoneInput.replace(/\D/g, '').length < 10) {
                    e.preventDefault();
                    onToast('Informe um número de WhatsApp válido com DDD.', 'err');
                  }
                }}
                className={btnWhatsApp}
              >
                <MessageCircle className="w-4 h-4" />
                Abrir WhatsApp
              </a>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
};

// ================= COMUNICAÇÃO =================
export const CommunicationView: React.FC<{ school: School; announcements: Announcement[]; authorName: string; onRefresh: () => void; onToast: (m: string) => void }> = ({ school, announcements, authorName, onRefresh, onToast }) => {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: '', message: '', audience: 'Toda a escola' as Announcement['audience'], priority: 'Normal' as Announcement['priority'] });
  return (
    <div>
      <SectionHeader title="Comunicação Escolar" subtitle="Avisos e comunicados segmentados por público." actions={<button onClick={() => setOpen(true)} className={btnPrimary}><Plus className="w-4 h-4" />Novo comunicado</button>} />
      <div className="space-y-3">
        {announcements.map((a) => (
          <div key={a.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-slate-500">{a.audience} · {a.priority} · {formatDateBR(a.createdAt)}</p>
                <h3 className="font-bold text-slate-900 dark:text-white mt-0.5">{a.title}</h3>
              </div>
              <button onClick={async () => { await deleteSchoolRecord(school.id, 'announcements', a.id); onRefresh(); }} className="text-xs text-red-600">Excluir</button>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-2">{a.message}</p>
          </div>
        ))}
        {announcements.length === 0 ? <EmptyState title="Sem comunicados publicados" description="Envie avisos para toda a escola, professores, turmas ou responsáveis." actionLabel="Publicar primeiro aviso" onAction={() => setOpen(true)} /> : null}
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="Publicar Comunicado">
        <form onSubmit={async (e) => { e.preventDefault(); await createSchoolRecord(school.id, 'announcements', { ...form, authorName }); setOpen(false); onToast('Comunicado publicado.'); onRefresh(); }} className="space-y-4">
          <FieldLabel label="Título" required><input className={inputCls} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></FieldLabel>
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Público-alvo"><select className={inputCls} value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value as Announcement['audience'] })}><option>Toda a escola</option><option>Turma específica</option><option>Professores</option><option>Responsáveis</option><option>Funcionários</option><option>Aluno</option></select></FieldLabel>
            <FieldLabel label="Prioridade"><select className={inputCls} value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as Announcement['priority'] })}><option>Normal</option><option>Importante</option><option>Urgente</option></select></FieldLabel>
          </div>
          <FieldLabel label="Mensagem" required><textarea rows={4} className={inputCls} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} required /></FieldLabel>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setOpen(false)} className={btnSecondary}>Cancelar</button><button type="submit" className={btnPrimary}>Publicar</button></div>
        </form>
      </Modal>
    </div>
  );
};

// ================= CRM & CAPTAÇÃO =================
const CRM_STAGES: CrmLead['stage'][] = ['Novo interessado', 'Primeiro contato', 'Visita agendada', 'Visita realizada', 'Matrícula em negociação', 'Matrícula concluída', 'Perdido'];

export const CrmView: React.FC<{ school: School; leads: CrmLead[]; onRefresh: () => void; onToast: (m: string) => void }> = ({ school, leads, onRefresh, onToast }) => {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ studentName: '', guardianName: '', phone: '', email: '', desiredStage: 'Ensino Fundamental', source: 'Instagram', stage: 'Novo interessado' as CrmLead['stage'], notes: '' });
  const converted = leads.filter((l) => l.stage === 'Matrícula concluída').length;
  const rate = leads.length > 0 ? Math.round((converted / leads.length) * 100) : 0;

  return (
    <div>
      <SectionHeader title="CRM e Captação de Alunos" subtitle={`Funil comercial de 7 etapas · Conversão atual: ${rate}% (${converted}/${leads.length})`} actions={<button onClick={() => setOpen(true)} className={btnPrimary}><Plus className="w-4 h-4" />Novo interessado</button>} />
      <div className="overflow-x-auto pb-4">
        <div className="grid grid-flow-col auto-cols-[240px] gap-3">
          {CRM_STAGES.map((stage) => {
            const items = leads.filter((l) => l.stage === stage);
            return (
              <div key={stage} className="bg-slate-100/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-xl p-3 space-y-2.5 min-h-[260px]">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
                  <span>{stage}</span>
                  <span className="font-mono text-slate-500">{items.length}</span>
                </div>
                {items.map((l) => (
                  <div key={l.id} className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3 space-y-1.5">
                    <p className="text-xs font-bold">{l.studentName}</p>
                    <p className="text-[11px] text-slate-500">{l.guardianName} · {l.phone}</p>
                    <select className="w-full text-[11px] mt-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-transparent" value={l.stage} onChange={async (e) => { await updateSchoolRecord(school.id, 'leads', l.id, { stage: e.target.value }); onRefresh(); }}>
                      {CRM_STAGES.map((st) => <option key={st} value={st}>{st}</option>)}
                    </select>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Novo Interessado (CRM)">
        <form onSubmit={async (e) => { e.preventDefault(); await createSchoolRecord(school.id, 'leads', form); setOpen(false); onToast('Lead adicionado ao funil.'); onRefresh(); }} className="space-y-4">
          <FieldLabel label="Nome do interessado / aluno" required><input className={inputCls} value={form.studentName} onChange={(e) => setForm({ ...form, studentName: e.target.value })} required /></FieldLabel>
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Responsável" required><input className={inputCls} value={form.guardianName} onChange={(e) => setForm({ ...form, guardianName: e.target.value })} required /></FieldLabel>
            <FieldLabel label="WhatsApp / Telefone" required><input className={inputCls} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required /></FieldLabel>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Etapa pretendida"><input className={inputCls} value={form.desiredStage} onChange={(e) => setForm({ ...form, desiredStage: e.target.value })} /></FieldLabel>
            <FieldLabel label="Origem"><input className={inputCls} value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} /></FieldLabel>
          </div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setOpen(false)} className={btnSecondary}>Cancelar</button><button type="submit" className={btnPrimary}>Salvar</button></div>
        </form>
      </Modal>
    </div>
  );
};

// ================= BIBLIOTECA =================
export const LibraryView: React.FC<{ school: School; books: LibraryBook[]; loans: LibraryLoan[]; onRefresh: () => void; onToast: (m: string) => void }> = ({ school, books, loans, onRefresh, onToast }) => {
  const [modal, setModal] = useState<null | 'book' | 'loan'>(null);
  const [bForm, setBForm] = useState({ title: '', author: '', isbn: '', category: 'Literatura', totalCopies: 3, shelfLocation: 'A1' });
  const [lForm, setLForm] = useState({ bookId: books[0]?.id || '', borrowerName: '', borrowerType: 'Aluno' as LibraryLoan['borrowerType'], dueDate: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0] });
  return (
    <div>
      <SectionHeader title="Biblioteca Escolar" subtitle="Acervo ISBN, disponibilidade, empréstimos e devoluções." actions={<div className="flex gap-2"><button onClick={() => setModal('loan')} className={btnSecondary}>Novo empréstimo</button><button onClick={() => setModal('book')} className={btnPrimary}><Plus className="w-4 h-4" />Cadastrar livro</button></div>} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 font-bold text-sm">Acervo ({books.length})</div>
          <table className="w-full text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500"><tr><th className="text-left px-4 py-2">Título</th><th className="text-left px-3 py-2">Autor</th><th className="text-right px-4 py-2">Disp.</th></tr></thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {books.map((b) => <tr key={b.id}><td className="px-4 py-2.5 font-semibold">{b.title}</td><td className="px-3 py-2.5 text-slate-500">{b.author}</td><td className="px-4 py-2.5 text-right font-mono">{b.availableCopies}/{b.totalCopies}</td></tr>)}
              {books.length === 0 ? <tr><td colSpan={3} className="p-6 text-center text-slate-500">Nenhum livro cadastrado.</td></tr> : null}
            </tbody>
          </table>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 font-bold text-sm">Empréstimos ({loans.length})</div>
          <table className="w-full text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500"><tr><th className="text-left px-4 py-2">Livro / Leitor</th><th className="text-left px-3 py-2">Status</th><th className="text-right px-4 py-2">Ação</th></tr></thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loans.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-2.5"><p className="font-semibold">{l.bookTitle}</p><p className="text-slate-500">{l.borrowerName} · Devolução {formatDateBR(l.dueDate)}</p></td>
                  <td className="px-3 py-2.5"><StatusText status={l.status} /></td>
                  <td className="px-4 py-2.5 text-right">
                    {l.status !== 'Devolvido' ? <button onClick={async () => { await updateSchoolRecord(school.id, 'library_loans', l.id, { status: 'Devolvido', returnDate: new Date().toISOString().split('T')[0] }); onToast('Devolução registrada.'); onRefresh(); }} className="text-emerald-700 font-semibold hover:underline">Devolver</button> : '—'}
                  </td>
                </tr>
              ))}
              {loans.length === 0 ? <tr><td colSpan={3} className="p-6 text-center text-slate-500">Nenhum empréstimo registrado.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </div>
      <Modal open={modal === 'book'} onClose={() => setModal(null)} title="Cadastrar Livro">
        <form onSubmit={async (e) => { e.preventDefault(); await createSchoolRecord(school.id, 'library_books', { ...bForm, availableCopies: bForm.totalCopies }); setModal(null); onToast('Livro cadastrado.'); onRefresh(); }} className="space-y-4">
          <FieldLabel label="Título" required><input className={inputCls} value={bForm.title} onChange={(e) => setBForm({ ...bForm, title: e.target.value })} required /></FieldLabel>
          <div className="grid grid-cols-2 gap-3"><FieldLabel label="Autor"><input className={inputCls} value={bForm.author} onChange={(e) => setBForm({ ...bForm, author: e.target.value })} /></FieldLabel><FieldLabel label="ISBN"><input className={inputCls} value={bForm.isbn} onChange={(e) => setBForm({ ...bForm, isbn: e.target.value })} /></FieldLabel></div>
          <div className="grid grid-cols-2 gap-3"><FieldLabel label="Exemplares"><input type="number" min={1} className={inputCls} value={bForm.totalCopies} onChange={(e) => setBForm({ ...bForm, totalCopies: Number(e.target.value) })} /></FieldLabel><FieldLabel label="Estante"><input className={inputCls} value={bForm.shelfLocation} onChange={(e) => setBForm({ ...bForm, shelfLocation: e.target.value })} /></FieldLabel></div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setModal(null)} className={btnSecondary}>Cancelar</button><button type="submit" className={btnPrimary}>Salvar</button></div>
        </form>
      </Modal>
      <Modal open={modal === 'loan'} onClose={() => setModal(null)} title="Registrar Empréstimo">
        <form onSubmit={async (e) => { e.preventDefault(); const b = books.find((x) => x.id === lForm.bookId); if (!b) return; await createSchoolRecord(school.id, 'library_loans', { ...lForm, bookTitle: b.title, loanDate: new Date().toISOString().split('T')[0], status: 'Emprestado' }); setModal(null); onToast('Empréstimo registrado.'); onRefresh(); }} className="space-y-4">
          <FieldLabel label="Livro" required><select className={inputCls} value={lForm.bookId} onChange={(e) => setLForm({ ...lForm, bookId: e.target.value })} required><option value="">Selecione...</option>{books.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}</select></FieldLabel>
          <FieldLabel label="Leitor" required><input className={inputCls} value={lForm.borrowerName} onChange={(e) => setLForm({ ...lForm, borrowerName: e.target.value })} required /></FieldLabel>
          <FieldLabel label="Previsão de devolução"><input type="date" className={inputCls} value={lForm.dueDate} onChange={(e) => setLForm({ ...lForm, dueDate: e.target.value })} /></FieldLabel>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setModal(null)} className={btnSecondary}>Cancelar</button><button type="submit" className={btnPrimary}>Registrar</button></div>
        </form>
      </Modal>
    </div>
  );
};

// ================= CANTINA & CARTEIRA DIGITAL =================
export const CanteenView: React.FC<{ school: School; products: CanteenProduct[]; sales: CanteenSale[]; wallets: StudentWallet[]; students: Student[]; onRefresh: () => void; onToast: (m: string, t?: 'ok' | 'err') => void }> = ({ school, products, sales, wallets, students, onRefresh, onToast }) => {
  const [modal, setModal] = useState<null | 'product' | 'sale' | 'credit'>(null);
  const [pForm, setPForm] = useState({ name: '', category: 'Lanches', price: '8.00', stock: '20' });
  const [sForm, setSForm] = useState({ itemsSummary: '', totalAmount: '8.00', paymentMethod: 'Dinheiro' as CanteenSale['paymentMethod'], studentId: '' });
  const [cForm, setCForm] = useState({ studentId: students[0]?.id || '', amount: '50.00' });

  return (
    <div>
      <SectionHeader title="Cantina Escolar e Carteira Digital" subtitle="Controle de produtos, estoque, PDV rápido e carteira pré-paga mediante crédito confirmado." actions={<div className="flex gap-2"><button onClick={() => setModal('credit')} className={btnSecondary}>Creditar carteira</button><button onClick={() => setModal('sale')} className={btnSecondary}><ShoppingCart className="w-4 h-4" />Registrar venda</button><button onClick={() => setModal('product')} className={btnPrimary}><Plus className="w-4 h-4" />Novo produto</button></div>} />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h3 className="font-bold text-sm mb-3">Produtos ({products.length})</h3>
          <div className="space-y-2 text-xs">
            {products.map((p) => <div key={p.id} className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800"><span>{p.name} (est: {p.stock})</span><span className="font-mono font-bold">{formatBRL(p.price)}</span></div>)}
            {products.length === 0 ? <p className="text-slate-500">Cadastre produtos da cantina.</p> : null}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h3 className="font-bold text-sm mb-3">Carteiras Digitais ({wallets.length})</h3>
          <div className="space-y-2 text-xs">
            {wallets.map((w) => <div key={w.id} className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800"><span>{w.studentName}</span><span className="font-mono font-bold text-emerald-700">{formatBRL(w.balance)}</span></div>)}
            {wallets.length === 0 ? <p className="text-slate-500">Nenhuma carteira ativada ainda.</p> : null}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h3 className="font-bold text-sm mb-3">Últimas Vendas ({sales.length})</h3>
          <div className="space-y-2 text-xs">
            {sales.slice(0, 10).map((s) => <div key={s.id} className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800"><span>{s.itemsSummary}</span><span className="font-mono font-bold">{formatBRL(s.totalAmount)}</span></div>)}
            {sales.length === 0 ? <p className="text-slate-500">Nenhuma venda registrada.</p> : null}
          </div>
        </div>
      </div>

      <Modal open={modal === 'product'} onClose={() => setModal(null)} title="Novo Produto da Cantina">
        <form onSubmit={async (e) => { e.preventDefault(); await createSchoolRecord(school.id, 'canteen_products', { name: pForm.name, category: pForm.category, price: Number(pForm.price), stock: Number(pForm.stock), active: true }); setModal(null); onToast('Produto salvo.'); onRefresh(); }} className="space-y-4">
          <FieldLabel label="Nome" required><input className={inputCls} value={pForm.name} onChange={(e) => setPForm({ ...pForm, name: e.target.value })} required /></FieldLabel>
          <div className="grid grid-cols-2 gap-3"><FieldLabel label="Preço (R$)"><input type="number" step="0.01" className={inputCls} value={pForm.price} onChange={(e) => setPForm({ ...pForm, price: e.target.value })} /></FieldLabel><FieldLabel label="Estoque"><input type="number" className={inputCls} value={pForm.stock} onChange={(e) => setPForm({ ...pForm, stock: e.target.value })} /></FieldLabel></div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setModal(null)} className={btnSecondary}>Cancelar</button><button type="submit" className={btnPrimary}>Salvar</button></div>
        </form>
      </Modal>
      <Modal open={modal === 'sale'} onClose={() => setModal(null)} title="Registrar Venda (PDV)">
        <form onSubmit={async (e) => { e.preventDefault(); await createSchoolRecord(school.id, 'canteen_sales', { itemsSummary: sForm.itemsSummary, totalAmount: Number(sForm.totalAmount), paymentMethod: sForm.paymentMethod }); setModal(null); onToast('Venda registrada.'); onRefresh(); }} className="space-y-4">
          <FieldLabel label="Itens" required><input className={inputCls} placeholder="Ex.: 1 Suco + 1 Salgado" value={sForm.itemsSummary} onChange={(e) => setSForm({ ...sForm, itemsSummary: e.target.value })} required /></FieldLabel>
          <div className="grid grid-cols-2 gap-3"><FieldLabel label="Total (R$)"><input type="number" step="0.01" className={inputCls} value={sForm.totalAmount} onChange={(e) => setSForm({ ...sForm, totalAmount: e.target.value })} /></FieldLabel><FieldLabel label="Pagamento"><select className={inputCls} value={sForm.paymentMethod} onChange={(e) => setSForm({ ...sForm, paymentMethod: e.target.value as CanteenSale['paymentMethod'] })}><option>Dinheiro</option><option>PIX (registrado)</option><option>Cartão (registrado)</option><option>Carteira Digital</option></select></FieldLabel></div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setModal(null)} className={btnSecondary}>Cancelar</button><button type="submit" className={btnPrimary}>Confirmar venda</button></div>
        </form>
      </Modal>
      <Modal open={modal === 'credit'} onClose={() => setModal(null)} title="Creditar Carteira Digital (Pagamento Confirmado)">
        <form onSubmit={async (e) => {
          e.preventDefault();
          const st = students.find((s) => s.id === cForm.studentId);
          if (!st) return;
          const prev = wallets.find((w) => w.studentId === st.id);
          const nextBal = (prev?.balance || 0) + (Number(cForm.amount) || 0);
          await createSchoolRecord(school.id, 'wallets', { studentId: st.id, studentName: st.fullName, balance: nextBal, dailyLimit: 30, blocked: false }, st.id);
          await createSchoolRecord(school.id, 'wallet_transactions', { studentId: st.id, studentName: st.fullName, type: 'Crédito confirmado', amount: Number(cForm.amount), description: 'Recarga confirmada pela secretaria/cantina', balanceAfter: nextBal });
          setModal(null); onToast('Crédito adicionado.'); onRefresh();
        }} className="space-y-4">
          <FieldLabel label="Estudante" required><select className={inputCls} value={cForm.studentId} onChange={(e) => setCForm({ ...cForm, studentId: e.target.value })} required>{students.map((s) => <option key={s.id} value={s.id}>{s.fullName}</option>)}</select></FieldLabel>
          <FieldLabel label="Valor confirmado (R$)"><input type="number" step="0.01" className={inputCls} value={cForm.amount} onChange={(e) => setCForm({ ...cForm, amount: e.target.value })} /></FieldLabel>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setModal(null)} className={btnSecondary}>Cancelar</button><button type="submit" className={btnPrimary}>Creditar</button></div>
        </form>
      </Modal>
    </div>
  );
};

// ================= PORTARIA =================
export const GatehouseView: React.FC<{ school: School; visitors: VisitorRecord[]; onRefresh: () => void; onToast: (m: string) => void }> = ({ school, visitors, onRefresh, onToast }) => {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ visitorName: '', document: '', type: 'Visitante' as VisitorRecord['type'], relatedStudent: '', purpose: '' });
  return (
    <div>
      <SectionHeader title="Controle de Acesso e Portaria" subtitle="Registro de visitantes, retiradas autorizadas, entradas e saídas." actions={<button onClick={() => setOpen(true)} className={btnPrimary}><Plus className="w-4 h-4" />Registrar entrada</button>} />
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 dark:bg-slate-950 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
            <tr><th className="text-left px-5 py-3">Pessoa</th><th className="text-left px-4 py-3">Motivo / Aluno</th><th className="text-left px-4 py-3">Entrada</th><th className="text-left px-4 py-3">Status</th><th className="text-right px-5 py-3">Ação</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {visitors.map((v) => (
              <tr key={v.id}>
                <td className="px-5 py-3"><p className="font-semibold">{v.visitorName}</p><p className="text-xs text-slate-500">{v.type} · {v.document || '—'}</p></td>
                <td className="px-4 py-3 text-xs">{v.purpose} {v.relatedStudent ? `(${v.relatedStudent})` : ''}</td>
                <td className="px-4 py-3 font-mono text-xs">{new Date(v.entryTime).toLocaleString('pt-BR')}</td>
                <td className="px-4 py-3"><StatusText status={v.status} /></td>
                <td className="px-5 py-3 text-right">
                  {v.status === 'No local' ? <button onClick={async () => { await updateSchoolRecord(school.id, 'visitors', v.id, { status: 'Saída registrada', exitTime: new Date().toISOString() }); onToast('Saída registrada.'); onRefresh(); }} className="text-xs font-semibold text-blue-700 hover:underline">Registrar saída</button> : '—'}
                </td>
              </tr>
            ))}
            {visitors.length === 0 ? <tr><td colSpan={5} className="p-8 text-center text-xs text-slate-500">Nenhum acesso registrado hoje.</td></tr> : null}
          </tbody>
        </table>
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="Registrar Entrada na Portaria">
        <form onSubmit={async (e) => { e.preventDefault(); await createSchoolRecord(school.id, 'visitors', { ...form, entryTime: new Date().toISOString(), status: 'No local' }); setOpen(false); onToast('Entrada registrada.'); onRefresh(); }} className="space-y-4">
          <FieldLabel label="Nome" required><input className={inputCls} value={form.visitorName} onChange={(e) => setForm({ ...form, visitorName: e.target.value })} required /></FieldLabel>
          <div className="grid grid-cols-2 gap-3"><FieldLabel label="Documento"><input className={inputCls} value={form.document} onChange={(e) => setForm({ ...form, document: e.target.value })} /></FieldLabel><FieldLabel label="Tipo"><select className={inputCls} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as VisitorRecord['type'] })}><option>Visitante</option><option>Retirada autorizada</option><option>Responsável</option><option>Fornecedor</option></select></FieldLabel></div>
          <FieldLabel label="Motivo" required><input className={inputCls} value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} required /></FieldLabel>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setOpen(false)} className={btnSecondary}>Cancelar</button><button type="submit" className={btnPrimary}>Confirmar entrada</button></div>
        </form>
      </Modal>
    </div>
  );
};

// ================= RELATÓRIOS & BI =================
export const ReportsView: React.FC<{
  school: School;
  students: Student[];
  classes?: SchoolClass[];
  subjects?: Subject[];
  invoices: SchoolInvoice[];
  grades: GradeEntry[];
  attendance: AttendanceRecord[];
  onToast?: (msg: string, type?: 'ok' | 'err') => void;
}> = ({ school, students, classes = [], subjects = [], invoices, grades, attendance, onToast }) => {
  const [classFilter, setClassFilter] = useState('Todas');
  const [periodFilter, setPeriodFilter] = useState('Todos');
  const [monthFilter, setMonthFilter] = useState('');
  const [riskFilter, setRiskFilter] = useState<'Todos' | RiskLevel>('Todos');

  // Pedagogical PDF modals
  const [diaryModal, setDiaryModal] = useState(false);
  const [diaryClassId, setDiaryClassId] = useState('');
  const [diarySubject, setDiarySubject] = useState('Todas');
  const [diaryPeriod, setDiaryPeriod] = useState('1º Bimestre');

  const [councilModal, setCouncilModal] = useState(false);
  const [councilClassId, setCouncilClassId] = useState('');
  const [councilPeriod, setCouncilPeriod] = useState('Fechamento Anual');
  const [councilDate, setCouncilDate] = useState(new Date().toISOString().split('T')[0]);
  const [councilNotes, setCouncilNotes] = useState('');

  const availableClasses = useMemo(() => {
    const names = new Set<string>();
    classes.forEach((c) => names.add(c.name));
    students.forEach((s) => {
      if (s.className) names.add(s.className);
    });
    return Array.from(names).sort();
  }, [classes, students]);

  // Scoped datasets based on active filters
  const scopedStudents = useMemo(
    () =>
      classFilter === 'Todas'
        ? students
        : students.filter((s) => (s.className || 'Sem turma') === classFilter),
    [students, classFilter]
  );

  const scopedStudentIds = useMemo(() => new Set(scopedStudents.map((s) => s.id)), [scopedStudents]);

  const scopedGrades = useMemo(
    () =>
      grades.filter((g) => {
        if (classFilter !== 'Todas' && (g.className || 'Sem turma') !== classFilter && !scopedStudentIds.has(g.studentId)) {
          return false;
        }
        if (periodFilter !== 'Todos' && g.period !== periodFilter) return false;
        return true;
      }),
    [grades, classFilter, periodFilter, scopedStudentIds]
  );

  const scopedAttendance = useMemo(
    () =>
      attendance.filter((a) => {
        if (classFilter !== 'Todas' && (a.className || 'Sem turma') !== classFilter && !scopedStudentIds.has(a.studentId)) {
          return false;
        }
        if (monthFilter && !(a.date || '').startsWith(monthFilter)) return false;
        return true;
      }),
    [attendance, classFilter, monthFilter, scopedStudentIds]
  );

  const scopedInvoices = useMemo(
    () =>
      invoices.filter((inv) => {
        if (classFilter !== 'Todas' && inv.studentId && !scopedStudentIds.has(inv.studentId)) {
          return false;
        }
        if (monthFilter && inv.referenceMonth !== monthFilter && !(inv.dueDate || '').startsWith(monthFilter)) {
          return false;
        }
        return true;
      }),
    [invoices, classFilter, monthFilter, scopedStudentIds]
  );

  const filterLabel = useMemo(() => {
    const parts: string[] = [];
    if (classFilter !== 'Todas') parts.push(`Turma: ${classFilter}`);
    if (periodFilter !== 'Todos') parts.push(`Período: ${periodFilter}`);
    if (monthFilter) parts.push(`Mês: ${monthFilter}`);
    return parts.join(' | ');
  }, [classFilter, periodFilter, monthFilter]);

  const byClass = useMemo(() => {
    const map: Record<string, number> = {};
    scopedStudents.forEach((s) => {
      const k = s.className || 'Sem turma';
      map[k] = (map[k] || 0) + 1;
    });
    return Object.entries(map).map(([name, alunos]) => ({ name, alunos }));
  }, [scopedStudents]);

  const summary = useMemo(
    () =>
      computeGeneralReportSummary({
        school,
        students: scopedStudents,
        grades: scopedGrades,
        attendance: scopedAttendance,
        invoices: scopedInvoices,
        filterLabel,
      }),
    [school, scopedStudents, scopedGrades, scopedAttendance, scopedInvoices, filterLabel]
  );

  const riskAlerts = useMemo(
    () =>
      computeRiskAlerts(school, scopedStudents, scopedGrades, scopedAttendance, {
        className: classFilter,
        period: periodFilter,
      }),
    [school, scopedStudents, scopedGrades, scopedAttendance, classFilter, periodFilter]
  );

  const visibleRiskAlerts = useMemo(
    () => (riskFilter === 'Todos' ? riskAlerts : riskAlerts.filter((r) => r.level === riskFilter)),
    [riskAlerts, riskFilter]
  );

  const handleExportPdf = () => {
    try {
      exportGeneralReportPDF({
        school,
        students: scopedStudents,
        grades: scopedGrades,
        attendance: scopedAttendance,
        invoices: scopedInvoices,
        filterLabel,
      });
      onToast?.('Relatório geral em PDF baixado com sucesso.');
    } catch {
      onToast?.('Erro ao gerar relatório em PDF.', 'err');
    }
  };

  const handleExportExcel = () => {
    try {
      exportGeneralReportExcel({
        school,
        students: scopedStudents,
        grades: scopedGrades,
        attendance: scopedAttendance,
        invoices: scopedInvoices,
        filterLabel,
      });
      onToast?.('Relatório geral em Excel (.xlsx) baixado com sucesso.');
    } catch {
      onToast?.('Erro ao gerar planilha Excel.', 'err');
    }
  };

  const hasFilters = classFilter !== 'Todas' || periodFilter !== 'Todos' || Boolean(monthFilter);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Relatórios e Business Intelligence"
        subtitle="Relatório consolidado com filtros por turma, bimestre e mês, alertas de risco escolar, Diário de Classe e Ata do Conselho em PDF."
        actions={
          <div className="flex flex-wrap gap-2">
            <button onClick={handleExportPdf} className={btnPrimary}>
              <FileText className="w-4 h-4" />
              PDF Geral
            </button>
            <button onClick={handleExportExcel} className={btnSecondary}>
              <FileSpreadsheet className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              Excel Geral
            </button>
            <button
              onClick={() => {
                setDiaryClassId(classes[0]?.id || '');
                setDiaryModal(true);
              }}
              className={btnSecondary}
            >
              <BookOpenCheck className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              Diário PDF
            </button>
            <button
              onClick={() => {
                setCouncilClassId(classes[0]?.id || '');
                setCouncilModal(true);
              }}
              className={btnSecondary}
            >
              <ClipboardList className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
              Ata Conselho PDF
            </button>
            <button
              onClick={() =>
                exportToExcel(
                  `Alunos_${school.name}`,
                  'Alunos',
                  scopedStudents.map((s) => ({
                    Matrícula: s.enrollmentNumber,
                    Nome: s.fullName,
                    Turma: s.className || '',
                    Turno: s.shift || '',
                    Status: s.status,
                  }))
                )
              }
              className={btnSecondary}
            >
              <Download className="w-4 h-4" />
              Lista Alunos
            </button>
          </div>
        }
      />

      {/* Filter Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-end gap-3">
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300 h-10 mr-1">
          <Filter className="w-4 h-4 text-blue-700 dark:text-blue-400" />
          Filtros:
        </div>
        <FieldLabel label="Turma">
          <select className={inputCls} value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
            <option value="Todas">Todas as turmas</option>
            {availableClasses.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
        </FieldLabel>
        <FieldLabel label="Período (Notas)">
          <select className={inputCls} value={periodFilter} onChange={(e) => setPeriodFilter(e.target.value)}>
            <option value="Todos">Todos os períodos</option>
            <option value="1º Bimestre">1º Bimestre</option>
            <option value="2º Bimestre">2º Bimestre</option>
            <option value="3º Bimestre">3º Bimestre</option>
            <option value="4º Bimestre">4º Bimestre</option>
            <option value="Recuperação Final">Recuperação Final</option>
          </select>
        </FieldLabel>
        <FieldLabel label="Mês (Freq. e Financeiro)">
          <input type="month" className={inputCls} value={monthFilter} onChange={(e) => setMonthFilter(e.target.value)} />
        </FieldLabel>
        {hasFilters ? (
          <button
            onClick={() => {
              setClassFilter('Todas');
              setPeriodFilter('Todos');
              setMonthFilter('');
            }}
            className={`${btnSecondary} h-10`}
          >
            Limpar filtros
          </button>
        ) : null}
        {filterLabel ? (
          <span className="text-[11px] font-medium text-blue-700 dark:text-blue-400 ml-auto h-10 flex items-center">
            Exibindo: {filterLabel}
          </span>
        ) : null}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        <KpiCell label="Alunos Ativos" value={summary.activeStudents} detail={`de ${summary.totalStudents} total`} />
        <KpiCell label="Média Geral" value={summary.avgGrade.toFixed(2)} detail={`mín. ${(school.minPassingGrade ?? 6).toFixed(1)}`} />
        <KpiCell label="Frequência Média" value={`${summary.attendancePct.toFixed(1)}%`} detail={`${summary.totalAbsences} faltas`} />
        <KpiCell label="Receita Recebida" value={formatBRL(summary.revenuePaid)} />
        <KpiCell label="Pendente / Vencido" value={formatBRL(summary.revenuePending + summary.revenueOverdue)} />
        <KpiCell label="Resultado Líquido" value={formatBRL(summary.netBalance)} />
      </div>

      {/* Risk Alerts Panel */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className={`w-4 h-4 ${riskAlerts.length > 0 ? 'text-amber-600' : 'text-emerald-600'}`} />
            <h3 className="text-sm font-bold">
              Alertas Automáticos de Risco Escolar ({riskAlerts.length})
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(['Todos', 'Crítico', 'Notas', 'Frequência'] as const).map((lvl) => (
              <button
                key={lvl}
                onClick={() => setRiskFilter(lvl)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors ${
                  riskFilter === lvl
                    ? 'bg-[#0B1F3A] text-white border-[#0B1F3A] dark:bg-blue-600 dark:border-blue-600'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {lvl}
              </button>
            ))}
            {riskAlerts.length > 0 ? (
              <button
                onClick={() =>
                  exportToExcel(
                    `Alertas_Risco_${school.name}`,
                    'Risco Escolar',
                    visibleRiskAlerts.map((r) => ({
                      Nivel: r.level,
                      Matricula: r.enrollment,
                      Estudante: r.studentName,
                      Turma: r.className,
                      Media: r.avgGrade ?? '—',
                      'Frequencia (%)': r.attendancePct,
                      Faltas: r.absences,
                      Disciplinas_Baixas: r.lowSubjects.join(', '),
                      Motivo: r.reason,
                    }))
                  )
                }
                className="px-2.5 py-1 rounded-md text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1"
              >
                <Download className="w-3 h-3" /> Excel
              </button>
            ) : null}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-950 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="text-left px-5 py-2.5">Prioridade</th>
                <th className="text-left px-4 py-2.5">Estudante</th>
                <th className="text-left px-4 py-2.5">Turma</th>
                <th className="text-right px-4 py-2.5">Média</th>
                <th className="text-right px-4 py-2.5">Freq.</th>
                <th className="text-left px-5 py-2.5">Diagnóstico / Disciplinas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleRiskAlerts.slice(0, 30).map((al) => (
                <tr key={al.studentId}>
                  <td className="px-5 py-2.5 text-xs font-bold">
                    <span
                      className={
                        al.level === 'Crítico'
                          ? 'text-red-600'
                          : al.level === 'Notas'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-orange-700 dark:text-orange-400'
                      }
                    >
                      {al.level}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 font-semibold">{al.studentName}</td>
                  <td className="px-4 py-2.5 text-xs text-slate-500">{al.className}</td>
                  <td className="px-4 py-2.5 text-right font-mono text-xs">{al.avgGrade !== null ? al.avgGrade.toFixed(1) : '—'}</td>
                  <td className="px-4 py-2.5 text-right font-mono text-xs">{al.attendancePct.toFixed(1)}% ({al.absences}f)</td>
                  <td className="px-5 py-2.5 text-xs text-slate-600 dark:text-slate-300">
                    {al.reason}
                    {al.lowSubjects.length > 0 ? <span className="text-red-600 font-medium"> · {al.lowSubjects.join(', ')}</span> : null}
                  </td>
                </tr>
              ))}
              {visibleRiskAlerts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-6 text-center text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                    Nenhum estudante em risco acadêmico ou de frequência para os filtros selecionados.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <h3 className="text-sm font-bold mb-4">Distribuição de Alunos por Turma</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byClass}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="alunos" fill="#0B1F3A" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <h3 className="text-sm font-bold mb-4">Média Geral por Disciplina</h3>
          {summary.bySubject.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-slate-500">
              Lance notas em Notas &amp; Pedagógico para visualizar o gráfico.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.bySubject}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="subject" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 10]} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="avg" name="Média" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-sm font-bold">Resumo Acadêmico por Disciplina</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-950 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="text-left px-5 py-3">Disciplina</th>
                  <th className="text-right px-4 py-3">Avaliações</th>
                  <th className="text-right px-4 py-3">Média</th>
                  <th className="text-right px-4 py-3">Na Média</th>
                  <th className="text-right px-5 py-3">Abaixo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {summary.bySubject.map((s) => (
                  <tr key={s.subject}>
                    <td className="px-5 py-2.5 font-medium">{s.subject}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs">{s.count}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs font-bold">{s.avg.toFixed(2)}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs text-emerald-700 dark:text-emerald-400">{s.aboveMin}</td>
                    <td className="px-5 py-2.5 text-right font-mono text-xs text-red-600">{s.belowMin}</td>
                  </tr>
                ))}
                {summary.bySubject.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-6 text-center text-xs text-slate-500">
                      Nenhuma avaliação registrada.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-sm font-bold">Resumo Financeiro Consolidado</h3>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            {[
              { label: 'Receitas Recebidas', val: summary.revenuePaid, cls: 'text-emerald-700 dark:text-emerald-400' },
              { label: 'Receitas Pendentes', val: summary.revenuePending, cls: 'text-amber-700 dark:text-amber-400' },
              { label: 'Receitas Vencidas', val: summary.revenueOverdue, cls: 'text-red-600' },
              { label: 'Despesas Pagas', val: summary.expensesPaid, cls: 'text-slate-700 dark:text-slate-300' },
              {
                label: 'Resultado Líquido',
                val: summary.netBalance,
                cls: summary.netBalance >= 0 ? 'text-blue-700 dark:text-blue-400 font-bold' : 'text-red-600 font-bold',
              },
            ].map((row) => (
              <div key={row.label} className="px-5 py-3 flex items-center justify-between">
                <span className="text-xs text-slate-600 dark:text-slate-400">{row.label}</span>
                <span className={`font-mono text-xs font-semibold ${row.cls}`}>{formatBRL(row.val)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Modal: Diário de Classe PDF */}
      <Modal open={diaryModal} onClose={() => setDiaryModal(false)} title="Gerar Diário de Classe em PDF">
        <div className="space-y-4">
          <p className="text-xs text-slate-500">
            Emitido com o logotipo, nome e cores da própria escola (formato paisagem A4), contendo mapa de frequência e conteúdos ministrados.
          </p>
          <FieldLabel label="Turma">
            <select className={inputCls} value={diaryClassId} onChange={(e) => setDiaryClassId(e.target.value)}>
              <option value="">Todas as turmas</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>{c.name} ({c.shift})</option>
              ))}
            </select>
          </FieldLabel>
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Disciplina">
              <select className={inputCls} value={diarySubject} onChange={(e) => setDiarySubject(e.target.value)}>
                <option value="Todas">Todas as disciplinas</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.name}>{s.name}</option>
                ))}
              </select>
            </FieldLabel>
            <FieldLabel label="Período">
              <select className={inputCls} value={diaryPeriod} onChange={(e) => setDiaryPeriod(e.target.value)}>
                <option>1º Bimestre</option>
                <option>2º Bimestre</option>
                <option>3º Bimestre</option>
                <option>4º Bimestre</option>
                <option>Ano Completo</option>
              </select>
            </FieldLabel>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setDiaryModal(false)} className={btnSecondary}>Cancelar</button>
            <button
              type="button"
              onClick={() => {
                const cls = classes.find((c) => c.id === diaryClassId);
                exportClassDiaryPDF({
                  school,
                  schoolClass: cls,
                  classNameLabel: cls?.name || 'Todas as Turmas',
                  subjectName: diarySubject,
                  periodLabel: diaryPeriod,
                  monthFilter: monthFilter || 'Todos',
                  students,
                  attendance,
                });
                setDiaryModal(false);
                onToast?.('Diário de Classe em PDF baixado!');
              }}
              className={btnPrimary}
            >
              <BookOpenCheck className="w-4 h-4" /> Baixar Diário PDF
            </button>
          </div>
        </div>
      </Modal>

      {/* Modal: Ata do Conselho de Classe PDF */}
      <Modal open={councilModal} onClose={() => setCouncilModal(false)} title="Gerar Ata do Conselho de Classe em PDF">
        <div className="space-y-4">
          <p className="text-xs text-slate-500">
            Inclui automaticamente os critérios de qualitativos, trabalhos, provas e pontos anuais configurados em <strong>Notas &amp; Pedagógico</strong>.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FieldLabel label="Turma">
              <select className={inputCls} value={councilClassId} onChange={(e) => setCouncilClassId(e.target.value)}>
                <option value="">Todas as turmas</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} ({c.shift})</option>
                ))}
              </select>
            </FieldLabel>
            <FieldLabel label="Período">
              <select className={inputCls} value={councilPeriod} onChange={(e) => setCouncilPeriod(e.target.value)}>
                <option>Fechamento Anual</option>
                <option>1º Bimestre</option>
                <option>2º Bimestre</option>
                <option>3º Bimestre</option>
                <option>4º Bimestre</option>
              </select>
            </FieldLabel>
          </div>
          <FieldLabel label="Data da reunião">
            <input type="date" className={inputCls} value={councilDate} onChange={(e) => setCouncilDate(e.target.value)} />
          </FieldLabel>
          <FieldLabel label="Deliberações e encaminhamentos (opcional)">
            <textarea
              rows={3}
              className={inputCls}
              placeholder="Deixe em branco para usar o texto padrão institucional de acompanhamento pedagógico..."
              value={councilNotes}
              onChange={(e) => setCouncilNotes(e.target.value)}
            />
          </FieldLabel>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCouncilModal(false)} className={btnSecondary}>Cancelar</button>
            <button
              type="button"
              onClick={() => {
                const cls = classes.find((c) => c.id === councilClassId);
                exportCouncilMinutesPDF({
                  school,
                  schoolClass: cls,
                  classNameLabel: cls?.name || 'Todas as Turmas',
                  periodLabel: councilPeriod,
                  meetingDate: councilDate,
                  deliberations: councilNotes,
                  students,
                  grades,
                  attendance,
                });
                setCouncilModal(false);
                onToast?.('Ata do Conselho de Classe em PDF baixada!');
              }}
              className={btnPrimary}
            >
              <ClipboardList className="w-4 h-4" /> Baixar Ata PDF
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

// ================= ASSINATURA PEAR & WHATSAPP =================
export const SubscriptionView: React.FC<{ school: School; settings: PlatformSettings; onToast: (m: string, t?: 'ok' | 'err') => void }> = ({ school, settings, onToast }) => {
  const [receiptRef, setReceiptRef] = useState('');
  const [sent, setSent] = useState(false);
  const daysLeft = getTrialDaysLeft(school.trialEndsAt);

  const handleInformPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receiptRef.trim()) return;
    try {
      await createPlatformPayment({
        schoolId: school.id,
        schoolName: school.name,
        referenceMonth: new Date().toISOString().slice(0, 7),
        amount: settings.monthlyPrice,
        status: 'Em análise',
        paymentMethod: 'WhatsApp / Comprovante',
        receiptRef: receiptRef.trim(),
        notes: 'Comprovante informado pela escola aguardando confirmação manual no PEAR ADMIN.',
      });
      setReceiptRef('');
      setSent(true);
      onToast('Comprovante enviado para análise da PEAR BRASIL.');
    } catch {
      onToast('Erro ao registrar comprovante.', 'err');
    }
  };

  return (
    <div className="max-w-4xl">
      <SectionHeader title="Assinatura PEAR EDUCATION" subtitle="Plano único completo sem cobrança por aluno, turma ou módulo." />
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 grid grid-cols-1 md:grid-cols-12 gap-8">
        <div className="md:col-span-7 space-y-4">
          <div className="flex items-center gap-3">
            <StatusText status={school.subscriptionStatus} className="text-sm font-bold" />
            {school.subscriptionStatus.includes('TESTE') ? (
              <span className="text-xs font-mono text-slate-500">· {daysLeft} dia(s) restante(s)</span>
            ) : null}
          </div>
          <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">PEAR EDUCATION COMPLETO</h2>
          <p className="text-3xl font-extrabold font-mono text-[#0B1F3A] dark:text-blue-400">
            {formatBRL(settings.monthlyPrice)}<span className="text-sm font-normal text-slate-500"> / mês</span>
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Todas as funcionalidades incluídas. Teste gratuito de {settings.trialDays} dias. A ativação ocorre após confirmação manual do pagamento pela PEAR BRASIL no PEAR ADMIN.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <a href={buildWhatsAppHireUrl(school, 'hire', settings.whatsappNumber, settings.monthlyPrice)} target="_blank" rel="noopener noreferrer" className={btnWhatsApp}>
              <MessageCircle className="w-4 h-4" />
              ASSINAR PEAR EDUCATION
            </a>
            <a href={buildWhatsAppHireUrl(school, 'renew', settings.whatsappNumber, settings.monthlyPrice)} target="_blank" rel="noopener noreferrer" className={btnSecondary}>
              Renovar assinatura
            </a>
            <a href={buildWhatsAppHireUrl(school, 'support', settings.whatsappNumber, settings.monthlyPrice)} target="_blank" rel="noopener noreferrer" className={btnSecondary}>
              Suporte comercial
            </a>
          </div>
        </div>
        <div className="md:col-span-5 md:border-l md:border-slate-200 md:dark:border-slate-800 md:pl-8">
          <h3 className="text-sm font-bold mb-2">Informar comprovante enviado</h3>
          <p className="text-xs text-slate-500 mb-4">Após enviar o comprovante pelo WhatsApp ({settings.whatsappDisplay}), registre a referência aqui para agilizar a conferência.</p>
          <form onSubmit={handleInformPayment} className="space-y-3">
            <input className={inputCls} placeholder="Ex.: PIX enviado em 30/12 às 14h" value={receiptRef} onChange={(e) => setReceiptRef(e.target.value)} required />
            <button type="submit" className={`${btnPrimary} w-full`}>Enviar para análise manual</button>
          </form>
          {sent ? <p className="mt-3 text-xs text-emerald-700 font-medium flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5" />Enviado para análise no PEAR ADMIN.</p> : null}
        </div>
      </div>
    </div>
  );
};

// ================= SUPORTE ESCOLAR =================
export const SupportView: React.FC<{ school: School; profile: UserProfile; tickets: SupportTicket[]; onRefresh: () => void; onToast: (m: string) => void }> = ({ school, profile, tickets, onRefresh, onToast }) => {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ category: 'Técnico' as SupportTicket['category'], subject: '', description: '', priority: 'Média' as SupportTicket['priority'] });
  return (
    <div>
      <SectionHeader title="Central de Suporte" subtitle="Abra chamados diretamente com a equipe da PEAR BRASIL." actions={<button onClick={() => setOpen(true)} className={btnPrimary}><Plus className="w-4 h-4" />Abrir chamado</button>} />
      <div className="space-y-3">
        {tickets.map((t) => (
          <div key={t.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <div className="flex items-start justify-between">
              <div><p className="text-xs text-slate-500">{t.category} · {t.priority}</p><h4 className="font-bold">{t.subject}</h4></div>
              <StatusText status={t.status} />
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">{t.description}</p>
            {(t.messages || []).map((m) => (
              <div key={m.id} className="mt-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
                <p className="font-semibold text-blue-700">{m.authorRole}</p>
                <p className="mt-0.5">{m.text}</p>
              </div>
            ))}
          </div>
        ))}
        {tickets.length === 0 ? <EmptyState title="Nenhum chamado aberto" description="Precisa de ajuda técnica, financeira ou documental? Abra um chamado." actionLabel="Abrir chamado" onAction={() => setOpen(true)} /> : null}
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="Abrir Chamado de Suporte">
        <form onSubmit={async (e) => { e.preventDefault(); await createSupportTicket({ schoolId: school.id, schoolName: school.name, authorUid: profile.uid, authorEmail: profile.email, ...form, status: 'Aberto', messages: [] }); setOpen(false); onToast('Chamado enviado à PEAR BRASIL.'); onRefresh(); }} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Categoria"><select className={inputCls} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as SupportTicket['category'] })}><option>Financeiro</option><option>Secretaria</option><option>Acadêmico</option><option>Técnico</option><option>Acesso</option><option>Documentos</option><option>Outros</option></select></FieldLabel>
            <FieldLabel label="Prioridade"><select className={inputCls} value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as SupportTicket['priority'] })}><option>Baixa</option><option>Média</option><option>Alta</option><option>Urgente</option></select></FieldLabel>
          </div>
          <FieldLabel label="Assunto" required><input className={inputCls} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} required /></FieldLabel>
          <FieldLabel label="Descrição" required><textarea rows={4} className={inputCls} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required /></FieldLabel>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setOpen(false)} className={btnSecondary}>Cancelar</button><button type="submit" className={btnPrimary}>Enviar chamado</button></div>
        </form>
      </Modal>
    </div>
  );
};

// ================= CONFIGURAÇÕES DA ESCOLA =================
export const SchoolSettingsView: React.FC<{ school: School; onSchoolUpdated: (s: School) => void; onToast: (m: string, t?: 'ok' | 'err') => void }> = ({ school, onSchoolUpdated, onToast }) => {
  const [form, setForm] = useState<School>(school);
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateSchool(school.id, {
        name: form.name,
        tradeName: form.tradeName,
        corporateName: form.corporateName,
        cnpj: form.cnpj,
        phone: form.phone,
        email: form.email,
        website: form.website,
        address: form.address,
        cep: form.cep,
        city: form.city,
        state: form.state,
        directorName: form.directorName,
        adminName: form.adminName,
        logoUrl: form.logoUrl,
        primaryColor: form.primaryColor,
        secondaryColor: form.secondaryColor,
        academicYear: form.academicYear,
        gradingSystem: form.gradingSystem,
        minPassingGrade: Number(form.minPassingGrade) || 6,
        minAttendancePct: Number(form.minAttendancePct) || 75,
        institutionType: form.institutionType,
      });
      onSchoolUpdated(form);
      onToast('Configurações institucionais salvas e aplicadas ao papel timbrado.');
    } catch {
      onToast('Erro ao salvar configurações.', 'err');
    }
  };
  return (
    <div className="max-w-3xl">
      <SectionHeader title="Configurações Institucionais" subtitle="Identidade visual, dados cadastrais e critérios de avaliação aplicados aos documentos e boletins." />
      <form onSubmit={handleSave} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FieldLabel label="Nome da escola"><input className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></FieldLabel>
          <FieldLabel label="Razão social"><input className={inputCls} value={form.corporateName || ''} onChange={(e) => setForm({ ...form, corporateName: e.target.value })} /></FieldLabel>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <FieldLabel label="CNPJ"><input className={inputCls} value={form.cnpj || ''} onChange={(e) => setForm({ ...form, cnpj: e.target.value })} /></FieldLabel>
          <FieldLabel label="Telefone"><input className={inputCls} value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></FieldLabel>
          <FieldLabel label="Ano letivo"><input className={inputCls} value={form.academicYear || '2026'} onChange={(e) => setForm({ ...form, academicYear: e.target.value })} /></FieldLabel>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FieldLabel label="Endereço completo"><input className={inputCls} value={form.address || ''} onChange={(e) => setForm({ ...form, address: e.target.value })} /></FieldLabel>
          <FieldLabel label="E-mail institucional"><input className={inputCls} value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} /></FieldLabel>
        </div>
        <div className="grid grid-cols-3 gap-4">
          <div className="col-span-2"><FieldLabel label="Cidade"><input className={inputCls} value={form.city || ''} onChange={(e) => setForm({ ...form, city: e.target.value })} /></FieldLabel></div>
          <FieldLabel label="UF"><input className={inputCls} maxLength={2} value={form.state || ''} onChange={(e) => setForm({ ...form, state: e.target.value.toUpperCase() })} /></FieldLabel>
        </div>
        <FieldLabel label="Nome do diretor(a)">
          <input className={inputCls} value={form.directorName || ''} onChange={(e) => setForm({ ...form, directorName: e.target.value })} />
        </FieldLabel>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40">
          <SchoolLogoInput
            value={form.logoUrl || ''}
            onChange={(url) => setForm({ ...form, logoUrl: url })}
            onToast={onToast}
          />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <FieldLabel label="Cor primária"><input type="color" className="w-full h-10 rounded-lg border border-slate-300 cursor-pointer" value={form.primaryColor || '#0B1F3A'} onChange={(e) => setForm({ ...form, primaryColor: e.target.value })} /></FieldLabel>
          <FieldLabel label="Cor secundária"><input type="color" className="w-full h-10 rounded-lg border border-slate-300 cursor-pointer" value={form.secondaryColor || '#1D4ED8'} onChange={(e) => setForm({ ...form, secondaryColor: e.target.value })} /></FieldLabel>
          <FieldLabel label="Média mínima"><input type="number" step="0.1" className={inputCls} value={form.minPassingGrade ?? 6} onChange={(e) => setForm({ ...form, minPassingGrade: Number(e.target.value) })} /></FieldLabel>
          <FieldLabel label="Freq. mín. (%)"><input type="number" className={inputCls} value={form.minAttendancePct ?? 75} onChange={(e) => setForm({ ...form, minAttendancePct: Number(e.target.value) })} /></FieldLabel>
        </div>
        <p className="text-[11px] text-slate-500 -mt-2">
          Para configurar <strong>qualitativos, pontos de trabalho, provas e total de pontos no ano para aprovação</strong>, acesse <strong>Notas &amp; Pedagógico → Critérios e Pontos</strong>.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FieldLabel label="Sistema de avaliação">
            <select className={inputCls} value={form.gradingSystem || 'numeric'} onChange={(e) => setForm({ ...form, gradingSystem: e.target.value as School['gradingSystem'] })}>
              <option value="numeric">Média Numérica (0 a 10)</option>
              <option value="concept">Conceito (A, B, C...)</option>
              <option value="descriptive">Parecer Descritivo</option>
            </select>
          </FieldLabel>
          <FieldLabel label="Tipo de unidade (regra de admissão)">
            <select className={inputCls} value={form.institutionType || 'Escola Particular'} onChange={(e) => setForm({ ...form, institutionType: e.target.value })}>
              <option>Escola Particular</option>
              <option>Escola Filantrópica</option>
              <option>Escola Pública</option>
              <option>Centro Educacional</option>
              <option>Educação Infantil</option>
              <option>Curso Profissionalizante</option>
            </select>
          </FieldLabel>
        </div>
        <div className="pt-2"><button type="submit" className={btnPrimary}>Salvar configurações</button></div>
      </form>
    </div>
  );
};
