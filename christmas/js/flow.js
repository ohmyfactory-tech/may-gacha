/* 메이마을 v2 — 모든 모달 플로우 (입주·장식·카드·금고·시계·팝업북 등) */
(function (w, d) {
  'use strict';
  var MV = w.MV = w.MV || {};
  var U = MV.util, S = MV.store;

  function swatches(box, list, selected, onPick) {
    box.innerHTML = '';
    list.forEach(function (c) {
      var b = U.el('button', 'sw' + (c.id === selected ? ' sel' : ''));
      b.type = 'button';
      b.style.background = c.c;
      b.title = c.n;
      b.onclick = function () {
        Array.prototype.forEach.call(box.children, function (x) { x.classList.remove('sel'); });
        b.classList.add('sel');
        U.sfx.tap();
        onPick(c.id);
      };
      box.appendChild(b);
    });
  }

  /* ============ 입주 신청서 ============ */
  function openApply() {
    if (S.me()) { U.toast('이미 입주했어요! ' + U.fmtNo(S.me().no)); return; }
    if (S.count() >= MV.data.CONFIG.MAX_HOUSES) { U.toast('앗, 529채가 모두 찼어요 😢'); return; }
    var roof = 'mint', door = 'wood';
    var body =
      '<div class="quiz" id="quizBox">' +
      '<div class="q">🎬 박지훈 작품 3개를 적어주세요 <span class="req">*</span></div>' +
      '<div class="field" style="margin-bottom:8px"><input type="text" id="q1" placeholder="예) 약한영웅" autocomplete="off" style="font-size:14px;padding:10px 12px"></div>' +
      '<div class="field" style="margin-bottom:8px"><input type="text" id="q2" placeholder="예) 연애혁명" autocomplete="off" style="font-size:14px;padding:10px 12px"></div>' +
      '<div class="field" style="margin-bottom:2px"><input type="text" id="q3" placeholder="예) 멀푸봄" autocomplete="off" style="font-size:14px;padding:10px 12px"></div>' +
      '<div class="help" id="quizHelp">공백·대소문자 상관없어요. 줄임말도 OK (멀푸봄, 꽃파당, 조선혼담공작소 …)</div>' +
      '</div>' +
      '<div class="field"><label>닉네임 <span class="req">*</span></label>' +
      '<input type="text" id="nick" placeholder="나의 닉네임" maxlength="12" autocomplete="off">' +
      '<div class="help">마을에 이 이름으로 집이 세워져요. (2~12자)</div></div>' +
      '<div class="field"><label>스레드 아이디 <span style="color:#a08d7c;font-weight:700;font-size:11px">(선택)</span></label>' +
      '<input type="text" id="threads" placeholder="스레드 아이디 (선택)" autocomplete="off" maxlength="30">' +
      '<div class="help">장식 카드에서 ‘스레드 가기’ 버튼이 생겨요.</div></div>' +
      '<div class="field"><span class="swlabel">지붕 색</span><div class="swatches" id="roofSw"></div></div>' +
      '<div class="field"><span class="swlabel">문 색</span><div class="swatches" id="doorSw"></div></div>' +
      '<button class="cbtn gold" id="applyGo" style="width:100%">🏡 입주하기 · 선착순 529채</button>' +
      '<p class="note">빈 번호 중 가장 앞 번호의 집이 배정돼요.<br>입주 후에는 방문객이 내 오두막에 놀러올 수 있어요.</p>';

    MV.ui.modal({ title: '📜 입주신청서', sub: '메이마을 주민이 되려면 박지훈 작품 3개를 맞혀주세요!', body: body, wide: true, onOpen: function () {
      swatches(U.$('#roofSw'), MV.data.ROOFS, roof, function (id) { roof = id; });
      swatches(U.$('#doorSw'), MV.data.DOORS, door, function (id) { door = id; });
      U.$('#applyGo').onclick = submit;
    } });

    function fail(msg) {
      U.sfx.error();
      var box = U.$('#quizBox');
      box.classList.add('field', 'err');
      box.style.borderColor = '#e08a8a';
      setTimeout(function () { box.style.borderColor = ''; }, 700);
      U.$('#quizHelp').innerHTML = '<span style="color:#c9555a;font-weight:800">' + msg + '</span>';
    }

    function submit() {
      var qs = [U.$('#q1').value, U.$('#q2').value, U.$('#q3').value].map(function (v) { return v.trim(); });
      if (qs.some(function (v) { return !v; })) return fail('작품 3개를 모두 적어주세요.');
      var normed = qs.map(U.norm);
      if (normed[0] === normed[1] || normed[1] === normed[2] || normed[0] === normed[2])
        return fail('서로 다른 작품 3개를 적어주세요.');
      var bad = qs.filter(function (v) { return !U.titleMatches(v); });
      if (bad.length) return fail('‘' + U.esc(bad[0]) + '’ 은(는) 박지훈 작품이 아니에요. 예: 약한영웅 / 연애혁명 / 환상연가');
      var nick = U.$('#nick').value.trim();
      if (nick.length < 2) { U.$('#nick').closest('.field').classList.add('err'); return U.toast('닉네임을 2자 이상 적어주세요'); }
      var threads = U.$('#threads').value.trim().replace(/^@+/, '');
      var house = S.moveIn({ nickname: nick, threads: threads, roof: roof, door: door });
      if (!house) { U.toast('앗, 빈 집이 없어요 😢'); return; }
      U.sfx.good();
      MV.ui.close();
      MV.intro.refresh();
      MV.village.refresh();
      setTimeout(function () { welcome(house); }, 200);
    }
  }

  function welcome(house) {
    MV.village.refresh();
    MV.ui.modal({
      title: '🎉 입주 완료!',
      sub: '메이마을의 새 주민이 되신 걸 환영해요.',
      body:
        '<div style="text-align:center;padding:8px 0 2px">' +
        '<div style="font-size:54px;line-height:1">🏡</div>' +
        '<div style="font-size:26px;font-weight:900;color:#2f5b46;letter-spacing:-.5px;margin:6px 0 2px">' + U.fmtNo(house.no) + '</div>' +
        '<div style="font-size:14px;font-weight:800;color:#7a6552">' + U.esc(house.nick) + ' 님의 집</div>' +
        '</div>' +
        '<div class="divider"></div>' +
        '<p class="sub" style="margin:0 0 4px">이제 할 수 있는 것들 🎄</p>' +
        '<ul style="font-size:12.5px;line-height:1.85;color:#5a4636;padding-left:18px;margin:0 0 10px">' +
        '<li>큰 트리에 <b>내 사진 장식</b> 달기 (1회)</li>' +
        '<li>오두막 <b>서랍장 → 금고</b> 열기 (비밀번호의 힌트는 서랍 속에)</li>' +
        '<li><b>5시 29분</b>에 창밖을 보면…?</li>' +
        '<li>‘📸 추억 카드’로 사진첩 저장 & 스레드 공유</li></ul>' +
        '<button class="cbtn gold" id="goHome" style="width:100%">🏡 내 집 보러 가기</button>',
      onOpen: function () {
        U.$('#goHome').onclick = function () {
          MV.ui.close();
          MV.app.goVillage(true);
          MV.village.focusHouse(house.no, false);
        };
      }
    });
    U.hearts(w.innerWidth / 2, w.innerHeight / 2, 12);
  }

  /* ============ 장식 달기 ============ */
  var EMOJIS = ['🧸', '🍭', '🌟', '🎀', '🍪', '☃️', '🕯️', '💌'];

  function openOrnamentForm() {
    var me = S.me();
    if (!me) { openApply(); return; }
    if (S.myOrnament()) { openCard(S.myOrnament().id); return; }
    var picked = null, emoji = null, busy = false;

    var body =
      '<div class="field"><label>사진 1장 <span class="req">*</span></label>' +
      '<input type="file" id="ornFile" accept="image/*" style="display:none">' +
      '<button class="cbtn" id="pickPhoto" style="width:100%">📷 사진 고르기</button>' +
      '<div id="ornPreview" style="margin-top:10px"></div></div>' +
      '<div class="field"><label>한 마디</label>' +
      '<textarea id="ornMsg" maxlength="80" placeholder="트리에 남기고 싶은 말 (80자)"></textarea></div>' +
      '<div class="divider"></div>' +
      '<span class="swlabel">사진 없이 이모지 장식으로 달기</span>' +
      '<div class="swatches" id="emojiSw" style="margin-top:4px"></div>' +
      '<button class="cbtn gold" id="ornGo" style="width:100%;margin-top:14px" disabled>🌟 트리에 달기 (1회)</button>' +
      '<p class="note">사진은 256×256으로 자동 압축(약 30KB)돼요. 한 사람당 1개만 달 수 있어요.</p>';

    MV.ui.modal({ title: '🌟 큰 트리에 장식 달기', sub: '마을 한가운데 트리에 내 사진을 걸어보세요.', body: body, onOpen: init });

    function init() {
      var fileInput = U.$('#ornFile'), prev = U.$('#ornPreview'), go = U.$('#ornGo');
      U.$('#pickPhoto').onclick = function () { fileInput.click(); };
      fileInput.onchange = function () {
        var f = fileInput.files && fileInput.files[0];
        if (!f) return;
        U.toast('사진을 다듬는 중…', 1200);
        U.compressImage(f, { w: 256, h: 256, q: 0.72 }).then(function (r) {
          if (U.dataURLSize(r.dataURL) > 45000) {
            return U.compressImage(f, { w: 256, h: 256, q: 0.55 });
          }
          return r;
        }).then(function (r) {
          picked = r.dataURL; emoji = null;
          prev.innerHTML = '<img src="' + picked + '" style="width:100%;border-radius:16px;display:block;box-shadow:0 6px 16px rgba(0,0,0,.2)">' +
            '<div class="help" style="text-align:center">약 ' + Math.round(U.dataURLSize(picked) / 1024) + 'KB</div>';
          go.disabled = false;
          U.sfx.pop();
        }).catch(function (err) { U.toast(err.message || '사진을 불러오지 못했어요'); });
      };

      // 이모지 스와치
      var box = U.$('#emojiSw');
      EMOJIS.forEach(function (e) {
        var b = U.el('button', 'sw', '<span style="font-size:20px">' + e + '</span>');
        b.type = 'button';
        b.style.background = '#fff';
        b.onclick = function () {
          Array.prototype.forEach.call(box.children, function (x) { x.classList.remove('sel'); });
          b.classList.add('sel');
          emoji = e; picked = null;
          prev.innerHTML = '';
          go.disabled = false;
          U.sfx.tap();
        };
        box.appendChild(b);
      });

      go.onclick = function () {
        if (busy) return;
        if (!picked && !emoji) { U.toast('사진을 고르거나 이모지를 선택해 주세요'); return; }
        busy = true;
        var o = S.addOrnament({ img: picked, emoji: emoji, msg: U.$('#ornMsg').value.trim() });
        busy = false;
        if (!o) { U.toast('이미 장식을 달았어요 (1회)'); return; }
        U.sfx.good();
        MV.ui.close();
        MV.village.refresh();
        var r = w.innerWidth / 2;
        U.hearts(r, w.innerHeight / 2, 8);
        setTimeout(function () { openCard(o.id); }, 300);
      };
    }
  }

  /* ============ 장식 카드 ============ */
  function openCard(id) {
    var o = S.ornament(id); if (!o) return;
    var liked = S.liked(o.id);
    var h = S.house(o.no);
    var threads = h && h.threads ? h.threads.replace(/[^a-zA-Z0-9._]/g, '') : '';
    var isMine = S.me() && S.me().no === o.no;

    var photo = o.img
      ? '<img src="' + o.img + '" alt="">'
      : '<div style="width:100%;height:100%;display:grid;place-items:center;font-size:96px;background:radial-gradient(circle at 40% 30%,#fff4d4,#f2dca8)">' + U.esc(o.emoji || '🎄') + '</div>';

    var body =
      '<div class="card-photo">' + photo +
      '<div class="nm">' + U.fmtNo(o.no) + ' · ' + U.esc(o.nick) + (isMine ? ' (나)' : '') + '</div></div>' +
      (o.msg ? '<p class="card-msg">' + U.esc(o.msg) + '</p>' : '<p class="card-msg" style="color:#a08d7c">메시지 없이 사진만 달았어요.</p>') +
      '<p class="card-meta">' + U.fmtDate(o.createdAt) + ' · 💖 <span id="likeN">' + (o.likes || 0) + '</span></p>' +
      '<div class="mrow">' +
      '<button class="cbtn' + (liked ? ' blush' : ' light') + '" id="btnLike">' + (liked ? '💖 좋아요 취소' : '💖 좋아요') + '</button>' +
      '<button class="cbtn" id="btnVisit">🏡 집 놀러가기</button>' +
      '</div>' +
      (threads ? '<div class="mrow"><a class="cbtn blush" target="_blank" rel="noopener" href="https://www.threads.net/@' + threads + '" style="display:flex;align-items:center;justify-content:center;text-decoration:none">🧵 @' + U.esc(threads) + ' 스레드 가기</a></div>' : '') +
      '<div class="mrow"><button class="cbtn gold" id="btnKeep">📸 추억 카드 저장 / 공유</button></div>';

    MV.ui.modal({ title: '🎄 트리 장식', sub: '트리에 걸린 메이들의 한 마디', body: body, onOpen: function () {
      U.$('#btnLike').onclick = function (e) {
        var n = S.like(o.id);
        var l = S.liked(o.id);
        U.$('#likeN').textContent = n;
        this.innerHTML = l ? '💖 좋아요 취소' : '💖 좋아요';
        this.className = 'cbtn' + (l ? ' blush' : ' light');
        U.sfx.pop();
        if (l) U.hearts(e.clientX || w.innerWidth / 2, e.clientY || w.innerHeight / 2, 5);
      };
      U.$('#btnVisit').onclick = function () {
        MV.ui.close();
        MV.app.openCabin(o.no);
      };
      U.$('#btnKeep').onclick = function () {
        MV.share.openCard({ no: o.no, nick: o.nick, msg: o.msg, img: o.img, emoji: o.emoji });
      };
    } });
  }

  /* ============ 집 카드 ============ */
  function openHouse(no) {
    var h = S.house(no);
    if (!h) {
      MV.ui.modal({
        title: U.fmtNo(no) + ' · 빈 터',
        sub: '아직 주인이 없는 눈밭이에요.',
        body: '<div style="text-align:center;font-size:50px;padding:6px 0 12px">⛄</div>' +
          (S.me() ? '<p class="note">다른 번호의 집을 찾아보거나, 트리 장식을 구경해 보세요.</p>'
            : '<button class="cbtn gold" id="emptyApply" style="width:100%">📜 입주신청서 쓰기</button>'),
        onOpen: function () {
          var b = U.$('#emptyApply'); if (b) b.onclick = function () { MV.ui.close(); openApply(); };
        }
      });
      return;
    }
    var roof = (MV.data.ROOFS.filter(function (x) { return x.id === h.roof; })[0] || MV.data.ROOFS[0]);
    var door = (MV.data.DOORS.filter(function (x) { return x.id === h.door; })[0] || MV.data.DOORS[0]);
    var isMine = S.me() && S.me().no === no;
    var orn = S.ornaments().filter(function (o) { return o.no === no; })[0];
    var threads = h.threads ? h.threads.replace(/[^a-zA-Z0-9._]/g, '') : '';
    var body =
      '<div style="display:flex;gap:14px;align-items:center;background:#fff;border-radius:18px;padding:12px;box-shadow:0 4px 14px rgba(0,0,0,.08)">' +
      '<div style="width:76px;height:84px;flex:0 0 76px">' + MV.village.houseSVG(roof.c, door.c, isMine) + '</div>' +
      '<div style="flex:1;min-width:0">' +
      '<div style="font-size:20px;font-weight:900;color:#2f5b46;letter-spacing:-.4px">' + U.fmtNo(no) + '</div>' +
      '<div style="font-size:14px;font-weight:800;color:#5a4636">' + U.esc(h.nick) + (isMine ? ' · 나' : '') + '</div>' +
      '<div style="font-size:11px;color:#a08d7c;margin-top:3px">지붕 ' + roof.n + ' · 문 ' + door.n + '</div>' +
      '</div></div>' +
      '<div class="mrow"><button class="cbtn gold" id="goCabin" style="width:100%">🏡 이 집에 놀러가기</button></div>' +
      (orn ? '<div class="mrow"><button class="cbtn light" id="goOrn" style="width:100%">🎄 트리 장식 보기</button></div>' : '') +
      (threads ? '<div class="mrow"><a class="cbtn blush" target="_blank" rel="noopener" href="https://www.threads.net/@' + threads + '" style="display:flex;align-items:center;justify-content:center;text-decoration:none">🧵 @' + U.esc(threads) + '</a></div>' : '') +
      '<p class="note">' + U.fmtDate(h.createdAt) + ' 입주</p>';
    MV.ui.modal({ title: '🏡 오두막', sub: '이 집의 주인에게 인사해 보세요.', body: body, onOpen: function () {
      U.$('#goCabin').onclick = function () { MV.ui.close(); MV.app.openCabin(no); };
      var g = U.$('#goOrn'); if (g) g.onclick = function () { openCard(orn.id); };
    } });
  }

  /* ============ 번호 찾기 ============ */
  function openFind() {
    var me = S.me();
    var body =
      '<div class="field"><label>집 번호 (1 ~ 529)</label>' +
      '<div class="jump"><input type="number" id="findNo" placeholder="예: 164" min="1" max="529" inputmode="numeric" style="flex:1;width:auto">' +
      '<button class="cbtn sm" id="findGo">찾기</button></div></div>' +
      (me ? '<div class="mrow"><button class="cbtn gold" id="findMine" style="width:100%">🏡 내 집 ' + U.fmtNo(me.no) + '으로</button></div>' : '') +
      '<p class="note">말풍선 번호를 누르면 그 집으로 이동해요. 빈 터 번호도 찾을 수 있어요.</p>';
    MV.ui.modal({ title: '🔍 번호로 집 찾기', body: body, onOpen: function () {
      var inp = U.$('#findNo');
      inp.onkeydown = function (e) { if (e.key === 'Enter') go(); };
      U.$('#findGo').onclick = go;
      if (me) U.$('#findMine').onclick = function () { MV.ui.close(); MV.village.focusHouse(me.no, true); };
      setTimeout(function () { inp.focus(); }, 120);
      function go() {
        var n = parseInt(inp.value, 10);
        if (!n || n < 1 || n > 529) { U.toast('1~529 사이 번호를 입력해 주세요'); U.sfx.error(); return; }
        U.sfx.tap();
        MV.village.jumpTo(n);
      }
    } });
  }

  /* ============ 황금 소시미 ============ */
  function openGolden() {
    var me = S.me();
    if (!me) {
      MV.ui.modal({
        title: '🐶 황금 소시미를 발견했어요!',
        sub: '입주하면 이 장식을 트리에 달 수 있어요.',
        body: '<div style="text-align:center;font-size:64px;padding:6px 0 10px">🐶✨</div>' +
          '<button class="cbtn gold" id="goldApply" style="width:100%">📜 입주신청서 쓰기</button>',
        onOpen: function () { U.$('#goldApply').onclick = function () { MV.ui.close(); openApply(); }; }
      });
      return;
    }
    if (S.hasFlag('golden')) {
      MV.ui.modal({
        title: '🐶 황금 소시미',
        sub: '이미 트리에 달았어요!',
        body: '<div style="text-align:center;font-size:64px;padding:6px 0 10px">🐶✨</div>' +
          '<p class="note">내 트리 장식을 보러 가 볼까요?</p>' +
          '<button class="cbtn" id="goldGo" style="width:100%">🎄 내 장식 보기</button>',
        onOpen: function () {
          U.$('#goldGo').onclick = function () {
            MV.ui.close();
            var o = S.myOrnament(); if (o) openCard(o.id);
          };
        }
      });
      return;
    }
    S.flag('golden', true);
    var o = S.addOrnament({ gold: true, emoji: '🐶', msg: '17:29, 소시미 썰매를 잡았다! 황금 소시미 ✨' });
    U.sfx.good();
    MV.village.refresh();
    U.hearts(w.innerWidth / 2, w.innerHeight / 2, 14);
    MV.ui.modal({
      title: '🏅 황금 소시미 장식 획득!',
      sub: '17시 29분의 기적을 잡았어요.',
      body: '<div style="text-align:center;font-size:64px;padding:2px 0 10px">🐶✨</div>' +
        '<p class="sub" style="text-align:center">큰 트리에 <b>황금 소시미</b>가 반짝이며 걸렸어요.<br>이 장식은 딱 한 번만 받을 수 있어요.</p>' +
        '<div class="mrow"><button class="cbtn gold" id="goldSee" style="width:100%">🎄 내 장식 보기</button></div>',
      onOpen: function () {
        U.$('#goldSee').onclick = function () { MV.ui.close(); if (o) openCard(o.id); };
      }
    });
  }

  /* ============ 눈사람 ============ */
  function openSnowman() {
    if (!S.me || !S.me()) { openApply(); return; }
    if (S.hasFlag('snowman')) { U.toast('이미 눈사람을 만들었어요 ⛄'); return; }
    var stage = 0;
    var body =
      '<div style="text-align:center;font-size:60px;padding:4px 0 6px" id="snowBall">⚪</div>' +
      '<p class="sub" style="text-align:center;margin:0 0 8px" id="snowTip">눈덩이를 굴려 눈사람을 만들어 보세요.</p>' +
      '<button class="cbtn" id="rollBtn" style="width:100%">⛄ 눈 굴리기 (0/3)</button>' +
      '<p class="note">3번 굴리면 산타 지훈 눈사람의 얼굴이 생겨요. (1회)</p>';
    MV.ui.modal({ title: '⛄ 마을 눈사람', body: body, onOpen: function () {
      var btn = U.$('#rollBtn');
      btn.onclick = function () {
        stage++;
        U.sfx.pop();
        var em = ['⚪', '⛄', '⛄', '😉'][stage];
        U.$('#snowBall').textContent = em;
        btn.textContent = stage < 3 ? '⛄ 눈 굴리기 (' + stage + '/3)' : '완성!';
        if (stage >= 3) {
          btn.disabled = true;
          S.flag('snowman', true);
          MV.village.refresh();
          U.sfx.good();
          U.$('#snowTip').innerHTML = '산타 지훈 눈사람이 윙크하고 있어요 😉<br>마을 지도 남쪽에 세워졌어요!';
          setTimeout(function () { MV.ui.close(); U.toast('⛄ 눈사람이 마을에 세워졌어요!'); }, 900);
        }
      };
    } });
  }

  /* ============ 금고 ============ */
  function openSafe() {
    if (!S.me()) { U.toast('내 오두막에서만 열 수 있어요'); return; }
    if (!MV.cabin.isMine()) { U.toast('남의 오두막 금고는 열 수 없어요 🙈'); return; }
    var code = '';
    var body =
      '<div class="safe-display" id="safeDisp">____</div>' +
      '<div class="pad" id="pad">' +
      [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) { return '<button class="key" data-k="' + n + '">' + n + '</button>'; }).join('') +
      '<button class="key del" data-k="del">⌫</button>' +
      '<button class="key" data-k="0">0</button>' +
      '<button class="key ok" data-k="ok">✓</button>' +
      '</div>' +
      '<p class="note">4자리 비밀번호 · 힌트는 서랍장 안에 있어요 🗄️</p>';
    MV.ui.modal({ title: '🔐 비밀 금고', sub: '서랍장에서 찾은 숫자 4개를 입력해 보세요.', body: body, onOpen: function () {
      var disp = U.$('#safeDisp');
      function paint() {
        disp.textContent = (code + '____').slice(0, 4);
      }
      U.$('#pad').onclick = function (e) {
        var b = e.target.closest('.key'); if (!b) return;
        var k = b.dataset.k;
        if (k === 'del') { code = code.slice(0, -1); U.sfx.tap(); paint(); return; }
        if (k === 'ok') return check();
        if (code.length >= 4) return;
        code += k; U.sfx.tap(); paint();
        if (code.length === 4) setTimeout(check, 220);
      };
      function check() {
        if (code === '0529') {
          U.sfx.good();
          S.flag('safe', true);
          MV.ui.close();
          setTimeout(secretLetter, 260);
        } else {
          U.sfx.error();
          disp.classList.add('shake');
          setTimeout(function () { disp.classList.remove('shake'); }, 400);
          code = ''; paint();
          U.toast('딸깍… 번호가 맞지 않아요');
        }
      }
    } });
  }

  function secretLetter() {
    MV.ui.modal({
      title: '💌 금고 속 편지',
      sub: '메이마을 금고 No.0529',
      body:
        '<div style="background:#fffaf0;border-radius:18px;padding:20px 18px;border:2px solid #f0dfc2;line-height:1.85;font-size:13.5px;color:#4a3a2e">' +
        '<p style="margin:0 0 10px">메이야,</p>' +
        '<p style="margin:0 0 10px">이 마을에 네가 남긴 것들은<br>사진 한 장, 짧은 한 마디, 그리고 오늘의 웃음이야.</p>' +
        '<p style="margin:0 0 10px">올해도 수고 많았어.<br>누군가를 좋아하는 마음을 이렇게 예쁘게 꾸며두는 사람이 있다는 걸, 난 알고 있어.</p>' +
        '<p style="margin:0;text-align:right">— 산타 지훈 🎅</p>' +
        '</div>' +
        '<p class="note">금고는 한 번만 열 수 있어요. 편지는 마음속에 보관해 주세요.</p>' +
        '<div class="mrow"><button class="cbtn gold" id="letterShare" style="width:100%">🧵 스레드에 올리기</button></div>',
      onOpen: function () {
        U.$('#letterShare').onclick = function () {
          var t = '🎄 메이마을 크리스마스 대작전\n금고 0529를 열었더니 산타 지훈의 편지가 있었다 💌\n12월에만 열리는 비밀 마을 (선착순 529채)';
          w.open('https://www.threads.net/intent/post?text=' + encodeURIComponent(t), '_blank');
        };
      }
    });
  }

  /* ============ 시계 ============ */
  function openClock() {
    var cs = MV.cabin.clockState();
    var h = cs.h, m = cs.m;
    var body =
      '<p class="sub" style="text-align:center;margin:0 0 4px">벽시계를 직접 맞출 수 있어요.<br>혹시… 5시 29분이 뭔가 특별하지 않을까요?</p>' +
      '<div class="clock-set">' +
      '<div class="clk-col"><button data-c="h+" >▲</button><b id="clkH">' + ('0' + (h % 12 || 12)).slice(-2) + '</b><button data-c="h-">▼</button></div>' +
      '<b style="font-size:30px;color:#2f5b46">:</b>' +
      '<div class="clk-col"><button data-c="m+">▲</button><b id="clkM">' + ('0' + m).slice(-2) + '</b><button data-c="m-">▼</button></div>' +
      '</div>' +
      '<div class="mrow"><button class="cbtn gold" id="clockGo" style="width:100%">🕰 이 시간으로 맞추기</button></div>' +
      '<p class="note">맞춘 시간은 오두막에 저장돼요.</p>';
    MV.ui.modal({ title: '🕰️ 벽시계', body: body, onOpen: function () {
      function paint() {
        U.$('#clkH').textContent = ('0' + (h % 12 || 12)).slice(-2);
        U.$('#clkM').textContent = ('0' + m).slice(-2);
      }
      U.$$('[data-c]').forEach(function (b) {
        b.onclick = function () {
          var c = b.dataset.c;
          if (c === 'h+') h = (h + 1) % 24;
          if (c === 'h-') h = (h + 23) % 24;
          if (c === 'm+') m = (m + 1) % 60;
          if (c === 'm-') m = (m + 59) % 60;
          paint(); U.sfx.tap();
          MV.cabin.setClockHands(h, m); // 미리보기
        };
      });
      U.$('#clockGo').onclick = function () {
        MV.ui.close();
        MV.cabin.setClock(h, m);
        U.toast('벽시계를 ' + ('0' + (h % 12 || 12)).slice(-2) + ':' + ('0' + m).slice(-2) + '로 맞췄어요');
      };
    } });
  }

  /* ============ 트리 꾸미기 ============ */
  var TREE_EMOJI = ['🎁', '🔔', '🍬', '🧦', '🕯️', '⭐', '🍪', '🎀'];
  function openTree() {
    var me = S.me();
    if (!me) return;
    var items = (me.flags.tree || []).slice();
    var body =
      '<p class="sub" style="margin:0 0 10px">오두막 트리에 장식을 하나씩 달아보세요. (최대 8개)</p>' +
      '<div class="swatches" id="treeSw" style="margin-bottom:12px"></div>' +
      '<div class="mrow"><button class="cbtn" id="lightBtn" style="width:100%">' + (me.flags.lights === false ? '💡 트리 불 켜기' : '🌙 트리 불 끄기') + '</button></div>' +
      '<div class="mrow"><button class="cbtn gold" id="treeDone" style="width:100%">완료</button></div>';
    MV.ui.modal({ title: '🎄 트리 꾸미기', body: body, onOpen: function () {
      var box = U.$('#treeSw');
      TREE_EMOJI.forEach(function (em) {
        var b = U.el('button', 'sw' + (items.indexOf(em) >= 0 ? ' sel' : ''), '<span style="font-size:19px">' + em + '</span>');
        b.type = 'button'; b.style.background = '#fff';
        b.onclick = function () {
          if (!S.me()) return;
          var idx = items.indexOf(em);
          if (idx >= 0) items.splice(idx, 1);
          else { if (items.length >= 8) { U.toast('장식은 8개까지 달 수 있어요'); return; } items.push(em); }
          b.classList.toggle('sel');
          me.flags.tree = items.slice();
          S.save();
          MV.cabin.renderTree();
          U.sfx.pop();
        };
        box.appendChild(b);
      });
      U.$('#lightBtn').onclick = function () {
        me.flags.lights = me.flags.lights === false;
        S.save();
        MV.cabin.renderTree();
        this.textContent = me.flags.lights === false ? '💡 트리 불 켜기' : '🌙 트리 불 끄기';
        U.sfx.sparkle();
      };
      U.$('#treeDone').onclick = function () { U.sfx.good(); MV.ui.close(); };
    } });
  }

  /* ============ 팝업북 소품 가게 ============ */
  function openBookShop() {
    var me = S.me();
    if (!me) return;
    if (me.book) { U.toast('팝업북은 한 번만 만들 수 있어요'); return; }
    var data = null;
    var body =
      '<p class="sub" style="margin:0 0 12px">사진 1장과 제목을 넣으면, 책상 위에 3D 클레이 팝업북이 생겨요.<br>책을 누르면 사진이 튀어나와요! (1회)</p>' +
      '<div class="field"><label>책 제목</label><input type="text" id="bookName" maxlength="20" placeholder="예) 메이의 겨울 기록" autocomplete="off"></div>' +
      '<div class="field"><label>사진</label>' +
      '<input type="file" id="bookFile" accept="image/*" style="display:none">' +
      '<button class="cbtn" id="bookPick" style="width:100%">📷 사진 고르기</button>' +
      '<div id="bookPrev" style="margin-top:10px"></div></div>' +
      '<button class="cbtn gold" id="bookGo" disabled style="width:100%">📖 팝업북 만들기</button>' +
      '<p class="note">사진은 약 80KB로 자동 압축돼요.</p>';
    MV.ui.modal({ title: '📖 소품 가게 · 팝업북', body: body, onOpen: function () {
      var fi = U.$('#bookFile'), go = U.$('#bookGo');
      U.$('#bookPick').onclick = function () { fi.click(); };
      fi.onchange = function () {
        var f = fi.files && fi.files[0]; if (!f) return;
        U.compressImage(f, { w: 640, h: 480, q: 0.7 }).then(function (r) {
          if (U.dataURLSize(r.dataURL) > 110000) return U.compressImage(f, { w: 640, h: 480, q: 0.55 });
          return r;
        }).then(function (r) {
          data = r.dataURL;
          U.$('#bookPrev').innerHTML = '<img src="' + data + '" style="width:100%;border-radius:14px;display:block">' +
            '<div class="help" style="text-align:center">약 ' + Math.round(U.dataURLSize(data) / 1024) + 'KB</div>';
          go.disabled = false;
          U.sfx.pop();
        }).catch(function (e) { U.toast(e.message || '사진을 불러오지 못했어요'); });
      };
      go.onclick = function () {
        var title = (U.$('#bookName').value || '').trim() || '나의 팝업북';
        if (!data) { U.toast('사진을 골라주세요'); return; }
        me.book = { title: title, img: data, createdAt: Date.now() };
        S.save();
        U.sfx.good();
        MV.ui.close();
        MV.cabin.renderBook();
        setTimeout(function () {
          MV.cabin.renderBook();
          U.$('#bookSpot').classList.add('open');
          U.toast('📖 『' + title + '』 팝업북이 책상 위에서 펼쳐졌어요!', 3000);
        }, 260);
      };
    } });
  }

  /* ============ 주크박스 ============ */
  function openJukebox() {
    var body =
      MV.data.SONGS.map(function (s, i) {
        return '<div class="song"><button class="play" data-id="' + s.id + '">▶</button>' +
          '<div class="meta"><b>' + s.t + '</b><span>' + s.sub + '</span></div>' +
          '<a class="yt" href="https://www.youtube.com/watch?v=' + s.id + '" target="_blank" rel="noopener">YouTube에서 열기 ↗</a></div>';
      }).join('') +
      '<div id="playerBox"></div>' +
      '<p class="note">공식 MV를 재생해요. 앱 안에서 소리가 안 나면 ‘YouTube에서 열기’를 눌러주세요.</p>';
    MV.ui.modal({ title: '📻 주크박스', sub: '오두막 라디오에서 흘러나오는 박지훈의 노래', body: body, onOpen: function () {
      U.$('.mbody').onclick = function (e) {
        var b = e.target.closest('.play'); if (!b) return;
        U.sfx.open();
        U.$('#playerBox').innerHTML =
          '<div class="player"><iframe src="https://www.youtube.com/embed/' + b.dataset.id +
          '?autoplay=1&playsinline=1&rel=0" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen playsinline></iframe></div>';
      };
    } });
  }

  /* ============ 도움말 ============ */
  function openHelp(mode) {
    var villageBody =
      '<ul style="font-size:13px;line-height:2;padding-left:18px;color:#5a4636;margin:0 0 8px">' +
      '<li>🧤 <b>끌어서 이동</b>, 두 손가락 <b>핀치</b> 또는 ＋/− 로 확대</li>' +
      '<li>🏠 <b>집</b>을 누르면 그 집 오두막에 놀러가요</li>' +
      '<li>🎄 트리의 <b>장식</b>을 누르면 카드가 열려요</li>' +
      '<li>🌟 <b>장식 달기</b>: 내 사진 1장 + 한 마디 (1회)</li>' +
      '<li>🕔 <b>17시 29분</b>이 되면 하늘에 소시미 썰매가 지나가요 — 잡으면 황금 장식!</li>' +
      '<li>⛄ 마을 남쪽 <b>눈더미</b>를 눌러 눈사람을 만들어 보세요</li>' +
      '</ul>';
    var cabinBody =
      '<ul style="font-size:13px;line-height:2;padding-left:18px;color:#5a4636;margin:0 0 8px">' +
      '<li>🧦 벽난로 위 <b>양말</b> → 12월 운세 편지 (1회)</li>' +
      '<li>🗄️ <b>서랍장</b> 3개를 열면 금고 번호의 힌트가 보여요</li>' +
      '<li>🔐 <b>금고</b> 4자리를 풀면 편지가 나와요</li>' +
      '<li>🕰️ <b>벽시계</b>를 5시 29분으로 맞춰보세요 (이스터에그!)</li>' +
      '<li>📖 책상을 누르면 <b>팝업북</b>을 만들 수 있어요 (1회)</li>' +
      '<li>📻 라디오 → <b>주크박스</b>, 🎄 트리 → 꾸미기</li>' +
      '</ul>';
    MV.ui.modal({
      title: '💡 메이마을 안내서',
      sub: mode === 'cabin' ? '오두막에서 할 수 있는 것들' : '마을에서 할 수 있는 것들',
      body: (mode === 'cabin' ? cabinBody : villageBody) +
        '<p class="note">화면을 옆으로 밀면 오두막 안을 둘러볼 수 있어요.</p>'
    });
  }

  MV.flow = {
    openApply: openApply, openOrnamentForm: openOrnamentForm, openCard: openCard,
    openHouse: openHouse, openFind: openFind, openGolden: openGolden, openSnowman: openSnowman,
    openSafe: openSafe, openClock: openClock, openTree: openTree, openBookShop: openBookShop,
    openJukebox: openJukebox, openHelp: openHelp, secretLetter: secretLetter, welcome: welcome
  };
})(window, document);
