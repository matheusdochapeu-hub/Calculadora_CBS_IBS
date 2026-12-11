/**
 * Contador de acessos oculto (visível apenas para o desenvolvedor).
 *
 * Usa o serviço gratuito Abacus (https://abacus.jasoncameron.dev):
 *   - Namespace: calculadora-cbs-ibs-mrr | Key: acessos
 *   - Registra no máximo 1 acesso por navegador por dia em produção
 *     (ignora localhost / 127.0.0.1 para não poluir a métrica).
 *
 * Como abrir o painel (invisível para visitantes comuns):
 *   1. URL: ?dev ou #dev (ex.: .../?dev)
 *   2. Teclado (desktop): digitar "dev" fora de campos de texto/modais
 *   3. Celular: tocar 5 vezes seguidas no ícone/logo do app no cabeçalho
 */
(function () {
  'use strict';

  var CFG = {
    base: 'https://abacus.jasoncameron.dev',
    namespace: 'calculadora-cbs-ibs-mrr',
    key: 'acessos',
    paramDev: 'dev',
    sequenciaAtalho: 'dev',
    CONTAR_UMA_VEZ_POR_DIA: true,
    LOCAL_HIT_KEY: 'calc_cbs_ibs_ultimo_hit',
    LOCAL_VIEWS_KEY: 'calc_cbs_ibs_views_locais'
  };

  var totalMemoria = null;

  function endpoint(acao) {
    return CFG.base + '/' + acao + '/' + encodeURIComponent(CFG.namespace) + '/' + encodeURIComponent(CFG.key);
  }

  function isLocalhost() {
    try {
      var h = window.location.hostname;
      return !h || h === 'localhost' || h === '127.0.0.1' || h === '::1';
    } catch (_) {
      return true;
    }
  }

  function contarLocal() {
    try {
      var n = parseInt(localStorage.getItem(CFG.LOCAL_VIEWS_KEY) || '0', 10) || 0;
      n += 1;
      localStorage.setItem(CFG.LOCAL_VIEWS_KEY, String(n));
      return n;
    } catch (_) {
      return 1;
    }
  }

  function lerLocal() {
    try {
      return parseInt(localStorage.getItem(CFG.LOCAL_VIEWS_KEY) || '0', 10) || 0;
    } catch (_) {
      return 0;
    }
  }

  function deveContarGlobal() {
    if (isLocalhost()) return false;
    if (!CFG.CONTAR_UMA_VEZ_POR_DIA) return true;
    try {
      var hoje = new Date().toISOString().slice(0, 10);
      var marca = localStorage.getItem(CFG.LOCAL_HIT_KEY);
      if (marca === hoje) return false;
      localStorage.setItem(CFG.LOCAL_HIT_KEY, hoje);
      return true;
    } catch (_) {
      return true;
    }
  }

  function parseValor(d) {
    if (!d || typeof d.value !== 'number') return null;
    return d.value < 0 ? 0 : d.value;
  }

  function consultarAbacus(acao) {
    return fetch(endpoint(acao), { cache: 'no-store' })
      .then(function (r) {
        if (r.status === 404) return { value: 0 };
        return r.ok ? r.json() : null;
      })
      .then(parseValor)
      .catch(function () { return null; });
  }

  function registrarVisita() {
    contarLocal();
    var acao = deveContarGlobal() ? 'hit' : 'get';
    return consultarAbacus(acao);
  }

  function modoDevAtivo() {
    try {
      var p = new URLSearchParams(window.location.search);
      return p.has(CFG.paramDev) || window.location.hash === '#dev';
    } catch (_) {
      return false;
    }
  }

  function mostrarPainel(total) {
    var painel = document.getElementById('dev-contador');
    if (!painel) {
      painel = document.createElement('div');
      painel.id = 'dev-contador';
      painel.setAttribute('role', 'status');
      document.body.appendChild(painel);
    }
    var nGlobal = (total === null || total === undefined) ? '—' : total.toLocaleString('pt-BR');
    var nLocal = lerLocal().toLocaleString('pt-BR');
    painel.innerHTML =
      '<span class="dev-contador-rotulo">👁️ Acessos (Dev)</span>' +
      '<strong class="dev-contador-num" title="Total global (Abacus)">' + nGlobal + '</strong>' +
      '<span class="dev-contador-local" title="Acessos neste navegador">· local ' + nLocal + '</span>' +
      '<button type="button" class="dev-contador-btn" data-dev-refresh aria-label="Atualizar" title="Atualizar">↻</button>' +
      '<button type="button" class="dev-contador-btn" data-dev-close aria-label="Fechar" title="Fechar">✕</button>';
    painel.style.display = 'flex';

    var btnRef = painel.querySelector('[data-dev-refresh]');
    var btnClose = painel.querySelector('[data-dev-close]');
    if (btnRef) {
      btnRef.addEventListener('click', function () {
        btnRef.disabled = true;
        consultarAbacus('get').then(function (t) {
          totalMemoria = t;
          mostrarPainel(t);
        });
      });
    }
    if (btnClose) {
      btnClose.addEventListener('click', function () {
        painel.style.display = 'none';
      });
    }
  }

  function abrirPainel() {
    mostrarPainel(totalMemoria);
    consultarAbacus('get').then(function (t) {
      totalMemoria = t;
      mostrarPainel(t);
    });
  }

  function instalarAtalhos() {
    // 1. Teclado (desktop): digitar "dev"
    var buffer = '';
    document.addEventListener('keydown', function (e) {
      if (document.body.classList.contains('modal-open')) return;
      var tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable)) return;
      if (e.key && e.key.length === 1) {
        buffer = (buffer + e.key.toLowerCase()).slice(-CFG.sequenciaAtalho.length);
        if (buffer === CFG.sequenciaAtalho) {
          buffer = '';
          abrirPainel();
        }
      }
    });

    // 2. Celular / Desktop: 5 toques rápidos no logo do app
    var logo = document.querySelector('.brand-logo');
    if (logo) {
      var taps = 0;
      var tapTimer = null;
      logo.addEventListener('click', function () {
        taps += 1;
        clearTimeout(tapTimer);
        if (taps >= 5) {
          taps = 0;
          abrirPainel();
        } else {
          tapTimer = setTimeout(function () { taps = 0; }, 1600);
        }
      });
    }
  }

  function iniciar() {
    registrarVisita().then(function (t) {
      totalMemoria = t;
      if (modoDevAtivo()) abrirPainel();
    });
    instalarAtalhos();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})();
