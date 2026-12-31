export interface DocumentTemplate {
  id: string;
  number: number;
  title: string;
  category: 'Secretaria' | 'Pedagógico' | 'Financeiro' | 'Administrativo';
  description: string;
  defaultBody: (ctx: DocumentContext) => string;
}

export interface DocumentContext {
  schoolName: string;
  schoolCnpj: string;
  schoolCity: string;
  schoolState: string;
  academicYear: string;
  studentName: string;
  studentCpf: string;
  studentBirthDate: string;
  enrollmentNumber: string;
  className: string;
  gradeLevel: string;
  shift: string;
  guardianName: string;
  recipientName: string;
  amount: string;
  referencePeriod: string;
  attendancePct: string;
  customObs: string;
}

export const DOCUMENT_TEMPLATES: DocumentTemplate[] = [
  // ================= SECRETARIA (14) =================
  {
    id: 'decl_matricula',
    number: 1,
    title: 'Declaração de Matrícula',
    category: 'Secretaria',
    description: 'Atesta vínculo regular de matrícula do estudante no ano letivo vigente.',
    defaultBody: (c) =>
      `Declaramos, para os devidos fins, que o(a) estudante ${c.studentName || '[NOME DO ALUNO]'}, portador(a) do CPF nº ${c.studentCpf || '[CPF]'}, nascido(a) em ${c.studentBirthDate || '[DATA DE NASCIMENTO]'}, sob matrícula nº ${c.enrollmentNumber || '[MATRÍCULA]'}, encontra-se regularmente matriculado(a) nesta instituição de ensino (${c.schoolName || '[ESCOLA]'}), no ano letivo de ${c.academicYear || '2026'}, cursando ${c.gradeLevel || '[SÉRIE/ANO]'} — Turma ${c.className || '[TURMA]'}, turno ${c.shift || '[TURNO]'}.\n\n${c.customObs ? `Observações: ${c.customObs}\n\n` : ''}Por ser expressão da verdade, firmamos a presente declaração.`,
  },
  {
    id: 'decl_frequencia',
    number: 2,
    title: 'Declaração de Frequência',
    category: 'Secretaria',
    description: 'Comprova frequência escolar registrada até a data de emissão.',
    defaultBody: (c) =>
      `Declaramos, para os fins que se fizerem necessários, que o(a) estudante ${c.studentName || '[NOME DO ALUNO]'}, matrícula nº ${c.enrollmentNumber || '[MATRÍCULA]'}, matriculado(a) em ${c.gradeLevel || '[SÉRIE/ANO]'} (${c.className || '[TURMA]'}) no ano letivo de ${c.academicYear || '2026'}, vem frequentando regularmente as atividades letivas com percentual de frequência apurado de ${c.attendancePct || '[PERCENTUAL]%'} até a presente data.\n\n${c.customObs ? `Observações: ${c.customObs}\n\n` : ''}Emitida a pedido do(a) interessado(a).`,
  },
  {
    id: 'decl_escolaridade',
    number: 3,
    title: 'Declaração de Escolaridade',
    category: 'Secretaria',
    description: 'Atesta nível e etapa de escolaridade cursada pelo estudante.',
    defaultBody: (c) =>
      `A Direção e a Secretaria da instituição ${c.schoolName || '[ESCOLA]'} declaram que ${c.studentName || '[NOME DO ALUNO]'}, nascido(a) em ${c.studentBirthDate || '[DATA DE NASCIMENTO]'}, CPF nº ${c.studentCpf || '[CPF]'}, encontra-se cursando regularmente o(a) ${c.gradeLevel || '[ETAPA/SÉRIE]'} (Turma ${c.className || '[TURMA]'}), turno ${c.shift || '[TURNO]'}, referente ao período letivo de ${c.academicYear || '2026'}.\n\n${c.customObs ? `Informações adicionais: ${c.customObs}` : ''}`,
  },
  {
    id: 'decl_transferencia',
    number: 4,
    title: 'Declaração de Transferência',
    category: 'Secretaria',
    description: 'Declaração provisória de transferência com prazo para emissão do histórico.',
    defaultBody: (c) =>
      `Declaramos que o(a) estudante ${c.studentName || '[NOME DO ALUNO]'}, matrícula nº ${c.enrollmentNumber || '[MATRÍCULA]'}, nascido(a) em ${c.studentBirthDate || '[DATA]'}, esteve regularmente matriculado(a) nesta instituição no ano letivo de ${c.academicYear || '2026'}, na etapa ${c.gradeLevel || '[SÉRIE/ANO]'}, tendo solicitado sua transferência nesta data.\n\nInformamos que o Histórico Escolar definitivo e a Ficha Individual serão expedidos no prazo regimental estabelecido pela secretaria escolar (até 30 dias úteis), ficando esta declaração válida para garantia de vaga.\n\n${c.customObs || ''}`,
  },
  {
    id: 'historico_escolar_resumo',
    number: 5,
    title: 'Histórico Escolar (Carta de Encaminhamento)',
    category: 'Secretaria',
    description: 'Use o módulo dedicado Histórico Escolar para matriz plurianual completa ou este documento como folha de encaminhamento.',
    defaultBody: (c) =>
      `Encaminhamos, em anexo, o Histórico Escolar oficial referente ao(à) estudante ${c.studentName || '[NOME DO ALUNO]'}, matrícula nº ${c.enrollmentNumber || '[MATRÍCULA]'}, CPF nº ${c.studentCpf || '[CPF]'}, referente às etapas cursadas até ${c.academicYear || '2026'}.\n\nNota: Para emissão da matriz curricular completa por disciplina e ano/série com cálculo automático de carga horária, utilize a aba "Histórico Escolar" no módulo de Documentos.\n\n${c.customObs || ''}`,
  },
  {
    id: 'ficha_individual',
    number: 6,
    title: 'Ficha Individual do Aluno',
    category: 'Secretaria',
    description: 'Resumo cadastral e de vida escolar do estudante.',
    defaultBody: (c) =>
      `FICHA INDIVIDUAL DE REGISTRO ESCOLAR\n\nEstudante: ${c.studentName || '[NOME]'}\nMatrícula: ${c.enrollmentNumber || '[MATRÍCULA]'}\nData de Nascimento: ${c.studentBirthDate || '[DATA]'}\nCPF: ${c.studentCpf || '[CPF]'}\nResponsável: ${c.guardianName || '[RESPONSÁVEL]'}\nEtapa/Série: ${c.gradeLevel || '[SÉRIE]'}\nTurma: ${c.className || '[TURMA]'} — Turno: ${c.shift || '[TURNO]'}\nAno Letivo: ${c.academicYear || '2026'}\nFrequência Apurada: ${c.attendancePct || '—'}\n\nRegistro de Observações Escolares:\n${c.customObs || 'Sem ocorrências registradas até a presente data.'}`,
  },
  {
    id: 'ata_escolar',
    number: 7,
    title: 'Ata Escolar',
    category: 'Secretaria',
    description: 'Registro formal de resultados finais, ocorrências ou atos da secretaria.',
    defaultBody: (c) =>
      `ATA DE REGISTRO ESCOLAR — ANO LETIVO ${c.academicYear || '2026'}\n\nAos dias de emissão deste documento, reuniram-se a Direção, Coordenação Pedagógica e Secretaria Escolar da instituição ${c.schoolName || '[ESCOLA]'}, situada em ${c.schoolCity || '[CIDADE]'}/${c.schoolState || '[UF]'}, para registrar os procedimentos relativos à turma ${c.className || '[TURMA]'} (${c.gradeLevel || '[SÉRIE/ANO]'}).\n\nDeliberações e Registros:\n${c.customObs || '[Descreva os fatos, estudantes avaliados e decisões tomadas.]'}\n\nNada mais havendo a tratar, lavrou-se a presente ata que vai assinada pelos presentes.`,
  },
  {
    id: 'certificado',
    number: 8,
    title: 'Certificado',
    category: 'Secretaria',
    description: 'Certificado de conclusão de etapa, curso ou participação.',
    defaultBody: (c) =>
      `CERTIFICADO\n\nA Direção da instituição ${c.schoolName || '[ESCOLA]'} confere o presente certificado a:\n\n${(c.studentName || '[NOME DO CONCLUINTE]').toUpperCase()}\n\npor haver concluído com êxito o(a) ${c.gradeLevel || '[ETAPA / CURSO]'}, referente ao período letivo de ${c.academicYear || '2026'}, cumprindo integralmente a carga horária e os requisitos pedagógicos estabelecidos no regimento escolar.\n\n${c.customObs || 'Documento sujeito à conferência nos arquivos da secretaria escolar.'}`,
  },
  {
    id: 'decl_conclusao',
    number: 9,
    title: 'Declaração de Conclusão',
    category: 'Secretaria',
    description: 'Atesta conclusão integral de etapa de ensino aguardando certificado/diploma.',
    defaultBody: (c) =>
      `Declaramos, para os devidos fins, que ${c.studentName || '[NOME DO ALUNO]'}, CPF nº ${c.studentCpf || '[CPF]'}, nascido(a) em ${c.studentBirthDate || '[DATA]'}, concluiu integralmente o(a) ${c.gradeLevel || '[ETAPA/SÉRIE]'} nesta instituição (${c.schoolName || '[ESCOLA]'}) no ano letivo de ${c.academicYear || '2026'}, encontrando-se apto(a) para prosseguimento de estudos.\n\nO respectivo Certificado e Histórico Escolar definitivo encontram-se em fase de expedição e registro.\n\n${c.customObs || ''}`,
  },
  {
    id: 'comprovante_matricula',
    number: 10,
    title: 'Comprovante de Matrícula',
    category: 'Secretaria',
    description: 'Comprovante imediato entregue ao responsável no ato da matrícula.',
    defaultBody: (c) =>
      `COMPROVANTE DE MATRÍCULA — ${c.academicYear || '2026'}\n\nConfirmamos o registro de matrícula do(a) estudante ${c.studentName || '[NOME DO ALUNO]'}, nº de matrícula ${c.enrollmentNumber || '[MATRÍCULA]'}, na turma ${c.className || '[TURMA]'} (${c.gradeLevel || '[SÉRIE/ANO]'}), turno ${c.shift || '[TURNO]'}.\n\nResponsável vinculado: ${c.guardianName || '[RESPONSÁVEL]'}.\n\n${c.customObs || 'Guarde este comprovante para futuras consultas junto à secretaria.'}`,
  },
  {
    id: 'termo_responsabilidade',
    number: 11,
    title: 'Termo de Responsabilidade',
    category: 'Secretaria',
    description: 'Compromisso de entrega de documentos e observância do regimento.',
    defaultBody: (c) =>
      `TERMO DE RESPONSABILIDADE E COMPROMISSO ESCOLAR\n\nEu, ${c.guardianName || '[NOME DO RESPONSÁVEL]'}, responsável legal pelo(a) estudante ${c.studentName || '[NOME DO ALUNO]'}, matrícula nº ${c.enrollmentNumber || '[MATRÍCULA]'}, assumo perante a instituição ${c.schoolName || '[ESCOLA]'} o compromisso de zelar pela frequência regular, pontualidade, observância do regimento escolar e entrega da documentação cadastral pendente.\n\n${c.customObs || 'Declaro estar ciente dos termos regimentais e comunicados institucionais.'}`,
  },
  {
    id: 'ficha_cadastral',
    number: 12,
    title: 'Ficha Cadastral',
    category: 'Secretaria',
    description: 'Consolidado cadastral do estudante e responsável para conferência.',
    defaultBody: (c) =>
      `FICHA CADASTRAL DO ESTUDANTE\n\nNome Completo: ${c.studentName || '[NOME]'}\nCPF: ${c.studentCpf || '[CPF]'}\nData de Nascimento: ${c.studentBirthDate || '[DATA]'}\nMatrícula: ${c.enrollmentNumber || '[MATRÍCULA]'}\nEtapa/Turma: ${c.gradeLevel || '[SÉRIE]'} — ${c.className || '[TURMA]'} (${c.shift || '[TURNO]'})\nResponsável Legal/Financeiro: ${c.guardianName || '[RESPONSÁVEL]'}\n\nTratamento de Dados (LGPD): Os dados registrados nesta ficha destinam-se exclusivamente às finalidades educacionais e administrativas da instituição.\n\n${c.customObs || ''}`,
  },
  {
    id: 'autorizacao_saida',
    number: 13,
    title: 'Autorização de Saída',
    category: 'Secretaria',
    description: 'Autorização formal de retirada ou saída do estudante.',
    defaultBody: (c) =>
      `AUTORIZAÇÃO DE SAÍDA / RETIRADA ESCOLAR\n\nEu, ${c.guardianName || '[NOME DO RESPONSÁVEL]'}, responsável legal pelo(a) estudante ${c.studentName || '[NOME DO ALUNO]'}, matrícula nº ${c.enrollmentNumber || '[MATRÍCULA]'}, turma ${c.className || '[TURMA]'}, autorizo junto à portaria e secretaria da instituição ${c.schoolName || '[ESCOLA]'} a saída/retirada do(a) estudante conforme condições abaixo:\n\n${c.customObs || '[Informe pessoas autorizadas, data/horário ou condição permanente.]'}\n\nAssumo integral responsabilidade pela ciência deste registro.`,
  },
  {
    id: 'decl_quitacao_sec',
    number: 14,
    title: 'Declaração de Quitação (Secretaria)',
    category: 'Secretaria',
    description: 'Declaração de adimplência para fins de matrícula ou transferência.',
    defaultBody: (c) =>
      `Declaramos, para os fins previstos em lei, que até a presente data não constam pendências financeiras relativas às mensalidades escolares do(a) estudante ${c.studentName || '[NOME DO ALUNO]'}, matrícula nº ${c.enrollmentNumber || '[MATRÍCULA]'}, sob responsabilidade financeira de ${c.guardianName || '[RESPONSÁVEL]'}, referente ao período ${c.referencePeriod || c.academicYear || '2026'}.\n\n${c.customObs || 'Esta declaração não quita débitos futuros não vencidos.'}`,
  },

  // ================= PEDAGÓGICO (7) =================
  {
    id: 'boletim_modelo',
    number: 15,
    title: 'Boletim Escolar (Resumo Textual)',
    category: 'Pedagógico',
    description: 'Use a aba "Boletim Escolar" para tabela automática de notas e médias.',
    defaultBody: (c) =>
      `RESUMO DE DESEMPENHO — BOLETIM ESCOLAR\n\nEstudante: ${c.studentName || '[NOME]'}\nTurma: ${c.className || '[TURMA]'} — ${c.gradeLevel || '[SÉRIE]'}\nPeríodo: ${c.referencePeriod || c.academicYear || '2026'}\nFrequência Global: ${c.attendancePct || '—'}\n\n${c.customObs || 'Consulte a visualização tabular completa no módulo "Avaliações e Boletins" ou na aba "Boletim" deste gerador.'}`,
  },
  {
    id: 'relatorio_individual',
    number: 16,
    title: 'Relatório Individual do Aluno',
    category: 'Pedagógico',
    description: 'Síntese pedagógica de evolução cognitiva, socioemocional e participativa.',
    defaultBody: (c) =>
      `RELATÓRIO INDIVIDUAL DE ACOMPANHAMENTO\n\nEstudante: ${c.studentName || '[NOME DO ALUNO]'}\nTurma: ${c.className || '[TURMA]'} (${c.gradeLevel || '[SÉRIE]'})\nPeríodo Avaliado: ${c.referencePeriod || '1º Semestre / 2026'}\n\nSíntese Pedagógica:\n${c.customObs || 'O(a) estudante apresenta evolução compatível com os objetivos de aprendizagem previstos para a etapa, participando das atividades propostas e mantendo boa integração com o grupo escolar.'}`,
  },
  {
    id: 'parecer_descritivo',
    number: 17,
    title: 'Parecer Descritivo',
    category: 'Pedagógico',
    description: 'Parecer qualitativo alinhado à BNCC (Educação Infantil / Anos Iniciais).',
    defaultBody: (c) =>
      `PARECER DESCRITIVO DE APRENDIZAGEM\n\nEstudante: ${c.studentName || '[NOME DO ALUNO]'}\nEtapa/Turma: ${c.gradeLevel || '[ETAPA]'} — ${c.className || '[TURMA]'}\nReferência: ${c.referencePeriod || 'Bimestre / 2026'}\n\nAspectos Desenvolvidos e Recomendações:\n${c.customObs || '[Descreva avanços em linguagem, convivência, autonomia, raciocínio lógico-matemático e próximos passos pedagógicos.]'}`,
  },
  {
    id: 'relatorio_aprendizagem',
    number: 18,
    title: 'Relatório de Aprendizagem',
    category: 'Pedagógico',
    description: 'Mapeamento de habilidades consolidadas e em desenvolvimento.',
    defaultBody: (c) =>
      `RELATÓRIO DE APRENDIZAGEM E HABILIDADES\n\nEstudante: ${c.studentName || '[NOME DO ALUNO]'}\nTurma: ${c.className || '[TURMA]'}\nPeríodo: ${c.referencePeriod || '2026'}\n\nDiagnóstico de Habilidades:\n${c.customObs || '[Registre as competências consolidadas, pontos de atenção e plano de apoio pedagógico recomendado.]'}`,
  },
  {
    id: 'plano_aula_doc',
    number: 19,
    title: 'Plano de Aula',
    category: 'Pedagógico',
    description: 'Documento formal de planejamento docente com referência à BNCC.',
    defaultBody: (c) =>
      `PLANO DE AULA — ALINHADO À BNCC\n\nTurma: ${c.className || '[TURMA]'} — Etapa: ${c.gradeLevel || '[SÉRIE]'}\nAno Letivo: ${c.academicYear || '2026'}\n\nObjetivos de Aprendizagem, Metodologia e Avaliação:\n${c.customObs || '[Preencha código BNCC, tema, recursos didáticos, desenvolvimento da aula e critérios de avaliação.]'}`,
  },
  {
    id: 'ata_conselho_classe',
    number: 20,
    title: 'Ata de Conselho de Classe',
    category: 'Pedagógico',
    description: 'Registro oficial das deliberações docentes sobre turmas e estudantes.',
    defaultBody: (c) =>
      `ATA DE CONSELHO DE CLASSE\n\nTurma: ${c.className || '[TURMA]'} (${c.gradeLevel || '[SÉRIE]'})\nPeríodo de Referência: ${c.referencePeriod || c.academicYear || '2026'}\n\nDeliberações Pedagógicas e Encaminhamentos:\n${c.customObs || '[Descreva a análise coletiva da turma, casos de recuperação/acompanhamento e metas para o próximo período.]'}`,
  },
  {
    id: 'ocorrencia_pedagogica',
    number: 21,
    title: 'Registro de Ocorrência Pedagógica',
    category: 'Pedagógico',
    description: 'Comunicação formal de acompanhamento disciplinar ou pedagógico.',
    defaultBody: (c) =>
      `REGISTRO DE OCORRÊNCIA PEDAGÓGICA\n\nEstudante: ${c.studentName || '[NOME DO ALUNO]'}\nTurma: ${c.className || '[TURMA]'}\nResponsável: ${c.guardianName || '[RESPONSÁVEL]'}\n\nDescrição Objetiva do Fato e Encaminhamento:\n${c.customObs || '[Registre de forma neutra, respeitosa e objetiva o ocorrido e a orientação educativa realizada.]'}`,
  },

  // ================= FINANCEIRO (5) =================
  {
    id: 'recibo_pagamento',
    number: 22,
    title: 'Recibo de Pagamento',
    category: 'Financeiro',
    description: 'Comprovante de quitação de mensalidade, taxa ou matrícula escolar.',
    defaultBody: (c) =>
      `RECIBO DE PAGAMENTO\n\nRecebemos de ${c.guardianName || c.recipientName || '[NOME DO PAGADOR]'}, referente ao(à) estudante ${c.studentName || '[NOME DO ALUNO]'} (Matrícula: ${c.enrollmentNumber || '[MATRÍCULA]'}), a importância de R$ ${c.amount || '[VALOR]'}, correspondente a ${c.referencePeriod || '[COMPETÊNCIA / DESCRIÇÃO]'}.\n\n${c.customObs ? `Observações: ${c.customObs}\n\n` : ''}Para maior clareza, firmamos o presente recibo.`,
  },
  {
    id: 'decl_quitacao_fin',
    number: 23,
    title: 'Declaração Anual de Quitação',
    category: 'Financeiro',
    description: 'Quitação anual de débitos conforme Lei nº 12.007/2009.',
    defaultBody: (c) =>
      `DECLARAÇÃO DE QUITAÇÃO ANUAL DE DÉBITOS\n(Nos termos da Lei Federal nº 12.007/2009)\n\nA instituição ${c.schoolName || '[ESCOLA]'}, inscrita no CNPJ nº ${c.schoolCnpj || '[CNPJ]'}, declara que os débitos referentes às mensalidades escolares do ano letivo de ${c.referencePeriod || c.academicYear || '2026'}, vinculados ao(à) estudante ${c.studentName || '[NOME DO ALUNO]'} sob responsabilidade financeira de ${c.guardianName || '[RESPONSÁVEL]'}, encontram-se integralmente quitados.\n\n${c.customObs || 'Esta declaração substitui os comprovantes mensais de pagamento do período indicado.'}`,
  },
  {
    id: 'extrato_financeiro',
    number: 24,
    title: 'Extrato Financeiro do Responsável',
    category: 'Financeiro',
    description: 'Demonstrativo consolidado de pagamentos e pendências.',
    defaultBody: (c) =>
      `EXTRATO FINANCEIRO CONSOLIDADO\n\nResponsável Financeiro: ${c.guardianName || '[RESPONSÁVEL]'}\nEstudante: ${c.studentName || '[NOME DO ALUNO]'}\nPeríodo Consultado: ${c.referencePeriod || c.academicYear || '2026'}\n\nResumo:\n${c.customObs || '[Informe os lançamentos quitados, valores pendentes, bolsas/descontos aplicados e vencimentos.]'}`,
  },
  {
    id: 'demonstrativo_mensalidades',
    number: 25,
    title: 'Demonstrativo de Mensalidades',
    category: 'Financeiro',
    description: 'Detalhamento de competências para imposto de renda ou conferência.',
    defaultBody: (c) =>
      `DEMONSTRATIVO DE MENSALIDADES ESCOLARES\n\nDeclaramos, para fins de comprovação e conferência (inclusive declaração anual de imposto de renda, quando aplicável), os valores pagos pelo(a) responsável ${c.guardianName || '[RESPONSÁVEL]'} em favor do(a) estudante ${c.studentName || '[NOME DO ALUNO]'}, no total de R$ ${c.amount || '[VALOR TOTAL]'}, referente ao período de ${c.referencePeriod || c.academicYear || '2026'}.\n\n${c.customObs || ''}`,
  },
  {
    id: 'termo_negociacao',
    number: 26,
    title: 'Termo de Negociação Financeira',
    category: 'Financeiro',
    description: 'Formalização de acordo e parcelamento de valores em aberto.',
    defaultBody: (c) =>
      `TERMO DE ACORDO E NEGOCIAÇÃO DE DÉBITOS\n\nDe um lado, ${c.schoolName || '[ESCOLA]'}, CNPJ ${c.schoolCnpj || '[CNPJ]'}; de outro, ${c.guardianName || '[RESPONSÁVEL FINANCEIRO]'}, responsável pelo(a) estudante ${c.studentName || '[NOME DO ALUNO]'}.\n\nValor negociado: R$ ${c.amount || '[VALOR]'}\nCompetências abrangidas: ${c.referencePeriod || '[COMPETÊNCIAS]'}\nCondições do acordo:\n${c.customObs || '[Descreva número de parcelas, datas de vencimento, descontos e encargos acordados.]'}`,
  },

  // ================= ADMINISTRATIVO (7) =================
  {
    id: 'oficio',
    number: 27,
    title: 'Ofício',
    category: 'Administrativo',
    description: 'Correspondência institucional externa formal.',
    defaultBody: (c) =>
      `Ao(À) Sr(a). ${c.recipientName || '[DESTINATÁRIO / ÓRGÃO]'}\n\nAssunto: ${c.referencePeriod || '[ASSUNTO DO OFÍCIO]'}\n\nPrezado(a) Senhor(a),\n\n${c.customObs || '[Redija aqui o conteúdo formal da solicitação, informação ou encaminhamento institucional.]'}\n\nAtenciosamente,`,
  },
  {
    id: 'memorando',
    number: 28,
    title: 'Memorando',
    category: 'Administrativo',
    description: 'Comunicação interna direta entre setores escolares.',
    defaultBody: (c) =>
      `MEMORANDO INTERNO\n\nPara: ${c.recipientName || '[SETOR / DESTINATÁRIO]'}\nAssunto: ${c.referencePeriod || '[ASSUNTO]'}\n\n${c.customObs || '[Descreva a orientação, solicitação ou comunicado interno.]'}`,
  },
  {
    id: 'circular',
    number: 29,
    title: 'Circular',
    category: 'Administrativo',
    description: 'Diretriz oficial distribuída a toda a equipe ou famílias.',
    defaultBody: (c) =>
      `CIRCULAR INSTITUCIONAL\n\nAos(Às): ${c.recipientName || 'Pais, Responsáveis, Estudantes e Equipe Escolar'}\nAssunto: ${c.referencePeriod || '[ASSUNTO DA CIRCULAR]'}\n\nInformamos que:\n${c.customObs || '[Insira as orientações gerais, datas importantes e procedimentos.]'}`,
  },
  {
    id: 'comunicado',
    number: 30,
    title: 'Comunicado Oficial',
    category: 'Administrativo',
    description: 'Aviso oficial impresso ou em PDF com papel timbrado da escola.',
    defaultBody: (c) =>
      `COMUNICADO OFICIAL\n\nPrezados(as) ${c.recipientName || 'Responsáveis e Estudantes'},\n\n${c.customObs || '[Escreva a mensagem do comunicado com clareza e objetividade.]'}\n\nContamos com a habitual colaboração de todos.`,
  },
  {
    id: 'convocacao',
    number: 31,
    title: 'Convocação',
    category: 'Administrativo',
    description: 'Convocação formal para reunião, entrega de boletim ou assembleia.',
    defaultBody: (c) =>
      `CONVOCAÇÃO\n\nConvocamos ${c.recipientName || c.guardianName || '[NOME / TURMA]'} a comparecer nesta instituição (${c.schoolName || '[ESCOLA]'}) para tratar de assunto de relevante interesse relativo a ${c.studentName || c.referencePeriod || '[PAUTA]'}.\n\nData, horário e local:\n${c.customObs || '[Informe data, horário e sala.]'}`,
  },
  {
    id: 'ata_reuniao',
    number: 32,
    title: 'Ata de Reunião',
    category: 'Administrativo',
    description: 'Registro formal de pautas, participantes e decisões administrativas.',
    defaultBody: (c) =>
      `ATA DE REUNIÃO ADMINISTRATIVA\n\nPauta: ${c.referencePeriod || '[ASSUNTO DA REUNIÃO]'}\nParticipantes: ${c.recipientName || '[LISTA DE PARTICIPANTES]'}\n\nSíntese das Discussões e Encaminhamentos:\n${c.customObs || '[Descreva os tópicos debatidos, decisões tomadas e responsáveis por cada ação.]'}`,
  },
  {
    id: 'relatorio_administrativo',
    number: 33,
    title: 'Relatório Administrativo',
    category: 'Administrativo',
    description: 'Relatório executivo de atividades, indicadores e ocorrências.',
    defaultBody: (c) =>
      `RELATÓRIO ADMINISTRATIVO — ${c.referencePeriod || c.academicYear || '2026'}\n\nDestinatário: ${c.recipientName || 'Direção Geral / Mantenedora'}\n\nResumo Executivo:\n${c.customObs || '[Apresente os resultados consolidados do período, ações realizadas e recomendações estratégicas.]'}`,
  },
];

export const BNCC_DEFAULT_SUBJECTS = [
  { name: 'Língua Portuguesa', code: 'LP', area: 'Linguagens' as const, workloadHours: 160 },
  { name: 'Matemática', code: 'MAT', area: 'Matemática' as const, workloadHours: 160 },
  { name: 'Ciências', code: 'CIE', area: 'Ciências da Natureza' as const, workloadHours: 80 },
  { name: 'História', code: 'HIS', area: 'Ciências Humanas' as const, workloadHours: 80 },
  { name: 'Geografia', code: 'GEO', area: 'Ciências Humanas' as const, workloadHours: 80 },
  { name: 'Arte', code: 'ART', area: 'Linguagens' as const, workloadHours: 40 },
  { name: 'Educação Física', code: 'EDF', area: 'Linguagens' as const, workloadHours: 80 },
  { name: 'Língua Inglesa', code: 'ING', area: 'Linguagens' as const, workloadHours: 80 },
  { name: 'Ensino Religioso', code: 'ENR', area: 'Ensino Religioso' as const, workloadHours: 40 },
  { name: 'Projeto de Vida', code: 'PDV', area: 'Parte Diversificada' as const, workloadHours: 40 },
];
