/**
 * Motor Fiscal Oficial — Calculadora CBS & IBS (LC 214/2025 & LC 123/2006 & Lei 15.270/2025)
 *
 * Referências diretas dos repositórios oficiais da Receita Federal:
 *  - ArredondamentoUtils.java: arredondamento HALF_EVEN (ABNT NBR 5891), 4 casas p/ alíquota publicada e 2 casas p/ valor fiscal.
 *  - NfseService.java: BaseCalculo = ValorServico - DescontoIncondicional - Reembolsos - PIS/COFINS(2026) - ISS(2026..2032).
 *  - CalculoCbsIbsService.java: aliquotaEfetiva = arred4(aliquotaNominal * (1 - pRedAliq/100)); tributo = arred2(vBC * aliquotaEfetiva / 100).
 *  - Resolução do Senado Federal nº 61/2026 (PRS 76/2026) + Art. 347 LC 214/2025:
 *      Em 2027-2028, CBS referência 10,50% menos 0,10 p.p. (compensação IBS teste) = 10,40% CBS + 0,10% IBS (0,05% UF + 0,05% Mun).
 *      Para Saúde Humana (Anexo III, cClassTrib 200029, redução 60%): CBS efetiva 4,16% + IBS efetivo 0,04% = 4,20% total.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.TaxEngine = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var NANO_LIMIT_ANNUAL = 40500.00;
  var NANO_LIMIT_MONTHLY = 3375.00;

  var DEFAULT_MIN_WAGES = {
    2026: 1621.00,
    2027: 1744.00,
    2028: 1850.00,
    2029: 1960.00,
    2030: 2075.00,
    2031: 2195.00,
    2032: 2320.00,
    2033: 2450.00
  };

  var DEFAULT_INSS_CEILINGS = {
    2026: 8475.55,
    2027: 8930.00,
    2028: 9375.00,
    2029: 9840.00,
    2030: 10330.00,
    2031: 10845.00,
    2032: 11385.00,
    2033: 11955.00
  };

  // Cronograma oficial da transição (EC 132/2023 + LC 214/2025 + Resolução SF 61/2026)
  // Alíquotas nominais (padrão cheias, ANTES das reduções setoriais de 60% ou 30%)
  var REFORM_SCHEDULE = {
    2026: {
      ano: 2026,
      fase: 'Ano-Teste Informativo (2026)',
      descricao: 'Alíquotas-teste oficiais do banco RTC da Receita Federal (0,90% CBS + 0,10% IBS UF). Dispensável se cumpridas obrigações acessórias.',
      cbsNominal: 0.90,
      cbsNominalSemRedutor: 0.90,
      ibsUfNominal: 0.10,
      ibsMunNominal: 0.00,
      issFator: 1.00,
      isTestYear: true
    },
    2027: {
      ano: 2027,
      fase: 'Início CBS + CNPJ Técnico (2027)',
      descricao: 'Resolução SF 61/2026 (ref. 10,50%) com redutor legal de -0,10 p.p. (Art. 347 LC 214/2025): CBS 10,40% + IBS 0,10% (0,05% UF + 0,05% Mun). ISS 100%.',
      cbsNominal: 10.40,
      cbsNominalSemRedutor: 10.50,
      ibsUfNominal: 0.05,
      ibsMunNominal: 0.05,
      issFator: 1.00,
      isTestYear: false
    },
    2028: {
      ano: 2028,
      fase: 'CBS Plena + IBS Teste (2028)',
      descricao: 'Mantém regra de transição 2027-2028: CBS 10,40% + IBS 0,10% (0,05% UF + 0,05% Mun) e ISS integral (100%).',
      cbsNominal: 10.40,
      cbsNominalSemRedutor: 10.50,
      ibsUfNominal: 0.05,
      ibsMunNominal: 0.05,
      issFator: 1.00,
      isTestYear: false
    },
    2029: {
      ano: 2029,
      fase: 'Transição ISS → IBS · 10% (2029)',
      descricao: 'ISS reduzido em 10% (vigora 90%) e IBS sobe para 10% da alíquota plena estimada (1,77% nominal). CBS cheia 10,50%.',
      cbsNominal: 10.50,
      cbsNominalSemRedutor: 10.50,
      ibsUfNominal: 1.18,
      ibsMunNominal: 0.59,
      issFator: 0.90,
      isTestYear: false
    },
    2030: {
      ano: 2030,
      fase: 'Transição ISS → IBS · 20% (2030)',
      descricao: 'ISS reduzido em 20% (vigora 80%) e IBS sobe para 20% da alíquota plena estimada (3,54% nominal). CBS cheia 10,50%.',
      cbsNominal: 10.50,
      cbsNominalSemRedutor: 10.50,
      ibsUfNominal: 2.36,
      ibsMunNominal: 1.18,
      issFator: 0.80,
      isTestYear: false
    },
    2031: {
      ano: 2031,
      fase: 'Transição ISS → IBS · 30% (2031)',
      descricao: 'ISS reduzido em 30% (vigora 70%) e IBS sobe para 30% da alíquota plena estimada (5,31% nominal). CBS cheia 10,50%.',
      cbsNominal: 10.50,
      cbsNominalSemRedutor: 10.50,
      ibsUfNominal: 3.54,
      ibsMunNominal: 1.77,
      issFator: 0.70,
      isTestYear: false
    },
    2032: {
      ano: 2032,
      fase: 'Transição ISS → IBS · 40% (2032)',
      descricao: 'ISS reduzido em 40% (vigora 60%) e IBS sobe para 40% da alíquota plena estimada (7,08% nominal). CBS cheia 10,50%.',
      cbsNominal: 10.50,
      cbsNominalSemRedutor: 10.50,
      ibsUfNominal: 4.72,
      ibsMunNominal: 2.36,
      issFator: 0.60,
      isTestYear: false
    },
    2033: {
      ano: 2033,
      fase: 'Vigência Plena · Fim do ISS (2033+)',
      descricao: 'ISS extinto (0%, conforme NfseService.ANO_EXTINCAO_ISS). Vigência plena de CBS (10,50%) + IBS estimado (17,70%).',
      cbsNominal: 10.50,
      cbsNominalSemRedutor: 10.50,
      ibsUfNominal: 11.80,
      ibsMunNominal: 5.90,
      issFator: 0.00,
      isTestYear: false
    }
  };

  // Tabelas oficiais do Simples Nacional (LC 123/2006) — Anexos III, IV e V
  var SIMPLES_ANEXO_III = [
    { limite: 180000, aliq: 6.00, deducao: 0 },
    { limite: 360000, aliq: 11.20, deducao: 9360 },
    { limite: 720000, aliq: 13.50, deducao: 17640 },
    { limite: 1800000, aliq: 16.00, deducao: 35640 },
    { limite: 3600000, aliq: 21.00, deducao: 125640 },
    { limite: 4800000, aliq: 33.00, deducao: 648000 }
  ];

  // Anexo IV (ex.: Advocacia — não inclui CPP no DAS; CPP 20% patronal recolhida à parte sobre o pró-labore)
  var SIMPLES_ANEXO_IV = [
    { limite: 180000, aliq: 4.50, deducao: 0 },
    { limite: 360000, aliq: 9.00, deducao: 8100 },
    { limite: 720000, aliq: 10.20, deducao: 12420 },
    { limite: 1800000, aliq: 14.00, deducao: 39780 },
    { limite: 3600000, aliq: 22.00, deducao: 183780 },
    { limite: 4800000, aliq: 33.00, deducao: 828000 }
  ];

  var SIMPLES_ANEXO_V = [
    { limite: 180000, aliq: 15.50, deducao: 0 },
    { limite: 360000, aliq: 18.00, deducao: 4500 },
    { limite: 720000, aliq: 19.50, deducao: 9900 },
    { limite: 1800000, aliq: 20.50, deducao: 17100 },
    { limite: 3600000, aliq: 23.00, deducao: 62100 },
    { limite: 4800000, aliq: 30.50, deducao: 540000 }
  ];

  // Tabela Progressiva Mensal IRPF 2026/2027 + Lei nº 15.270/2025
  var IRPF_DESCONTO_SIMPLIFICADO = 607.20;
  var IRPF_DEDUCAO_DEPENDENTE = 189.59;
  var IRPF_BRACKETS = [
    { ate: 2428.80, aliq: 0.00, deducao: 0.00 },
    { ate: 2826.65, aliq: 0.075, deducao: 182.16 },
    { ate: 3751.05, aliq: 0.15, deducao: 394.16 },
    { ate: 4664.68, aliq: 0.225, deducao: 675.49 },
    { ate: Infinity, aliq: 0.275, deducao: 908.73 }
  ];

  /**
   * Arredondamento ABNT NBR 5891 / RoundingMode.HALF_EVEN (idêntico a ArredondamentoUtils.java da RFB).
   * Evita ruído de ponto flutuante IEEE 754 usando escala inteira com tolerância controlada.
   */
  function roundHalfEven(val, decimals) {
    var n = Number(val);
    if (!isFinite(n)) return 0;
    var d = decimals === undefined ? 2 : decimals;
    var factor = Math.pow(10, d);
    var sign = n < 0 ? -1 : 1;
    var scaled = Math.abs(n) * factor;
    // Corrige imprecisões binárias mínimas (ex.: 1.005 * 100 = 100.49999999999999)
    var nearestInt = Math.round(scaled);
    if (Math.abs(scaled - nearestInt) < 1e-11) {
      scaled = nearestInt;
    }
    var floorVal = Math.floor(scaled);
    var frac = scaled - floorVal;
    var rounded;
    if (Math.abs(frac - 0.5) < 1e-11) {
      rounded = (floorVal % 2 === 0) ? floorVal : floorVal + 1;
    } else if (frac > 0.5) {
      rounded = floorVal + 1;
    } else {
      rounded = floorVal;
    }
    var out = (sign * rounded) / factor;
    return out === 0 ? 0 : Number(out.toFixed(d));
  }

  function round2(v) { return roundHalfEven(v, 2); }
  function round4(v) { return roundHalfEven(v, 4); }

  function getScheduleForYear(ano) {
    var y = Number(ano) || 2027;
    if (y <= 2026) return REFORM_SCHEDULE[2026];
    if (y >= 2033) return REFORM_SCHEDULE[2033];
    return REFORM_SCHEDULE[y] || REFORM_SCHEDULE[2027];
  }

  function getDefaultMinWage(ano) {
    var y = Number(ano) || 2027;
    if (DEFAULT_MIN_WAGES[y]) return DEFAULT_MIN_WAGES[y];
    return y < 2026 ? DEFAULT_MIN_WAGES[2026] : DEFAULT_MIN_WAGES[2033];
  }

  function getDefaultInssCeiling(ano) {
    var y = Number(ano) || 2027;
    if (DEFAULT_INSS_CEILINGS[y]) return DEFAULT_INSS_CEILINGS[y];
    return y < 2026 ? DEFAULT_INSS_CEILINGS[2026] : DEFAULT_INSS_CEILINGS[2033];
  }

  /**
   * Resolve as alíquotas nominais e efetivas (pós-redução setorial) segundo a Receita Federal.
   */
  function resolveRates(opts) {
    var o = opts || {};
    var ano = Number(o.ano) || 2027;
    var sch = getScheduleForYear(ano);
    var modoRegraCbs = o.modoRegraCbs || 'oficial_sf61'; // 'oficial_sf61' | 'cheia_105' | 'custom'
    var reducaoCbsPct = isFinite(Number(o.reducaoCbsPct)) ? Number(o.reducaoCbsPct) : 60;
    var reducaoIbsPct = isFinite(Number(o.reducaoIbsPct)) ? Number(o.reducaoIbsPct) : 60;

    var cbsNominal, ibsUfNominal, ibsMunNominal;
    if (modoRegraCbs === 'custom') {
      cbsNominal = Math.max(0, Number(o.customCbsNominal) || 0);
      ibsUfNominal = Math.max(0, Number(o.customIbsUfNominal) || 0);
      ibsMunNominal = Math.max(0, Number(o.customIbsMunNominal) || 0);
    } else if (modoRegraCbs === 'cheia_105') {
      cbsNominal = sch.cbsNominalSemRedutor;
      ibsUfNominal = sch.ibsUfNominal;
      ibsMunNominal = sch.ibsMunNominal;
    } else {
      cbsNominal = sch.cbsNominal;
      ibsUfNominal = sch.ibsUfNominal;
      ibsMunNominal = sch.ibsMunNominal;
    }

    var ibsNominalTotal = round4(ibsUfNominal + ibsMunNominal);
    var cbsAliqEfetiva = round4(cbsNominal * (1 - reducaoCbsPct / 100));
    var ibsUfAliqEfetiva = round4(ibsUfNominal * (1 - reducaoIbsPct / 100));
    var ibsMunAliqEfetiva = round4(ibsMunNominal * (1 - reducaoIbsPct / 100));
    var ibsAliqEfetiva = round4(ibsUfAliqEfetiva + ibsMunAliqEfetiva);
    var ivaAliqEfetivaTotal = round4(cbsAliqEfetiva + ibsAliqEfetiva);

    var issNominalPct = Math.max(0, Math.min(5, isFinite(Number(o.issAliquotaPct)) ? Number(o.issAliquotaPct) : 2.0));
    var issEfetivoPct = round4(issNominalPct * sch.issFator);

    return {
      ano: ano,
      schedule: sch,
      modoRegraCbs: modoRegraCbs,
      reducaoCbsPct: reducaoCbsPct,
      reducaoIbsPct: reducaoIbsPct,
      cbsNominal: round4(cbsNominal),
      ibsUfNominal: round4(ibsUfNominal),
      ibsMunNominal: round4(ibsMunNominal),
      ibsNominalTotal: ibsNominalTotal,
      cbsAliqEfetiva: cbsAliqEfetiva,
      ibsUfAliqEfetiva: ibsUfAliqEfetiva,
      ibsMunAliqEfetiva: ibsMunAliqEfetiva,
      ibsAliqEfetiva: ibsAliqEfetiva,
      ivaAliqEfetivaTotal: ivaAliqEfetivaTotal,
      issNominalPct: round4(issNominalPct),
      issFator: sch.issFator,
      issEfetivoPct: issEfetivoPct
    };
  }

  /**
   * Calcula ISS, Base pós-ISS (NfseService.java), CBS e IBS (CalculoCbsIbsService.java)
   * para uma única nota ou para um valor consolidado.
   */
  function calculateNoteTaxes(params) {
    var p = params || {};
    var rates = p.rates || resolveRates(p);
    var valorBruto = round2(Math.max(0, Number(p.valorBruto) || 0));
    var descontoIncondicional = round2(Math.max(0, Math.min(valorBruto, Number(p.descontoIncondicional) || 0)));
    var valorServicoLiquido = round2(Math.max(0, valorBruto - descontoIncondicional));
    var issModo = p.issModo || 'percentual'; // 'percentual' | 'fixo' | 'isento'

    var issValor = 0;
    var issDeduzivelNaBc = 0;
    if (issModo === 'percentual') {
      issValor = round2(valorServicoLiquido * (rates.issEfetivoPct / 100));
      // NfseService.java: ISS não integra a base de cálculo de 2026 até 2032 (extinto em 2033)
      issDeduzivelNaBc = rates.ano < 2033 ? issValor : 0;
    } else if (issModo === 'fixo') {
      // ISS Fixo autônomo (guia anual/mensal municipal) não destaca ISS proporcional na nota
      issValor = round2(Math.max(0, Number(p.issFixoValor) || 0) * rates.issFator);
      issDeduzivelNaBc = 0;
    } else {
      issValor = 0;
      issDeduzivelNaBc = 0;
    }

    var baseCalculo = round2(Math.max(0, valorServicoLiquido - issDeduzivelNaBc));

    var cbsValor = round2(baseCalculo * (rates.cbsAliqEfetiva / 100));
    var ibsUfValor = round2(baseCalculo * (rates.ibsUfAliqEfetiva / 100));
    var ibsMunValor = round2(baseCalculo * (rates.ibsMunAliqEfetiva / 100));
    var ibsValor = round2(ibsUfValor + ibsMunValor);
    var totalCbsIbs = round2(cbsValor + ibsValor);
    var totalImpostosNota = round2(issValor + totalCbsIbs);
    var liquidoNota = round2(Math.max(0, valorServicoLiquido - totalImpostosNota));

    // Comparativos didáticos de economia tributária
    var cbsSemReducao = round2(baseCalculo * (rates.cbsNominal / 100));
    var ibsSemReducao = round2(baseCalculo * (rates.ibsNominalTotal / 100));
    var economiaReducaoSetorial = round2(Math.max(0, (cbsSemReducao + ibsSemReducao) - totalCbsIbs));

    var ivaSemDescontoIss = round2(
      round2(valorServicoLiquido * (rates.cbsAliqEfetiva / 100)) +
      round2(valorServicoLiquido * (rates.ibsUfAliqEfetiva / 100)) +
      round2(valorServicoLiquido * (rates.ibsMunAliqEfetiva / 100))
    );
    var economiaExclusaoIss = round2(Math.max(0, ivaSemDescontoIss - totalCbsIbs));

    var cargaEfetivaNotaPct = valorServicoLiquido > 0
      ? round2((totalImpostosNota / valorServicoLiquido) * 100)
      : 0;

    return {
      valorBruto: valorBruto,
      descontoIncondicional: descontoIncondicional,
      valorServicoLiquido: valorServicoLiquido,
      issModo: issModo,
      issValor: issValor,
      issDeduzivelNaBc: issDeduzivelNaBc,
      baseCalculo: baseCalculo,
      cbsValor: cbsValor,
      ibsUfValor: ibsUfValor,
      ibsMunValor: ibsMunValor,
      ibsValor: ibsValor,
      totalCbsIbs: totalCbsIbs,
      totalImpostosNota: totalImpostosNota,
      liquidoNota: liquidoNota,
      cargaEfetivaNotaPct: cargaEfetivaNotaPct,
      cbsSemReducao: cbsSemReducao,
      ibsSemReducao: ibsSemReducao,
      economiaReducaoSetorial: economiaReducaoSetorial,
      economiaExclusaoIss: economiaExclusaoIss,
      rates: rates
    };
  }

  /**
   * Consolida uma lista de notas destacadas (somando valores publicados nota a nota,
   * conforme ArredondamentoUtils.totalizar da Receita Federal).
   */
  function calculateNotesCollection(notes, opts) {
    var rates = resolveRates(opts);
    var list = Array.isArray(notes) ? notes : [];
    var issModo = (opts && opts.issModo) || 'percentual';
    var issFixoMensal = (opts && Number(opts.issFixoMensal)) || 0;

    var rows = list.map(function (item) {
      var included = item.incluida !== false;
      var calc = calculateNoteTaxes({
        rates: rates,
        valorBruto: item.valor,
        descontoIncondicional: item.desconto || 0,
        issModo: issModo === 'fixo' ? 'isento' : issModo // no modo fixo, ISS mensal entra uma única vez no consolidado
      });
      return {
        id: item.id,
        descricao: item.descricao || 'Nota de Serviço',
        valor: round2(Number(item.valor) || 0),
        desconto: round2(Number(item.desconto) || 0),
        incluida: included,
        calc: calc
      };
    });

    var acc = {
      quantidadeTotal: rows.length,
      quantidadeSelecionada: 0,
      valorBrutoGeral: 0,
      valorBruto: 0,
      descontoIncondicional: 0,
      valorServicoLiquido: 0,
      issValor: 0,
      issDeduzivelNaBc: 0,
      baseCalculo: 0,
      cbsValor: 0,
      ibsUfValor: 0,
      ibsMunValor: 0,
      ibsValor: 0,
      totalCbsIbs: 0,
      totalImpostosNota: 0,
      liquidoNota: 0,
      economiaReducaoSetorial: 0,
      economiaExclusaoIss: 0,
      rates: rates,
      issModo: issModo
    };

    rows.forEach(function (r) {
      acc.valorBrutoGeral = round2(acc.valorBrutoGeral + r.calc.valorBruto);
      if (!r.incluida) return;
      acc.quantidadeSelecionada += 1;
      acc.valorBruto = round2(acc.valorBruto + r.calc.valorBruto);
      acc.descontoIncondicional = round2(acc.descontoIncondicional + r.calc.descontoIncondicional);
      acc.valorServicoLiquido = round2(acc.valorServicoLiquido + r.calc.valorServicoLiquido);
      acc.issValor = round2(acc.issValor + r.calc.issValor);
      acc.issDeduzivelNaBc = round2(acc.issDeduzivelNaBc + r.calc.issDeduzivelNaBc);
      acc.baseCalculo = round2(acc.baseCalculo + r.calc.baseCalculo);
      acc.cbsValor = round2(acc.cbsValor + r.calc.cbsValor);
      acc.ibsUfValor = round2(acc.ibsUfValor + r.calc.ibsUfValor);
      acc.ibsMunValor = round2(acc.ibsMunValor + r.calc.ibsMunValor);
      acc.ibsValor = round2(acc.ibsValor + r.calc.ibsValor);
      acc.totalCbsIbs = round2(acc.totalCbsIbs + r.calc.totalCbsIbs);
      acc.economiaReducaoSetorial = round2(acc.economiaReducaoSetorial + r.calc.economiaReducaoSetorial);
      acc.economiaExclusaoIss = round2(acc.economiaExclusaoIss + r.calc.economiaExclusaoIss);
    });

    if (issModo === 'fixo' && acc.valorServicoLiquido > 0) {
      acc.issValor = round2(Math.max(0, issFixoMensal) * rates.issFator);
    }
    acc.totalImpostosNota = round2(acc.issValor + acc.totalCbsIbs);
    acc.liquidoNota = round2(Math.max(0, acc.valorServicoLiquido - acc.totalImpostosNota));
    acc.cargaEfetivaNotaPct = acc.valorServicoLiquido > 0
      ? round2((acc.totalImpostosNota / acc.valorServicoLiquido) * 100)
      : 0;

    return {
      rows: rows,
      totals: acc
    };
  }

  /**
   * Soma o valor bruto das notas incluídas na coleção.
   */
  function sumIncludedNotes(notes) {
    if (!Array.isArray(notes)) return 0;
    return round2(notes.reduce(function (acc, n) {
      return acc + (n && n.incluida !== false ? Math.max(0, Number(n.valor) || 0) : 0);
    }, 0));
  }

  /**
   * Redistribui proporcionalmente o Faturamento Total entre as notas incluídas
   * (mantendo a proporção entre pacientes e ajustando sobra de centavos na maior nota).
   */
  function redistributeNotesToTotal(notes, targetTotal) {
    var list = Array.isArray(notes) ? notes.map(function (n) { return Object.assign({}, n); }) : [];
    var alvo = round2(Math.max(0, Number(targetTotal) || 0));
    var incl = list.filter(function (n) { return n && n.incluida !== false; });

    if (!incl.length) {
      if (alvo <= 0) return list;
      if (list.length) {
        list.forEach(function (n) { n.incluida = true; });
        incl = list.slice();
      } else {
        list.push({ id: 'n_' + Date.now(), descricao: 'Paciente / Cliente 01', valor: alvo, desconto: 0, incluida: true });
        return list;
      }
    }

    var somaAtual = sumIncludedNotes(incl);
    if (Math.abs(somaAtual - alvo) < 0.005) return list;

    var acumulado = 0;
    var idxMaior = 0;
    incl.forEach(function (n, i) {
      var peso = somaAtual > 0 ? (Math.max(0, Number(n.valor) || 0) / somaAtual) : (1 / incl.length);
      n.valor = round2(alvo * peso);
      acumulado = round2(acumulado + n.valor);
      if (n.valor > incl[idxMaior].valor) idxMaior = i;
    });

    var resto = round2(alvo - acumulado);
    if (resto !== 0) {
      incl[idxMaior].valor = round2(Math.max(0, incl[idxMaior].valor + resto));
    }
    return list;
  }

  /**
   * Data de vencimento do INSS Contribuinte Individual (dia 15, prorrogado para próximo dia útil se cair em sábado/domingo).
   */
  function getInssDueDate(year, monthIndex) {
    var y = Number(year) || 2027;
    var m = isFinite(Number(monthIndex)) ? Number(monthIndex) : 0;
    var due = new Date(y, m, 15);
    var dow = due.getDay();
    var eff = new Date(due.getTime());
    var isWeekendShift = false;
    if (dow === 6) {
      eff.setDate(17);
      isWeekendShift = true;
    } else if (dow === 0) {
      eff.setDate(16);
      isWeekendShift = true;
    }
    var mStr = (due.getMonth() + 1 < 10 ? '0' : '') + (due.getMonth() + 1);
    var effDay = (eff.getDate() < 10 ? '0' : '') + eff.getDate();
    return {
      br: '15/' + mStr + '/' + due.getFullYear(),
      effectiveBr: effDay + '/' + mStr + '/' + eff.getFullYear(),
      isWeekendShift: isWeekendShift
    };
  }

  /**
   * Calcula INSS Contribuinte Individual comparando Plano Simplificado (Cód. 1163 - 11% s/ SM)
   * vs Plano Normal / Geral (Cód. 1007 - 20% sobre salário de contribuição entre SM e Teto).
   */
  function calculateInss(params) {
    var p = params || {};
    var ano = Number(p.ano) || 2027;
    var salarioMinimo = round2(Math.max(1, Number(p.salarioMinimo) || getDefaultMinWage(ano)));
    var tetoInss = round2(Math.max(salarioMinimo, Number(p.tetoInss) || getDefaultInssCeiling(ano)));
    var codigo = p.codigo === '1007' ? '1007' : '1163';

    var base1007Raw = isFinite(Number(p.baseContribuicao20)) && Number(p.baseContribuicao20) > 0
      ? Number(p.baseContribuicao20)
      : salarioMinimo;
    var base1007 = round2(Math.min(tetoInss, Math.max(salarioMinimo, base1007Raw)));

    var plano1163 = {
      codigo: '1163',
      nome: 'Plano Simplificado (Autônomo)',
      aliquotaPct: 11,
      base: salarioMinimo,
      valorMensal: round2(salarioMinimo * 0.11),
      valorAnual: round2(round2(salarioMinimo * 0.11) * 12)
    };

    var plano1007 = {
      codigo: '1007',
      nome: 'Plano Normal / Geral (Autônomo)',
      aliquotaPct: 20,
      base: base1007,
      valorMensal: round2(base1007 * 0.20),
      valorAnual: round2(round2(base1007 * 0.20) * 12),
      valorMinimoMensal: round2(salarioMinimo * 0.20),
      valorTetoMensal: round2(tetoInss * 0.20)
    };

    var escolhido = codigo === '1007' ? plano1007 : plano1163;
    var diferencaMensal = round2(plano1007.valorMensal - plano1163.valorMensal);

    return {
      ano: ano,
      salarioMinimo: salarioMinimo,
      tetoInss: tetoInss,
      codigoSelecionado: codigo,
      selecionado: escolhido,
      plano1163: plano1163,
      plano1007: plano1007,
      diferencaMensal: diferencaMensal,
      diferencaAnual: round2(diferencaMensal * 12)
    };
  }

  /**
   * Calcula IRPF / IRRF mensal vigente em 2026/2027 (Tabela Progressiva + Redutor da Lei nº 15.270/2025:
   * isenção total até R$ 5.000,00 e redução linear de R$ 5.000,01 até R$ 7.350,00).
   */
  function calculateIrpfMensal(params) {
    var p = params || {};
    var rendimentoBruto = round2(Math.max(0, Number(p.rendimentoBruto) || 0));
    var inssDedutivel = round2(Math.max(0, Number(p.inssDedutivel) || 0));
    var livroCaixa = round2(Math.max(0, Number(p.livroCaixa) || 0));
    var dependentes = Math.max(0, Math.floor(Number(p.dependentes) || 0));

    // Rendimento tributável após livro-caixa (despesas operacionais dedutíveis do autônomo)
    var rendimentoAposLivroCaixa = round2(Math.max(0, rendimentoBruto - livroCaixa));
    var deducaoDependentes = round2(dependentes * IRPF_DEDUCAO_DEPENDENTE);
    var deducoesLegais = round2(inssDedutivel + deducaoDependentes);
    var usaSimplificado = IRPF_DESCONTO_SIMPLIFICADO > deducoesLegais;
    var deducaoAplicada = usaSimplificado ? IRPF_DESCONTO_SIMPLIFICADO : deducoesLegais;
    var baseCalculo = round2(Math.max(0, rendimentoAposLivroCaixa - deducaoAplicada));

    var bracket = IRPF_BRACKETS[0];
    for (var i = 0; i < IRPF_BRACKETS.length; i++) {
      if (baseCalculo <= IRPF_BRACKETS[i].ate) {
        bracket = IRPF_BRACKETS[i];
        break;
      }
    }

    var impostoTabela = round2(Math.max(0, (baseCalculo * bracket.aliq) - bracket.deducao));

    // Redutor da Lei nº 15.270/2025 (aplica-se sobre o rendimento tributável mensal)
    var redutorLei15270 = 0;
    var faixaLei15270 = 'Sem redutor (> R$ 7.350,00)';
    if (rendimentoAposLivroCaixa <= 5000.00) {
      redutorLei15270 = Math.min(impostoTabela, 312.89);
      // Na faixa até R$ 5.000,00 a lei garante isenção total (imposto zero)
      redutorLei15270 = impostoTabela;
      faixaLei15270 = 'Isento pela Lei 15.270/2025 (até R$ 5.000,00)';
    } else if (rendimentoAposLivroCaixa <= 7350.00) {
      redutorLei15270 = round2(Math.max(0, 978.62 - (0.133145 * rendimentoAposLivroCaixa)));
      redutorLei15270 = Math.min(impostoTabela, redutorLei15270);
      faixaLei15270 = 'Redução gradual Lei 15.270/2025 (R$ 5.000,01 a R$ 7.350,00)';
    }

    var impostoDevido = round2(Math.max(0, impostoTabela - redutorLei15270));
    var aliquotaEfetivaPct = rendimentoBruto > 0 ? round2((impostoDevido / rendimentoBruto) * 100) : 0;

    return {
      rendimentoBruto: rendimentoBruto,
      livroCaixa: livroCaixa,
      rendimentoAposLivroCaixa: rendimentoAposLivroCaixa,
      inssDedutivel: inssDedutivel,
      deducaoDependentes: deducaoDependentes,
      deducoesLegais: deducoesLegais,
      descontoSimplificado: IRPF_DESCONTO_SIMPLIFICADO,
      deducaoAplicada: deducaoAplicada,
      usaSimplificado: usaSimplificado,
      baseCalculo: baseCalculo,
      aliquotaFaixaPct: round2(bracket.aliq * 100),
      impostoTabela: impostoTabela,
      redutorLei15270: redutorLei15270,
      faixaLei15270: faixaLei15270,
      impostoDevido: impostoDevido,
      aliquotaEfetivaPct: aliquotaEfetivaPct
    };
  }

  /**
   * Calcula alíquota efetiva do Simples Nacional pela fórmula oficial da LC 123/2006:
   * AliqEfetiva = ((RBT12 * AliqNominal) - ParcelaADeduzir) / RBT12
   */
  function calculateSimplesAliquota(rbt12, anexo) {
    var receita12 = Math.max(0, Number(rbt12) || 0);
    var tabela = anexo === 'V' ? SIMPLES_ANEXO_V : (anexo === 'IV' ? SIMPLES_ANEXO_IV : SIMPLES_ANEXO_III);
    if (receita12 <= 0) {
      return { faixa: 1, aliqNominalPct: tabela[0].aliq, deducao: tabela[0].deducao, aliqEfetivaPct: tabela[0].aliq, excedeLimite: false };
    }
    var excede = receita12 > 4800000;
    var row = tabela[tabela.length - 1];
    var faixaIdx = tabela.length;
    for (var i = 0; i < tabela.length; i++) {
      if (receita12 <= tabela[i].limite) {
        row = tabela[i];
        faixaIdx = i + 1;
        break;
      }
    }
    var efetiva = ((receita12 * (row.aliq / 100)) - row.deducao) / receita12 * 100;
    return {
      faixa: faixaIdx,
      aliqNominalPct: row.aliq,
      deducao: row.deducao,
      aliqEfetivaPct: round4(Math.max(0, efetiva)),
      excedeLimite: excede
    };
  }

  /**
   * Calcula todos os custos da ME (Simples Nacional) respeitando a ordem real:
   *  1) Apura DAS (conforme Fator R: >= 28% Anexo III, < 28% Anexo V) e custos fixos da ME;
   *  2) Apura o saldo líquido disponível na empresa antes da retirada do sócio;
   *  3) Calcula o Pró-labore efetivo (limitado ao saldo disponível), INSS 11% (até o Teto),
   *     IRRF s/ Pró-labore (Lei 15.270/2025) e o Lucro Distribuível Isento remanescente.
   */
  function calculateMeSimples(params) {
    var p = params || {};
    var ano = Number(p.ano) || 2027;
    var faturamentoMensal = round2(Math.max(0, Number(p.faturamentoMensal) || 0));
    var rbt12 = round2(Math.max(faturamentoMensal * 12, Number(p.rbt12) || (faturamentoMensal * 12)));
    var salarioMinimo = round2(Math.max(1, Number(p.salarioMinimo) || getDefaultMinWage(ano)));
    var tetoInss = round2(Math.max(salarioMinimo, Number(p.tetoInss) || getDefaultInssCeiling(ano)));

    var sujeitoFatorR = p.sujeitoFatorR !== false;
    var anexoFixo = p.anexoFixo || null; // ex.: 'IV' para Advocacia
    var modoProLabore = p.modoProLabore || 'fator_r_auto'; // 'fator_r_auto' | 'mesma_base_inss' | 'todo_saldo' | 'salario_minimo' | 'custom'

    // Custos fixos e operacionais da ME (todos editáveis)
    var contadorMensal = round2(Math.max(0, isFinite(Number(p.contadorMensal)) ? Number(p.contadorMensal) : 350.00));
    var certificadoDigitalMensal = round2(Math.max(0, isFinite(Number(p.certificadoDigitalMensal)) ? Number(p.certificadoDigitalMensal) : 20.00));
    var taxasPrefeituraMensal = round2(Math.max(0, isFinite(Number(p.taxasPrefeituraMensal)) ? Number(p.taxasPrefeituraMensal) : 25.00));
    var conselhoPjMensal = round2(Math.max(0, isFinite(Number(p.conselhoPjMensal)) ? Number(p.conselhoPjMensal) : 55.00));
    var outrosCustosPjMensal = round2(Math.max(0, isFinite(Number(p.outrosCustosPjMensal)) ? Number(p.outrosCustosPjMensal) : 0.00));
    var totalCustosFixosPj = round2(contadorMensal + certificadoDigitalMensal + taxasPrefeituraMensal + conselhoPjMensal + outrosCustosPjMensal);

    // Pró-labore desejado conforme a estratégia escolhida
    var proLaboreDesejado = 0;
    if (faturamentoMensal > 0) {
      if (modoProLabore === 'fator_r_auto') {
        if (sujeitoFatorR && !anexoFixo) {
          proLaboreDesejado = round2(Math.max(salarioMinimo, faturamentoMensal * 0.28));
        } else {
          proLaboreDesejado = salarioMinimo;
        }
      } else if (modoProLabore === 'mesma_base_inss') {
        // Mesma base do INSS PF, mas nunca abaixo do piso do Fator R (28%) para não cair no Anexo V
        var pisoFatorR = (sujeitoFatorR && !anexoFixo) ? round2(faturamentoMensal * 0.28) : 0;
        proLaboreDesejado = round2(Math.max(salarioMinimo, pisoFatorR, Number(p.inssBasePf) || salarioMinimo));
      } else if (modoProLabore === 'salario_minimo') {
        proLaboreDesejado = salarioMinimo;
      } else if (modoProLabore === 'custom') {
        proLaboreDesejado = round2(Math.max(salarioMinimo, Number(p.proLaboreCustom) || salarioMinimo));
      } else if (modoProLabore === 'todo_saldo') {
        proLaboreDesejado = faturamentoMensal; // será limitado ao saldo disponível após DAS + custos
      } else {
        proLaboreDesejado = salarioMinimo;
      }
    }

    function avaliarAnexo(anexoTeste) {
      var sInfo = calculateSimplesAliquota(rbt12, anexoTeste);
      var das = round2(faturamentoMensal * (sInfo.aliqEfetivaPct / 100));
      var saldoDisp = round2(Math.max(0, faturamentoMensal - das - totalCustosFixosPj));
      var maxPl = anexoTeste === 'IV' ? round2(saldoDisp / 1.20) : saldoDisp;
      var pl = modoProLabore === 'todo_saldo'
        ? maxPl
        : round2(Math.min(proLaboreDesejado, maxPl));
      var frPct = faturamentoMensal > 0 ? round2((pl / faturamentoMensal) * 100) : 0;
      var atingeFr = !sujeitoFatorR || frPct >= 28.0;
      var anexoDerivado = anexoFixo ? anexoFixo : (atingeFr ? 'III' : 'V');
      return {
        anexoTeste: anexoTeste,
        anexoDerivado: anexoDerivado,
        simplesInfo: sInfo,
        dasMensal: das,
        saldoAntesRetirada: saldoDisp,
        maxProLabore: maxPl,
        proLabore: pl,
        fatorRPct: frPct,
        atingeFatorR: atingeFr
      };
    }

    var anexoInicial = anexoFixo ? anexoFixo : 'III';
    var res = avaliarAnexo(anexoInicial);
    if (res.anexoDerivado !== res.anexoTeste) {
      res = avaliarAnexo(res.anexoDerivado);
    }

    var anexo = res.anexoTeste;
    var simplesInfo = res.simplesInfo;
    var dasMensal = res.dasMensal;
    var saldoAntesRetirada = res.saldoAntesRetirada;
    var proLabore = res.proLabore;
    var fatorRPct = res.fatorRPct;
    var atingeFatorR = res.atingeFatorR;
    var proLaboreLimitadoPeloSaldo = modoProLabore !== 'todo_saldo' && faturamentoMensal > 0 && (proLaboreDesejado > res.maxProLabore + 0.01);

    // INSS retido sobre Pró-labore: 11% limitado ao Teto do INSS
    var baseInssProLabore = round2(Math.min(tetoInss, proLabore));
    var inssProLabore = round2(baseInssProLabore * 0.11);
    // Anexo IV (Advocacia): CPP Patronal de 20% sobre o pró-labore é recolhida FORA do DAS
    var cppPatronalAnexoIV = anexo === 'IV' ? round2(proLabore * 0.20) : 0;

    // IRRF sobre Pró-labore (Lei 15.270/2025: isento até R$ 5.000,00!)
    var irrfCalc = calculateIrpfMensal({
      rendimentoBruto: proLabore,
      inssDedutivel: inssProLabore,
      livroCaixa: 0,
      dependentes: Number(p.dependentes) || 0
    });
    var irrfProLabore = irrfCalc.impostoDevido;

    var proLaboreLiquido = round2(Math.max(0, proLabore - inssProLabore - irrfProLabore));
    var lucroDistribuivel = round2(Math.max(0, saldoAntesRetirada - proLabore - cppPatronalAnexoIV));

    var totalTributosMe = round2(dasMensal + inssProLabore + cppPatronalAnexoIV + irrfProLabore);
    var custoTotalMeMensal = round2(totalTributosMe + totalCustosFixosPj);
    var liquidoMeMensal = round2(faturamentoMensal - custoTotalMeMensal);
    var cargaTotalMePct = faturamentoMensal > 0 ? round2((custoTotalMeMensal / faturamentoMensal) * 100) : 0;

    return {
      faturamentoMensal: faturamentoMensal,
      rbt12: rbt12,
      sujeitoFatorR: sujeitoFatorR,
      anexoFixo: anexoFixo,
      modoProLabore: modoProLabore,
      saldoAntesRetirada: saldoAntesRetirada,
      proLaboreDesejado: proLaboreDesejado,
      proLabore: proLabore,
      proLaboreLiquido: proLaboreLiquido,
      lucroDistribuivel: lucroDistribuivel,
      proLaboreLimitadoPeloSaldo: proLaboreLimitadoPeloSaldo,
      fatorRPct: fatorRPct,
      atingeFatorR: atingeFatorR,
      anexo: anexo,
      simplesInfo: simplesInfo,
      dasMensal: dasMensal,
      baseInssProLabore: baseInssProLabore,
      inssProLabore: inssProLabore,
      cppPatronalAnexoIV: cppPatronalAnexoIV,
      irrfProLabore: irrfProLabore,
      irrfDetalhes: irrfCalc,
      custosFixos: {
        contadorMensal: contadorMensal,
        certificadoDigitalMensal: certificadoDigitalMensal,
        taxasPrefeituraMensal: taxasPrefeituraMensal,
        conselhoPjMensal: conselhoPjMensal,
        outrosCustosPjMensal: outrosCustosPjMensal,
        total: totalCustosFixosPj
      },
      totalTributosMe: totalTributosMe,
      custoTotalMeMensal: custoTotalMeMensal,
      custoTotalMeAnual: round2(custoTotalMeMensal * 12),
      liquidoMeMensal: liquidoMeMensal,
      liquidoMeAnual: round2(liquidoMeMensal * 12),
      cargaTotalMePct: cargaTotalMePct
    };
  }

  /**
   * Compara integralmente CNPJ Técnico (PF) vs ME (Simples Nacional) para um dado faturamento.
   */
  function compareRegimes(params) {
    var p = params || {};
    var faturamentoMensal = round2(Math.max(0, Number(p.faturamentoMensal) || 0));
    var incluirIrpf = p.incluirIrpf !== false;
    var livroCaixaMensal = round2(Math.max(0, Number(p.livroCaixaMensal) || 0));
    var dependentes = Math.max(0, Math.floor(Number(p.dependentes) || 0));
    var custosExtrasPfMensal = round2(Math.max(0, Number(p.custosExtrasPfMensal) || 0));

    // Lado A: CNPJ Técnico (PF)
    var noteCalc = p.noteTotals || calculateNoteTaxes({
      ano: p.ano,
      modoRegraCbs: p.modoRegraCbs,
      customCbsNominal: p.customCbsNominal,
      customIbsUfNominal: p.customIbsUfNominal,
      customIbsMunNominal: p.customIbsMunNominal,
      reducaoCbsPct: p.reducaoCbsPct,
      reducaoIbsPct: p.reducaoIbsPct,
      issAliquotaPct: p.issAliquotaPct,
      issModo: p.issModo,
      issFixoValor: p.issFixoMensal,
      valorBruto: faturamentoMensal
    });

    var inssCalc = p.inssCalc || calculateInss({
      ano: p.ano,
      salarioMinimo: p.salarioMinimo,
      tetoInss: p.tetoInss,
      codigo: p.inssCodigo,
      baseContribuicao20: p.inssBase20
    });

    // No Carnê-Leão / IRPF, a base é o rendimento recebido menos Livro-Caixa e INSS (ISS/CBS/IBS pagos como despesa indispensável da atividade podem constar no Livro-Caixa se o usuário informar)
    var irpfCalc = calculateIrpfMensal({
      rendimentoBruto: faturamentoMensal,
      inssDedutivel: inssCalc.selecionado.valorMensal,
      livroCaixa: livroCaixaMensal,
      dependentes: dependentes
    });

    var irpfConsiderado = incluirIrpf ? irpfCalc.impostoDevido : 0;
    // Profissionais liberais regulamentados não podem se enquadrar como Nanoempreendedor
    // (LC 214/2025, Art. 26, IV c/c LC 123/2006, Art. 18-A, §§ 4º e 4º-B — mesmas vedações do MEI).
    var nanoDispensa = false;

    var pfTotalTributos = round2(noteCalc.issValor + noteCalc.totalCbsIbs + inssCalc.selecionado.valorMensal + irpfConsiderado);
    var pfCustoTotalMensal = round2(pfTotalTributos + custosExtrasPfMensal);
    var pfLiquidoMensal = round2(faturamentoMensal - pfCustoTotalMensal);
    var pfCargaPct = faturamentoMensal > 0 ? round2((pfCustoTotalMensal / faturamentoMensal) * 100) : 0;

    // Lado B: ME (Simples Nacional)
    var meCalc = calculateMeSimples({
      ano: p.ano,
      faturamentoMensal: faturamentoMensal,
      rbt12: p.rbt12 || (faturamentoMensal * 12),
      salarioMinimo: p.salarioMinimo,
      tetoInss: p.tetoInss,
      inssBasePf: inssCalc.selecionado.base,
      sujeitoFatorR: p.sujeitoFatorR,
      anexoFixo: p.anexoFixo,
      modoProLabore: p.modoProLabore,
      proLaboreCustom: p.proLaboreCustom,
      dependentes: dependentes,
      contadorMensal: p.contadorMensal,
      certificadoDigitalMensal: p.certificadoDigitalMensal,
      taxasPrefeituraMensal: p.taxasPrefeituraMensal,
      conselhoPjMensal: p.conselhoPjMensal,
      outrosCustosPjMensal: p.outrosCustosPjMensal
    });

    var diffMensal = round2(pfCustoTotalMensal - meCalc.custoTotalMeMensal); // > 0 => ME economiza
    var vencedor = 'empate';
    if (diffMensal > 1) vencedor = 'me';
    else if (diffMensal < -1) vencedor = 'cnpj_tecnico';

    var economiaMensal = round2(Math.abs(diffMensal));
    var economiaAnual = round2(economiaMensal * 12);

    return {
      faturamentoMensal: faturamentoMensal,
      faturamentoAnual: round2(faturamentoMensal * 12),
      incluirIrpf: incluirIrpf,
      nanoDispensa: nanoDispensa,
      cnpjTecnico: {
        iss: noteCalc.issValor,
        cbs: noteCalc.cbsValor,
        ibs: noteCalc.ibsValor,
        totalCbsIbs: noteCalc.totalCbsIbs,
        inss: inssCalc.selecionado.valorMensal,
        inssBase: inssCalc.selecionado.base,
        inssCodigo: inssCalc.codigoSelecionado,
        irpf: irpfConsiderado,
        irpfDetalhes: irpfCalc,
        custosExtras: custosExtrasPfMensal,
        totalTributos: pfTotalTributos,
        custoTotalMensal: pfCustoTotalMensal,
        custoTotalAnual: round2(pfCustoTotalMensal * 12),
        liquidoMensal: pfLiquidoMensal,
        liquidoAnual: round2(pfLiquidoMensal * 12),
        cargaTotalPct: pfCargaPct
      },
      me: meCalc,
      vencedor: vencedor,
      diffMensal: diffMensal,
      economiaMensal: economiaMensal,
      economiaAnual: economiaAnual
    };
  }

  /**
   * Calcula o ponto de equilíbrio (break-even) onde migrar para ME passa a compensar mais
   * que permanecer no CNPJ Técnico, além de gerar uma curva comparativa por faixas.
   */
  function findBreakEvenAndCurve(baseParams) {
    var breakEvenMonthly = null;
    // Busca fina em passos de R$ 100 de R$ 1.500 até R$ 30.000
    for (var fat = 1500; fat <= 30000; fat += 100) {
      var sim = compareRegimes(Object.assign({}, baseParams, {
        faturamentoMensal: fat,
        rbt12: fat * 12,
        noteTotals: null,
        inssCalc: null
      }));
      if (sim.diffMensal > 0) {
        breakEvenMonthly = fat;
        break;
      }
    }

    var checkpoints = [2500, 4000, 5500, 7000, 9000, 12000, 15000, 20000];
    var curve = checkpoints.map(function (fat) {
      var sim = compareRegimes(Object.assign({}, baseParams, {
        faturamentoMensal: fat,
        rbt12: fat * 12,
        noteTotals: null,
        inssCalc: null
      }));
      return {
        faturamento: fat,
        custoPf: sim.cnpjTecnico.custoTotalMensal,
        custoMe: sim.me.custoTotalMeMensal,
        cargaPfPct: sim.cnpjTecnico.cargaTotalPct,
        cargaMePct: sim.me.cargaTotalMePct,
        vencedor: sim.vencedor
      };
    });

    return {
      breakEvenMonthly: breakEvenMonthly,
      curve: curve
    };
  }

  return {
    NANO_LIMIT_ANNUAL: NANO_LIMIT_ANNUAL,
    NANO_LIMIT_MONTHLY: NANO_LIMIT_MONTHLY,
    DEFAULT_MIN_WAGES: DEFAULT_MIN_WAGES,
    DEFAULT_INSS_CEILINGS: DEFAULT_INSS_CEILINGS,
    REFORM_SCHEDULE: REFORM_SCHEDULE,
    SIMPLES_ANEXO_III: SIMPLES_ANEXO_III,
    SIMPLES_ANEXO_IV: SIMPLES_ANEXO_IV,
    SIMPLES_ANEXO_V: SIMPLES_ANEXO_V,
    roundHalfEven: roundHalfEven,
    round2: round2,
    round4: round4,
    getScheduleForYear: getScheduleForYear,
    getDefaultMinWage: getDefaultMinWage,
    getDefaultInssCeiling: getDefaultInssCeiling,
    resolveRates: resolveRates,
    calculateNoteTaxes: calculateNoteTaxes,
    calculateNotesCollection: calculateNotesCollection,
    sumIncludedNotes: sumIncludedNotes,
    redistributeNotesToTotal: redistributeNotesToTotal,
    getInssDueDate: getInssDueDate,
    calculateInss: calculateInss,
    calculateIrpfMensal: calculateIrpfMensal,
    calculateSimplesAliquota: calculateSimplesAliquota,
    calculateMeSimples: calculateMeSimples,
    compareRegimes: compareRegimes,
    findBreakEvenAndCurve: findBreakEvenAndCurve
  };
});
