import React, { useEffect, useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import { Download, FileText, PenLine, Printer, Save, Trash2 } from 'lucide-react';
import {
  PEAR_DEFAULT_SIGNATURE_ROLE,
  PEAR_DEFAULT_SIGNATURE_TEXT,
  PEAR_OFFICIAL_SIGNATURE_URL,
  loadOfficialSignaturePng,
  renderTypedSignaturePng,
} from '../../lib/signatureUtils';
import {
  createPlatformDocument,
  deletePlatformDocument,
  listPlatformDocuments,
  logAudit,
} from '../../lib/firestoreApi';
import {
  PlatformDocument,
  PlatformSettings,
  School,
  UserProfile,
  formatBRL,
  formatDateBR,
} from '../../types/pear';
import { EmptyState, FieldLabel, SectionHeader, btnPrimary, btnSecondary, inputCls } from '../ui/PearUI';

interface AdminDocTemplate {
  id: string;
  title: string;
  category: string;
  buildBody: (ctx: {
    schoolName: string;
    schoolCode: string;
    cnpj: string;
    cityState: string;
    director: string;
    monthlyPrice: string;
    trialDays: number;
    whatsapp: string;
    companyName: string;
    today: string;
    trialEnds: string;
    refMonth: string;
  }) => string;
}

const TEMPLATES: AdminDocTemplate[] = [
  {
    id: 'contrato_saas',
    title: 'Contrato de Licenciamento SaaS — PEAR EDUCATION',
    category: 'Jurídico',
    buildBody: (c) =>
      `CONTRATADA: ${c.companyName}, detentora da plataforma PEAR. EDUCATION, contato oficial ${c.whatsapp}.\n\n` +
      `CONTRATANTE: ${c.schoolName}${c.cnpj ? `, CNPJ nº ${c.cnpj}` : ''}${c.cityState ? `, sediada em ${c.cityState}` : ''}, representada neste ato por ${c.director}.\n\n` +
      `CLÁUSULA 1ª — OBJETO\nO presente instrumento tem por objeto o licenciamento de uso do software como serviço (SaaS) PEAR. EDUCATION, em ambiente multi-tenant isolado (código institucional ${c.schoolCode}), contemplando secretaria digital, gerador de documentos timbrados, histórico escolar, boletins, diário de classe, portais de alunos, professores e responsáveis, financeiro escolar e demais módulos ativos.\n\n` +
      `CLÁUSULA 2ª — VALOR E FORMA DE PAGAMENTO\nPela licença completa do plano único, a CONTRATANTE pagará o valor mensal de ${c.monthlyPrice}, mediante confirmação manual realizada pela administração da ${c.companyName}.\n\n` +
      `CLÁUSULA 3ª — PRESERVAÇÃO DE DADOS E LGPD\nTodos os dados inseridos pela CONTRATANTE permanecem de sua exclusiva titularidade e não serão excluídos automaticamente ao término de períodos de teste ou eventual suspensão temporária.\n\n` +
      `E, por estarem de pleno acordo, firmam o presente contrato em ${c.today}.`,
  },
  {
    id: 'proposta_comercial',
    title: 'Proposta Comercial — Plano Completo',
    category: 'Comercial',
    buildBody: (c) =>
      `À Direção da instituição ${c.schoolName}${c.cityState ? ` (${c.cityState})` : ''}\nA/C: ${c.director}\n\n` +
      `Apresentamos a proposta comercial da ${c.companyName} para implantação da plataforma PEAR. EDUCATION, sistema completo de gestão educacional em nuvem.\n\n` +
      `INVESTIMENTO ÚNICO E TRANSPARENTE:\n• Plano PEAR. EDUCATION COMPLETO: ${c.monthlyPrice} por mês.\n• Sem taxas ocultas por módulo ou limite de funcionalidades.\n• Período de teste gratuito: ${c.trialDays} dias corridos com acesso integral.\n\n` +
      `PRINCIPAIS RECURSOS INCLUSOS:\n• Gerador de documentos com papel timbrado exclusivo da sua escola (sem marca de terceiros).\n• Histórico escolar BNCC, boletins automáticos, diário digital e importação via Excel.\n• Portais dedicados para Alunos, Professores e Responsáveis.\n• Chat escolar, mural social, sala de aula virtual (AVA), SOE, logística, estoque e RH docente.\n\n` +
      `Para formalizar a contratação, entre em contato pelo WhatsApp oficial: ${c.whatsapp}.\n\n` +
      `Proposta emitida em ${c.today}.`,
  },
  {
    id: 'termo_teste',
    title: 'Termo de Liberação do Teste Gratuito',
    category: 'Implantação',
    buildBody: (c) =>
      `A ${c.companyName} confirma a liberação do ambiente exclusivo de avaliação da plataforma PEAR. EDUCATION para a instituição ${c.schoolName} (Código: ${c.schoolCode})${c.cnpj ? `, CNPJ ${c.cnpj}` : ''}.\n\n` +
      `Prazo experimental gratuito: ${c.trialDays} dias corridos.\nTérmino previsto do período de teste: ${c.trialEnds}.\nResponsável: ${c.director}.\n\n` +
      `Durante o período experimental, todos os módulos encontram-se habilitados sem compromisso financeiro. Após o encerramento, o acesso operacional poderá ser pausado preservando integralmente todos os dados cadastrados até a confirmação da assinatura (${c.monthlyPrice}/mês).\n\n` +
      `Emitido em ${c.today}.`,
  },
  {
    id: 'recibo_pagamento',
    title: 'Recibo de Pagamento da Assinatura',
    category: 'Financeiro',
    buildBody: (c) =>
      `Recebemos de ${c.schoolName}${c.cnpj ? `, inscrita no CNPJ nº ${c.cnpj}` : ''}, a importância de ${c.monthlyPrice}, referente à mensalidade da licença de uso da plataforma PEAR. EDUCATION — competência ${c.refMonth}.\n\n` +
      `Código institucional: ${c.schoolCode}\nData da quitação / emissão: ${c.today}\nResponsável pela instituição: ${c.director}\n\n` +
      `Por ser expressão da verdade, firmamos o presente recibo para que produza seus efeitos legais.\n\n` +
      `${c.companyName} · WhatsApp oficial: ${c.whatsapp}`,
  },
  {
    id: 'declaracao_adimplencia',
    title: 'Declaração de Assinatura Ativa e Adimplência',
    category: 'Financeiro',
    buildBody: (c) =>
      `A ${c.companyName} declara, para os devidos fins, que a instituição ${c.schoolName} (Código: ${c.schoolCode})${c.cnpj ? `, CNPJ ${c.cnpj}` : ''}, encontra-se com sua assinatura da plataforma PEAR. EDUCATION em situação REGULAR e ATIVA até a presente data (${c.today}), sem pendências financeiras referentes ao plano mensal de ${c.monthlyPrice}.\n\n` +
      `Emitida a pedido do(a) responsável ${c.director}.`,
  },
  {
    id: 'aviso_vencimento',
    title: 'Aviso de Vencimento e Renovação de Plano',
    category: 'Financeiro',
    buildBody: (c) =>
      `Prezado(a) ${c.director} — ${c.schoolName} (Código: ${c.schoolCode}),\n\n` +
      `Informamos que a mensalidade da assinatura PEAR. EDUCATION referente ao período ${c.refMonth}, no valor de ${c.monthlyPrice}, encontra-se próxima do vencimento / pendente de confirmação.\n\n` +
      `Solicitamos o envio do comprovante para confirmação manual em nosso WhatsApp oficial: ${c.whatsapp}.\n\n` +
      `Ressaltamos que os dados da instituição permanecem sempre seguros e preservados.\n\n` +
      `Emitido em ${c.today}.`,
  },
  {
    id: 'termo_suspensao',
    title: 'Termo de Suspensão Temporária de Acesso',
    category: 'Operacional',
    buildBody: (c) =>
      `Comunicamos que, em ${c.today}, o acesso operacional da instituição ${c.schoolName} (Código: ${c.schoolCode}) à plataforma PEAR. EDUCATION foi temporariamente pausado.\n\n` +
      `Todos os registros escolares, alunos, notas, históricos e documentos permanecem integralmente preservados e protegidos. A reativação ocorrerá imediatamente após confirmação manual da regularização (${c.monthlyPrice}/mês) pelo canal oficial ${c.whatsapp}.`,
  },
  {
    id: 'termo_reativacao',
    title: 'Termo de Reativação de Ambiente Escolar',
    category: 'Operacional',
    buildBody: (c) =>
      `A ${c.companyName} confirma a REATIVAÇÃO integral do ambiente institucional ${c.schoolName} (Código: ${c.schoolCode}) na plataforma PEAR. EDUCATION em ${c.today}.\n\n` +
      `Todos os dados, turmas, matrículas, históricos, boletins e portais encontram-se plenamente restaurados e disponíveis para uso contínuo.`,
  },
  {
    id: 'ata_reuniao',
    title: 'Ata de Reunião Comercial / Implantação',
    category: 'Operacional',
    buildBody: (c) =>
      `Data: ${c.today}\nInstituição participante: ${c.schoolName} (${c.schoolCode})\nRepresentante da escola: ${c.director}\nRepresentante ${c.companyName}: Administração Central\n\n` +
      `PAUTA:\n1. Apresentação e alinhamento da implantação do PEAR. EDUCATION.\n2. Importação inicial de alunos e funcionários via planilha Excel.\n3. Configuração do papel timbrado institucional e ativação dos portais.\n\n` +
      `ENCAMINHAMENTOS:\n• A escola deverá validar os dados cadastrais e enviar a logomarca oficial.\n• A equipe ${c.companyName} prestará suporte contínuo via WhatsApp ${c.whatsapp}.`,
  },
  {
    id: 'termo_lgpd',
    title: 'Termo de Confidencialidade e LGPD',
    category: 'Jurídico',
    buildBody: (c) =>
      `Pelo presente termo, a ${c.companyName}, na qualidade de operadora de tecnologia da plataforma PEAR. EDUCATION, compromete-se perante a instituição ${c.schoolName}${c.cnpj ? `, CNPJ ${c.cnpj}` : ''}, a adotar medidas técnicas e administrativas de segurança e isolamento lógico multi-tenant para proteção dos dados pessoais tratados no sistema, em conformidade com a Lei nº 13.709/2018 (LGPD).\n\n` +
      `As informações da instituição jamais serão compartilhadas com terceiros ou outras escolas cadastradas.\n\n` +
      `Emitido em ${c.today}.`,
  },
  {
    id: 'documento_livre',
    title: 'Ofício / Documento Livre PEAR BRASIL',
    category: 'Geral',
    buildBody: (c) =>
      `À instituição ${c.schoolName}${c.cityState ? ` — ${c.cityState}` : ''}\nA/C: ${c.director}\n\n` +
      `[Escreva aqui o conteúdo oficial do comunicado, ofício ou declaração emitida pela ${c.companyName}.]\n\n` +
      `Atenciosamente,\n${c.companyName} · ${c.whatsapp}\n${c.today}`,
  },
];

interface AdminDocumentStudioProps {
  profile: UserProfile;
  settings: PlatformSettings;
  schools: School[];
  onToast: (msg: string, type?: 'ok' | 'err') => void;
}

export const AdminDocumentStudio: React.FC<AdminDocumentStudioProps> = ({
  profile,
  settings,
  schools,
  onToast,
}) => {
  const [sub, setSub] = useState<'editor' | 'history'>('editor');
  const [templateId, setTemplateId] = useState(TEMPLATES[0].id);
  const [schoolId, setSchoolId] = useState(schools[0]?.id || '');
  const [recipientName, setRecipientName] = useState(schools[0]?.name || '');
  const [recipientCnpj, setRecipientCnpj] = useState(schools[0]?.cnpj || '');
  const [recipientCity, setRecipientCity] = useState(
    schools[0] ? [schools[0].city, schools[0].state].filter(Boolean).join('/') : ''
  );
  const [bodyText, setBodyText] = useState('');
  const [signatureMode, setSignatureMode] = useState<'official' | 'typed'>('official');
  const [signatureText, setSignatureText] = useState(PEAR_DEFAULT_SIGNATURE_TEXT);
  const [signatureRole, setSignatureRole] = useState(PEAR_DEFAULT_SIGNATURE_ROLE);
  const [officialSigPreview, setOfficialSigPreview] = useState<string>(PEAR_OFFICIAL_SIGNATURE_URL);
  const [history, setHistory] = useState<PlatformDocument[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadOfficialSignaturePng().then((res) => {
      if (res?.dataUrl) setOfficialSigPreview(res.dataUrl);
    });
  }, []);

  const selectedTemplate = useMemo(
    () => TEMPLATES.find((t) => t.id === templateId) || TEMPLATES[0],
    [templateId]
  );

  const selectedSchool = useMemo(
    () => schools.find((s) => s.id === schoolId) || null,
    [schools, schoolId]
  );

  const docNumber = useMemo(() => {
    const year = new Date().getFullYear();
    const seq = String(history.length + 1).padStart(4, '0');
    return `PB-${year}-${seq}`;
  }, [history.length]);

  const loadHistory = async () => {
    try {
      const list = await listPlatformDocuments();
      setHistory(list);
    } catch {
      // ignore initial empty error
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const rebuildFromTemplate = (tpl: AdminDocTemplate, sch: School | null) => {
    const today = new Date().toLocaleDateString('pt-BR');
    const refMonth = new Date().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    const cityState = sch ? [sch.city, sch.state].filter(Boolean).join('/') : recipientCity;
    setBodyText(
      tpl.buildBody({
        schoolName: sch?.name || recipientName || '[NOME DA INSTITUIÇÃO]',
        schoolCode: sch?.schoolCode || 'PEAR-PENDENTE',
        cnpj: sch?.cnpj || recipientCnpj || '',
        cityState,
        director: sch?.directorName || sch?.adminName || 'Direção / Responsável Legal',
        monthlyPrice: formatBRL(settings.monthlyPrice),
        trialDays: settings.trialDays,
        whatsapp: settings.whatsappDisplay,
        companyName: settings.companyName,
        today,
        trialEnds: sch?.trialEndsAt ? formatDateBR(sch.trialEndsAt) : '7 dias após ativação',
        refMonth,
      })
    );
  };

  useEffect(() => {
    rebuildFromTemplate(selectedTemplate, selectedSchool);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [templateId, schoolId]);

  const handleSelectSchool = (id: string) => {
    setSchoolId(id);
    const sch = schools.find((s) => s.id === id);
    if (sch) {
      setRecipientName(sch.name);
      setRecipientCnpj(sch.cnpj || '');
      setRecipientCity([sch.city, sch.state].filter(Boolean).join('/'));
    }
  };

  const generatePdf = async (docMeta: {
    docNumber: string;
    title: string;
    recipient: string;
    cnpj?: string;
    city?: string;
    body: string;
    dateStr: string;
    sigMode?: 'official' | 'typed';
    sigText?: string;
    sigRole?: string;
  }) => {
    const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
    // Navy header bar with pure typographic PEAR. EDUCATION wordmark (no pear icon)
    pdf.setFillColor(11, 31, 58);
    pdf.rect(0, 0, 210, 28, 'F');
    pdf.setTextColor(255, 255, 255);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(18);
    pdf.text('PEAR', 16, 15);
    pdf.setTextColor(96, 165, 250);
    pdf.text('.', 33.5, 15);
    pdf.setTextColor(226, 232, 240);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(11);
    pdf.text('EDUCATION', 38, 15);
    pdf.setFontSize(8.5);
    pdf.setTextColor(191, 219, 254);
    pdf.text(`${settings.companyName} · WhatsApp ${settings.whatsappDisplay}`, 16, 22);

    pdf.setTextColor(226, 232, 240);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9);
    pdf.text(`Nº ${docMeta.docNumber}`, 194, 14, { align: 'right' });
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.text(docMeta.dateStr, 194, 20, { align: 'right' });

    // Title
    pdf.setTextColor(15, 23, 42);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(14);
    pdf.text(docMeta.title, 16, 44);
    pdf.setDrawColor(29, 78, 216);
    pdf.setLineWidth(0.6);
    pdf.line(16, 47, 194, 47);

    // Recipient box
    pdf.setFontSize(9);
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(71, 85, 105);
    const metaLine = [
      `Destinatário: ${docMeta.recipient}`,
      docMeta.cnpj ? `CNPJ: ${docMeta.cnpj}` : '',
      docMeta.city ? `Local: ${docMeta.city}` : '',
    ]
      .filter(Boolean)
      .join('   ·   ');
    pdf.text(metaLine, 16, 54);

    // Body
    pdf.setTextColor(30, 41, 59);
    pdf.setFontSize(10.5);
    const lines = pdf.splitTextToSize(docMeta.body, 178);
    let y = 66;
    for (const line of lines) {
      if (y > 250) {
        pdf.addPage();
        y = 20;
      }
      pdf.text(line, 16, y);
      y += 5.8;
    }

    // Signature block (always includes official C. Borges signature or manually typed signature)
    if (y > 224) {
      pdf.addPage();
      y = 52;
    } else {
      y = Math.max(y + 28, 232);
    }

    const activeMode = docMeta.sigMode || 'official';
    const activeText = (docMeta.sigText || PEAR_DEFAULT_SIGNATURE_TEXT).trim();
    const activeRole = (docMeta.sigRole || PEAR_DEFAULT_SIGNATURE_ROLE).trim();

    const sigImg =
      activeMode === 'typed'
        ? await renderTypedSignaturePng(activeText)
        : await loadOfficialSignaturePng();

    if (sigImg) {
      const maxH = activeMode === 'typed' ? 14 : 18;
      const maxW = 54;
      let drawW = maxH * sigImg.aspectRatio;
      let drawH = maxH;
      if (drawW > maxW) {
        drawW = maxW;
        drawH = drawW / sigImg.aspectRatio;
      }
      pdf.addImage(sigImg.dataUrl, 'PNG', 59 - drawW / 2, y - drawH - 1.5, drawW, drawH);
    }

    pdf.setDrawColor(148, 163, 184);
    pdf.setLineWidth(0.4);
    pdf.line(26, y, 92, y);
    pdf.line(118, y, 184, y);
    pdf.setFontSize(8.5);
    pdf.setTextColor(15, 23, 42);
    pdf.setFont('helvetica', 'bold');
    pdf.text(settings.companyName, 59, y + 5, { align: 'center' });
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.8);
    pdf.setTextColor(71, 85, 105);
    pdf.text(activeRole || 'PEAR. EDUCATION', 59, y + 9, { align: 'center' });

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.5);
    pdf.setTextColor(15, 23, 42);
    pdf.text(docMeta.recipient.slice(0, 34), 151, y + 5, { align: 'center' });
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.8);
    pdf.setTextColor(71, 85, 105);
    pdf.text('Direção / Responsável Legal', 151, y + 9, { align: 'center' });

    // Footer
    pdf.setFontSize(7.5);
    pdf.setTextColor(148, 163, 184);
    pdf.text(
      `Documento institucional emitido pelo Painel Central ${settings.companyName} · Nº ${docMeta.docNumber}`,
      105,
      287,
      { align: 'center' }
    );

    const safeFile = `${docMeta.docNumber}_${docMeta.title}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 60);
    pdf.save(`${safeFile}.pdf`);
  };

  const handleSaveDoc = async () => {
    if (!recipientName.trim() || !bodyText.trim()) {
      onToast('Preencha destinatário e texto do documento.', 'err');
      return;
    }
    setSaving(true);
    try {
      await createPlatformDocument({
        docNumber,
        templateId: selectedTemplate.id,
        templateTitle: selectedTemplate.title,
        schoolId: schoolId || '',
        recipientName: recipientName.trim(),
        recipientCnpj: recipientCnpj.trim(),
        recipientCity: recipientCity.trim(),
        bodyText: bodyText.trim(),
        signatureMode,
        signatureText: signatureMode === 'typed' ? signatureText.trim() || PEAR_DEFAULT_SIGNATURE_TEXT : PEAR_DEFAULT_SIGNATURE_TEXT,
        signatureRole: signatureRole.trim() || PEAR_DEFAULT_SIGNATURE_ROLE,
        issuedBy: profile.email,
        issuedAt: new Date().toISOString(),
      });
      await logAudit({
        schoolId: schoolId || '',
        actorRole: 'superadmin',
        action: 'Emitiu documento central PEAR BRASIL',
        entityType: 'platform_documents',
        entityId: docNumber,
        details: `${selectedTemplate.title} — ${recipientName}`,
      });
      onToast(`Documento ${docNumber} salvo no histórico central.`);
      loadHistory();
    } catch {
      onToast('Erro ao salvar documento.', 'err');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <SectionHeader
        title="Gerador de Documentos Central"
        subtitle="Contratos, propostas comerciais, recibos, termos LGPD, atas e declarações oficiais da PEAR. EDUCATION em PDF vetorial."
        actions={
          <div className="flex gap-2">
            <button onClick={() => setSub('editor')} className={sub === 'editor' ? btnPrimary : btnSecondary}>
              <FileText className="w-4 h-4" />
              Emitir documento
            </button>
            <button onClick={() => setSub('history')} className={sub === 'history' ? btnPrimary : btnSecondary}>
              Histórico ({history.length})
            </button>
          </div>
        }
      />

      {sub === 'editor' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Controls */}
          <div className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <FieldLabel label="Modelo de documento">
              <select className={inputCls} value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
                {TEMPLATES.map((t) => (
                  <option key={t.id} value={t.id}>
                    [{t.category}] {t.title}
                  </option>
                ))}
              </select>
            </FieldLabel>

            <FieldLabel label="Vincular a uma escola cadastrada">
              <select className={inputCls} value={schoolId} onChange={(e) => handleSelectSchool(e.target.value)}>
                <option value="">— Destinatário avulso —</option>
                {schools.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.schoolCode})
                  </option>
                ))}
              </select>
            </FieldLabel>

            <FieldLabel label="Destinatário / Instituição" required>
              <input className={inputCls} value={recipientName} onChange={(e) => setRecipientName(e.target.value)} />
            </FieldLabel>

            <div className="grid grid-cols-2 gap-3">
              <FieldLabel label="CNPJ">
                <input className={inputCls} value={recipientCnpj} onChange={(e) => setRecipientCnpj(e.target.value)} />
              </FieldLabel>
              <FieldLabel label="Cidade / UF">
                <input className={inputCls} value={recipientCity} onChange={(e) => setRecipientCity(e.target.value)} />
              </FieldLabel>
            </div>

            <FieldLabel label="Conteúdo do documento (editável)">
              <textarea
                rows={9}
                className={`${inputCls} font-mono text-xs leading-relaxed`}
                value={bodyText}
                onChange={(e) => setBodyText(e.target.value)}
              />
            </FieldLabel>

            {/* Assinatura PEAR. EDUCATION / PEAR BRASIL */}
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200">
                <PenLine className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                Assinatura Oficial ({settings.companyName})
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSignatureMode('official')}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                    signatureMode === 'official'
                      ? 'bg-[#0B1F3A] text-white border-[#0B1F3A] dark:bg-blue-600 dark:border-blue-600'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Oficial (C. Borges)
                </button>
                <button
                  type="button"
                  onClick={() => setSignatureMode('typed')}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                    signatureMode === 'typed'
                      ? 'bg-[#0B1F3A] text-white border-[#0B1F3A] dark:bg-blue-600 dark:border-blue-600'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Digitar manualmente
                </button>
              </div>
              {signatureMode === 'official' ? (
                <div className="flex items-center justify-center bg-white rounded-lg border border-slate-200 p-2 h-14">
                  <img
                    src={officialSigPreview}
                    alt="Assinatura oficial C. Borges"
                    className="max-h-11 object-contain"
                  />
                </div>
              ) : (
                <FieldLabel label="Digite o nome / rubrica da assinatura">
                  <input
                    className={inputCls}
                    placeholder="Ex.: C. Borges"
                    value={signatureText}
                    onChange={(e) => setSignatureText(e.target.value)}
                  />
                </FieldLabel>
              )}
              <FieldLabel label="Cargo / identificação abaixo da assinatura">
                <input
                  className={inputCls}
                  value={signatureRole}
                  onChange={(e) => setSignatureRole(e.target.value)}
                />
              </FieldLabel>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                onClick={handleSaveDoc}
                disabled={saving}
                className={btnSecondary}
              >
                <Save className="w-4 h-4" />
                {saving ? 'Salvando...' : 'Salvar no histórico'}
              </button>
              <button
                type="button"
                onClick={() => {
                  void generatePdf({
                    docNumber,
                    title: selectedTemplate.title,
                    recipient: recipientName || 'Instituição',
                    cnpj: recipientCnpj,
                    city: recipientCity,
                    body: bodyText,
                    dateStr: new Date().toLocaleDateString('pt-BR'),
                    sigMode: signatureMode,
                    sigText: signatureText,
                    sigRole: signatureRole,
                  });
                }}
                className={btnPrimary}
              >
                <Download className="w-4 h-4" />
                Baixar PDF
              </button>
              <button type="button" onClick={() => window.print()} className={btnSecondary}>
                <Printer className="w-4 h-4" />
                Imprimir
              </button>
            </div>
          </div>

          {/* Live A4 Preview */}
          <div className="xl:col-span-7 bg-white text-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-sm overflow-hidden">
            <div className="bg-[#0B1F3A] text-white px-8 py-6 flex items-center justify-between gap-4">
              <div>
                <div className="text-xl font-extrabold tracking-tight" style={{ fontFamily: 'var(--font-display)' }}>
                  PEAR<span className="text-blue-400">.</span>{' '}
                  <span className="text-sm font-semibold tracking-[0.14em] text-slate-200">EDUCATION</span>
                </div>
                <p className="text-[11px] text-blue-200 mt-1">
                  {settings.companyName} · WhatsApp {settings.whatsappDisplay}
                </p>
              </div>
              <div className="text-right font-mono text-xs text-slate-300">
                <p className="font-bold text-white">Nº {docNumber}</p>
                <p>{new Date().toLocaleDateString('pt-BR')}</p>
              </div>
            </div>
            <div className="p-8 space-y-5 min-h-[520px] flex flex-col justify-between">
              <div className="space-y-4">
                <div className="border-b-2 border-blue-700 pb-2">
                  <h2 className="text-lg font-bold text-slate-900">{selectedTemplate.title}</h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Destinatário: <strong>{recipientName || '—'}</strong>
                    {recipientCnpj ? ` · CNPJ ${recipientCnpj}` : ''}
                    {recipientCity ? ` · ${recipientCity}` : ''}
                  </p>
                </div>
                <div className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                  {bodyText}
                </div>
              </div>
              <div className="pt-10 grid grid-cols-2 gap-10 text-center text-xs text-slate-600 items-end">
                <div>
                  <div className="h-14 flex items-end justify-center pb-1">
                    {signatureMode === 'official' ? (
                      <img
                        src={officialSigPreview}
                        alt="Assinatura C. Borges"
                        className="max-h-14 object-contain"
                      />
                    ) : (
                      <span
                        className="text-3xl font-bold text-slate-900 leading-none select-none"
                        style={{ fontFamily: '"Dancing Script", "Brush Script MT", Georgia, serif' }}
                      >
                        {signatureText || PEAR_DEFAULT_SIGNATURE_TEXT}
                      </span>
                    )}
                  </div>
                  <div className="border-t border-slate-400 pt-2">
                    <p className="font-bold text-slate-900">{settings.companyName}</p>
                    <p>{signatureRole || PEAR_DEFAULT_SIGNATURE_ROLE}</p>
                  </div>
                </div>
                <div>
                  <div className="h-14" />
                  <div className="border-t border-slate-400 pt-2">
                    <p className="font-bold text-slate-900">{recipientName || 'Instituição'}</p>
                    <p>Direção / Responsável Legal</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : history.length === 0 ? (
        <EmptyState
          title="Nenhum documento central emitido"
          description="Emita contratos, propostas, recibos ou termos LGPD para registrar o histórico da PEAR BRASIL."
          actionLabel="Emitir primeiro documento"
          onAction={() => setSub('editor')}
        />
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-950 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="text-left px-5 py-3">Nº</th>
                  <th className="text-left px-4 py-3">Documento</th>
                  <th className="text-left px-4 py-3">Destinatário</th>
                  <th className="text-left px-4 py-3">Data</th>
                  <th className="text-right px-5 py-3">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {history.map((d) => (
                  <tr key={d.id}>
                    <td className="px-5 py-3 font-mono text-xs font-semibold">{d.docNumber}</td>
                    <td className="px-4 py-3 font-medium">{d.templateTitle}</td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">{d.recipientName}</td>
                    <td className="px-4 py-3 text-xs">{formatDateBR(d.issuedAt)}</td>
                    <td className="px-5 py-3 text-right whitespace-nowrap space-x-3">
                      <button
                        onClick={() => {
                          void generatePdf({
                            docNumber: d.docNumber,
                            title: d.templateTitle,
                            recipient: d.recipientName,
                            cnpj: d.recipientCnpj,
                            city: d.recipientCity,
                            body: d.bodyText,
                            dateStr: formatDateBR(d.issuedAt),
                            sigMode: d.signatureMode || 'official',
                            sigText: d.signatureText || PEAR_DEFAULT_SIGNATURE_TEXT,
                            sigRole: d.signatureRole || PEAR_DEFAULT_SIGNATURE_ROLE,
                          });
                        }}
                        className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline"
                      >
                        <Download className="w-3.5 h-3.5 inline mr-1" />PDF
                      </button>
                      <button
                        onClick={async () => {
                          await deletePlatformDocument(d.id);
                          onToast('Documento removido do histórico.');
                          loadHistory();
                        }}
                        className="text-xs text-red-600 hover:underline"
                      >
                        <Trash2 className="w-3.5 h-3.5 inline" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
