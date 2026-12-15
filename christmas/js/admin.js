/* 메이마을 v2 — 관리자 모드 (🔑 비밀번호 SHA-256 검증) */
(function (w) {
  'use strict';
  var MV = w.MV = w.MV || {};
  var U = MV.util, S = MV.store;

  /* ────────────────────────────────────────────────
     관리자 열쇠 : 기본 비밀번호 "0529"
     바꾸는 법  : 아래 ADMIN_HASH 값을 새 비밀번호의 SHA-256으로 교체.
     (터미널: printf '새비밀번호' | shasum -a 256)
     ──────────────────────────────────────────────── */
  var ADMIN_HASH = '4bc36f803d46036a145f58d10429b2623e78c25024a176a648cd7d79fd1b4591';

  function ask(onOk) {
    var body =
      '<div class="field"><label>관리자 열쇠</label>' +
      '<input type="password" id="admKey" placeholder="비밀번호" autocomplete="off" inputmode="numeric" ' +
      'style="width:100%;border:2px solid #e8dac2;border-radius:14px;padding:12px 13px;font-size:16px;font-family:inherit"></div>' +
      '<button class="cbtn gold" id="admGo" style="width:100%">🔓 열기</button>' +
      '<p class="note">관리자만 장식·집을 지우고 신년 잠금을 미리 볼 수 있어요.</p>';
    MV.ui.modal({
      title: '🔑 관리자', body: body, onOpen: function () {
        var inp = U.$('#admKey');
        setTimeout(function () { inp.focus(); }, 100);
        function go() {
          U.sha256(inp.value).then(function (h) {
            if (h === ADMIN_HASH) {
              w.MV.adminUnlocked = true;
              U.sfx.good();
              MV.ui.close();
              setTimeout(onOk || openPanel, 150);
            } else {
              U.sfx.error();
              inp.style.borderColor = '#e08a8a';
              U.toast('열쇠가 맞지 않아요');
              inp.value = '';
            }
          });
        }
        U.$('#admGo').onclick = go;
        inp.onkeydown = function (e) { if (e.key === 'Enter') go(); };
      }
    });
  }

  function openPanel() {
    function rows() {
      var orns = S.ornaments().sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
      return orns.map(function (o) {
        var h = S.house(o.no);
        return '<div class="adminrow">' +
          '<div class="thumb">' + (o.img ? '<img src="' + o.img + '">' : U.esc(o.emoji || '🎄')) + '</div>' +
          '<div class="info">' + U.fmtNo(o.no) + ' · ' + U.esc(o.nick) +
          '<small>' + U.esc((o.msg || '메시지 없음').slice(0, 34)) + '</small></div>' +
          '<button data-del="' + o.id + '">삭제</button></div>';
      }).join('') || '<p class="note">장식이 없어요.</p>';
    }
    var body =
      '<p class="sub" style="margin:0 0 8px">관리자 모드가 켜졌어요. (이 탭에서만 유지)</p>' +
      '<div class="mrow" style="margin-top:0"><button class="cbtn light" id="lockPreview" style="width:100%">' +
      (S.state.lockPreview ? '🔒 신년 잠금 미리보기 ON' : '🔓 신년 잠금 미리보기 OFF') + '</button></div>' +
      '<div class="divider"></div>' +
      '<p class="sub" style="margin:0 0 8px"><b>트리 장식 ' + S.ornaments().length + '개</b></p>' +
      '<div id="admOrns">' + rows() + '</div>' +
      '<div class="divider"></div>' +
      '<p class="sub" style="margin:0 0 8px"><b>입주한 집 ' + S.count() + '채</b></p>' +
      '<div class="field"><label>집 번호로 삭제</label><div class="jump">' +
      '<input type="number" id="delNo" placeholder="예: 164" min="1" max="529" style="flex:1;width:auto">' +
      '<button class="cbtn sm blush" id="delHouse">집 삭제</button></div></div>' +
      '<p class="note">삭제는 되돌릴 수 없어요. 신년 잠금 미리보기는 새로고침하면 적용돼요.</p>';

    MV.ui.modal({ title: '🔑 관리자 패널', body: body, wide: true, onOpen: function () {
      U.$('#admOrns').onclick = function (e) {
        var b = e.target.closest('[data-del]'); if (!b) return;
        S.removeOrnament(b.dataset.del);
        MV.village.refresh();
        U.toast('장식을 삭제했어요');
        MV.ui.close(); setTimeout(openPanel, 120);
      };
      U.$('#lockPreview').onclick = function () {
        S.state.lockPreview = !S.state.lockPreview;
        S.save();
        this.textContent = S.state.lockPreview ? '🔒 신년 잠금 미리보기 ON' : '🔓 신년 잠금 미리보기 OFF';
        U.toast(S.state.lockPreview ? '잠금 미리보기를 켰어요 (새로고침하면 보여요)' : '잠금 미리보기를 껐어요');
      };
      U.$('#delHouse').onclick = function () {
        var n = parseInt(U.$('#delNo').value, 10);
        if (!n || !S.house(n)) { U.toast('그 번호의 집이 없어요'); return; }
        S.removeHouse(n);
        MV.village.refresh();
        MV.intro.refresh();
        U.toast(U.fmtNo(n) + ' 집을 삭제했어요');
        MV.ui.close(); setTimeout(openPanel, 120);
      };
    } });
  }

  MV.admin = { ask: ask, openPanel: openPanel };
})(window);
