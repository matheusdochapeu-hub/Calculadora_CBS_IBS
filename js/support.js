/**
 * Apoio e Contato do Desenvolvedor:
 *  - "Me pague um café" (Pix copia e cola + QR Code local sob demanda)
 *  - "Fale com o desenvolvedor" (Google Forms embutido sob demanda + fallback)
 */
(function () {
  'use strict';

  var PIX_COPIA_COLA =
    '00020126580014br.gov.bcb.pix01364c83415e-0b75-4a40-b0b6-83a0c12a71355204000053039865802BR5911MATHEUS19176009Sao Paulo610901227-20062230519daqr21591091736170363041A4B';

  var FORM_URL =
    'https://docs.google.com/forms/d/e/1FAIpQLSeExwQLLXY9nAI6n32576JQa5Oe_PEftQVVt5DUeYVUiAxKNA/viewform';

  var qrGerado = false;
  var iframeCarregado = false;
  var savedScrollY = 0;

  function lockScroll() {
    if (document.body.classList.contains('modal-open')) return;
    savedScrollY = window.scrollY || window.pageYOffset || 0;
    document.documentElement.classList.add('modal-open');
    document.body.classList.add('modal-open');
    document.body.style.top = (-savedScrollY) + 'px';
  }

  function anyModalOpen() {
    return !!document.querySelector('.modal-backdrop:not(.hidden)');
  }

  function unlockScrollIfNone() {
    if (anyModalOpen()) return;
    if (!document.body.classList.contains('modal-open')) return;
    document.documentElement.classList.remove('modal-open');
    document.body.classList.remove('modal-open');
    document.body.style.top = '';
    try { window.scrollTo(0, savedScrollY); } catch (_) {}
  }

  function openPixModal() {
    var backdrop = document.getElementById('pixModalBackdrop');
    if (!backdrop) return;
    var qrBox = document.getElementById('pixQrBox');
    if (qrBox && !qrGerado) {
      if (typeof window.QRCode === 'function') {
        try {
          new window.QRCode(qrBox, {
            text: PIX_COPIA_COLA,
            width: 210,
            height: 210,
            correctLevel: window.QRCode.CorrectLevel.M
          });
          var img = qrBox.querySelector('img');
          if (img) img.setAttribute('alt', 'QR Code Pix');
          qrGerado = true;
        } catch (_) {
          qrBox.innerHTML = '<div class="hint">Use o botão abaixo para copiar a chave Pix.</div>';
        }
      } else {
        qrBox.innerHTML = '<div class="hint">Use o botão abaixo para copiar a chave Pix.</div>';
      }
    }
    backdrop.classList.remove('hidden');
    lockScroll();
  }

  function closePixModal() {
    var backdrop = document.getElementById('pixModalBackdrop');
    if (backdrop) backdrop.classList.add('hidden');
    var msg = document.getElementById('pixCopiedMsg');
    if (msg) msg.classList.add('hidden');
    unlockScrollIfNone();
  }

  function copyPixKey() {
    var msg = document.getElementById('pixCopiedMsg');
    function onCopied() {
      if (msg) {
        msg.classList.remove('hidden');
        setTimeout(function () { msg.classList.add('hidden'); }, 4000);
      }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(PIX_COPIA_COLA).then(onCopied, fallbackCopy);
    } else {
      fallbackCopy();
    }
    function fallbackCopy() {
      try {
        var ta = document.createElement('textarea');
        ta.value = PIX_COPIA_COLA;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        onCopied();
      } catch (_) {
        window.prompt('Copie a chave Pix:', PIX_COPIA_COLA);
      }
    }
  }

  function openFeedbackModal() {
    var backdrop = document.getElementById('feedbackModalBackdrop');
    if (!backdrop) return;
    var wrap = document.getElementById('feedbackFrameWrap');
    if (wrap && !iframeCarregado) {
      var ifr = document.createElement('iframe');
      ifr.src = FORM_URL + '?embedded=true';
      ifr.title = 'Formulário: Fale com o desenvolvedor';
      ifr.loading = 'lazy';
      ifr.setAttribute('frameborder', '0');
      ifr.className = 'feedback-iframe';
      wrap.appendChild(ifr);
      iframeCarregado = true;
    }
    backdrop.classList.remove('hidden');
    lockScroll();
  }

  function closeFeedbackModal() {
    var backdrop = document.getElementById('feedbackModalBackdrop');
    if (backdrop) backdrop.classList.add('hidden');
    unlockScrollIfNone();
  }

  function bindSupport() {
    document.addEventListener('click', function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      if (t.closest('[data-open-pix]')) {
        e.preventDefault();
        openPixModal();
      } else if (t.closest('[data-close-pix]') || t.id === 'pixModalBackdrop') {
        closePixModal();
      } else if (t.closest('#btnCopyPixKey')) {
        copyPixKey();
      } else if (t.closest('[data-open-feedback]')) {
        e.preventDefault();
        openFeedbackModal();
      } else if (t.closest('[data-close-feedback]') || t.id === 'feedbackModalBackdrop') {
        closeFeedbackModal();
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      var pix = document.getElementById('pixModalBackdrop');
      var fb = document.getElementById('feedbackModalBackdrop');
      if (pix && !pix.classList.contains('hidden')) { closePixModal(); return; }
      if (fb && !fb.classList.contains('hidden')) { closeFeedbackModal(); return; }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindSupport);
  } else {
    bindSupport();
  }
})();
