/* ============================================================
   메이마을 v15 — 🔑 이미 집이 있어요 (스레드 ID로 내 집 불러오기)
   ------------------------------------------------------------
   · 쓰레드 인앱 ↔ 카톡 인앱처럼 브라우저가 바뀌면 localStorage 가 비어
     입주신청서가 다시 뜨는 문제를, 스레드 아이디로 공유 DB(village_houses)의
     내 집을 찾아 복원하는 방식으로 해결한다.
   · 인트로 · 입주신청서 상단에서 열 수 있고, 입주신청서에서 이미 지은
     아이디로 입주를 시도하면 "이미 이 아이디로 지은 집(No. OOO)이 있어요!"로 연결.
   · ?cloud=off · 오프라인이면 이 기기 저장소의 집에서 찾는다(테스트 모킹).
   ============================================================ */
(function (w, d) {
  'use strict';
  var MV = w.MV = w.MV || {};
  var U = MV.util, S = MV.store;

  function norm(v) { return String(v || '').trim().replace(/^@+/, ''); }

  function summary(found) {
    var no, nick, extra;
    if (found.row) {
      no = Number(found.row.slot_no);
      nick = found.row.nick || ('@' + (found.row.threads || ''));
      var cs = found.row.cabin_state || {};
      extra = [
        Array.isArray(cs.shelf) ? cs.shelf.filter(Boolean).length + '개 굿즈 진열' : '',
        Array.isArray(cs.pocaIds) ? cs.pocaIds.length + '장 포카' : '',
        cs.book ? '팝업북' : ''
      ].filter(Boolean).join(' · ');
    } else {
      no = Number(found.house.no);
      nick = found.house.nick;
      extra = (found.house.shelf || []).filter(Boolean).length + '개 굿즈 진열';
    }
    return { no: no, nick: nick, extra: extra || '아직 꾸민 게 없어요' };
  }

  function open(opt) {
    opt = opt || {};
    var found = null, busy = false;
    var body =
      '<div class="restore-lead">' +
        '<span class="em">🔑</span>' +
        '<p>브라우저를 바꿔서(쓰레드 인앱 ↔ 카톡 인앱) 내 집이 사라진 것처럼 보일 때,<br>' +
        '입주할 때 적은 <b>스레드 아이디</b>로 그대로 불러올 수 있어요.</p>' +
      '</div>' +
      '<div class="restore-row">' +
        '<input type="text" id="rsInput" placeholder="@쓰레드 아이디" maxlength="31" autocomplete="off" autocapitalize="off" spellcheck="false" inputmode="latin">' +
        '<button type="button" id="rsGo">찾기</button>' +
      '</div>' +
      '<p class="restore-msg" id="rsMsg">@ 빼고 적어도 돼요.</p>' +
      '<div id="rsFound"></div>';

    MV.ui.modal({
      title: '🔑 이미 집이 있어요',
      sub: '스레드 아이디로 내 집 불러오기',
      body: body,
      onOpen: function () {
        var inp = U.$('#rsInput'), go = U.$('#rsGo'), msg = U.$('#rsMsg'), box = U.$('#rsFound');
        var prefill = opt.handle || (S.me() ? S.me().threads : '');
        if (prefill && inp) inp.value = '@' + prefill;
        setTimeout(function () { if (inp) inp.focus(); }, 140);

        function setMsg(t, cls) { if (msg) { msg.className = 'restore-msg' + (cls ? ' ' + cls : ''); msg.innerHTML = t; } }

        function find() {
          if (busy) return;
          var h = norm(inp.value);
          if (!h) { setMsg('스레드 아이디를 적어 주세요', 'bad'); inp.classList.add('err'); U.sfx.error(); return; }
          if (!/^[A-Za-z0-9._]{1,30}$/.test(h)) {
            setMsg('영문·숫자·_·. 만 (30자 이하) 적어 주세요', 'bad');
            inp.classList.add('err'); U.sfx.error(); return;
          }
          inp.classList.remove('err');
          busy = true;
          go.disabled = true; go.textContent = '찾는 중…';
          setMsg('마을에서 집을 찾고 있어요…');
          found = null;
          box.innerHTML = '';
          S.findHouseByThreads(h).then(function (r) {
            busy = false; go.disabled = false; go.textContent = '찾기';
            if (!r) {
              setMsg('이 아이디로 지은 집을 찾지 못했어요.<br>입주할 때 쓴 아이디인지 확인하거나, 새로 입주해 주세요.', 'bad');
              U.sfx.error();
              return;
            }
            found = r;
            var sm = summary(r);
            U.sfx.good();
            setMsg('집을 찾았어요!', 'ok');
            box.innerHTML =
              '<div class="restore-found" id="rsFoundCard">' +
                '<div class="no">No. ' + U.pad3(sm.no) + '</div>' +
                '<div class="nk">' + U.esc(sm.nick) + ' 님의 집</div>' +
                '<div class="st">' + U.esc(sm.extra) + ' · ' + (r.local ? '이 기기에 저장된 집' : '마을 공유 저장소에서 불러옴') + '</div>' +
              '</div>' +
              '<div class="mrow" style="margin-top:10px">' +
                '<button class="cbtn gold" id="rsAdopt" style="width:100%">🏡 이 집으로 들어가기</button>' +
              '</div>';
            U.$('#rsAdopt').onclick = function () { adopt(found); };
          }, function () {
            busy = false; go.disabled = false; go.textContent = '찾기';
            setMsg('지금은 마을 저장소에 닿지 못했어요. 잠시 뒤 다시 시도해 주세요.', 'bad');
            U.sfx.error();
          });
        }

        go.onclick = find;
        inp.onkeydown = function (e) { if (e.key === 'Enter') find(); };
      }
    });
  }

  function adopt(found) {
    var me = S.adoptHouse(found);
    if (!me) { U.toast('집을 불러오지 못했어요'); return; }
    U.sfx.good();
    MV.ui.close();
    if (MV.intro && MV.intro.refresh) MV.intro.refresh();
    if (MV.village && MV.village.refresh) { try { MV.village.refresh(); } catch (e) {} }
    U.toast('🏡 No. ' + U.pad3(me.no) + ' 내 집을 불러왔어요!', 2800);
    setTimeout(function () {
      MV.app.openCabin(me.no);
    }, 420);
  }

  /* 입주신청서에서 같은 아이디로 입주 시도 — 이미 지은 집이 있으면 불러오기로 연결 */
  function checkBeforeMoveIn(handle, onProceed) {
    return S.findHouseByThreads(handle).then(function (r) {
      if (!r) { onProceed(); return false; }
      var sm = summary(r);
      U.sfx.pop();
      MV.ui.modal({
        title: '🔑 이미 이 아이디로 지은 집이 있어요',
        sub: 'No. ' + U.pad3(sm.no) + ' · ' + sm.nick,
        body:
          '<div class="restore-lead"><span class="em">🏡</span>' +
          '<p>이 아이디로는 이미 <b>No. ' + U.pad3(sm.no) + '</b> 집이 세워져 있어요.<br>' +
          '새로 짓지 않고 그 집을 그대로 불러올까요?</p></div>' +
          '<div class="restore-found"><div class="st">' + U.esc(sm.extra) + '</div></div>' +
          '<div class="mrow" style="margin-top:12px">' +
            '<button class="cbtn gold" id="rsYes" style="width:100%">🏡 그 집 불러오기</button>' +
          '</div>' +
          '<div class="mrow" style="margin-top:8px">' +
            '<button class="cbtn light" id="rsNo" style="width:100%">아니요, 다른 아이디로 입주할게요</button>' +
          '</div>',
        onOpen: function () {
          U.$('#rsYes').onclick = function () { adopt(r); };
          U.$('#rsNo').onclick = function () { MV.ui.close(); U.toast('스레드 아이디를 바꿔 주세요', 2200); };
        }
      });
      return true;
    }, function () { onProceed(); return false; });
  }

  MV.restore = { open: open, adopt: adopt, checkBeforeMoveIn: checkBeforeMoveIn };
})(window, document);
