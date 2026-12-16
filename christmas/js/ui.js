/* 메이마을 v2 — 모달 UI */
(function (w, d) {
  'use strict';
  var MV = w.MV = w.MV || {};
  var U = MV.util;
  var current = null;

  function modal(o) {
    close();
    var ov = U.$('#overlay');
    var m = U.el('div', 'modal' + (o.wide ? ' wide' : '') + (o.modalClass ? ' ' + o.modalClass : ''));
    m.innerHTML =
      '<div class="modal-wrap">' +
      '<button class="x" aria-label="닫기">✕</button>' +
      (o.title ? '<h2>' + o.title + '</h2>' : '') +
      (o.sub ? '<p class="sub">' + o.sub + '</p>' : '') +
      '<div class="mbody' + (o.bodyClass ? ' ' + o.bodyClass : '') + '">' + (o.body || '') + '</div>' +
      '</div>';
    ov.innerHTML = '';
    ov.appendChild(m);
    ov.classList.add('on');
    ov.onclick = function (e) { if (e.target === ov && !o.noClose) close(); };
    m.querySelector('.x').onclick = function () { close(); };
    current = { el: m, ov: ov, onClose: o.onClose };
    if (o.onOpen) setTimeout(function () { o.onOpen(m); }, 30);
    return current;
  }

  function close() {
    var ov = U.$('#overlay');
    if (!ov || !current) { if (ov) ov.classList.remove('on'); return; }
    var c = current; current = null;
    ov.classList.remove('on');
    ov.innerHTML = '';
    if (c.onClose) { try { c.onClose(); } catch (e) {} }
  }

  function isOpen() { return !!current; }

  /* 눈송이 HUD — 비입주자(pendingCoins)도 그대로 보여준다 */
  function syncCoins() {
    var n = 0;
    try { n = MV.store.coins(); } catch (e) { n = 0; }
    ['#coinN', '#sosimiCoinN'].forEach(function (s) {
      var el = U.$(s);
      if (el) el.textContent = n;
    });
  }

  d.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });

  MV.ui = { modal: modal, close: close, isOpen: isOpen, syncCoins: syncCoins };
})(window, document);
