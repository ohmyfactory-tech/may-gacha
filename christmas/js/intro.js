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
    var apply = U.$('#btnApply'), mine = U.$('#btnMyHouse'), rs = U.$('#btnRestore');
    if (me) {
      apply.style.display = 'none';
      mine.style.display = '';
      mine.textContent = '🏡 내 집 가기 (No. ' + U.pad3(me.no) + ')';
      if (rs) rs.style.display = 'none';
    } else {
      apply.style.display = '';
      mine.style.display = 'none';
      if (rs) rs.style.display = '';
    }
  }

  function bind() {
    U.$('#btnApply').onclick = function () { U.sfx.tap(); MV.flow.openApply(); };
    U.$('#btnMyHouse').onclick = function () {
      U.sfx.open();
      var me = MV.store.me();
      if (me) MV.app.openCabin(me.no);      // v17 — 내 집으로 바로
      else MV.app.goVillage(true);
    };
    U.$('#btnBrowse').onclick = function () { U.sfx.open(); MV.app.goVillage(false); };
    var rs = U.$('#btnRestore');
    if (rs) rs.onclick = function () {
      U.sfx.open();
      if (MV.restore) MV.restore.open();
      else U.toast('잠시 뒤 다시 시도해 주세요');
    };
    var mute = U.$('#btnSoundI');
    if (mute) mute.onclick = function () { U.setSound(!U.getSound()); U.sfx.tap(); };
  }

  MV.intro = { init: function () { stars(); bind(); refresh(); }, refresh: refresh };
})(window, document);
