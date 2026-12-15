/* 메이마을 v2 — 인트로 */
(function (w, d) {
  'use strict';
  var MV = w.MV = w.MV || {};
  var U = MV.util;

  function stars() {
    var box = U.$('#stars'); if (!box) return;
    var html = '';
    for (var i = 0; i < 60; i++) {
      html += '<i class="star" style="left:' + (Math.random() * 100).toFixed(2) + '%;top:' +
        (Math.random() * 62).toFixed(2) + '%;animation-delay:' + (Math.random() * 3).toFixed(2) + 's;' +
        'width:' + (1 + Math.random() * 2.4).toFixed(1) + 'px;height:' + (1 + Math.random() * 2.4).toFixed(1) + 'px"></i>';
    }
    box.innerHTML = html;
  }

  function refresh() {
    var me = MV.store.me();
    var apply = U.$('#btnApply'), mine = U.$('#btnMyHouse');
    if (me) {
      apply.style.display = 'none';
      mine.style.display = '';
      mine.textContent = '🏡 내 집 가기 (No. ' + U.pad3(me.no) + ')';
    } else {
      apply.style.display = '';
      mine.style.display = 'none';
    }
  }

  function bind() {
    U.$('#btnApply').onclick = function () { U.sfx.tap(); MV.flow.openApply(); };
    U.$('#btnMyHouse').onclick = function () { U.sfx.open(); MV.app.goVillage(true); };
    U.$('#btnBrowse').onclick = function () { U.sfx.open(); MV.app.goVillage(false); };
    var mute = U.$('#btnSoundI');
    if (mute) mute.onclick = function () { U.setSound(!U.getSound()); U.sfx.tap(); };
  }

  MV.intro = { init: function () { stars(); bind(); refresh(); }, refresh: refresh };
})(window, document);
