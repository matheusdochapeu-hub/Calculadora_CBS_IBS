/**
 * Catálogo oficial de profissões liberais para a Calculadora CBS & IBS (LC 214/2025).
 * Todos os códigos LC 116, NBS, CST, cClassTrib e percentuais de redução foram extraídos
 * diretamente do banco oficial da Receita Federal (calculadora-rtc-regime-regular / calculadora-rtc-oficial.db).
 *
 * Grupos tributários LC 214/2025:
 *  - saude_60:        Anexo III · Art. 130 (CST 200 · cClassTrib 200029) -> 60% de redução (paga 40%)
 *  - intelectual_30:  Art. 127 (CST 200 · cClassTrib 200052)            -> 30% de redução (paga 70%)
 *  - padrao_0:        Regra Geral (CST 000 · cClassTrib 000001)         -> 0% de redução (paga 100%)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.CalcProfessions = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var CATEGORIES = [
    { id: 'all', label: 'Todas (15)', badge: '15' },
    { id: 'saude_60', label: '🩺 Saúde (-60%)', badge: '8' },
    { id: 'intelectual_30', label: '📐 Intelectuais (-30%)', badge: '5' },
    { id: 'padrao_0', label: '💼 Padrão (0%)', badge: '2' }
  ];

  var PROFESSIONS = [
    /* ================= SAÚDE HUMANA — REDUÇÃO 60% (ANEXO III · cClassTrib 200029) ================= */
    {
      id: 'fisioterapeuta',
      nome: 'Fisioterapeuta',
      nomeCurto: 'Fisioterapia',
      icone: '🦵',
      conselho: 'CREFITO',
      categoria: 'saude_60',
      categoriaCurta: 'Saúde (-60%)',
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
        sujeitoFatorR: true,
        anexoFixo: null,
        anexoPadrao: 'III',
        anexoSemFatorR: 'V',
        notaFatorR: 'Pela LC 123/2006 (Art. 18, § 5º-B, XVI c/c § 5º-M, I), a fisioterapia sujeita-se ao Fator R: com folha/pró-labore ≥ 28% vai para o Anexo III (a partir de 6%); abaixo de 28% vai para o Anexo V (a partir de 15,5%).'
      },
      custoConselhoPjMensalRef: 55.00,
      destaque: '-60% CBS/IBS'
    },
    {
      id: 'terapeuta_ocupacional',
      nome: 'Terapeuta Ocupacional',
      nomeCurto: 'Terapia Ocupacional',
      icone: '🧩',
      conselho: 'CREFITO',
      categoria: 'saude_60',
      categoriaCurta: 'Saúde (-60%)',
      categoriaLabel: 'Saúde Humana · Anexo III (LC 214/2025)',
      lc116: '4.08',
      lc116Descricao: 'Terapia ocupacional, fisioterapia e fonoaudiologia.',
      nbs: '123019900',
      nbsDescricao: 'Outros serviços de saúde humana não classificados em subposições anteriores',
      cst: '200',
      cClassTrib: '200029',
      cClassTribDescricao: 'Fornecimento dos serviços de saúde humana (Anexo III)',
      fundamentacaoLegal: 'Art. 130 e Anexo III da LC nº 214/2025 · Redução de 60% nas alíquotas da CBS e do IBS.',
      reducaoCbsPct: 60,
      reducaoIbsPct: 60,
      simplesNacional: {
        sujeitoFatorR: true,
        anexoFixo: null,
        anexoPadrao: 'III',
        anexoSemFatorR: 'V',
        notaFatorR: 'No Simples Nacional, Terapia Ocupacional sujeita-se ao Fator R: com folha/pró-labore ≥ 28% vai para o Anexo III (a partir de 6%); abaixo de 28% vai para o Anexo V (a partir de 15,5%).'
      },
      custoConselhoPjMensalRef: 55.00,
      destaque: '-60% CBS/IBS'
    },
    {
      id: 'psicologo',
      nome: 'Psicólogo(a)',
      nomeCurto: 'Psicologia',
      icone: '🧠',
      conselho: 'CRP',
      categoria: 'saude_60',
      categoriaCurta: 'Saúde (-60%)',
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
        anexoFixo: null,
        anexoPadrao: 'III',
        anexoSemFatorR: 'V',
        notaFatorR: 'No Simples Nacional, Psicologia sujeita-se ao Fator R: com folha/pró-labore ≥ 28% vai para o Anexo III (a partir de 6%); abaixo de 28% vai para o Anexo V (a partir de 15,5%).'
      },
      custoConselhoPjMensalRef: 60.00,
      destaque: '-60% CBS/IBS'
    },
    {
      id: 'medico',
      nome: 'Médico(a)',
      nomeCurto: 'Medicina',
      icone: '🩺',
      conselho: 'CRM',
      categoria: 'saude_60',
      categoriaCurta: 'Saúde (-60%)',
      categoriaLabel: 'Saúde Humana · Anexo III (LC 214/2025)',
      lc116: '4.01',
      lc116Descricao: 'Medicina e biomedicina.',
      nbs: '123012200',
      nbsDescricao: 'Serviços médicos especializados',
      cst: '200',
      cClassTrib: '200029',
      cClassTribDescricao: 'Fornecimento dos serviços de saúde humana (Anexo III)',
      fundamentacaoLegal: 'Art. 130 e Anexo III da LC nº 214/2025 · Redução de 60% nas alíquotas da CBS e do IBS.',
      reducaoCbsPct: 60,
      reducaoIbsPct: 60,
      simplesNacional: {
        sujeitoFatorR: true,
        anexoFixo: null,
        anexoPadrao: 'III',
        anexoSemFatorR: 'V',
        notaFatorR: 'Medicina no Simples Nacional sujeita-se ao Fator R: com pró-labore/folha ≥ 28% do faturamento entra no Anexo III (6%); abaixo de 28% cai no Anexo V (15,5%).'
      },
      custoConselhoPjMensalRef: 80.00,
      destaque: '-60% CBS/IBS'
    },
    {
      id: 'dentista',
      nome: 'Dentista / Odontólogo(a)',
      nomeCurto: 'Odontologia',
      icone: '🦷',
      conselho: 'CRO',
      categoria: 'saude_60',
      categoriaCurta: 'Saúde (-60%)',
      categoriaLabel: 'Saúde Humana · Anexo III (LC 214/2025)',
      lc116: '4.12',
      lc116Descricao: 'Odontologia.',
      nbs: '123012300',
      nbsDescricao: 'Serviços odontológicos',
      cst: '200',
      cClassTrib: '200029',
      cClassTribDescricao: 'Fornecimento dos serviços de saúde humana (Anexo III)',
      fundamentacaoLegal: 'Art. 130 e Anexo III da LC nº 214/2025 · Redução de 60% nas alíquotas da CBS e do IBS.',
      reducaoCbsPct: 60,
      reducaoIbsPct: 60,
      simplesNacional: {
        sujeitoFatorR: true,
        anexoFixo: null,
        anexoPadrao: 'III',
        anexoSemFatorR: 'V',
        notaFatorR: 'Odontologia no Simples Nacional sujeita-se ao Fator R: com folha/pró-labore ≥ 28% vai para o Anexo III (6%); abaixo de 28% vai para o Anexo V (15,5%).'
      },
      custoConselhoPjMensalRef: 65.00,
      destaque: '-60% CBS/IBS'
    },
    {
      id: 'fonoaudiologo',
      nome: 'Fonoaudiólogo(a)',
      nomeCurto: 'Fonoaudiologia',
      icone: '🗣️',
      conselho: 'CREFONO',
      categoria: 'saude_60',
      categoriaCurta: 'Saúde (-60%)',
      categoriaLabel: 'Saúde Humana · Anexo III (LC 214/2025)',
      lc116: '4.08',
      lc116Descricao: 'Terapia ocupacional, fisioterapia e fonoaudiologia.',
      nbs: '123019900',
      nbsDescricao: 'Outros serviços de saúde humana não classificados em subposições anteriores',
      cst: '200',
      cClassTrib: '200029',
      cClassTribDescricao: 'Fornecimento dos serviços de saúde humana (Anexo III)',
      fundamentacaoLegal: 'Art. 130 e Anexo III da LC nº 214/2025 · Redução de 60% nas alíquotas da CBS e do IBS.',
      reducaoCbsPct: 60,
      reducaoIbsPct: 60,
      simplesNacional: {
        sujeitoFatorR: true,
        anexoFixo: null,
        anexoPadrao: 'III',
        anexoSemFatorR: 'V',
        notaFatorR: 'Pela LC 123/2006 (Art. 18, § 5º-B, XXI c/c § 5º-M, I), a fonoaudiologia sujeita-se ao Fator R: com folha/pró-labore ≥ 28% vai para o Anexo III (a partir de 6%); abaixo de 28% vai para o Anexo V (a partir de 15,5%).'
      },
      custoConselhoPjMensalRef: 50.00,
      destaque: '-60% CBS/IBS'
    },
    {
      id: 'nutricionista',
      nome: 'Nutricionista',
      nomeCurto: 'Nutrição',
      icone: '🥗',
      conselho: 'CRN',
      categoria: 'saude_60',
      categoriaCurta: 'Saúde (-60%)',
      categoriaLabel: 'Saúde Humana · Anexo III (LC 214/2025)',
      lc116: '4.10',
      lc116Descricao: 'Nutrição.',
      nbs: '123019900',
      nbsDescricao: 'Outros serviços de saúde humana não classificados em subposições anteriores',
      cst: '200',
      cClassTrib: '200029',
      cClassTribDescricao: 'Fornecimento dos serviços de saúde humana (Anexo III)',
      fundamentacaoLegal: 'Art. 130 e Anexo III da LC nº 214/2025 · Redução de 60% nas alíquotas da CBS e do IBS.',
      reducaoCbsPct: 60,
      reducaoIbsPct: 60,
      simplesNacional: {
        sujeitoFatorR: true,
        anexoFixo: null,
        anexoPadrao: 'III',
        anexoSemFatorR: 'V',
        notaFatorR: 'Nutrição no Simples Nacional sujeita-se ao Fator R: com pró-labore/folha ≥ 28% entra no Anexo III (6%); abaixo de 28% vai para o Anexo V (15,5%).'
      },
      custoConselhoPjMensalRef: 50.00,
      destaque: '-60% CBS/IBS'
    },
    {
      id: 'enfermeiro',
      nome: 'Enfermeiro(a)',
      nomeCurto: 'Enfermagem',
      icone: '💉',
      conselho: 'COREN',
      categoria: 'saude_60',
      categoriaCurta: 'Saúde (-60%)',
      categoriaLabel: 'Saúde Humana · Anexo III (LC 214/2025)',
      lc116: '4.06',
      lc116Descricao: 'Enfermagem, inclusive serviços auxiliares.',
      nbs: '123019100',
      nbsDescricao: 'Serviços de enfermagem',
      cst: '200',
      cClassTrib: '200029',
      cClassTribDescricao: 'Fornecimento dos serviços de saúde humana (Anexo III)',
      fundamentacaoLegal: 'Art. 130 e Anexo III da LC nº 214/2025 · Redução de 60% nas alíquotas da CBS e do IBS.',
      reducaoCbsPct: 60,
      reducaoIbsPct: 60,
      simplesNacional: {
        sujeitoFatorR: true,
        anexoFixo: null,
        anexoPadrao: 'III',
        anexoSemFatorR: 'V',
        notaFatorR: 'Enfermagem no Simples Nacional sujeita-se ao Fator R: com folha/pró-labore ≥ 28% entra no Anexo III (6%); abaixo de 28% vai para o Anexo V (15,5%).'
      },
      custoConselhoPjMensalRef: 45.00,
      destaque: '-60% CBS/IBS'
    },

    /* ============ PROFISSÕES INTELECTUAIS — REDUÇÃO 30% (ART. 127 · cClassTrib 200052) ============ */
    {
      id: 'advogado',
      nome: 'Advogado(a)',
      nomeCurto: 'Advocacia',
      icone: '⚖️',
      conselho: 'OAB',
      categoria: 'intelectual_30',
      categoriaCurta: 'Intelectual (-30%)',
      categoriaLabel: 'Profissão Intelectual · Art. 127 (LC 214/2025)',
      lc116: '17.14',
      lc116Descricao: 'Advocacia.',
      nbs: '113012000',
      nbsDescricao: 'Serviços de representação e consultoria jurídica em outras áreas do direito',
      cst: '200',
      cClassTrib: '200052',
      cClassTribDescricao: 'Prestação de serviços de profissões intelectuais',
      fundamentacaoLegal: 'Art. 127 da LC nº 214/2025 · Redução de 30% nas alíquotas da CBS e do IBS para profissões intelectuais regulamentadas.',
      reducaoCbsPct: 30,
      reducaoIbsPct: 30,
      simplesNacional: {
        sujeitoFatorR: false,
        anexoFixo: 'IV',
        anexoPadrao: 'IV',
        anexoSemFatorR: 'IV',
        notaFatorR: 'Serviços advocatícios (Sociedade Unipessoal de Advocacia) são tributados no Anexo IV do Simples Nacional (a partir de 4,50%), porém a CPP Patronal de 20% sobre o Pró-labore é recolhida fora do DAS.'
      },
      custoConselhoPjMensalRef: 95.00,
      destaque: '-30% CBS/IBS'
    },
    {
      id: 'engenheiro',
      nome: 'Engenheiro(a)',
      nomeCurto: 'Engenharia',
      icone: '📐',
      conselho: 'CREA',
      categoria: 'intelectual_30',
      categoriaCurta: 'Intelectual (-30%)',
      categoriaLabel: 'Profissão Intelectual · Art. 127 (LC 214/2025)',
      lc116: '7.01',
      lc116Descricao: 'Engenharia, agronomia, agrimensura, arquitetura, geologia, urbanismo, paisagismo e congêneres.',
      nbs: '114031000',
      nbsDescricao: 'Serviços de consultoria em engenharia',
      cst: '200',
      cClassTrib: '200052',
      cClassTribDescricao: 'Prestação de serviços de profissões intelectuais',
      fundamentacaoLegal: 'Art. 127 da LC nº 214/2025 · Redução de 30% nas alíquotas da CBS e do IBS para profissões intelectuais regulamentadas.',
      reducaoCbsPct: 30,
      reducaoIbsPct: 30,
      simplesNacional: {
        sujeitoFatorR: true,
        anexoFixo: null,
        anexoPadrao: 'III',
        anexoSemFatorR: 'V',
        notaFatorR: 'Engenharia no Simples Nacional sujeita-se ao Fator R: com pró-labore/folha ≥ 28% entra no Anexo III (6%); abaixo de 28% vai para o Anexo V (15,5%).'
      },
      custoConselhoPjMensalRef: 65.00,
      destaque: '-30% CBS/IBS'
    },
    {
      id: 'arquiteto',
      nome: 'Arquiteto(a)',
      nomeCurto: 'Arquitetura',
      icone: '🏛️',
      conselho: 'CAU',
      categoria: 'intelectual_30',
      categoriaCurta: 'Intelectual (-30%)',
      categoriaLabel: 'Profissão Intelectual · Art. 127 (LC 214/2025)',
      lc116: '7.01',
      lc116Descricao: 'Engenharia, agronomia, agrimensura, arquitetura, geologia, urbanismo, paisagismo e congêneres.',
      nbs: '114021200',
      nbsDescricao: 'Serviços de arquitetura para projetos de construções residenciais',
      cst: '200',
      cClassTrib: '200052',
      cClassTribDescricao: 'Prestação de serviços de profissões intelectuais',
      fundamentacaoLegal: 'Art. 127 da LC nº 214/2025 · Redução de 30% nas alíquotas da CBS e do IBS para profissões intelectuais regulamentadas.',
      reducaoCbsPct: 30,
      reducaoIbsPct: 30,
      simplesNacional: {
        sujeitoFatorR: true,
        anexoFixo: null,
        anexoPadrao: 'III',
        anexoSemFatorR: 'V',
        notaFatorR: 'Arquitetura e Urbanismo no Simples Nacional sujeitam-se ao Fator R: com folha/pró-labore ≥ 28% vai para o Anexo III (6%); abaixo de 28% cai no Anexo V (15,5%).'
      },
      custoConselhoPjMensalRef: 65.00,
      destaque: '-30% CBS/IBS'
    },
    {
      id: 'contador',
      nome: 'Contador(a)',
      nomeCurto: 'Contabilidade',
      icone: '📊',
      conselho: 'CRC',
      categoria: 'intelectual_30',
      categoriaCurta: 'Intelectual (-30%)',
      categoriaLabel: 'Profissão Intelectual · Art. 127 (LC 214/2025)',
      lc116: '17.19',
      lc116Descricao: 'Contabilidade, inclusive serviços técnicos e auxiliares.',
      nbs: '113022100',
      nbsDescricao: 'Serviços de contabilidade',
      cst: '200',
      cClassTrib: '200052',
      cClassTribDescricao: 'Prestação de serviços de profissões intelectuais',
      fundamentacaoLegal: 'Art. 127 da LC nº 214/2025 · Redução de 30% nas alíquotas da CBS e do IBS para profissões intelectuais regulamentadas.',
      reducaoCbsPct: 30,
      reducaoIbsPct: 30,
      simplesNacional: {
        sujeitoFatorR: false,
        anexoFixo: null,
        anexoPadrao: 'III',
        anexoSemFatorR: 'III',
        notaFatorR: 'Escritórios de contabilidade são tributados diretamente no Anexo III (6%) pela LC 123/2006 (Art. 18, § 5º-B, inciso XIV), sem depender do Fator R.'
      },
      custoConselhoPjMensalRef: 55.00,
      destaque: '-30% CBS/IBS'
    },
    {
      id: 'veterinario',
      nome: 'Médico(a) Veterinário(a)',
      nomeCurto: 'Veterinária',
      icone: '🐾',
      conselho: 'CRMV',
      categoria: 'intelectual_30',
      categoriaCurta: 'Intelectual (-30%)',
      categoriaLabel: 'Profissão Intelectual · Art. 127 (LC 214/2025)',
      lc116: '5.01',
      lc116Descricao: 'Medicina veterinária e zootecnia.',
      nbs: '114051200',
      nbsDescricao: 'Serviços de atendimento, assistência ou tratamento para animais domésticos',
      cst: '200',
      cClassTrib: '200052',
      cClassTribDescricao: 'Prestação de serviços de profissões intelectuais',
      fundamentacaoLegal: 'Art. 127 da LC nº 214/2025 · Atendimento a animais domésticos tem redução de 30% (não entra no Anexo III de saúde humana). Animais de corte agropecuários podem enquadrar em 60% (Anexo IX).',
      reducaoCbsPct: 30,
      reducaoIbsPct: 30,
      simplesNacional: {
        sujeitoFatorR: true,
        anexoFixo: null,
        anexoPadrao: 'III',
        anexoSemFatorR: 'V',
        notaFatorR: 'Medicina Veterinária no Simples Nacional sujeita-se ao Fator R: com folha/pró-labore ≥ 28% vai para o Anexo III (6%); abaixo de 28% vai para o Anexo V (15,5%).'
      },
      custoConselhoPjMensalRef: 60.00,
      destaque: '-30% CBS/IBS'
    },

    /* ============ SERVIÇOS GERAIS / TI — TRIBUTAÇÃO INTEGRAL 0% (cClassTrib 000001) ============ */
    {
      id: 'desenvolvedor_ti',
      nome: 'Desenvolvedor(a) / TI',
      nomeCurto: 'Tecnologia / TI',
      icone: '💻',
      conselho: 'Livre',
      categoria: 'padrao_0',
      categoriaCurta: 'Padrão (0%)',
      categoriaLabel: 'Tributação Integral · Regra Geral (LC 214/2025)',
      lc116: '1.01',
      lc116Descricao: 'Análise e desenvolvimento de sistemas.',
      nbs: '115022000',
      nbsDescricao: 'Serviços de projeto e desenvolvimento de aplicativos e programas personalizados',
      cst: '000',
      cClassTrib: '000001',
      cClassTribDescricao: 'Situações tributadas integralmente pelo IBS e CBS.',
      fundamentacaoLegal: 'Regra geral da LC nº 214/2025 (CST 000 · cClassTrib 000001) · Tributação integral sem redução setorial de alíquota.',
      reducaoCbsPct: 0,
      reducaoIbsPct: 0,
      simplesNacional: {
        sujeitoFatorR: true,
        anexoFixo: null,
        anexoPadrao: 'III',
        anexoSemFatorR: 'V',
        notaFatorR: 'Desenvolvimento de software/TI no Simples Nacional sujeita-se ao Fator R: com pró-labore/folha ≥ 28% vai para o Anexo III (6%); abaixo de 28% vai para o Anexo V (15,5%).'
      },
      custoConselhoPjMensalRef: 0.00,
      destaque: 'Alíquota padrão (0%)'
    },
    {
      id: 'consultor_geral',
      nome: 'Consultor(a) / Prestador Geral',
      nomeCurto: 'Consultoria Geral',
      icone: '💼',
      conselho: 'Livre',
      categoria: 'padrao_0',
      categoriaCurta: 'Padrão (0%)',
      categoriaLabel: 'Tributação Integral · Regra Geral (LC 214/2025)',
      lc116: '17.01',
      lc116Descricao: 'Assessoria ou consultoria de qualquer natureza.',
      nbs: '114011900',
      nbsDescricao: 'Serviços de consultoria em gestão empresarial não classificados em subposições anteriores',
      cst: '000',
      cClassTrib: '000001',
      cClassTribDescricao: 'Situações tributadas integralmente pelo IBS e CBS.',
      fundamentacaoLegal: 'Regra geral da LC nº 214/2025 (CST 000 · cClassTrib 000001) · Tributação integral sem redução setorial de alíquota.',
      reducaoCbsPct: 0,
      reducaoIbsPct: 0,
      simplesNacional: {
        sujeitoFatorR: true,
        anexoFixo: null,
        anexoPadrao: 'III',
        anexoSemFatorR: 'V',
        notaFatorR: 'Consultoria/assessoria empresarial no Simples Nacional sujeita-se ao Fator R: com folha/pró-labore ≥ 28% vai para o Anexo III (6%); abaixo de 28% vai para o Anexo V (15,5%).'
      },
      custoConselhoPjMensalRef: 0.00,
      destaque: 'Alíquota padrão (0%)'
    }
  ];

  function getById(id) {
    for (var i = 0; i < PROFESSIONS.length; i++) {
      if (PROFESSIONS[i].id === id) return PROFESSIONS[i];
    }
    return PROFESSIONS[0];
  }

  function filterByCategory(catId) {
    if (!catId || catId === 'all') return PROFESSIONS;
    return PROFESSIONS.filter(function (p) { return p.categoria === catId; });
  }

  return {
    CATEGORIES: CATEGORIES,
    PROFESSIONS: PROFESSIONS,
    getById: getById,
    filterByCategory: filterByCategory
  };
});
