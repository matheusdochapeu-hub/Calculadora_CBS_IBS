/**
 * Contador de acessos oculto com barreira de senha (SHA-256 + salt) e
 * bloqueio progressivo anti-força-bruta (visível apenas para o desenvolvedor).
 *
 * - Usa o serviço gratuito Abacus (https://abacus.jasoncameron.dev):
 *     Namespace: calculadora-cbs-ibs-mrr | Key: acessos
 * - A senha NÃO fica gravada em texto puro no código — apenas seu hash SHA-256 com salt.
 * - Bloqueio progressivo após 3 erros consecutivos (30s -> 2min -> 10min).
 * - Sessão liberada apenas na aba atual (sessionStorage) e removida ao clicar em "Sair".
 * - Parâmetro ?dev=... é limpo imediatamente da barra de endereço (history.replaceState).
 */
(function () {
  'use strict';

  var CFG = {
    base: 'https://abacus.jasoncameron.dev',
    namespace: 'calculadora-cbs-ibs-mrr',
    keyUnicos: 'acessos',
    keyTotais: 'views',
    paramDev: 'dev',
    sequenciaAtalho: 'dev',
    LOCAL_HIT_KEY: 'calc_cbs_ibs_ultimo_hit',
    DEV_SESSION_KEY: 'calc_cbs_ibs_dev_auth_v1',
    DEV_LOCK_KEY: 'calc_cbs_ibs_dev_lock_v1',
    DEV_SALT: 'calc-cbs-ibs-dev-v1::',
    DEV_HASH_SHA256: 'af5671453dea2c7776437c1c513cdba6541f7adc4df0714f41b2ee83b7c9eeca'
  };

  var statsMemoria = { unicos: null, totais: null };
  var lockTimer = null;

  /* ---------- SHA-256 (Web Crypto + fallback puro para HTTP local) ---------- */
  function sha256Fallback(str) {
    var bytes = new TextEncoder().encode(str);
    var K = [
      0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
    ];
    var H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    var bitLen = bytes.length * 8;
    var padLen = ((bytes.length + 9 + 63) >> 6) << 6;
    var padded = new Uint8Array(padLen);
    padded.set(bytes);
    padded[bytes.length] = 0x80;
    var dv = new DataView(padded.buffer);
    dv.setUint32(padLen - 4, bitLen >>> 0, false);
    dv.setUint32(padLen - 8, Math.floor(bitLen / 0x100000000), false);
    var W = new Uint32Array(64);
    for (var i = 0; i < padLen; i += 64) {
      for (var t = 0; t < 16; t++) W[t] = dv.getUint32(i + t * 4, false);
      for (var t2 = 16; t2 < 64; t2++) {
        var s0 = ((W[t2-15] >>> 7) | (W[t2-15] << 25)) ^ ((W[t2-15] >>> 18) | (W[t2-15] << 14)) ^ (W[t2-15] >>> 3);
        var s1 = ((W[t2-2] >>> 17) | (W[t2-2] << 15)) ^ ((W[t2-2] >>> 19) | (W[t2-2] << 13)) ^ (W[t2-2] >>> 10);
        W[t2] = (W[t2-16] + s0 + W[t2-7] + s1) >>> 0;
      }
      var a=H[0], b=H[1], c=H[2], d=H[3], e=H[4], f=H[5], g=H[6], h=H[7];
      for (var j = 0; j < 64; j++) {
        var S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        var ch = (e & f) ^ ((~e) & g);
        var tmp1 = (h + S1 + ch + K[j] + W[j]) >>> 0;
        var S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        var maj = (a & b) ^ (a & c) ^ (b & c);
        var tmp2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + tmp1) >>> 0;
        d = c; c = b; b = a; a = (tmp1 + tmp2) >>> 0;
      }
      H[0]=(H[0]+a)>>>0; H[1]=(H[1]+b)>>>0; H[2]=(H[2]+c)>>>0; H[3]=(H[3]+d)>>>0;
      H[4]=(H[4]+e)>>>0; H[5]=(H[5]+f)>>>0; H[6]=(H[6]+g)>>>0; H[7]=(H[7]+h)>>>0;
    }
    return H.map(function (v) { return ('00000000' + v.toString(16)).slice(-8); }).join('');
  }

  function sha256Hex(str) {
    if (window.crypto && window.crypto.subtle && typeof TextEncoder === 'function') {
      return window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(str)).then(function (buf) {
        return Array.from(new Uint8Array(buf)).map(function (b) {
          return ('00' + b.toString(16)).slice(-2);
        }).join('');
      }).catch(function () { return sha256Fallback(str); });
    }
    return Promise.resolve(sha256Fallback(str));
  }

  function timingSafeEqual(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
    var diff = 0;
    for (var i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
  }

  function verificarSenha(rawPass) {
    var clean = String(rawPass || '').trim();
    if (!clean) return Promise.resolve(false);
    return sha256Hex(CFG.DEV_SALT + clean).then(function (hex) {
      return timingSafeEqual(hex, CFG.DEV_HASH_SHA256);
    });
  }

  /* ---------- Controle anti-força-bruta ---------- */
  function readLock() {
    try {
      var obj = JSON.parse(localStorage.getItem(CFG.DEV_LOCK_KEY) || '{}');
      return {
        fails: Math.max(0, parseInt(obj.fails, 10) || 0),
        until: Math.max(0, parseInt(obj.until, 10) || 0)
      };
    } catch (_) {
      return { fails: 0, until: 0 };
    }
  }

  function writeLock(data) {
    try { localStorage.setItem(CFG.DEV_LOCK_KEY, JSON.stringify(data)); } catch (_) {}
  }

  function registerFail() {
    var st = readLock();
    st.fails += 1;
    var waitSec = 0;
    if (st.fails === 3) waitSec = 30;
    else if (st.fails === 4) waitSec = 120;
    else if (st.fails >= 5) waitSec = 600;
    st.until = waitSec > 0 ? (Date.now() + waitSec * 1000) : 0;
    writeLock(st);
    return st;
  }

  function resetLock() {
    writeLock({ fails: 0, until: 0 });
  }

  function isSessionAuth() {
    try { return sessionStorage.getItem(CFG.DEV_SESSION_KEY) === '1'; } catch (_) { return false; }
  }

  function setSessionAuth(on) {
    try {
      if (on) sessionStorage.setItem(CFG.DEV_SESSION_KEY, '1');
      else sessionStorage.removeItem(CFG.DEV_SESSION_KEY);
    } catch (_) {}
  }

  /* ---------- Abacus (100% contagem global na nuvem) ---------- */
  function endpoint(acao, key) {
    return CFG.base + '/' + acao + '/' + encodeURIComponent(CFG.namespace) + '/' + encodeURIComponent(key);
  }

  function isLocalhost() {
    try {
      var h = window.location.hostname;
      return !h || h === 'localhost' || h === '127.0.0.1' || h === '::1';
    } catch (_) {
      return true;
    }
  }

  function deveContarUnicoHoje() {
    if (isLocalhost()) return false;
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

  function consultarAbacus(acao, key) {
    return fetch(endpoint(acao, key), { cache: 'no-store' })
      .then(function (r) {
        if (r.status === 404) return { value: 0 };
        return r.ok ? r.json() : null;
      })
      .then(parseValor)
      .catch(function () { return null; });
  }

  function registrarVisitaGlobal() {
    var local = isLocalhost();
    var acaoUnicos = deveContarUnicoHoje() ? 'hit' : 'get';
    var acaoTotais = local ? 'get' : 'hit';
    return Promise.all([
      consultarAbacus(acaoUnicos, CFG.keyUnicos),
      consultarAbacus(acaoTotais, CFG.keyTotais)
    ]).then(function (res) {
      return { unicos: res[0], totais: res[1] };
    });
  }

  function lerStatsGlobais() {
    return Promise.all([
      consultarAbacus('get', CFG.keyUnicos),
      consultarAbacus('get', CFG.keyTotais)
    ]).then(function (res) {
      return { unicos: res[0], totais: res[1] };
    });
  }

  /* ---------- Modal de Autenticação do Desenvolvedor ---------- */
  function openDevAuthModal() {
    var backdrop = document.getElementById('devAuthModalBackdrop');
    if (!backdrop) return;
    var inp = document.getElementById('inpDevPass');
    var err = document.getElementById('devAuthErr');
    if (inp) inp.value = '';
    if (err) { err.textContent = ''; err.classList.add('hidden'); }
    backdrop.classList.remove('hidden');
    document.documentElement.classList.add('modal-open');
    document.body.classList.add('modal-open');
    updateLockUi();
    if (inp && !inp.disabled) setTimeout(function () { inp.focus(); }, 60);
  }

  function closeDevAuthModal() {
    var backdrop = document.getElementById('devAuthModalBackdrop');
    if (backdrop) backdrop.classList.add('hidden');
    clearInterval(lockTimer);
    lockTimer = null;
    if (!document.querySelector('.modal-backdrop:not(.hidden)')) {
      document.documentElement.classList.remove('modal-open');
      document.body.classList.remove('modal-open');
      document.body.style.top = '';
    }
  }

  function updateLockUi() {
    clearInterval(lockTimer);
    var inp = document.getElementById('inpDevPass');
    var btn = document.getElementById('btnSubmitDevAuth');
    var err = document.getElementById('devAuthErr');
    function tick() {
      var st = readLock();
      var rem = Math.ceil((st.until - Date.now()) / 1000);
      if (rem > 0) {
        if (inp) inp.disabled = true;
        if (btn) btn.disabled = true;
        if (err) {
          err.textContent = '🔒 Muitas tentativas incorretas. Aguarde ' + rem + 's para tentar novamente.';
          err.classList.remove('hidden');
        }
      } else {
        if (inp) inp.disabled = false;
        if (btn) btn.disabled = false;
        clearInterval(lockTimer);
        lockTimer = null;
      }
    }
    tick();
    var stNow = readLock();
    if (stNow.until > Date.now()) {
      lockTimer = setInterval(tick, 1000);
    }
  }

  function handleDevAuthSubmit() {
    var st = readLock();
    if (st.until > Date.now()) {
      updateLockUi();
      return;
    }
    var inp = document.getElementById('inpDevPass');
    var err = document.getElementById('devAuthErr');
    var val = inp ? inp.value : '';
    verificarSenha(val).then(function (ok) {
      if (ok) {
        resetLock();
        setSessionAuth(true);
        closeDevAuthModal();
        abrirPainelAutenticado();
      } else {
        var after = registerFail();
        if (after.until > Date.now()) {
          updateLockUi();
        } else if (err) {
          var rest = Math.max(0, 3 - after.fails);
          err.textContent = '❌ Senha incorreta. ' + (rest > 0 ? ('Restam ' + rest + ' tentativa(s) antes do bloqueio temporário.') : '');
          err.classList.remove('hidden');
        }
        if (inp) { inp.value = ''; if (!inp.disabled) inp.focus(); }
      }
    });
  }

  /* ---------- Painel do Desenvolvedor (somente autenticado · 100% global) ---------- */
  function mostrarPainel(stats) {
    var painel = document.getElementById('dev-contador');
    if (!painel) {
      painel = document.createElement('div');
      painel.id = 'dev-contador';
      painel.setAttribute('role', 'status');
      document.body.appendChild(painel);
    }
    var st = stats || statsMemoria;
    var nUnicos = (st.unicos === null || st.unicos === undefined) ? '—' : st.unicos.toLocaleString('pt-BR');
    var nTotais = (st.totais === null || st.totais === undefined) ? '—' : st.totais.toLocaleString('pt-BR');
    var localBadge = isLocalhost() ? '<span class="dev-contador-local" title="Em localhost apenas lê os dados globais sem somar">(localhost)</span>' : '';
    painel.innerHTML =
      '<span class="dev-contador-rotulo">🌐 Global</span>' +
      '<strong class="dev-contador-num" title="Visitantes únicos/dia no mundo inteiro">' + nUnicos + '</strong>' +
      '<span class="dev-contador-local" title="Total de aberturas de página no mundo inteiro">únicos · <strong style="color:#fff;">' + nTotais + '</strong> aberturas</span>' +
      localBadge +
      '<button type="button" class="dev-contador-btn" data-dev-refresh aria-label="Atualizar" title="Atualizar contagem global">↻</button>' +
      '<button type="button" class="dev-contador-btn" data-dev-logout aria-label="Trancar e sair" title="Trancar Modo Dev">🔒</button>';
    painel.style.display = 'flex';

    var btnRef = painel.querySelector('[data-dev-refresh]');
    var btnOut = painel.querySelector('[data-dev-logout]');
    if (btnRef) {
      btnRef.addEventListener('click', function () {
        btnRef.disabled = true;
        lerStatsGlobais().then(function (res) {
          statsMemoria = res;
          mostrarPainel(res);
        });
      });
    }
    if (btnOut) {
      btnOut.addEventListener('click', function () {
        setSessionAuth(false);
        painel.style.display = 'none';
      });
    }
  }

  function abrirPainelAutenticado() {
    mostrarPainel(statsMemoria);
    lerStatsGlobais().then(function (res) {
      statsMemoria = res;
      mostrarPainel(res);
    });
  }

  function solicitarAcessoDev() {
    if (isSessionAuth()) {
      abrirPainelAutenticado();
    } else {
      openDevAuthModal();
    }
  }

  function limparParamDevDaUrl() {
    try {
      var u = new URL(window.location.href);
      var mudou = false;
      if (u.searchParams.has(CFG.paramDev)) {
        u.searchParams.delete(CFG.paramDev);
        mudou = true;
      }
      if (u.hash === '#dev') {
        u.hash = '';
        mudou = true;
      }
      if (mudou) {
        window.history.replaceState({}, document.title, u.pathname + (u.search || '') + (u.hash || ''));
      }
    } catch (_) {}
  }

  function instalarAtalhosEEventos() {
    // Eventos do modal de senha
    document.addEventListener('click', function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      if (t.closest('[data-close-dev-auth]') || t.id === 'devAuthModalBackdrop') {
        closeDevAuthModal();
      } else if (t.closest('#btnSubmitDevAuth')) {
        handleDevAuthSubmit();
      }
    });

    document.addEventListener('keydown', function (e) {
      var authModal = document.getElementById('devAuthModalBackdrop');
      if (authModal && !authModal.classList.contains('hidden')) {
        if (e.key === 'Escape') { closeDevAuthModal(); return; }
        if (e.key === 'Enter' && e.target && e.target.id === 'inpDevPass') {
          e.preventDefault();
          handleDevAuthSubmit();
        }
        return;
      }

      if (document.body.classList.contains('modal-open')) return;
      var tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable)) return;
      if (e.key && e.key.length === 1) {
        keyBuffer = (keyBuffer + e.key.toLowerCase()).slice(-CFG.sequenciaAtalho.length);
        if (keyBuffer === CFG.sequenciaAtalho) {
          keyBuffer = '';
          solicitarAcessoDev();
        }
      }
    });

    // 5 toques rápidos no logo (celular / desktop)
    var logo = document.querySelector('.brand-logo');
    if (logo) {
      var taps = 0;
      var tapTimer = null;
      logo.addEventListener('click', function () {
        taps += 1;
        clearTimeout(tapTimer);
        if (taps >= 5) {
          taps = 0;
          solicitarAcessoDev();
        } else {
          tapTimer = setTimeout(function () { taps = 0; }, 1600);
        }
      });
    }
  }

  var keyBuffer = '';

  function iniciar() {
    registrarVisitaGlobal().then(function (res) {
      statsMemoria = res;
      if (isSessionAuth()) abrirPainelAutenticado();
    });

    instalarAtalhosEEventos();

    try {
      var sp = new URLSearchParams(window.location.search);
      var temDevUrl = sp.has(CFG.paramDev) || window.location.hash === '#dev';
      var tokenUrl = sp.get(CFG.paramDev) || '';
      if (temDevUrl) {
        limparParamDevDaUrl();
        if (tokenUrl) {
          verificarSenha(tokenUrl).then(function (ok) {
            if (ok) {
              resetLock();
              setSessionAuth(true);
              abrirPainelAutenticado();
            } else {
              registerFail();
              openDevAuthModal();
            }
          });
        } else {
          solicitarAcessoDev();
        }
      }
    } catch (_) {}
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})();
