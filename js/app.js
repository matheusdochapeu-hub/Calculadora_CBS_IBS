/**
 * Controlador Principal da Calculadora CBS & IBS (PWA)
 * Gerencia estado reativo, 5 abas, busca de municípios, notas destacadas,
 * motor de salário mínimo (BCB SGS 1619 / IPEA), persistência localStorage,
 * compartilhamento por URL/WhatsApp/WebShare e exportação PDF.
 */
(function () {
  'use strict';

  var STORAGE_STATE_KEY = 'calc_cbs_ibs_state_v1';
  var STORAGE_SAVED_KEY = 'calc_cbs_ibs_saved_v1';
  var TAB_ORDER = ['calc', 'inss', 'consolidado', 'comparativo', 'regras'];

  var TE = window.TaxEngine;
  var PROFS = window.CalcProfessions;
  var MUNIS = window.CalcMunicipios;

  var deferredInstallPrompt = null;
  var toastTimer = null;
  var wageLoading = false;
  var pendingInitialSync = null;

  function defaultState() {
    return {
      activeTab: 'calc',
      professionId: 'fisioterapeuta',
      ano: 2027,
      modoRegraCbs: 'oficial_sf61', // 'oficial_sf61' | 'cheia_105' | 'custom'
      customCbsNominal: 10.40,
      customIbsUfNominal: 0.05,
      customIbsMunNominal: 0.05,

      // Município & ISS
      municipioIbge: '3543402', // Ribeirão Preto - SP
      municipioCustomNome: '',
      issModo: 'percentual', // 'percentual' | 'fixo' | 'isento'
      issAliquotaPct: 2.00,
      issFixoMensal: 85.00,

      // Faturamento ou Notas Destacadas
      inputMode: 'faturamento', // 'faturamento' | 'notas'
      faturamentoMensal: 6000.00,
      descontoIncondicional: 0.00,
      notes: [
        { id: 'n1', descricao: 'Paciente / Cliente 01', valor: 1200.00, desconto: 0, incluida: true },
        { id: 'n2', descricao: 'Paciente / Cliente 02', valor: 1800.00, desconto: 0, incluida: true },
        { id: 'n3', descricao: 'Paciente / Cliente 03', valor: 3000.00, desconto: 0, incluida: true }
      ],

      // INSS Contribuinte Individual
      inssCodigo: '1163', // '1163' | '1007'
      salarioMinimo: TE.getDefaultMinWage(2027),
      salarioMinimoFonte: 'Previsão 2027 (PLOA/INPC)',
      tetoInss: TE.getDefaultInssCeiling(2027),
      inssBase20: TE.getDefaultMinWage(2027),

      // IRPF / Consolidado / Comparativo PF vs ME
      incluirIrpf: true,
      livroCaixaMensal: 0.00,
      dependentes: 0,
      custosExtrasPfMensal: 0.00,

      // ME (Simples Nacional) — padrão 'todo_saldo' ("Mais INSS") para priorizar contribuição previdenciária
      modoProLabore: 'todo_saldo', // 'todo_saldo' | 'fator_r_auto' | 'mesma_base_inss' | 'salario_minimo' | 'custom'
      proLaboreCustom: TE.getDefaultMinWage(2027),
      contadorMensal: 350.00,
      certificadoDigitalMensal: 20.00,
      taxasPrefeituraMensal: 25.00,
      conselhoPjMensal: 55.00,
      outrosCustosPjMensal: 0.00,

      // UI auxiliar
      profCategoryFilter: 'saude_60',
      showAnualConsolidado: false,
      muniQuery: '',
      muniDropdownOpen: false
    };
  }

  var state = loadInitialState();

  function mergeSafeState(base, incoming) {
    if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) return base;
    var allowed = Object.keys(base);
    allowed.forEach(function (k) {
      if (!Object.prototype.hasOwnProperty.call(incoming, k)) return;
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') return;
      var val = incoming[k];
      var expectedType = typeof base[k];
      if (k === 'notes') {
        if (Array.isArray(val)) {
          base.notes = val.slice(0, 200).map(function (n, idx) {
            return {
              id: typeof (n && n.id) === 'string' ? n.id.slice(0, 40) : ('n_' + idx),
              descricao: typeof (n && n.descricao) === 'string' ? n.descricao.slice(0, 120) : ('Nota #' + (idx + 1)),
              valor: Math.max(0, Math.min(1e8, Number(n && n.valor) || 0)),
              desconto: Math.max(0, Math.min(1e8, Number(n && n.desconto) || 0)),
              incluida: !(n && n.incluida === false)
            };
          });
        }
      } else if (expectedType === 'number') {
        var num = Number(val);
        if (isFinite(num) && num >= 0 && num <= 1e8) base[k] = num;
      } else if (expectedType === 'boolean') {
        base[k] = !!val;
      } else if (expectedType === 'string') {
        if (typeof val === 'string') base[k] = val.slice(0, 120);
      }
    });
    if (TAB_ORDER.indexOf(base.activeTab) === -1) base.activeTab = 'calc';
    if (base.ano < 2026 || base.ano > 2033) base.ano = 2027;
    if (!PROFS.getById(base.professionId)) base.professionId = 'fisioterapeuta';
    if (base.inssCodigo !== '1163' && base.inssCodigo !== '1007') base.inssCodigo = '1163';
    if (base.issAliquotaPct < 0 || base.issAliquotaPct > 5) base.issAliquotaPct = 2.00;
    var ENUMS = {
      modoProLabore: ['fator_r_auto', 'mesma_base_inss', 'todo_saldo', 'salario_minimo', 'custom'],
      issModo: ['percentual', 'fixo', 'isento'],
      inputMode: ['faturamento', 'notas'],
      modoRegraCbs: ['oficial_sf61', 'cheia_105', 'custom']
    };
    var defs = defaultState();
    Object.keys(ENUMS).forEach(function (k) {
      if (ENUMS[k].indexOf(base[k]) === -1) base[k] = defs[k];
    });
    if (base.inssBase20 < base.salarioMinimo) base.inssBase20 = base.salarioMinimo;
    if (base.inssBase20 > base.tetoInss) base.inssBase20 = base.tetoInss;
    return base;
  }

  function loadInitialState() {
    var base = defaultState();
    try {
      var raw = localStorage.getItem(STORAGE_STATE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        base = mergeSafeState(base, parsed);
      }
    } catch (e) {}

    // Parâmetros compartilhados pela URL (?prof=...&mun=...&iss=...&fat=...&ano=...&inss=...)
    try {
      var sp = new URLSearchParams(window.location.search);
      if (sp.has('prof')) {
        var urlProf = PROFS.getById(sp.get('prof'));
        if (urlProf) {
          base.professionId = urlProf.id;
          base.profCategoryFilter = urlProf.categoria;
        }
      }
      if (sp.has('ano')) {
        var y = parseInt(sp.get('ano'), 10);
        if (y >= 2026 && y <= 2033) {
          base.ano = y;
          base.salarioMinimo = TE.getDefaultMinWage(y);
          base.tetoInss = TE.getDefaultInssCeiling(y);
        }
      }
      if (sp.has('mun')) {
        var m = MUNIS.getByIbge(sp.get('mun'));
        if (m) {
          base.municipioIbge = m.ibge;
          base.issAliquotaPct = m.iss;
        }
      }
      if (sp.has('iss')) {
        var iss = parseFloat(sp.get('iss'));
        if (isFinite(iss) && iss >= 0 && iss <= 5) base.issAliquotaPct = iss;
      }
      if (sp.has('fat')) {
        var fat = parseFloat(sp.get('fat'));
        if (isFinite(fat) && fat >= 0 && fat <= 1e8) {
          base.faturamentoMensal = fat;
          base.inputMode = 'faturamento';
        }
      }
      if (sp.has('inss') && (sp.get('inss') === '1163' || sp.get('inss') === '1007')) {
        base.inssCodigo = sp.get('inss');
      }
      if (sp.has('cont')) {
        var cont = parseFloat(sp.get('cont'));
        if (isFinite(cont) && cont >= 0 && cont <= 1e6) base.contadorMensal = cont;
      }
      if (sp.has('tab')) {
        var t = sp.get('tab');
        if (TAB_ORDER.indexOf(t) !== -1) {
          base.activeTab = t;
        }
      }
    } catch (e) {}

    if (!Array.isArray(base.notes) || base.notes.length === 0) {
      base.notes = defaultState().notes;
    }
    // Mantém Faturamento Total e Lista de Notas sempre coerentes ao abrir o app
    var somaIni = base.notes.reduce(function (a, n) { return a + (n.incluida !== false ? (Number(n.valor) || 0) : 0); }, 0);
    if (Math.abs(somaIni - base.faturamentoMensal) >= 0.005) {
      pendingInitialSync = base.inputMode === 'notas' ? 'from-notes' : 'from-fat';
    }
    return base;
  }

  function persistState() {
    try {
      var copy = Object.assign({}, state);
      copy.muniDropdownOpen = false;
      localStorage.setItem(STORAGE_STATE_KEY, JSON.stringify(copy));
    } catch (e) {}
  }

  function loadSavedList() {
    try {
      var raw = localStorage.getItem(STORAGE_SAVED_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function persistSavedList(list) {
    try {
      localStorage.setItem(STORAGE_SAVED_KEY, JSON.stringify(list));
    } catch (e) {}
  }

  /* ---------- Formatters ---------- */
  function fmtMoney(v) {
    return (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  function fmtPct(v, dec) {
    var d = dec === undefined ? 2 : dec;
    return (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }) + '%';
  }

  function esc(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(msg, kind) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.className = 'toast show ' + (kind || '');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove('show');
    }, 3200);
  }

  /* ---------- Sincronização Faturamento Total ⇄ Lista de Notas ---------- */
  function somaNotasIncluidas(notes) {
    return TE.sumIncludedNotes(notes);
  }

  // Notas → Faturamento: o faturamento passa a ser a soma das notas incluídas
  function syncFaturamentoFromNotes() {
    state.faturamentoMensal = somaNotasIncluidas(state.notes);
  }

  // Faturamento → Notas: redistribui proporcionalmente entre as notas incluídas
  function syncNotesFromFaturamento() {
    state.notes = TE.redistributeNotesToTotal(state.notes, state.faturamentoMensal);
  }

  /* ---------- Snapshot Computado ---------- */
  function computeSnapshot() {
    var prof = PROFS.getById(state.professionId);
    var muniObj = state.municipioIbge === 'custom' ? null : MUNIS.getByIbge(state.municipioIbge);
    var municipioLabel = muniObj
      ? (muniObj.nome + ' - ' + muniObj.uf + ' (IBGE ' + muniObj.ibge + ')')
      : ((state.municipioCustomNome || 'Outro Município') + ' (Personalizado)');

    var rateOpts = {
      ano: state.ano,
      modoRegraCbs: state.modoRegraCbs,
      customCbsNominal: state.customCbsNominal,
      customIbsUfNominal: state.customIbsUfNominal,
      customIbsMunNominal: state.customIbsMunNominal,
      reducaoCbsPct: prof.reducaoCbsPct,
      reducaoIbsPct: prof.reducaoIbsPct,
      issAliquotaPct: state.issAliquotaPct,
      issModo: state.issModo,
      issFixoMensal: state.issFixoMensal
    };

    var noteTotals;
    var notesRows = [];
    if (state.inputMode === 'notas') {
      var coll = TE.calculateNotesCollection(state.notes, rateOpts);
      notesRows = coll.rows;
      noteTotals = coll.totals;
    } else {
      noteTotals = TE.calculateNoteTaxes(Object.assign({}, rateOpts, {
        valorBruto: state.faturamentoMensal,
        descontoIncondicional: state.descontoIncondicional,
        issFixoValor: state.issFixoMensal
      }));
    }

    var effectiveRevenue = noteTotals.valorServicoLiquido;

    var inssCalc = TE.calculateInss({
      ano: state.ano,
      salarioMinimo: state.salarioMinimo,
      tetoInss: state.tetoInss,
      codigo: state.inssCodigo,
      baseContribuicao20: state.inssBase20
    });

    var now = new Date();
    var dueMonth = state.ano === now.getFullYear() ? now.getMonth() : 0;
    var inssDue = TE.getInssDueDate(state.ano, dueMonth);

    var compareParams = Object.assign({}, rateOpts, {
      faturamentoMensal: effectiveRevenue,
      noteTotals: noteTotals,
      inssCalc: inssCalc,
      salarioMinimo: state.salarioMinimo,
      tetoInss: state.tetoInss,
      inssCodigo: state.inssCodigo,
      inssBase20: state.inssBase20,
      incluirIrpf: state.incluirIrpf,
      livroCaixaMensal: state.livroCaixaMensal,
      dependentes: state.dependentes,
      custosExtrasPfMensal: state.custosExtrasPfMensal,
      sujeitoFatorR: prof.simplesNacional.sujeitoFatorR,
      anexoFixo: prof.simplesNacional.anexoFixo || null,
      modoProLabore: state.modoProLabore,
      proLaboreCustom: state.proLaboreCustom,
      contadorMensal: state.contadorMensal,
      certificadoDigitalMensal: state.certificadoDigitalMensal,
      taxasPrefeituraMensal: state.taxasPrefeituraMensal,
      conselhoPjMensal: state.conselhoPjMensal,
      outrosCustosPjMensal: state.outrosCustosPjMensal
    });

    var comparison = TE.compareRegimes(compareParams);
    var breakEven = TE.findBreakEvenAndCurve(compareParams);

    return {
      profession: prof,
      muniObj: muniObj,
      municipioLabel: municipioLabel,
      inputMode: state.inputMode,
      issModo: state.issModo,
      issFixoMensal: state.issFixoMensal,
      noteTotals: noteTotals,
      notesRows: notesRows,
      inssCalc: inssCalc,
      inssDue: inssDue,
      comparison: comparison,
      breakEven: breakEven
    };
  }

  /* ---------- Renderers ---------- */
  function renderAll() {
    var snap = computeSnapshot();
    renderHeader(snap);
    renderTabButtons();
    renderCalcTab(snap);
    renderInssTab(snap);
    renderConsolidadoTab(snap);
    renderComparativoTab(snap);
    renderRegrasTab(snap);
    renderBottomBar(snap);
    updateSavedCount();
    persistState();
  }

  function renderHeader(snap) {
    var strip = document.getElementById('headerContextStrip');
    if (!strip) return;
    var r = snap.noteTotals.rates;
    var issTxt = state.issModo === 'fixo'
      ? ('ISS Fixo ' + fmtMoney(state.issFixoMensal))
      : state.issModo === 'isento'
        ? 'ISS Isento'
        : ('ISS ' + fmtPct(r.issEfetivoPct));
    var cityShort = snap.muniObj ? (snap.muniObj.nome + '/' + snap.muniObj.uf) : (state.municipioCustomNome || 'Personalizado');
    strip.innerHTML =
      '<button type="button" class="ctx-pill" data-action="jump-edit" data-tab="calc" data-target="inpMuniSearch" title="Editar profissão ou município"><span>' + snap.profession.icone + '</span><span><strong>' + esc(snap.profession.nome) + '</strong> · ' + esc(cityShort) + ' (<strong class="mono">' + issTxt + '</strong>)</span></button>' +
      '<button type="button" class="ctx-pill" data-action="jump-edit" data-tab="calc" data-target="selAno" title="Editar ano e alíquotas"><span>📅</span><span><strong>' + r.ano + '</strong> · CBS <strong class="mono">' + fmtPct(r.cbsAliqEfetiva) + '</strong> + IBS <strong class="mono">' + fmtPct(r.ibsAliqEfetiva) + '</strong> · INSS Cód. <strong class="mono">' + snap.inssCalc.codigoSelecionado + '</strong></span></button>';
  }

  function positionTabIndicator() {
    var bar = document.querySelector('.tabs-bar');
    if (!bar) return;
    var indicator = bar.querySelector('.tab-indicator');
    if (!indicator) {
      indicator = document.createElement('div');
      indicator.className = 'tab-indicator';
      indicator.setAttribute('aria-hidden', 'true');
      bar.insertBefore(indicator, bar.firstChild);
      bar.classList.add('has-indicator');
    }
    var activeBtn = bar.querySelector('.tab-btn.active');
    if (!activeBtn) return;
    indicator.style.width = activeBtn.offsetWidth + 'px';
    indicator.style.transform = 'translateX(' + activeBtn.offsetLeft + 'px)';
    if (!indicator.classList.contains('ready')) {
      requestAnimationFrame(function () {
        indicator.classList.add('ready');
      });
    }
  }

  function renderTabButtons(direction) {
    var btns = document.querySelectorAll('.tab-btn');
    btns.forEach(function (b) {
      var active = b.getAttribute('data-tab') === state.activeTab;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    var panels = document.querySelectorAll('.tab-panel');
    panels.forEach(function (p) {
      var isTarget = p.id === 'panel-' + state.activeTab;
      p.classList.remove('enter-from-right', 'enter-from-left', 'swiping', 'swipe-snap-back');
      p.style.transform = '';
      p.style.opacity = '';
      p.classList.toggle('active', isTarget);
      if (isTarget && direction) {
        void p.offsetWidth;
        p.classList.add(direction === 'right' ? 'enter-from-right' : 'enter-from-left');
      }
    });
    positionTabIndicator();
  }

  function switchTab(newTab, opts) {
    if (!newTab || TAB_ORDER.indexOf(newTab) === -1) return;
    var o = opts || {};
    var prevTab = state.activeTab;
    if (newTab === prevTab) return;
    var prevIdx = TAB_ORDER.indexOf(prevTab);
    var nextIdx = TAB_ORDER.indexOf(newTab);
    var dir = nextIdx > prevIdx ? 'right' : 'left';
    state.activeTab = newTab;
    renderTabButtons(dir);
    persistState();
    if (o.scrollTop !== false) {
      try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {}
    }
  }

  function renderBottomBar(snap) {
    var el = document.getElementById('bottomSummary');
    if (!el) return;
    var pf = snap.comparison.cnpjTecnico;
    el.innerHTML =
      '<div><div class="b-lbl">Total Impostos</div><div class="b-val" style="color:var(--danger);">' + fmtMoney(pf.totalTributos) + '</div></div>' +
      '<div><div class="b-lbl">Líquido</div><div class="b-val" style="color:var(--success-ink);">' + fmtMoney(pf.liquidoMensal) + '</div></div>';
  }

  /* ---------- ABA 1: CALCULADORA ---------- */
  function renderCalcTab(snap) {
    var panel = document.getElementById('panel-calc');
    if (!panel) return;
    var prof = snap.profession;
    var nt = snap.noteTotals;
    var r = nt.rates;

    var catFilter = state.profCategoryFilter || 'saude_60';
    var catChipsHtml = PROFS.CATEGORIES.map(function (c) {
      return '<button type="button" class="chip' + (catFilter === c.id ? ' active' : '') + '" data-action="filter-prof-cat" data-cat="' + c.id + '">' + esc(c.label) + '</button>';
    }).join('');

    var visibleProfs = PROFS.filterByCategory(catFilter);
    var profCardsHtml = visibleProfs.map(function (p) {
      var isAct = p.id === state.professionId;
      var pctTag = p.reducaoCbsPct > 0 ? ('-' + p.reducaoCbsPct + '%') : 'Padrão';
      return '<button type="button" class="prof-card' + (isAct ? ' active' : '') + '" data-action="select-prof" data-prof="' + p.id + '">' +
        '<div class="prof-top">' +
          '<span class="prof-icon">' + p.icone + '</span>' +
          '<span class="prof-tag">' + pctTag + '</span>' +
        '</div>' +
        '<span class="prof-name">' + esc(p.nome) + '</span>' +
      '</button>';
    }).join('');

    // Autocomplete nos 5.571 municípios brasileiros (IBGE oficial)
    var filteredMunis = MUNIS.search(state.muniQuery, 20);
    var dropdownItems = filteredMunis.map(function (m) {
      return '<button type="button" class="muni-item" data-action="select-muni" data-ibge="' + m.ibge + '">' +
        '<div><div class="m-name">' + esc(m.nome) + ' - ' + esc(m.uf) + '</div>' +
        '<div class="m-ibge">IBGE ' + m.ibge + (m.curated ? ' · Ref. verificada' : '') + '</div></div>' +
        '<span class="m-iss">ISS ' + fmtPct(m.iss) + '</span>' +
      '</button>';
    }).join('') +
      '<button type="button" class="muni-item" data-action="select-muni" data-ibge="custom">' +
        '<div><div class="m-name">✏️ Outro local / informar manualmente</div>' +
        '<div class="m-ibge">Defina a alíquota municipal entre 2% e 5%</div></div>' +
        '<span class="m-iss">Manual</span>' +
      '</button>';

    var popularChips = MUNIS.POPULAR_IBGE.slice(0, 6).map(function (code) {
      var m = MUNIS.getByIbge(code);
      if (!m) return '';
      return '<button type="button" class="chip' + (state.municipioIbge === m.ibge ? ' active' : '') + '" data-action="select-muni" data-ibge="' + m.ibge + '">' +
        esc(m.nome) + ' (' + fmtPct(m.iss, 0) + ')</button>';
    }).join('');

    var muniObs = snap.muniObj
      ? snap.muniObj.obs
      : 'Município personalizado — confirme a alíquota do ISS (2% a 5%) no código tributário da sua prefeitura.';

    // Entrada de faturamento ou notas destacadas
    var revenueSectionHtml = '';
    if (state.inputMode === 'faturamento') {
      revenueSectionHtml =
        '<div class="field-row stack-sm align-inputs">' +
          '<div class="field">' +
            '<label for="inpFaturamento">Faturamento Total Mensal (Simulação · R$)</label>' +
            '<div class="money-input"><span class="prefix">R$</span>' +
              '<input id="inpFaturamento" type="number" step="0.01" min="0" inputmode="decimal" value="' + Number(state.faturamentoMensal).toFixed(2) + '">' +
            '</div>' +
          '</div>' +
          '<div class="field">' +
            '<label for="inpDesconto">Desconto Incondicional / Glosa (R$)</label>' +
            '<div class="money-input"><span class="prefix">R$</span>' +
              '<input id="inpDesconto" type="number" step="0.01" min="0" inputmode="decimal" value="' + Number(state.descontoIncondicional).toFixed(2) + '">' +
            '</div>' +
            '<div class="hint">Art. 130 par. único: valores glosados não integram a base.</div>' +
          '</div>' +
        '</div>' +
        '<div class="chip-row">' +
          [2500, 4500, 6000, 8500, 12000, 15000].map(function (v) {
            return '<button type="button" class="chip' + (Number(state.faturamentoMensal) === v ? ' active' : '') + '" data-action="quick-fat" data-val="' + v + '">' + fmtMoney(v) + '</button>';
          }).join('') +
        '</div>' +
        '<div class="callout info" style="margin-top:14px;margin-bottom:0;">' +
          '<div class="callout-title">⚖️ Nota fiscal obrigatória cliente a cliente (não existe nota única do mês)</div>' +
          '<ul class="callout-list">' +
            '<li>A legislação <strong>não permite</strong> emitir uma única nota englobando o faturamento total do mês: é obrigatório emitir documento fiscal para <strong>cada cliente/operação</strong>, com o imposto calculado <strong>nota a nota</strong>.</li>' +
            '<li>Mantemos este campo de <strong>Faturamento Total</strong> apenas para facilitar sua visualização rápida; para simular nota por nota, use <button type="button" class="hint-link" style="background:none;border:none;padding:0;cursor:pointer;font:inherit;" data-action="set-input-mode" data-val="notas">Lista de Notas.</button></li>' +
            '<li>Consulte na lei: <a class="hint-link" href="https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm" target="_blank" rel="noopener noreferrer">LC nº 214/2025 · Art. 60 ↗</a> (NFS-e por operação de CBS/IBS) e <a class="hint-link" href="https://www.planalto.gov.br/ccivil_03/leis/l8846.htm" target="_blank" rel="noopener noreferrer">Lei nº 8.846/1994 · Arts. 1º e 2º ↗</a> (emissão no momento de cada serviço).</li>' +
          '</ul>' +
        '</div>';
    } else {
      var notesListHtml = snap.notesRows.map(function (row) {
        return '<div class="note-card' + (row.incluida ? '' : ' excluded') + '">' +
          '<div class="note-head">' +
            '<div class="note-left">' +
              '<input type="checkbox" data-action="toggle-note" data-id="' + esc(row.id) + '" ' + (row.incluida ? 'checked' : '') + ' title="Incluir ou retirar esta nota do total">' +
              '<div>' +
                '<div class="note-title">' + esc(row.descricao) + (row.incluida ? '' : ' <span class="badge amber">Fora do cálculo</span>') + '</div>' +
                '<label class="note-val-edit" title="Editar valor bruto desta nota (atualiza o Faturamento Total)">' +
                  '<span>Bruto:</span>' +
                  '<span class="note-money-inline"><span>R$</span><input type="number" step="0.01" min="0" inputmode="decimal" data-action="edit-note-val" data-id="' + esc(row.id) + '" value="' + Number(row.valor).toFixed(2) + '"></span>' +
                '</label>' +
              '</div>' +
            '</div>' +
            '<button type="button" class="btn small danger-ghost" data-action="delete-note" data-id="' + esc(row.id) + '" title="Remover nota">🗑️</button>' +
          '</div>' +
          '<div class="note-stats">' +
            '<div class="mini-stat"><div class="ml">ISS (' + (state.issModo === 'fixo' ? 'Fixo' : fmtPct(r.issEfetivoPct)) + ')</div><div class="mv">' + fmtMoney(row.calc.issValor) + '</div></div>' +
            '<div class="mini-stat"><div class="ml">CBS (' + fmtPct(r.cbsAliqEfetiva) + ')</div><div class="mv">' + fmtMoney(row.calc.cbsValor) + '</div></div>' +
            '<div class="mini-stat"><div class="ml">IBS (' + fmtPct(r.ibsAliqEfetiva) + ')</div><div class="mv">' + fmtMoney(row.calc.ibsValor) + '</div></div>' +
            '<div class="mini-stat"><div class="ml">Base pós-ISS</div><div class="mv">' + fmtMoney(row.calc.baseCalculo) + '</div></div>' +
            '<div class="mini-stat tax"><div class="ml">Impostos Nota</div><div class="mv">' + fmtMoney(row.calc.totalImpostosNota) + '</div></div>' +
            '<div class="mini-stat net"><div class="ml">Líquido Nota</div><div class="mv">' + fmtMoney(row.calc.liquidoNota) + '</div></div>' +
          '</div>' +
        '</div>';
      }).join('');

      revenueSectionHtml =
        '<div class="field-row stack-sm align-inputs" style="margin-bottom:8px;">' +
          '<div class="field">' +
            '<label for="inpNewNoteDesc">Paciente / Cliente / Descrição</label>' +
            '<input id="inpNewNoteDesc" type="text" placeholder="Ex.: Maria Silva · 4 sessões">' +
          '</div>' +
          '<div class="field">' +
            '<label for="inpNewNoteVal">Valor da Nota (R$)</label>' +
            '<div style="display:flex;gap:8px;">' +
              '<div class="money-input" style="flex:1;"><span class="prefix">R$</span>' +
                '<input id="inpNewNoteVal" type="number" step="0.01" min="0" inputmode="decimal" placeholder="0,00">' +
              '</div>' +
              '<button type="button" id="btnAddNote" class="btn primary">+ Nota</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin:10px 0 8px;font-size:12px;color:var(--ink-soft);">' +
          '<span><strong>' + nt.quantidadeSelecionada + '</strong> de ' + nt.quantidadeTotal + ' nota(s) · Total: <strong style="color:var(--ink);">' + fmtMoney(nt.valorBruto) + '</strong></span>' +
          '<div style="display:flex;gap:6px;">' +
            '<button type="button" class="btn small" data-action="notes-all" data-val="1">Todas</button>' +
            '<button type="button" class="btn small" data-action="notes-all" data-val="0">Nenhuma</button>' +
          '</div>' +
        '</div>' +
        (notesListHtml || '<div class="callout neutral">Adicione uma ou mais notas acima para ver o cálculo nota a nota (ISS, Base pós-ISS, CBS e IBS).</div>');
    }

    // Profissionais liberais regulamentados NÃO podem ser Nanoempreendedor
    // (LC 214/2025, Art. 26, IV c/c LC 123/2006, Art. 18-A, §§ 4º e 4º-B).
    var testYearBanner = r.schedule.isTestYear
      ? '<div class="callout info">' +
          '<div class="callout-title">🧪 Ano-Teste 2026 (Alíquotas Oficiais RFB)</div>' +
          '<ul class="callout-list">' +
            '<li>Alíquotas nominais do banco RTC: <strong>0,90% CBS</strong> + <strong>0,10% IBS Estadual</strong>.</li>' +
            '<li>Recolhimento compensável ou dispensável se cumpridas as obrigações acessórias (LC 214/2025).</li>' +
            '<li>Para simular a vigência efetiva do <strong>CNPJ Técnico</strong>, selecione <strong>2027</strong>.</li>' +
          '</ul>' +
        '</div>'
      : '';

    var issDetailField = '';
    if (state.issModo === 'percentual') {
      issDetailField =
        '<div class="field">' +
          '<label for="inpIssAliq">Alíquota de ISS Municipal (%) — Editável</label>' +
          '<div class="money-input suffix-mode">' +
            '<input id="inpIssAliq" type="number" step="0.01" min="0" max="5" inputmode="decimal" value="' + Number(state.issAliquotaPct).toFixed(2) + '">' +
            '<span class="suffix">%</span>' +
          '</div>' +
          '<div class="chip-row">' +
            [2, 2.5, 3, 3.5, 4, 5].map(function (rate) {
              return '<button type="button" class="chip' + (Math.abs(Number(state.issAliquotaPct) - rate) < 0.005 ? ' active' : '') + '" data-action="quick-iss" data-val="' + rate + '">' + String(rate).replace('.', ',') + '%</button>';
            }).join('') +
          '</div>' +
          '<div class="hint">' + esc(muniObs) + '</div>' +
        '</div>';
    } else if (state.issModo === 'fixo') {
      issDetailField =
        '<div class="field">' +
          '<label for="inpIssFixo">ISS Fixo Mensal (Autônomo — Rateio Mensal da Guia Municipal)</label>' +
          '<div class="money-input"><span class="prefix">R$</span>' +
            '<input id="inpIssFixo" type="number" step="0.01" min="0" inputmode="decimal" value="' + Number(state.issFixoMensal).toFixed(2) + '">' +
          '</div>' +
          '<div class="hint">No ISS Fixo de autônomo, o valor não é destacado proporcionalmente em cada nota; portanto CBS e IBS incidem sobre o valor integral do serviço.</div>' +
        '</div>';
    } else {
      issDetailField = '<div class="callout neutral" style="margin-bottom:0;">ISS definido como <strong>Isento / 0%</strong> para esta simulação.</div>';
    }

    panel.innerHTML =
      '<div class="grid-2">' +
        '<div>' +
          '<div class="card">' +
            '<div class="card-head">' +
              '<h2 class="card-title">1. Escolha sua Profissão</h2>' +
              '<span class="badge ' + (prof.reducaoCbsPct === 60 ? 'green' : (prof.reducaoCbsPct === 30 ? 'amber' : 'neutral')) + '">' + esc(prof.categoriaCurta) + '</span>' +
            '</div>' +
            '<p class="card-sub">Filtre pela área de atuação para aplicar automaticamente o benefício legal da LC 214/2025.</p>' +
            '<div class="chip-row" style="margin-top:0;margin-bottom:12px;">' + catChipsHtml + '</div>' +
            '<div class="prof-grid">' + profCardsHtml + '</div>' +
            '<div class="prof-tech-box">' +
              '<div><strong>' + esc(prof.nome) + '</strong> — ' + esc(prof.fundamentacaoLegal) + '</div>' +
              '<div class="prof-tech-codes">' +
                '<span class="code-chip">LC 116: ' + esc(prof.lc116) + '</span>' +
                '<span class="code-chip">NBS: ' + esc(prof.nbs) + '</span>' +
                '<span class="code-chip">CST: ' + esc(prof.cst) + '</span>' +
                '<span class="code-chip">cClassTrib: ' + esc(prof.cClassTrib) + '</span>' +
              '</div>' +
            '</div>' +
          '</div>' +

          '<div class="card">' +
            '<div class="card-head">' +
              '<h2 class="card-title">2. Faturamento ou Notas</h2>' +
            '</div>' +
            '<div class="seg-group">' +
              '<button type="button" class="seg-btn' + (state.inputMode === 'faturamento' ? ' active' : '') + '" data-action="set-input-mode" data-val="faturamento">💵 Faturamento Total</button>' +
              '<button type="button" class="seg-btn' + (state.inputMode === 'notas' ? ' active' : '') + '" data-action="set-input-mode" data-val="notas">🧾 Lista de Notas</button>' +
            '</div>' +
            revenueSectionHtml +
          '</div>' +

          '<div class="card">' +
            '<div class="card-head">' +
              '<h2 class="card-title">3. Município e ISS Municipal</h2>' +
              '<span class="badge terracotta">' + MUNIS.TOTAL_COUNT.toLocaleString('pt-BR') + ' municípios (Brasil)</span>' +
            '</div>' +
            '<div class="field muni-wrap">' +
              '<label for="inpMuniSearch">Município onde o serviço é prestado</label>' +
              '<div class="muni-input-wrap">' +
                '<input id="inpMuniSearch" type="text" autocomplete="off" placeholder="Digite qualquer cidade do Brasil, UF ou código IBGE..." value="' + esc(state.muniDropdownOpen ? state.muniQuery : (snap.muniObj ? (snap.muniObj.nome + ' - ' + snap.muniObj.uf) : (state.municipioCustomNome || ''))) + '">' +
                '<div id="muniDropdown" class="muni-dropdown' + (state.muniDropdownOpen ? '' : ' hidden') + '">' + dropdownItems + '</div>' +
              '</div>' +
              '<div class="chip-row">' + popularChips + '</div>' +
            '</div>' +
            (state.municipioIbge === 'custom'
              ? '<div class="field"><label for="inpMuniCustomNome">Nome do Município</label><input id="inpMuniCustomNome" type="text" placeholder="Ex.: Pirassununga - SP" value="' + esc(state.municipioCustomNome) + '"></div>'
              : '') +
            '<div class="seg-group">' +
              '<button type="button" class="seg-btn' + (state.issModo === 'percentual' ? ' active' : '') + '" data-action="set-iss-modo" data-val="percentual">% na Nota</button>' +
              '<button type="button" class="seg-btn' + (state.issModo === 'fixo' ? ' active' : '') + '" data-action="set-iss-modo" data-val="fixo">ISS Fixo</button>' +
              '<button type="button" class="seg-btn' + (state.issModo === 'isento' ? ' active' : '') + '" data-action="set-iss-modo" data-val="isento">Isento (0%)</button>' +
            '</div>' +
            issDetailField +
          '</div>' +

          '<div class="card">' +
            '<div class="card-head">' +
              '<h2 class="card-title">4. Ano da Reforma &amp; Regra CBS/IBS</h2>' +
              '<span class="badge amber">' + r.ano + '</span>' +
            '</div>' +
            '<div class="field-row stack-sm">' +
              '<div class="field">' +
                '<label for="selAno">Ano de Apuração</label>' +
                '<select id="selAno">' +
                  [2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033].map(function (y) {
                    var s = TE.REFORM_SCHEDULE[y];
                    return '<option value="' + y + '"' + (state.ano === y ? ' selected' : '') + '>' + y + ' — ' + esc(s.fase) + '</option>';
                  }).join('') +
                '</select>' +
              '</div>' +
              '<div class="field">' +
                '<label for="selModoRegra">Base das Alíquotas CBS/IBS</label>' +
                '<select id="selModoRegra">' +
                  '<option value="oficial_sf61"' + (state.modoRegraCbs === 'oficial_sf61' ? ' selected' : '') + '>Oficial RFB · SF 61/2026 (CBS 10,4% + IBS 0,1%)</option>' +
                  '<option value="cheia_105"' + (state.modoRegraCbs === 'cheia_105' ? ' selected' : '') + '>Sem redutor -0,1 p.p. (CBS 10,5% + IBS 0,1%)</option>' +
                  '<option value="custom"' + (state.modoRegraCbs === 'custom' ? ' selected' : '') + '>Personalizar alíquotas nominais</option>' +
                '</select>' +
              '</div>' +
            '</div>' +
            (state.modoRegraCbs === 'custom'
              ? '<div class="field-row cols-3">' +
                  '<div class="field"><label for="inpCustCbs">CBS Nominal (%)</label><input id="inpCustCbs" type="number" step="0.01" min="0" value="' + Number(state.customCbsNominal).toFixed(2) + '"></div>' +
                  '<div class="field"><label for="inpCustIbsUf">IBS UF (%)</label><input id="inpCustIbsUf" type="number" step="0.01" min="0" value="' + Number(state.customIbsUfNominal).toFixed(2) + '"></div>' +
                  '<div class="field"><label for="inpCustIbsMun">IBS Mun (%)</label><input id="inpCustIbsMun" type="number" step="0.01" min="0" value="' + Number(state.customIbsMunNominal).toFixed(2) + '"></div>' +
                '</div>'
              : '<div style="font-size:12px;color:var(--ink-muted);margin-top:10px;">' + esc(r.schedule.descricao) + '</div>') +
          '</div>' +
        '</div>' +

        '<div class="sticky-col">' +
          testYearBanner +
          '<div class="kpi-grid">' +
            '<div class="kpi primary kpi-jump" role="button" tabindex="0" data-action="jump-edit" data-tab="calc" data-target="inpFaturamento" title="Clique para editar o faturamento ou notas">' +
              '<div class="kpi-lbl"><span>Faturamento Base</span><span class="kpi-jump-cue" aria-hidden="true">✎</span></div>' +
              '<div class="kpi-val">' + fmtMoney(nt.valorServicoLiquido) + '</div>' +
              '<div class="kpi-sub">' + (state.inputMode === 'notas' ? (nt.quantidadeSelecionada + ' nota(s) selecionada(s)') : 'Valor líquido de descontos') + '</div>' +
            '</div>' +
            '<div class="kpi red kpi-jump" role="button" tabindex="0" data-action="jump-edit" data-tab="calc" data-target="selAno" title="Clique para editar o ano e a regra de CBS/IBS">' +
              '<div class="kpi-lbl"><span>Total ISS + CBS + IBS</span><span class="kpi-jump-cue" aria-hidden="true">✎</span></div>' +
              '<div class="kpi-val">' + fmtMoney(nt.totalImpostosNota) + '</div>' +
              '<div class="kpi-sub">Carga s/ notas: <strong>' + fmtPct(nt.cargaEfetivaNotaPct) + '</strong></div>' +
            '</div>' +
            '<div class="kpi amber kpi-jump" role="button" tabindex="0" data-action="jump-edit" data-tab="calc" data-target="inpIssAliq" title="Clique para editar o município e a alíquota de ISS">' +
              '<div class="kpi-lbl"><span>Base CBS/IBS (pós-ISS)</span><span class="kpi-jump-cue" aria-hidden="true">✎</span></div>' +
              '<div class="kpi-val">' + fmtMoney(nt.baseCalculo) + '</div>' +
              '<div class="kpi-sub">ISS excluído: ' + fmtMoney(nt.issDeduzivelNaBc) + '</div>' +
            '</div>' +
            '<div class="kpi green kpi-jump" role="button" tabindex="0" data-action="jump-edit" data-tab="inss" data-target="inpInssBase20" title="Clique para configurar o INSS">' +
              '<div class="kpi-lbl"><span>Líquido das Notas</span><span class="kpi-jump-cue" aria-hidden="true">✎</span></div>' +
              '<div class="kpi-val">' + fmtMoney(nt.liquidoNota) + '</div>' +
              '<div class="kpi-sub">Antes do INSS e IRPF</div>' +
            '</div>' +
          '</div>' +

          '<div class="card highlight-green">' +
            '<div class="card-head">' +
              '<h2 class="card-title">📋 Demonstrativo de Tributos</h2>' +
              '<span class="badge green">Padrão RFB</span>' +
            '</div>' +
            '<div class="table-wrap"><table class="tax-table">' +
              '<thead><tr><th>Componente / Tributo</th><th class="num">Alíquota</th><th class="num">Valor (R$)</th></tr></thead>' +
              '<tbody>' +
                '<tr><td>Valor Bruto dos Serviços</td><td class="num">—</td><td class="num">' + fmtMoney(nt.valorBruto) + '</td></tr>' +
                (nt.descontoIncondicional > 0
                  ? '<tr><td>(&minus;) Desconto Incondicional / Glosa</td><td class="num">—</td><td class="num">&minus; ' + fmtMoney(nt.descontoIncondicional) + '</td></tr>'
                  : '') +
                '<tr><td>(&minus;) ISS Municipal (' + (state.issModo === 'fixo' ? 'Fixo' : (r.ano >= 2033 ? 'Extinto' : fmtPct(r.issEfetivoPct))) + ')</td><td class="num">' + (state.issModo === 'percentual' ? fmtPct(r.issEfetivoPct) : '—') + '</td><td class="num val-danger">&minus; ' + fmtMoney(nt.issValor) + '</td></tr>' +
                '<tr class="sub-row"><td>(=) Base de Cálculo CBS e IBS (vBC pós-ISS)</td><td class="num">100%</td><td class="num">' + fmtMoney(nt.baseCalculo) + '</td></tr>' +
                '<tr><td>(&minus;) CBS Federal (nominal ' + fmtPct(r.cbsNominal) + ' &minus; ' + r.reducaoCbsPct + '%)</td><td class="num">' + fmtPct(r.cbsAliqEfetiva) + '</td><td class="num val-danger">&minus; ' + fmtMoney(nt.cbsValor) + '</td></tr>' +
                '<tr><td>(&minus;) IBS Estadual (nominal ' + fmtPct(r.ibsUfNominal) + ' &minus; ' + r.reducaoIbsPct + '%)</td><td class="num">' + fmtPct(r.ibsUfAliqEfetiva) + '</td><td class="num val-danger">&minus; ' + fmtMoney(nt.ibsUfValor) + '</td></tr>' +
                '<tr><td>(&minus;) IBS Municipal (nominal ' + fmtPct(r.ibsMunNominal) + ' &minus; ' + r.reducaoIbsPct + '%)</td><td class="num">' + fmtPct(r.ibsMunAliqEfetiva) + '</td><td class="num val-danger">&minus; ' + fmtMoney(nt.ibsMunValor) + '</td></tr>' +
                '<tr class="sub-row"><td>Subtotal CBS + IBS (IVA Dual)</td><td class="num">' + fmtPct(r.ivaAliqEfetivaTotal) + '</td><td class="num val-danger">' + fmtMoney(nt.totalCbsIbs) + '</td></tr>' +
                '<tr class="total-row"><td>Total Impostos s/ Nota (ISS + CBS + IBS)</td><td class="num">' + fmtPct(nt.cargaEfetivaNotaPct) + '</td><td class="num">' + fmtMoney(nt.totalImpostosNota) + '</td></tr>' +
                '<tr class="net-row"><td>Valor Líquido Pós-Notas</td><td class="num">' + fmtPct(Math.max(0, 100 - nt.cargaEfetivaNotaPct)) + '</td><td class="num">' + fmtMoney(nt.liquidoNota) + '</td></tr>' +
              '</tbody>' +
            '</table></div>' +

            '<div class="callout success" style="margin-top:12px;margin-bottom:0;">' +
              '<div class="callout-title">✨ Benefícios fiscais aplicados neste cálculo</div>' +
              '<ul class="callout-list">' +
                (r.reducaoCbsPct > 0
                  ? '<li><strong>Redução de ' + r.reducaoCbsPct + '% (' + esc(prof.categoriaCurta) + '):</strong> economia de <strong>' + fmtMoney(nt.economiaReducaoSetorial) + '</strong> frente à alíquota cheia (' + fmtMoney(TE.round2(nt.cbsSemReducao + nt.ibsSemReducao)) + ').</li>'
                  : '<li><strong>Alíquota padrão (0% de redução):</strong> atividade tributada integralmente na LC 214/2025 (cClassTrib 000001).</li>') +
                '<li><strong>Exclusão do ISS da base CBS/IBS (NfseService):</strong> economia extra de <strong>' + fmtMoney(nt.economiaExclusaoIss) + '</strong> por não cobrar imposto sobre imposto.</li>' +
              '</ul>' +
            '</div>' +
          '</div>' +

          '<div class="card">' +
            '<div class="card-head">' +
              '<h2 class="card-title">🔗 Próximos Passos</h2>' +
            '</div>' +
            '<div style="display:flex;gap:10px;flex-wrap:wrap;">' +
              '<button type="button" class="btn" style="flex:1;min-width:150px;" data-action="go-tab" data-tab="inss">🛡️ Configurar INSS</button>' +
              '<button type="button" class="btn primary" style="flex:1;min-width:150px;" data-action="go-tab" data-tab="comparativo">⚖️ PF × ME &rarr;</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  /* ---------- ABA 2: INSS ---------- */
  function renderInssTab(snap) {
    var panel = document.getElementById('panel-inss');
    if (!panel) return;
    var inss = snap.inssCalc;
    var due = snap.inssDue;

    var dueNote = due.isWeekendShift
      ? 'Vencimento dia 15 (' + due.br + ') prorrogado para <strong>' + due.effectiveBr + '</strong> (próximo dia útil).'
      : 'Vencimento até o dia 15 do mês seguinte (<strong>' + due.br + '</strong>).';

    var sm2 = TE.round2(Math.min(inss.tetoInss, inss.salarioMinimo * 2));
    var sm3 = TE.round2(Math.min(inss.tetoInss, inss.salarioMinimo * 3));
    var fatBase = TE.round2(Math.min(inss.tetoInss, Math.max(inss.salarioMinimo, snap.noteTotals.valorServicoLiquido)));
    var curBase = Number(inss.plano1007.base);
    var is1007 = state.inssCodigo === '1007';

    panel.innerHTML =
      '<div class="card highlight-primary">' +
        '<div class="card-head" style="margin-bottom:10px;">' +
          '<h2 class="card-title">🎛️ Salário de Contribuição para o Código 1007 (20%)</h2>' +
          '<span class="badge neutral">Entre ' + fmtMoney(inss.salarioMinimo) + ' e ' + fmtMoney(inss.tetoInss) + '</span>' +
        '</div>' +
        '<div class="chip-row" style="margin-top:0;margin-bottom:14px;">' +
          '<button type="button" class="chip' + (is1007 && Math.abs(curBase - inss.salarioMinimo) < 0.01 ? ' active' : '') + '" data-action="quick-inss-base" data-val="' + inss.salarioMinimo + '">1 SM (' + fmtMoney(inss.salarioMinimo) + ')</button>' +
          '<button type="button" class="chip' + (is1007 && Math.abs(curBase - sm2) < 0.01 ? ' active' : '') + '" data-action="quick-inss-base" data-val="' + sm2 + '">2 SM</button>' +
          '<button type="button" class="chip' + (is1007 && Math.abs(curBase - sm3) < 0.01 ? ' active' : '') + '" data-action="quick-inss-base" data-val="' + sm3 + '">3 SM</button>' +
          '<button type="button" class="chip' + (is1007 && Math.abs(curBase - fatBase) < 0.01 && Math.abs(fatBase - inss.salarioMinimo) >= 0.01 ? ' active' : '') + '" data-action="quick-inss-base" data-val="' + fatBase + '">Meu Faturamento</button>' +
          '<button type="button" class="chip' + (is1007 && Math.abs(curBase - inss.tetoInss) < 0.01 ? ' active' : '') + '" data-action="quick-inss-base" data-val="' + inss.tetoInss + '">Teto INSS (' + fmtMoney(inss.tetoInss) + ')</button>' +
        '</div>' +
        '<div class="field-row stack-sm align-inputs">' +
          '<div class="field">' +
            '<label for="inpInssBase20">Base de Contribuição (R$)</label>' +
            '<div class="money-input"><span class="prefix">R$</span>' +
              '<input id="inpInssBase20" type="number" step="10" min="' + inss.salarioMinimo + '" max="' + inss.tetoInss + '" inputmode="decimal" value="' + curBase.toFixed(2) + '">' +
            '</div>' +
          '</div>' +
          '<div class="field">' +
            '<label>Guia Cód. 1007 (20% sobre a base)</label>' +
            '<div class="value-display-box">' + fmtMoney(inss.plano1007.valorMensal) + ' <span>/mês</span></div>' +
          '</div>' +
        '</div>' +
        '<input id="rngInssBase20" type="range" style="margin-top:12px;" min="' + inss.salarioMinimo + '" max="' + inss.tetoInss + '" step="10" value="' + inss.plano1007.base + '">' +
        '<div class="callout info" style="margin-top:12px;margin-bottom:0;">' +
          '<div class="callout-title">📅 Regra de Pagamento do INSS</div>' +
          '<ul class="callout-list">' +
            '<li>' + dueNote + '</li>' +
            '<li>Guia GPS/Carnê (ou emissão pelo portal Meu INSS / SAL): código <strong>' + inss.codigoSelecionado + '</strong>.</li>' +
            '<li>Diferença entre os dois planos nesta simulação: <strong>' + fmtMoney(inss.diferencaMensal) + '/mês</strong> (' + fmtMoney(inss.diferencaAnual) + '/ano).</li>' +
          '</ul>' +
        '</div>' +
      '</div>' +

      '<div class="card">' +
        '<div class="card-head">' +
          '<h2 class="card-title">🛡️ INSS Contribuinte Individual</h2>' +
          '<span class="badge terracotta">Ano ' + inss.ano + '</span>' +
        '</div>' +
        '<p class="card-sub">Escolha entre o <strong>Plano Simplificado (Cód. 1163 · 11%)</strong> e o <strong>Plano Normal (Cód. 1007 · 20%)</strong>. O valor selecionado atualiza o Consolidado e o Comparativo automaticamente.</p>' +

        '<div class="inss-ref-grid">' +
          '<div class="inss-ref-box">' +
            '<div style="min-width:0;flex:1;">' +
              '<div class="inss-ref-lbl">Salário Mínimo Vigente (' + inss.ano + ')</div>' +
              '<div class="inss-ref-val">' + fmtMoney(state.salarioMinimo) + '</div>' +
              '<div class="inss-ref-sub">' + esc(state.salarioMinimoFonte) + '</div>' +
            '</div>' +
            '<button type="button" id="btnFetchWage" class="btn small" ' + (wageLoading ? 'disabled' : '') + '>' + (wageLoading ? '⏳...' : '🔄 Buscar BCB') + '</button>' +
          '</div>' +
          '<div class="inss-ref-box">' +
            '<div style="min-width:0;flex:1;">' +
              '<div class="inss-ref-lbl">Teto do INSS (' + inss.ano + ')</div>' +
              '<div class="inss-ref-val">' + fmtMoney(state.tetoInss) + '</div>' +
              '<div class="inss-ref-sub">' + (inss.ano <= 2026 ? 'Valor oficial (Portaria MPS/MF)' : 'Previsão (oficial 2026: R$ 8.475,55)') + '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="inss-plan-grid" style="margin-bottom:0;">' +
          '<div class="plan-card' + (inss.codigoSelecionado === '1163' ? ' active' : '') + '" role="button" tabindex="0" data-action="select-inss" data-code="1163">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;">' +
              '<span class="badge green">Código GPS 1163</span>' +
              (inss.codigoSelecionado === '1163' ? '<span class="badge terracotta">✓ Selecionado</span>' : '<span class="badge neutral">Toque para escolher</span>') +
            '</div>' +
            '<div style="font-weight:800;font-size:15px;margin-top:8px;">Plano Simplificado · 11%</div>' +
            '<div class="plan-price">' + fmtMoney(inss.plano1163.valorMensal) + ' <span style="font-size:12px;font-weight:600;color:var(--ink-soft);">/ mês</span></div>' +
            '<div style="font-size:12px;color:var(--ink-soft);">Base fixa: 1 Salário Mínimo (' + fmtMoney(inss.plano1163.base) + ') · Anual: <strong>' + fmtMoney(inss.plano1163.valorAnual) + '</strong></div>' +
            '<ul class="plan-list">' +
              '<li><span>✅</span><span>Menor desembolso mensal para manter qualidade de segurado.</span></li>' +
              '<li><span>✅</span><span>Cobre aposentadoria por idade (1 SM), auxílio-doença, salário-maternidade e pensão.</span></li>' +
              '<li><span>⚠️</span><span>Benefício sempre limitado a <strong>1 salário mínimo</strong>.</span></li>' +
              '<li><span>❌</span><span><strong>Não</strong> conta para aposentadoria por tempo de contribuição nem para levar tempo ao serviço público (CTC), salvo se complementar os 9% com juros.</span></li>' +
            '</ul>' +
          '</div>' +

          '<div class="plan-card' + (inss.codigoSelecionado === '1007' ? ' active' : '') + '" role="button" tabindex="0" data-action="select-inss" data-code="1007">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;">' +
              '<span class="badge amber">Código GPS 1007</span>' +
              (inss.codigoSelecionado === '1007' ? '<span class="badge terracotta">✓ Selecionado</span>' : '<span class="badge neutral">Toque para escolher</span>') +
            '</div>' +
            '<div style="font-weight:800;font-size:15px;margin-top:8px;">Plano Normal / Geral · 20%</div>' +
            '<div class="plan-price">' + fmtMoney(inss.plano1007.valorMensal) + ' <span style="font-size:12px;font-weight:600;color:var(--ink-soft);">/ mês</span></div>' +
            '<div style="font-size:12px;color:var(--ink-soft);">Base escolhida: <strong>' + fmtMoney(inss.plano1007.base) + '</strong> · Anual: <strong>' + fmtMoney(inss.plano1007.valorAnual) + '</strong></div>' +
            '<ul class="plan-list">' +
              '<li><span>✅</span><span>Permite contribuir sobre qualquer valor entre 1 SM e o Teto (' + fmtMoney(inss.tetoInss) + ').</span></li>' +
              '<li><span>✅</span><span>Aposentadoria e benefícios calculados pela média dos salários (pode superar 1 SM).</span></li>' +
              '<li><span>✅</span><span>Conta para regras de transição por tempo de contribuição e emissão de <strong>CTC</strong> (serviço público).</span></li>' +
              '<li><span>✅</span><span>100% dedutível na base do IRPF / Carnê-Leão.</span></li>' +
            '</ul>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="card">' +
        '<div class="card-head">' +
          '<h2 class="card-title">📖 Diferenças Detalhadas: Cód. 1163 (11%) vs Cód. 1007 (20%)</h2>' +
        '</div>' +
        '<div class="table-wrap"><table class="tax-table">' +
          '<thead><tr><th>Critério Previdenciário</th><th>Cód. 1163 (Simplificado · 11%)</th><th>Cód. 1007 (Normal · 20%)</th></tr></thead>' +
          '<tbody>' +
            '<tr><td>Base de cálculo permitida</td><td>Exclusivamente 1 Salário Mínimo</td><td>Livre entre 1 SM e o Teto (' + fmtMoney(inss.tetoInss) + ')</td></tr>' +
            '<tr><td>Valor mensal na simulação</td><td class="val-success">' + fmtMoney(inss.plano1163.valorMensal) + '</td><td>' + fmtMoney(inss.plano1007.valorMensal) + '</td></tr>' +
            '<tr><td>Aposentadoria por Idade</td><td>Sim (sempre 1 Salário Mínimo)</td><td>Sim (média dos salários de contribuição)</td></tr>' +
            '<tr><td>Tempo de Contribuição / Transição</td><td class="val-danger">Não conta (exige complementar +9%)</td><td class="val-success">Sim, conta integralmente</td></tr>' +
            '<tr><td>CTC (levar tempo p/ concurso público)</td><td class="val-danger">Não permite sem complementação</td><td class="val-success">Sim, permite averbação no RPPS</td></tr>' +
            '<tr><td>Auxílio-Doença, Maternidade e Pensão</td><td>Sim (valor de 1 Salário Mínimo)</td><td>Sim (proporcional à média contribuída)</td></tr>' +
            '<tr><td>Dedução no IRPF (Carnê-Leão)</td><td>Sim, 100% dedutível</td><td>Sim, 100% dedutível</td></tr>' +
            '<tr><td>Estratégia comum de profissionais</td><td>Quem prefere investir a diferença por conta própria (ex.: Tesouro Renda+)</td><td>Quem busca benefício acima de 1 SM ou precisa averbar tempo</td></tr>' +
          '</tbody>' +
        '</table></div>' +
      '</div>' +

      '<div class="card">' +
        '<div class="card-head">' +
          '<h2 class="card-title">🔗 Próximos Passos</h2>' +
        '</div>' +
        '<div style="display:flex;gap:10px;flex-wrap:wrap;">' +
          '<button type="button" class="btn primary" style="flex:1;min-width:150px;" data-action="go-tab" data-tab="consolidado">📊 Consolidado &rarr;</button>' +
          '<button type="button" class="btn" style="flex:1;min-width:150px;" data-action="go-tab" data-tab="comparativo">⚖️ PF × ME &rarr;</button>' +
        '</div>' +
      '</div>';
  }

  /* ---------- ABA 3: CONSOLIDADO ---------- */
  function renderConsolidadoTab(snap) {
    var panel = document.getElementById('panel-consolidado');
    if (!panel) return;
    var nt = snap.noteTotals;
    var r = nt.rates;
    var pf = snap.comparison.cnpjTecnico;
    var fat = nt.valorServicoLiquido;

    function pctOfFat(val) {
      return fat > 0 ? Math.max(0, Math.min(100, (val / fat) * 100)) : 0;
    }

    var segLiq = pctOfFat(pf.liquidoMensal);
    var segIss = pctOfFat(pf.iss);
    var segCbsIbs = pctOfFat(pf.totalCbsIbs);
    var segInss = pctOfFat(pf.inss);
    var segIrpf = pctOfFat(pf.irpf);

    var taxNames = [];
    if (pf.iss > 0) taxNames.push('ISS');
    if (pf.cbs > 0) taxNames.push('CBS');
    if (pf.ibs > 0) taxNames.push('IBS');
    if (pf.inss > 0) taxNames.push('INSS');
    if (state.incluirIrpf && pf.irpf > 0) taxNames.push('IRPF');
    var taxNamesLabel = taxNames.length ? taxNames.join(' + ') : 'Sem tributos ativos';
    if (state.incluirIrpf && pf.irpf === 0 && fat > 0) {
      taxNamesLabel += ' (IRPF isento)';
    }

    var showAnual = !!state.showAnualConsolidado;
    function anualCell(html, cls) {
      return showAnual ? ('<td class="num' + (cls ? (' ' + cls) : '') + '">' + html + '</td>') : '';
    }

    panel.innerHTML =
      '<div class="kpi-grid cols-4">' +
        '<div class="kpi primary kpi-jump" role="button" tabindex="0" data-action="jump-edit" data-tab="calc" data-target="inpFaturamento" title="Clique para editar o faturamento ou notas">' +
          '<div class="kpi-lbl"><span>Faturamento Mensal</span><span class="kpi-jump-cue" aria-hidden="true">✎</span></div>' +
          '<div class="kpi-val">' + fmtMoney(fat) + '</div>' +
          '<div class="kpi-sub">Anual: ' + fmtMoney(fat * 12) + '</div>' +
        '</div>' +
        '<div class="kpi red kpi-jump" role="button" tabindex="0" data-action="jump-edit" data-tab="consolidado" data-target="inpLivroCaixa" title="Clique para ajustar IRPF e Livro-Caixa">' +
          '<div class="kpi-lbl"><span>Total de Impostos</span><span class="kpi-jump-cue" aria-hidden="true">✎</span></div>' +
          '<div class="kpi-val">' + fmtMoney(pf.totalTributos) + '</div>' +
          '<div class="kpi-sub"><strong>' + taxNamesLabel + '</strong><br>Carga efetiva: <strong>' + fmtPct(pf.cargaTotalPct) + '</strong></div>' +
        '</div>' +
        '<div class="kpi amber kpi-jump" role="button" tabindex="0" data-action="jump-edit" data-tab="inss" data-target="inpInssBase20" title="Clique para configurar o INSS">' +
          '<div class="kpi-lbl"><span>ISS + CBS + IBS</span><span class="kpi-jump-cue" aria-hidden="true">✎</span></div>' +
          '<div class="kpi-val">' + fmtMoney(nt.totalImpostosNota) + '</div>' +
          '<div class="kpi-sub">+ INSS ' + fmtMoney(pf.inss) + '</div>' +
        '</div>' +
        '<div class="kpi green kpi-jump" role="button" tabindex="0" data-action="jump-edit" data-tab="comparativo" data-target="inpContador" title="Clique para comparar o líquido com ME">' +
          '<div class="kpi-lbl"><span>Líquido no Bolso</span><span class="kpi-jump-cue" aria-hidden="true">✎</span></div>' +
          '<div class="kpi-val">' + fmtMoney(pf.liquidoMensal) + '</div>' +
          '<div class="kpi-sub">Anual: ' + fmtMoney(pf.liquidoAnual) + '</div>' +
        '</div>' +
      '</div>' +

      '<div class="card">' +
        '<div class="card-head">' +
          '<h2 class="card-title">📊 Resumo Consolidado · CNPJ Técnico (PF)</h2>' +
          '<button type="button" class="chip' + (showAnual ? ' active' : '') + '" data-action="toggle-anual" aria-pressed="' + (showAnual ? 'true' : 'false') + '">' + (showAnual ? '✓ Ocultar Anual (×12)' : '+ Exibir Anual (×12)') + '</button>' +
        '</div>' +
        '<div class="table-wrap"><table class="tax-table">' +
          '<thead><tr><th>Item</th><th class="num">Mensal</th>' + (showAnual ? '<th class="num">Anual (×12)</th>' : '') + '</tr></thead>' +
          '<tbody>' +
            '<tr><td><strong>Faturamento Bruto (Líquido de Glosas)</strong></td><td class="num"><strong>' + fmtMoney(fat) + '</strong></td>' + anualCell('<strong>' + fmtMoney(fat * 12) + '</strong>') + '</tr>' +
            '<tr><td>(&minus;) ISS Municipal (' + (state.issModo === 'fixo' ? 'Fixo' : fmtPct(r.issEfetivoPct)) + ')</td><td class="num val-danger">&minus; ' + fmtMoney(pf.iss) + '</td>' + anualCell('&minus; ' + fmtMoney(pf.iss * 12), 'val-danger') + '</tr>' +
            '<tr><td>Base de Cálculo CBS/IBS (pós-ISS)</td><td class="num">' + fmtMoney(nt.baseCalculo) + '</td>' + anualCell(fmtMoney(nt.baseCalculo * 12)) + '</tr>' +
            '<tr><td>(&minus;) CBS (' + fmtPct(r.cbsAliqEfetiva) + ' s/ base pós-ISS)</td><td class="num val-danger">&minus; ' + fmtMoney(pf.cbs) + '</td>' + anualCell('&minus; ' + fmtMoney(pf.cbs * 12), 'val-danger') + '</tr>' +
            '<tr><td>(&minus;) IBS (' + fmtPct(r.ibsAliqEfetiva) + ' = UF + Mun)</td><td class="num val-danger">&minus; ' + fmtMoney(pf.ibs) + '</td>' + anualCell('&minus; ' + fmtMoney(pf.ibs * 12), 'val-danger') + '</tr>' +
            '<tr><td>(&minus;) INSS Contribuinte Individual (Cód. ' + pf.inssCodigo + ')</td><td class="num val-danger">&minus; ' + fmtMoney(pf.inss) + '</td>' + anualCell('&minus; ' + fmtMoney(pf.inss * 12), 'val-danger') + '</tr>' +
            '<tr><td>(&minus;) IRPF / Carnê-Leão ' + (state.incluirIrpf ? '(Lei 15.270/2025)' : '(desativado)') + '</td><td class="num val-danger">&minus; ' + fmtMoney(pf.irpf) + '</td>' + anualCell('&minus; ' + fmtMoney(pf.irpf * 12), 'val-danger') + '</tr>' +
            (pf.custosExtras > 0 ? '<tr><td>(&minus;) Outros custos operacionais PF</td><td class="num val-danger">&minus; ' + fmtMoney(pf.custosExtras) + '</td>' + anualCell('&minus; ' + fmtMoney(pf.custosExtras * 12), 'val-danger') + '</tr>' : '') +
            '<tr class="total-row"><td>Total Geral de Tributos &amp; Custos</td><td class="num">' + fmtMoney(pf.custoTotalMensal) + '</td>' + anualCell(fmtMoney(pf.custoTotalAnual)) + '</tr>' +
            '<tr class="net-row"><td>Resultado Líquido Final</td><td class="num">' + fmtMoney(pf.liquidoMensal) + '</td>' + anualCell(fmtMoney(pf.liquidoAnual)) + '</tr>' +
          '</tbody>' +
        '</table></div>' +

        '<div style="margin-top:16px;">' +
          '<div style="font-size:12.5px;font-weight:700;color:var(--ink);">Composição do seu faturamento:</div>' +
          '<div class="stack-bar">' +
            '<div class="stack-seg" style="width:' + segLiq.toFixed(1) + '%;background:#5E7B47;" title="Líquido"></div>' +
            '<div class="stack-seg" style="width:' + segIss.toFixed(1) + '%;background:#C98A2B;" title="ISS"></div>' +
            '<div class="stack-seg" style="width:' + segCbsIbs.toFixed(1) + '%;background:#B5542E;" title="CBS+IBS"></div>' +
            '<div class="stack-seg" style="width:' + segInss.toFixed(1) + '%;background:#7C7A3A;" title="INSS"></div>' +
            '<div class="stack-seg" style="width:' + segIrpf.toFixed(1) + '%;background:#8F3F20;" title="IRPF"></div>' +
          '</div>' +
          '<div class="legend-row">' +
            '<span class="legend-item"><span class="legend-dot" style="background:#5E7B47;"></span>Líquido (' + fmtPct(segLiq, 1) + ')</span>' +
            '<span class="legend-item"><span class="legend-dot" style="background:#C98A2B;"></span>ISS (' + fmtPct(segIss, 1) + ')</span>' +
            '<span class="legend-item"><span class="legend-dot" style="background:#B5542E;"></span>CBS+IBS (' + fmtPct(segCbsIbs, 1) + ')</span>' +
            '<span class="legend-item"><span class="legend-dot" style="background:#7C7A3A;"></span>INSS (' + fmtPct(segInss, 1) + ')</span>' +
            '<span class="legend-item"><span class="legend-dot" style="background:#8F3F20;"></span>IRPF (' + fmtPct(segIrpf, 1) + ')</span>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="card">' +
        '<div class="card-head">' +
          '<h2 class="card-title">🧾 Ajuste de IRPF / Carnê-Leão (PF)</h2>' +
          '<span class="badge green">Lei 15.270/2025</span>' +
        '</div>' +
        '<p class="card-sub">No CNPJ Técnico o profissional continua Pessoa Física no Imposto de Renda. A partir de 2026, há isenção até <strong>R$ 5.000/mês</strong> e redução gradual até <strong>R$ 7.350/mês</strong>.</p>' +
        '<label class="toggle-row">' +
          '<span><strong>Incluir IRPF (Carnê-Leão) no Consolidado e no Comparativo</strong></span>' +
          '<input id="chkIncluirIrpf" type="checkbox" ' + (state.incluirIrpf ? 'checked' : '') + '>' +
        '</label>' +
        '<div class="field-row stack-sm align-inputs">' +
          '<div class="field">' +
            '<label for="inpLivroCaixa">Despesas Dedutíveis (Livro-Caixa / mês)</label>' +
            '<div class="money-input"><span class="prefix">R$</span>' +
              '<input id="inpLivroCaixa" type="number" step="10" min="0" inputmode="decimal" value="' + Number(state.livroCaixaMensal).toFixed(2) + '">' +
            '</div>' +
            '<div class="hint">Despesas essenciais do consultório/atividade. <a class="hint-link" href="https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/pagamento/carne-leao" target="_blank" rel="noopener noreferrer">Ver regras na Receita Federal ↗</a></div>' +
          '</div>' +
          '<div class="field">' +
            '<label for="inpDependentes">Dependentes no IRPF</label>' +
            '<input id="inpDependentes" type="number" step="1" min="0" max="15" value="' + Number(state.dependentes) + '">' +
            '<div class="hint">Dedução legal de R$ 189,59 por dependente/mês.</div>' +
          '</div>' +
        '</div>' +

        '<div class="deduction-guide">' +
          '<div class="deduction-head">' +
            '<div class="deduction-title">📋 O que pode ser deduzido no Livro-Caixa</div>' +
            '<a class="hint-link" style="font-size:12px;" href="https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/decreto/d9580.htm" target="_blank" rel="noopener noreferrer">Decreto 9.580/2018 (RIR · Art. 68) ↗</a>' +
          '</div>' +
          '<div class="deduction-cols">' +
            '<div class="deduction-col ok">' +
              '<div class="deduction-col-title">✅ Pode deduzir (com nota/recibo)</div>' +
              '<ul>' +
                '<li>Aluguel, condomínio e IPTU do consultório/escritório</li>' +
                '<li>Água, luz, telefone e internet do local de trabalho</li>' +
                '<li>Materiais de consumo, insumos e limpeza da atividade</li>' +
                '<li>Anuidade do conselho (' + esc(snap.profession.conselho) + ') e associações de classe</li>' +
                '<li>Salários e encargos de funcionários CLT (se houver)</li>' +
                '<li>Cursos, congressos e divulgação profissional</li>' +
              '</ul>' +
            '</div>' +
            '<div class="deduction-col no">' +
              '<div class="deduction-col-title">❌ Não pode deduzir</div>' +
              '<ul>' +
                '<li>Despesas pessoais (moradia, alimentação, roupas comuns)</li>' +
                '<li>Combustível, estacionamento e locomoção ao trabalho</li>' +
                '<li>Compra de imóveis, veículos ou equipamentos duráveis</li>' +
                '<li>O próprio IRPF ou despesas sem comprovante idôneo</li>' +
              '</ul>' +
            '</div>' +
          '</div>' +
          '<div class="deduction-foot">💡 <strong>E o INSS?</strong> O INSS pago como autônomo <strong>deduz 100% do IRPF</strong>, mas não deve ser digitado no Livro-Caixa — ele já entra automaticamente no cálculo abaixo.</div>' +
        '</div>' +

        '<div class="callout neutral" style="margin-bottom:0;font-size:12.5px;">' +
          '<div class="callout-title">🧾 Resumo da Apuração IRPF</div>' +
          '<ul class="callout-list">' +
            '<li>Faixa atual: <strong>' + esc(pf.irpfDetalhes.faixaLei15270) + '</strong>.</li>' +
            '<li>Rendimento após Livro-Caixa: <strong>' + fmtMoney(pf.irpfDetalhes.rendimentoAposLivroCaixa) + '</strong>' + (pf.irpfDetalhes.livroCaixa > 0 ? ' (abatidos ' + fmtMoney(pf.irpfDetalhes.livroCaixa) + ' de Livro-Caixa)' : '') + '.</li>' +
            '<li><strong>INSS dedutível considerado (Cód. ' + pf.inssCodigo + '):</strong> <strong>' + fmtMoney(pf.irpfDetalhes.inssDedutivel) + '</strong>' + (pf.irpfDetalhes.deducaoDependentes > 0 ? ' + Dependentes: <strong>' + fmtMoney(pf.irpfDetalhes.deducaoDependentes) + '</strong> = <strong>' + fmtMoney(pf.irpfDetalhes.deducoesLegais) + '</strong>' : '') + '.</li>' +
            (pf.irpfDetalhes.usaSimplificado
              ? '<li>Dedução aplicada (automática · maior benefício): <strong>Desconto Simplificado de ' + fmtMoney(pf.irpfDetalhes.deducaoAplicada) + '</strong> — escolhido por ser maior que suas deduções legais (' + fmtMoney(pf.irpfDetalhes.deducoesLegais) + '). Acima de ' + fmtMoney(pf.irpfDetalhes.descontoSimplificado) + ', o INSS integral passa a abater automaticamente.</li>'
              : '<li>Dedução aplicada (automática · maior benefício): <strong>Deduções Legais de ' + fmtMoney(pf.irpfDetalhes.deducaoAplicada) + '</strong> (INSS + Dependentes) — escolhido por superar o Desconto Simplificado (' + fmtMoney(pf.irpfDetalhes.descontoSimplificado) + ').</li>') +
            '<li>IRPF devido estimado: <strong>' + fmtMoney(pf.irpfDetalhes.impostoDevido) + '</strong>.</li>' +
          '</ul>' +
        '</div>' +
      '</div>' +

      '<div class="card highlight-amber">' +
        '<div class="card-head">' +
          '<h2 class="card-title">🏛️ Espelho Técnico NFS-e Nacional (RFB)</h2>' +
          '<span class="badge amber">Conferência RTC</span>' +
        '</div>' +
        '<ul class="callout-list" style="font-family:var(--font-mono);font-size:12.5px;color:var(--ink);">' +
          '<li>cTribNac (LC 116): <strong>' + esc(snap.profession.lc116) + '</strong></li>' +
          '<li>cNBS: <strong>' + esc(snap.profession.nbs) + '</strong> (' + esc(snap.profession.nbsDescricao) + ')</li>' +
          '<li>CST / cClassTrib: <strong>' + esc(snap.profession.cst) + ' / ' + esc(snap.profession.cClassTrib) + '</strong> (Redução ' + r.reducaoCbsPct + '%)</li>' +
          '<li>vBC (Base pós-ISS): <strong>' + fmtMoney(nt.baseCalculo) + '</strong></li>' +
          '<li>pCBS / pAliqEfetCBS: <strong>' + fmtPct(r.cbsNominal) + ' &rarr; ' + fmtPct(r.cbsAliqEfetiva) + '</strong> (vCBS = ' + fmtMoney(nt.cbsValor) + ')</li>' +
          '<li>pIBSUF / pIBSMun: <strong>' + fmtPct(r.ibsUfAliqEfetiva) + ' + ' + fmtPct(r.ibsMunAliqEfetiva) + '</strong> (vIBS = ' + fmtMoney(nt.ibsValor) + ')</li>' +
        '</ul>' +
      '</div>';
  }

  /* ---------- ABA 4: COMPARATIVO CNPJ TÉCNICO vs ME ---------- */
  function renderComparativoTab(snap) {
    var panel = document.getElementById('panel-comparativo');
    if (!panel) return;
    var cmp = snap.comparison;
    var pf = cmp.cnpjTecnico;
    var me = cmp.me;
    var be = snap.breakEven;
    var prof = snap.profession;

    var verdictClass = cmp.vencedor === 'me' ? ' me-wins' : '';
    var verdictHeadline = cmp.vencedor === 'me'
      ? 'Migrar para ME (Simples Nacional) compensa mais!'
      : cmp.vencedor === 'cnpj_tecnico'
        ? 'Manter o CNPJ Técnico (PF) compensa mais neste faturamento!'
        : 'Empate técnico entre CNPJ Técnico e ME nesta faixa!';

    var verdictSub = cmp.vencedor === 'me'
      ? 'Mesmo pagando contador, e-CNPJ, taxas e INSS sobre pró-labore, a ME (Anexo ' + me.anexo + ') deixa mais dinheiro líquido no seu bolso.'
      : cmp.vencedor === 'cnpj_tecnico'
        ? 'Os custos fixos da ME (contador + taxas + conselho PJ) pesam mais do que os tributos do CNPJ Técnico neste faturamento.'
        : 'A diferença mensal é inferior a R$ 1,00. Avalie fatores qualitativos como emissão de nota para planos/empresas e crescimento previsto.';

    var breakEvenText = be.breakEvenMonthly
      ? 'A partir de <strong>' + fmtMoney(be.breakEvenMonthly) + '/mês</strong>, migrar para ME passa a ser mais vantajoso.'
      : 'Com os custos fixos informados, o CNPJ Técnico permanece mais barato em toda a curva até R$ 30.000/mês.';

    var maxCurveCost = 1;
    be.curve.forEach(function (c) {
      if (c.custoPf > maxCurveCost) maxCurveCost = c.custoPf;
      if (c.custoMe > maxCurveCost) maxCurveCost = c.custoMe;
    });

    var curveRowsHtml = be.curve.map(function (c) {
      var wPf = Math.max(4, (c.custoPf / maxCurveCost) * 100);
      var wMe = Math.max(4, (c.custoMe / maxCurveCost) * 100);
      var badge = c.vencedor === 'me'
        ? '<span class="badge green">ME</span>'
        : '<span class="badge terracotta">PF</span>';
      return '<div class="curve-row">' +
        '<div style="font-family:var(--font-mono);font-weight:700;">' + fmtMoney(c.faturamento).replace(',00', '') + '</div>' +
        '<div class="curve-bars">' +
          '<div class="curve-bar-track" title="CNPJ Técnico: ' + fmtMoney(c.custoPf) + ' (' + fmtPct(c.cargaPfPct) + ')"><div class="curve-bar-fill pf" style="width:' + wPf.toFixed(1) + '%;"></div></div>' +
          '<div class="curve-bar-track" title="ME Simples: ' + fmtMoney(c.custoMe) + ' (' + fmtPct(c.cargaMePct) + ')"><div class="curve-bar-fill me" style="width:' + wMe.toFixed(1) + '%;"></div></div>' +
        '</div>' +
        '<div style="text-align:right;">' + badge + '</div>' +
      '</div>';
    }).join('');

    panel.innerHTML =
      '<div class="verdict-banner' + verdictClass + '">' +
        '<div class="verdict-kicker">Veredito Comparativo · Faturamento ' + fmtMoney(cmp.faturamentoMensal) + '/mês (' + esc(prof.nome) + ')</div>' +
        '<div class="verdict-title">' + verdictHeadline + '</div>' +
        '<div style="font-size:13px;opacity:0.94;">' + verdictSub + '</div>' +
        '<div class="verdict-metrics">' +
          '<div>Economia Mensal: <strong>' + fmtMoney(cmp.economiaMensal) + '</strong></div>' +
          '<div>Economia Anual: <strong>' + fmtMoney(cmp.economiaAnual) + '</strong></div>' +
          '<div>Ponto de Equilíbrio: <strong>' + (be.breakEvenMonthly ? fmtMoney(be.breakEvenMonthly) + '/mês' : 'Acima de R$ 30 mil') + '</strong></div>' +
        '</div>' +
        '<div style="font-size:12.5px;opacity:0.94;margin-top:8px;">🛡️ INSS (aposentadoria): <strong>PF contribui sobre ' + fmtMoney(pf.inssBase) + '</strong> · <strong>ME sobre ' + fmtMoney(me.baseInssProLabore) + '</strong>' +
          (me.baseInssProLabore > pf.inssBase + 0.01 ? ' — a ME contribui mais para a aposentadoria.' : (pf.inssBase > me.baseInssProLabore + 0.01 ? ' — a PF contribui mais para a aposentadoria.' : ' — mesma base nos dois.')) +
        '</div>' +
      '</div>' +

      '<div class="grid-2 equal">' +
        '<div class="card' + (cmp.vencedor === 'cnpj_tecnico' ? ' highlight-primary' : '') + '">' +
          '<div class="card-head">' +
            '<h2 class="card-title">👤 CNPJ Técnico (PF)</h2>' +
            (cmp.vencedor === 'cnpj_tecnico' ? '<span class="badge terracotta">🏆 Mais Econômico</span>' : '<span class="badge neutral">PF · PFAE</span>') +
          '</div>' +
          '<div class="table-wrap"><table class="tax-table">' +
            '<tbody>' +
              '<tr class="jump-row" tabindex="0" data-action="jump-edit" data-tab="calc" data-target="inpIssAliq" title="Editar município e ISS"><td>ISS Municipal&nbsp;<span class="edit-cue">✎</span></td><td class="num val-danger">' + fmtMoney(pf.iss) + '</td></tr>' +
              '<tr class="jump-row" tabindex="0" data-action="jump-edit" data-tab="calc" data-target="selAno" title="Editar ano e regra CBS/IBS"><td>CBS + IBS (' + esc(prof.categoriaCurta) + ')&nbsp;<span class="edit-cue">✎</span></td><td class="num val-danger">' + fmtMoney(pf.totalCbsIbs) + '</td></tr>' +
              '<tr class="jump-row" tabindex="0" data-action="jump-edit" data-tab="inss" data-target="inpInssBase20" title="Configurar INSS"><td>INSS Autônomo (Cód. ' + pf.inssCodigo + ')&nbsp;<span class="edit-cue">✎</span></td><td class="num val-danger">' + fmtMoney(pf.inss) + '</td></tr>' +
              '<tr class="jump-row" tabindex="0" data-action="jump-edit" data-tab="consolidado" data-target="inpLivroCaixa" title="Ajustar IRPF e Livro-Caixa"><td>IRPF / Carnê-Leão' + (cmp.incluirIrpf ? '' : ' (desligado)') + '&nbsp;<span class="edit-cue">✎</span></td><td class="num val-danger">' + fmtMoney(pf.irpf) + '</td></tr>' +
              '<tr class="jump-row" tabindex="0" data-action="jump-edit" data-tab="comparativo" data-target="meCustosCard" title="Editar custos extras da PF"><td>Outros custos PF (e-CPF, etc. · mensal)&nbsp;<span class="edit-cue">✎</span></td><td class="num">' + fmtMoney(pf.custosExtras) + '</td></tr>' +
              '<tr class="total-row"><td>Custo Total Mensal PF (' + fmtPct(pf.cargaTotalPct) + ')</td><td class="num">' + fmtMoney(pf.custoTotalMensal) + '</td></tr>' +
              '<tr class="net-row"><td>Líquido Mensal no Bolso</td><td class="num">' + fmtMoney(pf.liquidoMensal) + '</td></tr>' +
              '<tr><td><strong>Líquido Anual (×12)</strong></td><td class="num"><strong>' + fmtMoney(pf.liquidoAnual) + '</strong></td></tr>' +
            '</tbody>' +
          '</table></div>' +
          '<div class="callout neutral" style="margin-top:12px;margin-bottom:0;font-size:12px;">' +
            '<div class="callout-title">💼 Composição do Líquido na PF</div>' +
            '<ul class="callout-list">' +
              '<li><strong>Tudo é rendimento de pessoa física:</strong> o faturamento entra no Carnê-Leão' + (cmp.incluirIrpf ? ' (IRPF ' + fmtMoney(pf.irpf) + ')' : '') + '. Não existe parcela isenta como os dividendos da ME.</li>' +
              '<li><strong>Contribuição para aposentadoria:</strong> INSS ' + (pf.inssCodigo === '1007' ? '20%' : '11%') + ' sobre ' + fmtMoney(pf.inssBase) + ' (Cód. ' + pf.inssCodigo + ')' + (pf.inssCodigo === '1163' ? ', só aposentadoria por idade com 1 salário mínimo.' : '.') + '</li>' +
            '</ul>' +
          '</div>' +
        '</div>' +

        '<div class="card' + (cmp.vencedor === 'me' ? ' highlight-green' : '') + '">' +
          '<div class="card-head">' +
            '<h2 class="card-title">🏢 ME (Simples · Anexo ' + me.anexo + ')</h2>' +
            (cmp.vencedor === 'me' ? '<span class="badge green">🏆 Mais Econômico</span>' : '<span class="badge neutral">PJ · Simples</span>') +
          '</div>' +
          '<div class="me-dist-box">' +
            '<div class="me-dist-head">' +
              '<span class="me-dist-label">Como retirar o dinheiro da ME?</span>' +
              '<span class="me-dist-tag">Dividendos: ' + fmtMoney(me.lucroDistribuivel) + '</span>' +
            '</div>' +
            '<div class="me-dist-grid" role="group" aria-label="Estratégia de retirada da ME">' +
              '<button type="button" class="me-dist-btn' + (state.modoProLabore === 'fator_r_auto' ? ' active' : '') + '" data-action="set-pl-mode" data-val="fator_r_auto"><strong>Menos INSS</strong><span>Pró-labore mínimo + dividendos</span></button>' +
              '<button type="button" class="me-dist-btn' + (state.modoProLabore === 'mesma_base_inss' ? ' active' : '') + '" data-action="set-pl-mode" data-val="mesma_base_inss"><strong>INSS igual à PF</strong><span>Base ' + fmtMoney(pf.inssBase) + ' + dividendos</span></button>' +
              '<button type="button" class="me-dist-btn' + (state.modoProLabore === 'todo_saldo' ? ' active' : '') + '" data-action="set-pl-mode" data-val="todo_saldo"><strong>Mais INSS</strong><span>Tudo pró-labore · zero dividendos</span></button>' +
            '</div>' +
          '</div>' +
          '<div class="table-wrap"><table class="tax-table">' +
            '<tbody>' +
              '<tr class="jump-row" tabindex="0" data-action="jump-edit" data-tab="comparativo" data-target="selModoProLabore" title="Ajustar Pró-labore / Fator R"><td>DAS Simples Nacional (Anexo ' + me.anexo + ' · ' + fmtPct(me.simplesInfo.aliqEfetivaPct) + ')&nbsp;<span class="edit-cue">✎</span></td><td class="num val-danger">' + fmtMoney(me.dasMensal) + '</td></tr>' +
              '<tr class="jump-row" tabindex="0" data-action="jump-edit" data-tab="comparativo" data-target="inpContador" title="Editar honorários do contador"><td>Honorários do Contador (mensal)&nbsp;<span class="edit-cue">✎</span></td><td class="num val-danger">' + fmtMoney(me.custosFixos.contadorMensal) + '</td></tr>' +
              '<tr class="jump-row" tabindex="0" data-action="jump-edit" data-tab="comparativo" data-target="inpCertificado" title="Editar e-CNPJ, Alvará, Conselho PJ e Extras"><td>e-CNPJ + Alvará/Taxas + Conselho PJ + Extras (rateio mensal)&nbsp;<span class="edit-cue">✎</span></td><td class="num val-danger">' + fmtMoney(TE.round2(me.custosFixos.total - me.custosFixos.contadorMensal)) + '</td></tr>' +
              '<tr class="sub-row"><td>Saldo da ME pós-DAS e custos fixos</td><td class="num">' + fmtMoney(me.saldoAntesRetirada) + '</td></tr>' +
              '<tr class="jump-row" tabindex="0" data-action="jump-edit" data-tab="comparativo" data-target="selModoProLabore" title="Alterar estratégia de Pró-labore / INSS"><td>INSS s/ Pró-labore (11% de ' + fmtMoney(me.baseInssProLabore) + ')&nbsp;<span class="edit-cue">✎</span></td><td class="num val-danger">' + fmtMoney(me.inssProLabore) + '</td></tr>' +
              (me.cppPatronalAnexoIV > 0 ? '<tr class="jump-row" tabindex="0" data-action="jump-edit" data-tab="comparativo" data-target="selModoProLabore"><td>CPP Patronal 20% fora do DAS (Anexo IV · Advocacia)&nbsp;<span class="edit-cue">✎</span></td><td class="num val-danger">' + fmtMoney(me.cppPatronalAnexoIV) + '</td></tr>' : '') +
              '<tr class="jump-row" tabindex="0" data-action="jump-edit" data-tab="comparativo" data-target="selModoProLabore" title="Ajustar Pró-labore"><td>IRRF s/ Pró-labore (Lei 15.270/2025)&nbsp;<span class="edit-cue">✎</span></td><td class="num val-danger">' + fmtMoney(me.irrfProLabore) + '</td></tr>' +
              '<tr class="total-row"><td>Custo Total Mensal ME (' + fmtPct(me.cargaTotalMePct) + ')</td><td class="num">' + fmtMoney(me.custoTotalMeMensal) + '</td></tr>' +
              '<tr class="net-row"><td>Líquido Mensal no Bolso</td><td class="num">' + fmtMoney(me.liquidoMeMensal) + '</td></tr>' +
              '<tr><td><strong>Líquido Anual (×12)</strong></td><td class="num"><strong>' + fmtMoney(me.liquidoMeAnual) + '</strong></td></tr>' +
            '</tbody>' +
          '</table></div>' +
          '<div class="callout neutral" style="margin-top:12px;margin-bottom:0;font-size:12px;">' +
            '<div class="callout-title">💼 Composição do Líquido na ME (Fator R: ' + fmtPct(me.fatorRPct) + ')</div>' +
            '<ul class="callout-list">' +
              '<li><strong>Pró-labore bruto:</strong> ' + fmtMoney(me.proLabore) + ' &rarr; <strong>líquido ' + fmtMoney(me.proLaboreLiquido) + '</strong> (após INSS e IRRF).</li>' +
              '<li><strong>Dividendos (lucro isento):</strong> ' + fmtMoney(me.lucroDistribuivel) + (me.lucroDistribuivel > 0 ? ' — sem INSS e sem IR (LC 123/2006, Art. 14, com escrituração contábil; Lei 15.270/2025 só tributa acima de R$ 50 mil/mês).' : ' — você optou por retirar tudo como pró-labore.') + '</li>' +
              '<li><strong>Contribuição para aposentadoria:</strong> INSS sobre ' + fmtMoney(me.baseInssProLabore) + (me.baseInssProLabore >= state.tetoInss - 0.01 ? ' (teto do INSS).' : '.') + ' Dividendos não contam para o benefício do INSS.</li>' +
              (me.proLaboreLimitadoPeloSaldo ? '<li><strong>Atenção:</strong> o pró-labore foi limitado ao saldo disponível da ME (' + fmtMoney(me.saldoAntesRetirada) + ').</li>' : '') +
            '</ul>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="card">' +
        '<div class="card-head">' +
          '<h2 class="card-title">🧭 PF x ME: as diferenças em poucas palavras</h2>' +
        '</div>' +
        '<ul class="callout-list" style="font-size:13px;">' +
          '<li><strong>INSS na PF:</strong> 11% sobre 1 salário mínimo (Cód. 1163, só aposenta por idade) ou 20% sobre a base que você escolher (Cód. 1007, conta para aposentadoria por tempo e benefício maior).</li>' +
          '<li><strong>INSS na ME:</strong> 11% sobre o pró-labore, descontado pela própria empresa. Para a mesma base, custa quase metade do Cód. 1007.</li>' +
          '<li><strong>Fator R:</strong> se o pró-labore for pelo menos 28% do faturamento, a ME paga o Anexo III (a partir de 6%). Abaixo disso, cai no Anexo V (a partir de 15,5%). Não existe limite máximo de pró-labore.</li>' +
          '<li><strong>Dividendos:</strong> o que sobra na ME depois do DAS, dos custos e do pró-labore pode ser retirado sem INSS e sem IR, desde que o contador mantenha a contabilidade em dia. A retenção de 10% só vale acima de R$ 50 mil/mês.</li>' +
          '<li><strong>Aposentadoria:</strong> só o pró-labore conta para o benefício do INSS. Dividendos rendem mais no bolso hoje, mas não aumentam a aposentadoria.</li>' +
          '<li><strong>Como comparar:</strong> o veredito acima mostra quanto sobra no bolso. Para comparar aposentadoria igual com igual, escolha <strong>INSS igual à PF</strong> no card da ME.</li>' +
        '</ul>' +
        '<div class="gov-links-grid" style="margin-top:14px;">' +
          [
            { t: 'LC 123/2006 (Simples Nacional)', d: 'Art. 14: dividendos isentos · Art. 18, §§ 5º-J e 5º-M: Fator R (28%).', u: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm' },
            { t: 'Lei 8.212/1991 (Custeio da Previdência)', d: 'Art. 21: 20% do contribuinte individual e plano de 11% (§ 2º) · Art. 28: teto do salário de contribuição.', u: 'https://www.planalto.gov.br/ccivil_03/leis/l8212cons.htm' },
            { t: 'Lei 10.666/2003', d: 'Art. 4º: a empresa desconta 11% de INSS do pró-labore do sócio.', u: 'https://www.planalto.gov.br/ccivil_03/leis/2003/l10.666.htm' },
            { t: 'Lei 15.270/2025 (Reforma do IR)', d: 'Isenção de IR até R$ 5 mil/mês e retenção de 10% sobre dividendos acima de R$ 50 mil/mês.', u: 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/L15270.htm' }
          ].map(function (l) {
            return '<a class="gov-link-card" href="' + l.u + '" target="_blank" rel="noopener noreferrer">' +
              '<div><div class="gov-link-title">' + l.t + '</div><div class="gov-link-desc">' + l.d + '</div><div class="gov-link-domain">planalto.gov.br</div></div>' +
              '<span class="gov-link-arrow" aria-hidden="true">↗</span></a>';
          }).join('') +
        '</div>' +
      '</div>' +

      '<div class="grid-2">' +
        '<div id="meCustosCard" class="card">' +
          '<div class="card-head">' +
            '<h2 class="card-title">⚙️ Personalize Todos os Custos da ME</h2>' +
            '<span class="badge amber">Valores médios editáveis</span>' +
          '</div>' +
          '<div class="callout info" style="font-size:12.5px;">' +
            '<div class="callout-title">📌 Regra do Simples Nacional · ' + esc(prof.nome) + '</div>' +
            '<ul class="callout-list">' +
              '<li>' + esc(prof.simplesNacional.notaFatorR) + '</li>' +
              '<li>Enquadramento atual na simulação: <strong>Anexo ' + me.anexo + '</strong> (alíquota efetiva DAS: <strong>' + fmtPct(me.simplesInfo.aliqEfetivaPct) + '</strong>).</li>' +
            '</ul>' +
          '</div>' +

          '<div class="field">' +
            '<label for="inpContador">Honorários do Contador (mensal)</label>' +
            '<div class="money-input"><span class="prefix">R$</span>' +
              '<input id="inpContador" type="number" step="10" min="0" inputmode="decimal" value="' + Number(state.contadorMensal).toFixed(2) + '">' +
            '</div>' +
            '<div class="chip-row">' +
              '<button type="button" class="chip' + (Number(state.contadorMensal) === 199 ? ' active' : '') + '" data-action="quick-contador" data-val="199">Contabilidade Online (R$ 199)</button>' +
              '<button type="button" class="chip' + (Number(state.contadorMensal) === 350 ? ' active' : '') + '" data-action="quick-contador" data-val="350">Média Mercado (R$ 350)</button>' +
              '<button type="button" class="chip' + (Number(state.contadorMensal) === 550 ? ' active' : '') + '" data-action="quick-contador" data-val="550">Escritório Tradicional (R$ 550)</button>' +
            '</div>' +
          '</div>' +

          '<div class="field-row stack-sm align-inputs">' +
            '<div class="field">' +
              '<label for="inpCertificado">Certificado Digital e-CNPJ A1 (mensal)</label>' +
              '<div class="money-input"><span class="prefix">R$</span>' +
                '<input id="inpCertificado" type="number" step="1" min="0" inputmode="decimal" value="' + Number(state.certificadoDigitalMensal).toFixed(2) + '">' +
              '</div>' +
              '<div class="hint">Equivale a <strong>' + fmtMoney(TE.round2(state.certificadoDigitalMensal * 12)) + '/ano</strong> (' + fmtMoney(state.certificadoDigitalMensal) + '/mês)</div>' +
            '</div>' +
            '<div class="field">' +
              '<label for="inpTaxasPref">Alvará / TFE / Taxas Prefeitura (mensal)</label>' +
              '<div class="money-input"><span class="prefix">R$</span>' +
                '<input id="inpTaxasPref" type="number" step="1" min="0" inputmode="decimal" value="' + Number(state.taxasPrefeituraMensal).toFixed(2) + '">' +
              '</div>' +
              '<div class="hint">Equivale a <strong>' + fmtMoney(TE.round2(state.taxasPrefeituraMensal * 12)) + '/ano</strong> (' + fmtMoney(state.taxasPrefeituraMensal) + '/mês)</div>' +
            '</div>' +
          '</div>' +

          '<div class="field-row stack-sm align-inputs">' +
            '<div class="field">' +
              '<label for="inpConselhoPj">Anuidade Conselho PJ (' + esc(prof.conselho) + ' PJ · mensal)</label>' +
              '<div class="money-input"><span class="prefix">R$</span>' +
                '<input id="inpConselhoPj" type="number" step="1" min="0" inputmode="decimal" value="' + Number(state.conselhoPjMensal).toFixed(2) + '">' +
              '</div>' +
              '<div class="hint">Anuidade PJ: <strong>' + fmtMoney(TE.round2(state.conselhoPjMensal * 12)) + '/ano</strong> (' + fmtMoney(state.conselhoPjMensal) + '/mês)</div>' +
            '</div>' +
            '<div class="field">' +
              '<label for="inpOutrosPj">Conta PJ / Sistema / Outros (mensal)</label>' +
              '<div class="money-input"><span class="prefix">R$</span>' +
                '<input id="inpOutrosPj" type="number" step="1" min="0" inputmode="decimal" value="' + Number(state.outrosCustosPjMensal).toFixed(2) + '">' +
              '</div>' +
              '<div class="hint">Equivale a <strong>' + fmtMoney(TE.round2(state.outrosCustosPjMensal * 12)) + '/ano</strong> · Ex.: tarifa bancária, software</div>' +
            '</div>' +
          '</div>' +

          '<div class="field-row stack-sm align-inputs">' +
            '<div class="field">' +
              '<label for="selModoProLabore">Estratégia de Pró-labore (ME)</label>' +
              '<select id="selModoProLabore">' +
                '<option value="fator_r_auto"' + (state.modoProLabore === 'fator_r_auto' ? ' selected' : '') + '>Otimizado (' + (prof.simplesNacional.anexoFixo ? ('Anexo ' + prof.simplesNacional.anexoFixo + ' · 1 SM') : (prof.simplesNacional.sujeitoFatorR ? 'Fator R · 28% + Lucro Isento' : 'Anexo III · 1 SM')) + ')</option>' +
                '<option value="mesma_base_inss"' + (state.modoProLabore === 'mesma_base_inss' ? ' selected' : '') + '>Mesma base do meu INSS PF (' + fmtMoney(snap.inssCalc.selecionado.base) + ')</option>' +
                '<option value="todo_saldo"' + (state.modoProLabore === 'todo_saldo' ? ' selected' : '') + '>Todo o saldo como Pró-labore (zero dividendos)</option>' +
                '<option value="salario_minimo"' + (state.modoProLabore === 'salario_minimo' ? ' selected' : '') + '>1 Salário Mínimo fixo (' + fmtMoney(state.salarioMinimo) + ')</option>' +
                '<option value="custom"' + (state.modoProLabore === 'custom' ? ' selected' : '') + '>Informar Pró-labore manualmente</option>' +
              '</select>' +
            '</div>' +
            (state.modoProLabore === 'custom'
              ? '<div class="field"><label for="inpProLaboreCustom">Pró-labore Mensal (R$)</label><div class="money-input"><span class="prefix">R$</span><input id="inpProLaboreCustom" type="number" step="50" min="' + state.salarioMinimo + '" value="' + Number(state.proLaboreCustom).toFixed(2) + '"></div></div>'
              : '<div class="field"><label for="inpCustosExtrasPf">Custos Extras na PF (opcional)</label><div class="money-input"><span class="prefix">R$</span><input id="inpCustosExtrasPf" type="number" step="5" min="0" value="' + Number(state.custosExtrasPfMensal).toFixed(2) + '"></div></div>') +
          '</div>' +
        '</div>' +

        '<div class="card">' +
          '<div class="card-head">' +
            '<h2 class="card-title">📈 Curva de Ponto de Equilíbrio (PF vs ME)</h2>' +
            '<span class="badge neutral">R$ 2,5k a R$ 20k/mês</span>' +
          '</div>' +
          '<p class="card-sub">' + breakEvenText + '</p>' +
          '<div class="legend-row" style="margin-bottom:12px;">' +
            '<span class="legend-item"><span class="legend-dot" style="background:var(--primary);"></span>Custo CNPJ Técnico (PF)</span>' +
            '<span class="legend-item"><span class="legend-dot" style="background:var(--success);"></span>Custo ME (Simples + Contador + Taxas)</span>' +
          '</div>' +
          curveRowsHtml +
          '<div class="callout neutral" style="margin-top:12px;margin-bottom:0;font-size:12.5px;">' +
            '<div class="callout-title">⚠️ Atenção ao IRPF no Comparativo</div>' +
            '<ul class="callout-list">' +
              (state.incluirIrpf
                ? '<li>O comparativo <strong>inclui o IRPF / Carnê-Leão</strong> na PF (isenção Lei 15.270 até R$ 5.000/mês).</li>' +
                  '<li>Livro-Caixa considerado: <strong>' + fmtMoney(state.livroCaixaMensal) + '/mês</strong>.</li>' +
                  '<li>Você pode ajustar o Livro-Caixa ou desativar o IRPF na aba <strong>Consolidado</strong>.</li>'
                : '<li>O IRPF está <strong>desativado</strong> neste comparativo.</li>' +
                  '<li>Ative-o na aba <strong>Consolidado</strong> para incluir o impacto do Carnê-Leão na comparação PF × ME.</li>') +
            '</ul>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  /* ---------- ABA 5: REGRAS OFICIAIS DA PROFISSÃO ESCOLHIDA & LINKS GOV ---------- */
  function renderRegrasTab(snap) {
    var panel = document.getElementById('panel-regras');
    if (!panel) return;
    var prof = snap.profession;
    var r27 = TE.resolveRates({ ano: 2027, reducaoCbsPct: prof.reducaoCbsPct, reducaoIbsPct: prof.reducaoIbsPct, issAliquotaPct: state.issAliquotaPct });

    var scheduleRows = [2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033].map(function (y) {
      var r = TE.resolveRates({ ano: y, reducaoCbsPct: prof.reducaoCbsPct, reducaoIbsPct: prof.reducaoIbsPct, issAliquotaPct: state.issAliquotaPct });
      return '<tr' + (y === state.ano ? ' class="sub-row"' : '') + '>' +
        '<td><strong>' + y + '</strong></td>' +
        '<td class="num">' + fmtPct(r.issEfetivoPct) + '</td>' +
        '<td class="num"><strong>' + fmtPct(r.cbsAliqEfetiva) + '</strong></td>' +
        '<td class="num"><strong>' + fmtPct(r.ibsAliqEfetiva) + '</strong></td>' +
        '<td class="num"><strong>' + fmtPct(r.ivaAliqEfetivaTotal) + '</strong></td>' +
      '</tr>';
    }).join('');

    var govLinks = [
      {
        title: 'Lei Complementar nº 214/2025 (Reforma Tributária)',
        desc: 'Texto oficial da CBS, IBS, Anexo III (Saúde -60%), Art. 127 (Intelectuais -30%), Art. 26 (regras do Nanoempreendedor) e Art. 60 (NFS-e por operação).',
        url: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm',
        domain: 'planalto.gov.br'
      },
      {
        title: 'Piloto CBS & Calculadora Oficial da Receita Federal',
        desc: 'Ambiente oficial do governo (RFB / Serpro) para simulação e conferência de CBS e IBS.',
        url: 'https://piloto-cbs.tributos.gov.br/',
        domain: 'piloto-cbs.tributos.gov.br'
      },
      {
        title: 'Portal Nacional da NFS-e',
        desc: 'Emissor público nacional da Nota Fiscal de Serviços Eletrônica (padrão CBS/IBS).',
        url: 'https://www.nfse.gov.br/',
        domain: 'nfse.gov.br'
      },
      {
        title: 'Receita Federal do Brasil',
        desc: 'Orientações sobre CNPJ Técnico (PFAE), Receita Saúde, Carnê-Leão e normas vigentes.',
        url: 'https://www.gov.br/receitafederal/pt-br',
        domain: 'gov.br/receitafederal'
      },
      {
        title: 'Lei nº 15.270/2025 (Novo IRPF · Isenção até R$ 5.000)',
        desc: 'Regra de isenção até R$ 5.000/mês e redução gradual até R$ 7.350/mês no Imposto de Renda.',
        url: 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/l15270.htm',
        domain: 'planalto.gov.br'
      },
      {
        title: 'Lei Complementar nº 123/2006 (Simples Nacional)',
        desc: 'Tabelas oficiais dos Anexos III, IV e V e regras do Fator R para ME.',
        url: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm',
        domain: 'planalto.gov.br'
      },
      {
        title: 'Lei Complementar nº 116/2003 (ISS Municipal)',
        desc: 'Lista oficial de serviços municipais e piso/teto do ISS (2% a 5%).',
        url: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp116.htm',
        domain: 'planalto.gov.br'
      },
      {
        title: 'Meu INSS (Emissão de Guia GPS / Contribuinte Individual)',
        desc: 'Portal oficial para consultar contribuições e emitir guias Cód. 1163 (11%) ou Cód. 1007 (20%).',
        url: 'https://meu.inss.gov.br/',
        domain: 'meu.inss.gov.br'
      },
      {
        title: 'Lei nº 8.846/1994 (Nota Fiscal por Operação)',
        desc: 'Arts. 1º e 2º: obrigatoriedade de emitir nota fiscal ou recibo a cada serviço prestado (vedada nota única do mês).',
        url: 'https://www.planalto.gov.br/ccivil_03/leis/l8846.htm',
        domain: 'planalto.gov.br'
      },
      {
        title: 'Decreto nº 9.580/2018 (RIR · Livro-Caixa PF)',
        desc: 'Art. 68: regras oficiais das despesas dedutíveis no Livro-Caixa do profissional autônomo no IRPF.',
        url: 'https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/decreto/d9580.htm',
        domain: 'planalto.gov.br'
      }
    ];

    var govLinksHtml = govLinks.map(function (lnk) {
      return '<a class="gov-link-card" href="' + lnk.url + '" target="_blank" rel="noopener noreferrer">' +
        '<div>' +
          '<div class="gov-link-title">' + esc(lnk.title) + '</div>' +
          '<div class="gov-link-desc">' + esc(lnk.desc) + '</div>' +
          '<div class="gov-link-domain">' + esc(lnk.domain) + '</div>' +
        '</div>' +
        '<span class="gov-link-arrow" aria-hidden="true">↗</span>' +
      '</a>';
    }).join('');

    var reducaoResumo = prof.reducaoCbsPct > 0
      ? 'Redução de <strong>' + prof.reducaoCbsPct + '%</strong> na CBS e no IBS (paga apenas <strong>' + (100 - prof.reducaoCbsPct) + '%</strong> da alíquota padrão).'
      : 'Tributação integral (<strong>0% de redução</strong> · aplica-se 100% da alíquota padrão).';

    panel.innerHTML =
      '<div class="card highlight-green">' +
        '<div class="card-head">' +
          '<h2 class="card-title">' + prof.icone + ' Regras Oficiais · ' + esc(prof.nome) + '</h2>' +
          '<span class="badge ' + (prof.reducaoCbsPct === 60 ? 'green' : (prof.reducaoCbsPct === 30 ? 'amber' : 'neutral')) + '">' + esc(prof.categoriaCurta) + '</span>' +
        '</div>' +
        '<p class="card-sub">Resumo direto das regras oficiais da Receita Federal aplicadas à profissão selecionada. Para ver outra profissão, troque na aba <strong>Calculadora</strong>.</p>' +

        '<div class="prof-tech-codes" style="margin-top:0;margin-bottom:14px;">' +
          '<span class="code-chip">LC 116: ' + esc(prof.lc116) + '</span>' +
          '<span class="code-chip">NBS: ' + esc(prof.nbs) + '</span>' +
          '<span class="code-chip">CST: ' + esc(prof.cst) + '</span>' +
          '<span class="code-chip">cClassTrib: ' + esc(prof.cClassTrib) + '</span>' +
        '</div>' +

        '<div class="callout neutral" style="margin-bottom:0;">' +
          '<div class="callout-title">📋 O que vale para ' + esc(prof.nome) + '</div>' +
          '<ul class="callout-list">' +
            '<li><strong>Benefício LC 214/2025:</strong> ' + reducaoResumo + ' (' + esc(prof.categoriaLabel) + ').</li>' +
            '<li><strong>Alíquotas em 2027–2028:</strong> CBS efetiva de <strong>' + fmtPct(r27.cbsAliqEfetiva) + '</strong> + IBS efetivo de <strong>' + fmtPct(r27.ibsAliqEfetiva) + '</strong> = <strong>' + fmtPct(r27.ivaAliqEfetivaTotal) + '</strong> (Resolução SF nº 61/2026 + redutor de &minus;0,10 p.p. do Art. 347).</li>' +
            '<li><strong>Base de Cálculo (desconto do ISS):</strong> de 2026 a 2032, o ISS municipal <strong>não integra</strong> a base de CBS e IBS (<code>Base = Valor da Nota &minus; Descontos/Glosas &minus; ISS</code>).</li>' +
            '<li><strong>Emissão cliente a cliente (sem nota única):</strong> é obrigatório emitir NFS-e para cada atendimento/operação, com apuração nota a nota (<a class="hint-link" href="https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm" target="_blank" rel="noopener noreferrer">LC 214/2025 · Art. 60 ↗</a> e <a class="hint-link" href="https://www.planalto.gov.br/ccivil_03/leis/l8846.htm" target="_blank" rel="noopener noreferrer">Lei 8.846/1994 ↗</a>).</li>' +
            '<li><strong>Vedação ao MEI e ao Nanoempreendedor:</strong> profissionais liberais de profissões regulamentadas/intelectuais <strong>não podem ser MEI nem Nanoempreendedor</strong> (<a class="hint-link" href="https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm" target="_blank" rel="noopener noreferrer">LC 214/2025 · Art. 26, IV ↗</a> c/c <a class="hint-link" href="https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm" target="_blank" rel="noopener noreferrer">LC 123/2006 · Art. 18-A, §§ 4º e 4º-B ↗</a>). Não há dispensa de CBS/IBS por faixa de faturamento — a atuação ocorre via <strong>CNPJ Técnico (PF)</strong> ou <strong>ME (Simples Nacional)</strong>.</li>' +
            '<li><strong>Simples Nacional (ME):</strong> ' + esc(prof.simplesNacional.notaFatorR) + '</li>' +
            '<li><strong>INSS dedutível no IRPF:</strong> o INSS pago como autônomo (Cód. 1163 ou 1007) é 100% dedutível no Carnê-Leão, comparado automaticamente com o Desconto Simplificado (R$ 607,20).</li>' +
            '<li><strong>Arredondamento oficial:</strong> padrão ABNT NBR 5891 (<code>HALF_EVEN</code>), 4 casas nas alíquotas e 2 casas nos valores em reais.</li>' +
          '</ul>' +
        '</div>' +
      '</div>' +

      '<div class="card">' +
        '<div class="card-head">' +
          '<h2 class="card-title">📅 Transição de Alíquotas (2026–2033) · ' + esc(prof.nome) + '</h2>' +
          '<span class="badge terracotta">' + esc(prof.categoriaCurta) + '</span>' +
        '</div>' +
        '<div class="table-wrap"><table class="tax-table compact-mobile">' +
          '<thead><tr><th>Ano</th><th class="num">ISS</th><th class="num">CBS</th><th class="num">IBS</th><th class="num">CBS+IBS</th></tr></thead>' +
          '<tbody>' + scheduleRows + '</tbody>' +
        '</table></div>' +
        '<div class="hint" style="margin-top:8px;">* A partir de 2029, o ISS cai 10% ao ano até ser extinto em 2033, enquanto o IBS sobe gradualmente (referência plena estimada em 17,70%, sujeita à fixação futura pelo Senado).</div>' +
      '</div>' +

      '<div class="card">' +
        '<div class="card-head">' +
          '<h2 class="card-title">🏛️ Fontes e Portais Oficiais (.gov.br)</h2>' +
          '<span class="badge green">Links diretos</span>' +
        '</div>' +
        '<div class="gov-links-grid">' + govLinksHtml + '</div>' +
      '</div>';
  }

  /* ---------- Salvar / Carregar Simulações ---------- */
  function updateSavedCount() {
    var badge = document.getElementById('savedCountBadge');
    if (badge) badge.textContent = String(loadSavedList().length);
  }

  var modalScrollY = 0;

  function lockBodyScroll() {
    if (document.body.classList.contains('modal-open')) return;
    modalScrollY = window.scrollY || window.pageYOffset || 0;
    document.documentElement.classList.add('modal-open');
    document.body.classList.add('modal-open');
    document.body.style.top = (-modalScrollY) + 'px';
  }

  function unlockBodyScroll() {
    if (!document.body.classList.contains('modal-open')) return;
    document.documentElement.classList.remove('modal-open');
    document.body.classList.remove('modal-open');
    document.body.style.top = '';
    try { window.scrollTo(0, modalScrollY); } catch (e) {}
  }

  function openSavedModal(focusSaveForm) {
    var backdrop = document.getElementById('savedModalBackdrop');
    var body = document.getElementById('savedModalBody');
    if (!backdrop || !body) return;

    var snap = computeSnapshot();
    var list = loadSavedList();
    var defaultName = snap.profession.nomeCurto + ' · ' + fmtMoney(snap.noteTotals.valorServicoLiquido) + ' (' + snap.noteTotals.rates.ano + ')';

    var listHtml = list.length === 0
      ? '<div class="callout neutral" style="margin-bottom:0;">Nenhuma simulação salva ainda neste dispositivo. Salve acima para comparar cenários depois.</div>'
      : list.map(function (s) {
          return '<div class="sim-item">' +
            '<div class="sim-item-head">' +
              '<div class="sim-item-info">' +
                '<div class="sim-item-title">' + esc(s.name) + '</div>' +
                '<div class="sim-item-sub">' + esc(s.summary) + '</div>' +
                '<div class="sim-item-date">Salvo em ' + esc(s.savedAtBr) + '</div>' +
              '</div>' +
              '<div class="sim-item-actions">' +
                '<button type="button" class="btn small primary" data-action="load-sim" data-id="' + esc(s.id) + '">Abrir</button>' +
                '<button type="button" class="btn small danger-ghost" data-action="del-sim" data-id="' + esc(s.id) + '" aria-label="Excluir simulação">🗑️</button>' +
              '</div>' +
            '</div>' +
          '</div>';
        }).join('');

    body.innerHTML =
      '<div class="modal-save-box">' +
        '<div class="field" style="margin-bottom:10px;">' +
          '<label for="inpSaveSimName">Nome desta simulação</label>' +
          '<input id="inpSaveSimName" type="text" value="' + esc(defaultName) + '">' +
        '</div>' +
        '<button type="button" id="btnConfirmSaveSim" class="btn primary" style="width:100%;">💾 Salvar Simulação Atual</button>' +
      '</div>' +
      '<div class="modal-section-lbl">Histórico local (' + list.length + ')</div>' +
      listHtml;

    backdrop.classList.remove('hidden');
    lockBodyScroll();
    if (focusSaveForm) {
      var inp = document.getElementById('inpSaveSimName');
      if (inp) { inp.focus(); inp.select(); }
    }
  }

  function closeSavedModal() {
    var backdrop = document.getElementById('savedModalBackdrop');
    if (backdrop) backdrop.classList.add('hidden');
    if (document.getElementById('shareModalBackdrop').classList.contains('hidden')) {
      unlockBodyScroll();
    }
  }

  function saveCurrentSimulation() {
    var inp = document.getElementById('inpSaveSimName');
    var name = inp ? String(inp.value || '').trim() : '';
    var snap = computeSnapshot();
    if (!name) {
      name = snap.profession.nomeCurto + ' · ' + fmtMoney(snap.noteTotals.valorServicoLiquido);
    }
    var list = loadSavedList();
    var verdictShort = snap.comparison.vencedor === 'me' ? 'ME vence' : 'CNPJ Técnico vence';
    var entry = {
      id: 'sim_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      name: name,
      savedAtBr: new Date().toLocaleString('pt-BR'),
      summary: snap.profession.nome + ' · ' + (snap.muniObj ? snap.muniObj.nome : (state.municipioCustomNome || 'Manual')) +
        ' · Fat. ' + fmtMoney(snap.noteTotals.valorServicoLiquido) +
        ' · Imp. Notas ' + fmtMoney(snap.noteTotals.totalImpostosNota) +
        ' · ' + verdictShort,
      stateSnapshot: JSON.parse(JSON.stringify(state))
    };
    list.unshift(entry);
    if (list.length > 40) list = list.slice(0, 40);
    persistSavedList(list);
    updateSavedCount();
    openSavedModal(false);
    showToast('Simulação "' + name + '" salva com sucesso!', 'ok');
  }

  function loadSimulationById(id) {
    var list = loadSavedList();
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id && list[i].stateSnapshot) {
        state = mergeSafeState(defaultState(), list[i].stateSnapshot);
        closeSavedModal();
        renderAll();
        showToast('Simulação carregada: ' + list[i].name, 'ok');
        return;
      }
    }
  }

  function deleteSimulationById(id) {
    var list = loadSavedList().filter(function (s) { return s.id !== id; });
    persistSavedList(list);
    updateSavedCount();
    openSavedModal(false);
    showToast('Simulação removida.', 'info');
  }

  /* ---------- Compartilhar ---------- */
  function buildShareUrl() {
    var baseUrl = window.location.origin && window.location.origin !== 'null'
      ? (window.location.origin + window.location.pathname)
      : 'https://matheusdochapeu-hub.github.io/Calculadora_CBS_IBS/';
    var params = new URLSearchParams();
    params.set('prof', state.professionId);
    params.set('ano', String(state.ano));
    if (state.municipioIbge && state.municipioIbge !== 'custom') params.set('mun', state.municipioIbge);
    params.set('iss', String(state.issAliquotaPct));
    var snap = computeSnapshot();
    params.set('fat', String(snap.noteTotals.valorServicoLiquido));
    params.set('inss', state.inssCodigo);
    params.set('cont', String(state.contadorMensal));
    return baseUrl + '?' + params.toString();
  }

  function buildWhatsappSummary(snap) {
    var nt = snap.noteTotals;
    var r = nt.rates;
    var cmp = snap.comparison;
    var verdict = cmp.vencedor === 'me'
      ? 'Migrar para ME economiza ' + fmtMoney(cmp.economiaMensal) + '/mês'
      : 'Manter CNPJ Técnico economiza ' + fmtMoney(cmp.economiaMensal) + '/mês';
    return '🧮 *Simulação Calculadora CBS & IBS (' + r.ano + ')*\n' +
      '• Profissão: ' + snap.profession.nome + ' (' + snap.profession.categoriaCurta + ')\n' +
      '• Município: ' + (snap.muniObj ? (snap.muniObj.nome + '/' + snap.muniObj.uf) : (state.municipioCustomNome || 'Personalizado')) + '\n' +
      '• Faturamento: ' + fmtMoney(nt.valorServicoLiquido) + '\n' +
      '• ISS: ' + fmtMoney(nt.issValor) + ' | Base pós-ISS: ' + fmtMoney(nt.baseCalculo) + '\n' +
      '• CBS (' + fmtPct(r.cbsAliqEfetiva) + '): ' + fmtMoney(nt.cbsValor) + ' | IBS (' + fmtPct(r.ibsAliqEfetiva) + '): ' + fmtMoney(nt.ibsValor) + '\n' +
      '• INSS (Cód. ' + snap.inssCalc.codigoSelecionado + '): ' + fmtMoney(snap.inssCalc.selecionado.valorMensal) + '\n' +
      '• Comparativo PF vs ME: ' + verdict + '\n' +
      '🔗 Abrir simulação: ' + buildShareUrl();
  }

  function openShareModal() {
    var backdrop = document.getElementById('shareModalBackdrop');
    var body = document.getElementById('shareModalBody');
    if (!backdrop || !body) return;
    var snap = computeSnapshot();
    var url = buildShareUrl();
    var summary = buildWhatsappSummary(snap);

    body.innerHTML =
      '<div class="field">' +
        '<label for="inpShareUrl">Link direto desta simulação</label>' +
        '<input id="inpShareUrl" type="text" readonly value="' + esc(url) + '">' +
      '</div>' +
      '<div class="modal-actions-grid">' +
        '<button type="button" id="btnCopyShareUrl" class="btn primary">📋 Copiar Link</button>' +
        '<button type="button" id="btnCopySummary" class="btn">💬 Resumo WhatsApp</button>' +
      '</div>' +
      (navigator.share ? '<button type="button" id="btnNativeShare" class="btn" style="width:100%;margin-bottom:12px;">📤 Compartilhar pelo Dispositivo</button>' : '') +
      '<div class="modal-section-lbl" style="margin-top:6px;">Prévia do resumo</div>' +
      '<div class="share-preview-box">' + esc(summary) + '</div>';

    backdrop.classList.remove('hidden');
    lockBodyScroll();
  }

  function closeShareModal() {
    var backdrop = document.getElementById('shareModalBackdrop');
    if (backdrop) backdrop.classList.add('hidden');
    if (document.getElementById('savedModalBackdrop').classList.contains('hidden')) {
      unlockBodyScroll();
    }
  }

  /* ---------- Motor Automático do Salário Mínimo (BCB SGS 1619 + IPEA) ---------- */
  async function fetchOfficialMinimumWage() {
    if (wageLoading) return;
    wageLoading = true;
    renderInssTab(computeSnapshot());

    var targetY = Number(state.ano) || 2027;
    var found = null;
    var fonte = '';

    try {
      var bcbUrl = 'https://api.bcb.gov.br/dados/serie/bcdata.sgs.1619/dados?formato=json&dataInicial=01/01/' + targetY + '&dataFinal=31/12/' + targetY;
      var res = await fetch(bcbUrl);
      if (res.ok) {
        var rows = await res.json();
        if (Array.isArray(rows) && rows.length) {
          for (var i = rows.length - 1; i >= 0; i--) {
            var val = parseFloat(String(rows[i].valor || '').replace(',', '.'));
            if (isFinite(val) && val > 500) {
              found = { valor: TE.round2(val), dataRef: rows[i].data };
              fonte = 'Banco Central (SGS 1619) · Ref. ' + rows[i].data;
              break;
            }
          }
        }
      }
    } catch (e) {}

    if (!found) {
      try {
        var ipeaUrl = "https://www.ipeadata.gov.br/api/odata4/ValoresSerie(SERCODIGO='MTE12_SALMIN12')?$filter=year(VALDATA)%20eq%20" + targetY + "&$orderby=VALDATA%20desc&$top=1";
        var res2 = await fetch(ipeaUrl);
        if (res2.ok) {
          var p2 = await res2.json();
          if (p2 && Array.isArray(p2.value) && p2.value.length) {
            var v2 = parseFloat(p2.value[0].VALVALOR);
            if (isFinite(v2) && v2 > 500) {
              found = { valor: TE.round2(v2), dataRef: String(p2.value[0].VALDATA).split('T')[0] };
              fonte = 'IPEA Data (MTE) · Ref. ' + found.dataRef;
            }
          }
        }
      } catch (e2) {}
    }

    wageLoading = false;
    if (found) {
      state.salarioMinimo = found.valor;
      state.salarioMinimoFonte = fonte;
      if (state.inssBase20 < found.valor) state.inssBase20 = found.valor;
      renderAll();
      showToast('Salário mínimo ' + targetY + ' atualizado: ' + fmtMoney(found.valor), 'ok');
    } else {
      renderInssTab(computeSnapshot());
      showToast('Valor oficial de ' + targetY + ' ainda não publicado nas APIs. Mantendo referência ' + fmtMoney(state.salarioMinimo) + '.', 'info');
    }
  }

  /* ---------- PDF ---------- */
  function triggerPdfExport() {
    var snap = computeSnapshot();
    var res = window.CalcPdfExport.exportReportPdf(snap);
    if (res && res.mode === 'jspdf') {
      showToast('Relatório PDF baixado com sucesso!', 'ok');
    } else if (res && res.mode === 'print') {
      showToast('Abrindo visualização de impressão / Salvar como PDF...', 'info');
    } else {
      showToast('Não foi possível gerar o PDF neste navegador.', 'info');
    }
  }

  /* ---------- Event Delegation ---------- */
  function bindEvents() {
    // Tabs (com efeito carrossel direcional)
    document.querySelectorAll('.tab-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchTab(btn.getAttribute('data-tab'), { scrollTop: true });
      });
    });

    window.addEventListener('resize', positionTabIndicator);

    // Gesto de carrossel (swipe horizontal no celular/tablet)
    var mainEl = document.querySelector('main.container');
    if (mainEl) {
      var swipe = null;
      mainEl.addEventListener('touchstart', function (e) {
        if (!e.touches || e.touches.length !== 1) return;
        if (document.body.classList.contains('modal-open')) return;
        var t = e.target;
        if (t && t.closest && t.closest('input, select, textarea, .muni-dropdown')) return;
        var tblWrap = t && t.closest ? t.closest('.table-wrap') : null;
        if (tblWrap && tblWrap.scrollWidth > tblWrap.clientWidth + 4) return;
        swipe = {
          startX: e.touches[0].clientX,
          startY: e.touches[0].clientY,
          startTime: Date.now(),
          dx: 0,
          locked: false,
          cancelled: false
        };
      }, { passive: true });

      mainEl.addEventListener('touchmove', function (e) {
        if (!swipe || swipe.cancelled || !e.touches || e.touches.length !== 1) return;
        var dx = e.touches[0].clientX - swipe.startX;
        var dy = e.touches[0].clientY - swipe.startY;
        if (!swipe.locked) {
          if (Math.abs(dy) > 12 && Math.abs(dy) >= Math.abs(dx)) {
            swipe.cancelled = true;
            return;
          }
          if (Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.35) {
            swipe.locked = true;
          } else {
            return;
          }
        }
        swipe.dx = dx;
        var activePanel = document.getElementById('panel-' + state.activeTab);
        if (!activePanel) return;
        var curIdx = TAB_ORDER.indexOf(state.activeTab);
        var atEdge = (curIdx === 0 && dx > 0) || (curIdx === TAB_ORDER.length - 1 && dx < 0);
        var offset = atEdge ? (dx * 0.25) : Math.max(-130, Math.min(130, dx * 0.65));
        activePanel.classList.add('swiping');
        activePanel.classList.remove('swipe-snap-back');
        activePanel.style.transform = 'translateX(' + offset.toFixed(1) + 'px)';
        activePanel.style.opacity = String(Math.max(0.72, 1 - Math.abs(offset) / 360));
      }, { passive: true });

      function finishSwipe() {
        if (!swipe) return;
        var s = swipe;
        swipe = null;
        var activePanel = document.getElementById('panel-' + state.activeTab);
        if (!s.locked || !activePanel) return;

        var elapsed = Date.now() - s.startTime;
        var curIdx = TAB_ORDER.indexOf(state.activeTab);
        var shouldSwitch = Math.abs(s.dx) >= 52 || (Math.abs(s.dx) >= 28 && elapsed < 260);
        var nextIdx = s.dx < 0 ? curIdx + 1 : curIdx - 1;

        if (shouldSwitch && nextIdx >= 0 && nextIdx < TAB_ORDER.length) {
          switchTab(TAB_ORDER[nextIdx], { scrollTop: true });
        } else {
          activePanel.classList.remove('swiping');
          activePanel.classList.add('swipe-snap-back');
          activePanel.style.transform = 'translateX(0)';
          activePanel.style.opacity = '1';
          setTimeout(function () {
            activePanel.classList.remove('swipe-snap-back');
            activePanel.style.transform = '';
            activePanel.style.opacity = '';
          }, 230);
        }
      }

      mainEl.addEventListener('touchend', finishSwipe, { passive: true });
      mainEl.addEventListener('touchcancel', finishSwipe, { passive: true });
    }

    // Header & Bottom buttons
    document.getElementById('btnOpenSaved').addEventListener('click', function () { openSavedModal(false); });
    document.getElementById('btnSaveBottom').addEventListener('click', function () { openSavedModal(true); });
    document.getElementById('btnPdfTop').addEventListener('click', triggerPdfExport);
    document.getElementById('btnPdfBottom').addEventListener('click', triggerPdfExport);
    document.getElementById('btnShareTop').addEventListener('click', openShareModal);
    document.getElementById('btnCloseSavedModal').addEventListener('click', closeSavedModal);
    document.getElementById('btnCloseShareModal').addEventListener('click', closeShareModal);

    var bottomSum = document.getElementById('bottomSummary');
    if (bottomSum) {
      bottomSum.addEventListener('click', function () {
        switchTab('consolidado', { scrollTop: true });
      });
    }

    document.getElementById('savedModalBackdrop').addEventListener('click', function (e) {
      if (e.target.id === 'savedModalBackdrop') closeSavedModal();
    });
    document.getElementById('shareModalBackdrop').addEventListener('click', function (e) {
      if (e.target.id === 'shareModalBackdrop') closeShareModal();
    });

    // Global delegated clicks
    document.addEventListener('click', function (e) {
      if (e.target && e.target.id === 'inpShareUrl' && typeof e.target.select === 'function') {
        e.target.select();
        return;
      }
      var target = e.target.closest('[data-action], #btnAddNote, #btnFetchWage, #btnConfirmSaveSim, #btnCopyShareUrl, #btnCopySummary, #btnNativeShare');
      if (!target) {
        // Fecha dropdown de município ao clicar fora
        if (state.muniDropdownOpen && !e.target.closest('.muni-wrap')) {
          state.muniDropdownOpen = false;
          var dd = document.getElementById('muniDropdown');
          if (dd) dd.classList.add('hidden');
        }
        return;
      }

      if (target.id === 'btnAddNote') {
        var dEl = document.getElementById('inpNewNoteDesc');
        var vEl = document.getElementById('inpNewNoteVal');
        var desc = dEl ? String(dEl.value || '').trim() : '';
        var val = vEl ? parseFloat(vEl.value) : 0;
        if (!isFinite(val) || val <= 0) {
          showToast('Informe um valor maior que zero para a nota.', 'info');
          if (vEl) vEl.focus();
          return;
        }
        state.notes.push({
          id: 'n_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
          descricao: desc || ('Nota #' + (state.notes.length + 1)),
          valor: TE.round2(val),
          desconto: 0,
          incluida: true
        });
        syncFaturamentoFromNotes();
        renderAll();
        showToast('Nota adicionada! Faturamento total: ' + fmtMoney(state.faturamentoMensal), 'ok');
        return;
      }

      if (target.id === 'btnFetchWage') {
        fetchOfficialMinimumWage();
        return;
      }

      if (target.id === 'btnConfirmSaveSim') {
        saveCurrentSimulation();
        return;
      }

      if (target.id === 'btnCopyShareUrl') {
        var url = buildShareUrl();
        if (navigator.clipboard) {
          navigator.clipboard.writeText(url).then(function () { showToast('Link copiado!', 'ok'); });
        }
        return;
      }

      if (target.id === 'btnCopySummary') {
        var txt = buildWhatsappSummary(computeSnapshot());
        if (navigator.clipboard) {
          navigator.clipboard.writeText(txt).then(function () { showToast('Resumo copiado para colar no WhatsApp!', 'ok'); });
        }
        return;
      }

      if (target.id === 'btnNativeShare' && navigator.share) {
        navigator.share({
          title: 'Calculadora CBS & IBS',
          text: buildWhatsappSummary(computeSnapshot()),
          url: buildShareUrl()
        }).catch(function () {});
        return;
      }

      var action = target.getAttribute('data-action');
      if (action === 'filter-prof-cat') {
        state.profCategoryFilter = target.getAttribute('data-cat') || 'all';
        renderAll();
      } else if (action === 'select-prof') {
        state.professionId = target.getAttribute('data-prof');
        var p = PROFS.getById(state.professionId);
        state.conselhoPjMensal = p.custoConselhoPjMensalRef;
        if (state.profCategoryFilter !== 'all') state.profCategoryFilter = p.categoria;
        renderAll();
      } else if (action === 'set-input-mode') {
        state.inputMode = target.getAttribute('data-val');
        renderAll();
      } else if (action === 'quick-fat') {
        state.faturamentoMensal = parseFloat(target.getAttribute('data-val')) || 0;
        syncNotesFromFaturamento();
        renderAll();
      } else if (action === 'select-muni') {
        var code = target.getAttribute('data-ibge');
        state.municipioIbge = code;
        state.muniDropdownOpen = false;
        state.muniQuery = '';
        if (code !== 'custom') {
          var m = MUNIS.getByIbge(code);
          if (m) state.issAliquotaPct = m.iss;
        }
        renderAll();
      } else if (action === 'set-iss-modo') {
        state.issModo = target.getAttribute('data-val');
        renderAll();
      } else if (action === 'quick-iss') {
        state.issAliquotaPct = parseFloat(target.getAttribute('data-val')) || 2.0;
        renderAll();
      } else if (action === 'delete-note') {
        var idDel = target.getAttribute('data-id');
        state.notes = state.notes.filter(function (n) { return n.id !== idDel; });
        syncFaturamentoFromNotes();
        renderAll();
      } else if (action === 'notes-all') {
        var inc = target.getAttribute('data-val') === '1';
        state.notes.forEach(function (n) { n.incluida = inc; });
        syncFaturamentoFromNotes();
        renderAll();
      } else if (action === 'select-inss') {
        state.inssCodigo = target.getAttribute('data-code');
        renderAll();
      } else if (action === 'quick-inss-base') {
        state.inssBase20 = parseFloat(target.getAttribute('data-val')) || state.salarioMinimo;
        state.inssCodigo = '1007';
        renderAll();
      } else if (action === 'quick-contador') {
        state.contadorMensal = parseFloat(target.getAttribute('data-val')) || 0;
        renderAll();
      } else if (action === 'set-pl-mode') {
        state.modoProLabore = target.getAttribute('data-val') || 'todo_saldo';
        renderAll();
      } else if (action === 'toggle-anual') {
        state.showAnualConsolidado = !state.showAnualConsolidado;
        renderAll();
      } else if (action === 'go-tab') {
        switchTab(target.getAttribute('data-tab'), { scrollTop: true });
      } else if (action === 'jump-edit') {
        var destTab = target.getAttribute('data-tab');
        var destId = target.getAttribute('data-target');
        if (destTab && destTab !== state.activeTab) {
          switchTab(destTab, { scrollTop: false });
        }
        setTimeout(function () {
          var el = destId === 'meCustosCard'
            ? (document.getElementById('inpCustosExtrasPf') || document.getElementById('meCustosCard'))
            : (destId ? document.getElementById(destId) : null);
          if (!el && destId === 'inpIssAliq') el = document.getElementById('inpIssFixo') || document.getElementById('inpMuniSearch');
          if (!el && destId === 'inpFaturamento') el = document.getElementById('inpNewNoteVal') || document.getElementById('inpNewNoteDesc');
          if (el) {
            try { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
            el.classList.remove('field-flash');
            void el.offsetWidth;
            el.classList.add('field-flash');
            if (typeof el.focus === 'function' && /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) {
              try {
                el.focus({ preventScroll: true });
                if (typeof el.select === 'function') el.select();
              } catch (e) {}
            }
          }
        }, 60);
      } else if (action === 'load-sim') {
        loadSimulationById(target.getAttribute('data-id'));
      } else if (action === 'del-sim') {
        deleteSimulationById(target.getAttribute('data-id'));
      }
    });

    // Atalhos de teclado: Escape fecha modais, Enter salva no modal, Enter/Espaço ativa elementos clicáveis
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        var sm = document.getElementById('savedModalBackdrop');
        var sh = document.getElementById('shareModalBackdrop');
        if (sm && !sm.classList.contains('hidden')) { closeSavedModal(); return; }
        if (sh && !sh.classList.contains('hidden')) { closeShareModal(); return; }
        if (state.muniDropdownOpen) {
          state.muniDropdownOpen = false;
          var dd = document.getElementById('muniDropdown');
          if (dd) dd.classList.add('hidden');
        }
        return;
      }
      if (e.key === 'Enter' && e.target && e.target.id === 'inpSaveSimName') {
        e.preventDefault();
        saveCurrentSimulation();
        return;
      }
      if (e.key === 'Enter' && e.target && (e.target.id === 'inpNewNoteVal' || e.target.id === 'inpNewNoteDesc')) {
        e.preventDefault();
        var btnAdd = document.getElementById('btnAddNote');
        if (btnAdd) btnAdd.click();
        return;
      }
      if (e.key !== 'Enter' && e.key !== ' ') return;
      if (e.target && e.target.id === 'bottomSummary') {
        e.preventDefault();
        e.target.click();
        return;
      }
      var actEl = e.target && e.target.closest ? e.target.closest('[data-action="jump-edit"], .plan-card[data-action="select-inss"]') : null;
      if (actEl) {
        e.preventDefault();
        actEl.click();
      }
    });

    // Inputs & Selects (live update preserving focus when needed)
    document.addEventListener('change', function (e) {
      var t = e.target;
      if (!t) return;
      if (t.getAttribute('data-action') === 'toggle-note') {
        var id = t.getAttribute('data-id');
        state.notes.forEach(function (n) {
          if (n.id === id) n.incluida = !!t.checked;
        });
        syncFaturamentoFromNotes();
        renderAll();
        return;
      }
      if (t.getAttribute('data-action') === 'edit-note-val') {
        var noteId = t.getAttribute('data-id');
        var novoValor = TE.round2(Math.max(0, Math.min(1e8, parseFloat(t.value) || 0)));
        state.notes.forEach(function (n) {
          if (n.id === noteId) n.valor = novoValor;
        });
        syncFaturamentoFromNotes();
        renderAll();
        return;
      }
      if (t.id === 'selAno') {
        state.ano = parseInt(t.value, 10) || 2027;
        state.salarioMinimo = TE.getDefaultMinWage(state.ano);
        state.salarioMinimoFonte = 'Referência oficial/prevista ' + state.ano;
        state.tetoInss = TE.getDefaultInssCeiling(state.ano);
        if (state.inssBase20 < state.salarioMinimo) state.inssBase20 = state.salarioMinimo;
        if (state.inssBase20 > state.tetoInss) state.inssBase20 = state.tetoInss;
        renderAll();
      } else if (t.id === 'selModoRegra') {
        state.modoRegraCbs = t.value;
        renderAll();
      } else if (t.id === 'selModoProLabore') {
        state.modoProLabore = t.value;
        renderAll();
      } else if (t.id === 'chkIncluirIrpf') {
        state.incluirIrpf = !!t.checked;
        renderAll();
      } else if (t.id === 'inpFaturamento') {
        state.faturamentoMensal = Math.max(0, parseFloat(t.value) || 0);
        syncNotesFromFaturamento();
        renderAll();
      } else if (t.id === 'inpDesconto') {
        state.descontoIncondicional = Math.max(0, parseFloat(t.value) || 0);
        renderAll();
      } else if (t.id === 'inpIssAliq') {
        state.issAliquotaPct = Math.max(0, Math.min(5, parseFloat(t.value) || 0));
        renderAll();
      } else if (t.id === 'inpIssFixo') {
        state.issFixoMensal = Math.max(0, parseFloat(t.value) || 0);
        renderAll();
      } else if (t.id === 'inpMuniCustomNome') {
        state.municipioCustomNome = String(t.value || '').trim();
        renderAll();
      } else if (t.id === 'inpCustCbs') {
        state.customCbsNominal = Math.max(0, parseFloat(t.value) || 0);
        renderAll();
      } else if (t.id === 'inpCustIbsUf') {
        state.customIbsUfNominal = Math.max(0, parseFloat(t.value) || 0);
        renderAll();
      } else if (t.id === 'inpCustIbsMun') {
        state.customIbsMunNominal = Math.max(0, parseFloat(t.value) || 0);
        renderAll();
      } else if (t.id === 'inpInssBase20') {
        state.inssBase20 = Math.max(state.salarioMinimo, Math.min(state.tetoInss, parseFloat(t.value) || state.salarioMinimo));
        state.inssCodigo = '1007';
        renderAll();
      } else if (t.id === 'rngInssBase20') {
        state.inssBase20 = Math.max(state.salarioMinimo, Math.min(state.tetoInss, parseFloat(t.value) || state.salarioMinimo));
        state.inssCodigo = '1007';
        renderAll();
      } else if (t.id === 'inpLivroCaixa') {
        state.livroCaixaMensal = Math.max(0, parseFloat(t.value) || 0);
        renderAll();
      } else if (t.id === 'inpDependentes') {
        state.dependentes = Math.max(0, parseInt(t.value, 10) || 0);
        renderAll();
      } else if (t.id === 'inpContador') {
        state.contadorMensal = Math.max(0, parseFloat(t.value) || 0);
        renderAll();
      } else if (t.id === 'inpCertificado') {
        state.certificadoDigitalMensal = Math.max(0, parseFloat(t.value) || 0);
        renderAll();
      } else if (t.id === 'inpTaxasPref') {
        state.taxasPrefeituraMensal = Math.max(0, parseFloat(t.value) || 0);
        renderAll();
      } else if (t.id === 'inpConselhoPj') {
        state.conselhoPjMensal = Math.max(0, parseFloat(t.value) || 0);
        renderAll();
      } else if (t.id === 'inpOutrosPj') {
        state.outrosCustosPjMensal = Math.max(0, parseFloat(t.value) || 0);
        renderAll();
      } else if (t.id === 'inpProLaboreCustom') {
        state.proLaboreCustom = Math.max(state.salarioMinimo, parseFloat(t.value) || state.salarioMinimo);
        renderAll();
      } else if (t.id === 'inpCustosExtrasPf') {
        state.custosExtrasPfMensal = Math.max(0, parseFloat(t.value) || 0);
        renderAll();
      }
    });

    // Live input para busca de município e slider INSS
    document.addEventListener('input', function (e) {
      var t = e.target;
      if (!t) return;
      if (t.id === 'inpMuniSearch') {
        state.muniQuery = t.value;
        state.muniDropdownOpen = true;
        var dd = document.getElementById('muniDropdown');
        if (dd) {
          var list = MUNIS.search(state.muniQuery, 20);
          dd.innerHTML = list.map(function (m) {
            return '<button type="button" class="muni-item" data-action="select-muni" data-ibge="' + m.ibge + '">' +
              '<div><div class="m-name">' + esc(m.nome) + ' - ' + esc(m.uf) + '</div>' +
              '<div class="m-ibge">IBGE ' + m.ibge + (m.curated ? ' · Ref. verificada' : '') + '</div></div>' +
              '<span class="m-iss">ISS ' + fmtPct(m.iss) + '</span>' +
            '</button>';
          }).join('') +
            '<button type="button" class="muni-item" data-action="select-muni" data-ibge="custom">' +
              '<div><div class="m-name">✏️ Outro local / informar manualmente</div>' +
              '<div class="m-ibge">Defina a alíquota municipal entre 2% e 5%</div></div>' +
              '<span class="m-iss">Manual</span>' +
            '</button>';
          dd.classList.remove('hidden');
        }
      } else if (t.id === 'rngInssBase20') {
        // Durante o arraste só atualiza os valores visíveis (re-render completo quebraria o arraste no celular)
        var vRng = TE.round2(parseFloat(t.value) || state.salarioMinimo);
        state.inssBase20 = vRng;
        state.inssCodigo = '1007';
        var inpB = document.getElementById('inpInssBase20');
        if (inpB) inpB.value = vRng.toFixed(2);
        var boxV = t.parentNode ? t.parentNode.querySelector('.value-display-box') : null;
        if (boxV) boxV.innerHTML = fmtMoney(TE.round2(vRng * 0.20)) + ' <span>/mês</span>';
      }
    });

    document.addEventListener('focusin', function (e) {
      if (e.target && e.target.id === 'inpMuniSearch') {
        state.muniDropdownOpen = true;
        state.muniQuery = '';
        e.target.select();
        var dd = document.getElementById('muniDropdown');
        if (dd) dd.classList.remove('hidden');
      }
    });
  }

  /* ---------- PWA Registration & Install Prompt ---------- */
  function initPwa() {
    if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
      var hadController = !!navigator.serviceWorker.controller;
      var reloading = false;
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        if (hadController && !reloading) {
          reloading = true;
          window.location.reload();
        }
      });
      navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(function (reg) {
        if (reg && typeof reg.update === 'function') reg.update().catch(function () {});
      }).catch(function () {});
    }

    var installBtn = document.getElementById('btnInstallPwa');
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferredInstallPrompt = e;
      if (installBtn) installBtn.classList.remove('hidden');
    });

    if (installBtn) {
      installBtn.addEventListener('click', function () {
        if (!deferredInstallPrompt) return;
        deferredInstallPrompt.prompt();
        deferredInstallPrompt.userChoice.then(function (choice) {
          if (choice && choice.outcome === 'accepted') {
            showToast('App instalado na sua tela inicial!', 'ok');
          }
          deferredInstallPrompt = null;
          installBtn.classList.add('hidden');
        });
      });
    }
  }

  /* ---------- Boot ---------- */
  document.addEventListener('DOMContentLoaded', function () {
    if (pendingInitialSync === 'from-notes') syncFaturamentoFromNotes();
    else if (pendingInitialSync === 'from-fat') syncNotesFromFaturamento();
    pendingInitialSync = null;
    bindEvents();
    renderAll();
    initPwa();
  });
})();
