/**
 * Catálogo oficial de profissões liberais para a Calculadora CBS & IBS (LC 214/2025).
 * Códigos LC 116, NBS, CST e cClassTrib extraídos diretamente do banco oficial da Receita Federal
 * (calculadora-rtc-regime-regular / calculadora-rtc-oficial.db).
 *
 * Arquitetura extensível: novas profissões (ex.: médicos, dentistas, fonoaudiólogos,
 * advogados [30% - cClassTrib 200052], engenheiros [30%], consultores [0% - cClassTrib 000001])
 * podem ser adicionadas aqui mantendo o motor fiscal 100% compatível.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.CalcProfessions = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var PROFESSIONS = [
    {
      id: 'fisioterapeuta',
      nome: 'Fisioterapeuta',
      nomeCurto: 'Fisioterapia',
      icone: '🦴',
      conselho: 'CREFITO',
      categoria: 'saude_anexo_iii',
      categoriaLabel: 'Saúde Humana · Anexo III (LC 214/2025)',
      lc116: '4.08',
      lc116Descricao: 'Terapia ocupacional, fisioterapia e fonoaudiologia.',
      nbs: '123019200',
      nbsDescricao: 'Serviços de fisioterapia',
      cst: '200',
      cClassTrib: '200029',
      cClassTribDescricao: 'Fornecimento dos serviços de saúde humana (Anexo III)',
      fundamentacaoLegal: 'Art. 130 e Anexo III da LC nº 214/2025 · Redução de 60% nas alíquotas da CBS e do IBS.',
      reducaoCbsPct: 60,
      reducaoIbsPct: 60,
      simplesNacional: {
        sujeitoFatorR: false,
        anexoPadrao: 'III',
        anexoSemFatorR: 'III',
        notaFatorR: 'Pela LC 123/2006 (Art. 18, § 5º-B, inciso XVI), a fisioterapia é tributada diretamente no Anexo III (a partir de 6%), independentemente do Fator R.'
      },
      custoConselhoPjMensalRef: 55.00,
      ativo: true,
      destaque: '60% de redução CBS/IBS'
    },
    {
      id: 'terapeuta_ocupacional',
      nome: 'Terapeuta Ocupacional',
      nomeCurto: 'Terapia Ocupacional',
      icone: '🧩',
      conselho: 'CREFITO',
      categoria: 'saude_anexo_iii',
      categoriaLabel: 'Saúde Humana · Anexo III (LC 214/2025)',
      lc116: '4.08',
      lc116Descricao: 'Terapia ocupacional, fisioterapia e fonoaudiologia.',
      nbs: '123019900',
      nbsDescricao: 'Outros serviços de saúde humana não classificados em subposições anteriores',
      cst: '200',
      cClassTrib: '200029',
      cClassTribDescricao: 'Fornecimento dos serviços de saúde humana (Anexo III)',
      fundamentacaoLegal: 'Art. 130 e Anexo III da LC nº 214/2025 · Redução de 60% nas alíquotas da CBS e do IBS (enquadramento objetivo no serviço de saúde humana).',
      reducaoCbsPct: 60,
      reducaoIbsPct: 60,
      simplesNacional: {
        sujeitoFatorR: true,
        anexoPadrao: 'III',
        anexoSemFatorR: 'V',
        notaFatorR: 'No Simples Nacional, Terapia Ocupacional sujeita-se ao Fator R: com folha/pró-labore ≥ 28% do faturamento vai para o Anexo III (a partir de 6%); abaixo de 28% vai para o Anexo V (a partir de 15,5%).'
      },
      custoConselhoPjMensalRef: 55.00,
      ativo: true,
      destaque: '60% de redução CBS/IBS'
    },
    {
      id: 'psicologo',
      nome: 'Psicólogo(a)',
      nomeCurto: 'Psicologia',
      icone: '🧠',
      conselho: 'CRP',
      categoria: 'saude_anexo_iii',
      categoriaLabel: 'Saúde Humana · Anexo III (LC 214/2025)',
      lc116: '4.16',
      lc116Descricao: 'Psicologia.',
      nbs: '123019800',
      nbsDescricao: 'Serviços de psicologia',
      cst: '200',
      cClassTrib: '200029',
      cClassTribDescricao: 'Fornecimento dos serviços de saúde humana (Anexo III)',
      fundamentacaoLegal: 'Art. 130 e Anexo III da LC nº 214/2025 · Redução de 60% nas alíquotas da CBS e do IBS.',
      reducaoCbsPct: 60,
      reducaoIbsPct: 60,
      simplesNacional: {
        sujeitoFatorR: true,
        anexoPadrao: 'III',
        anexoSemFatorR: 'V',
        notaFatorR: 'No Simples Nacional, Psicologia sujeita-se ao Fator R: com folha/pró-labore ≥ 28% do faturamento vai para o Anexo III (a partir de 6%); abaixo de 28% vai para o Anexo V (a partir de 15,5%).'
      },
      custoConselhoPjMensalRef: 60.00,
      ativo: true,
      destaque: '60% de redução CBS/IBS'
    }
  ];

  // Roadmap de próximas profissões já catalogadas segundo o banco oficial da Receita Federal (para expansão futura)
  var ROADMAP_PROFESSIONS = [
    { nome: 'Fonoaudiólogo(a) · Nutricionista · Médico(a) · Dentista', reducao: '60% (Anexo III · cClassTrib 200029)' },
    { nome: 'Advogado(a) · Engenheiro(a) · Arquiteto(a) · Contador(a)', reducao: '30% (Art. 127 · cClassTrib 200052)' },
    { nome: 'Consultores e Prestadores Gerais', reducao: '0% (Tributação Integral · cClassTrib 000001)' }
  ];

  function getById(id) {
    for (var i = 0; i < PROFESSIONS.length; i++) {
      if (PROFESSIONS[i].id === id) return PROFESSIONS[i];
    }
    return PROFESSIONS[0];
  }

  return {
    PROFESSIONS: PROFESSIONS,
    ROADMAP_PROFESSIONS: ROADMAP_PROFESSIONS,
    getById: getById
  };
});
