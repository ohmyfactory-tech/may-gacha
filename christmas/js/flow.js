/* 메이마을 v3 — 모든 모달 플로우 (입주·장식·카드·액자·지훈TV·시계·팝업북 등) */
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
      '<div class="help" id="quizHelp">공백·대소문자 상관없어요. 줄임말·작품 속 인물 이름도 OK (멀푸봄, 약영2, 강성재 …)</div>' +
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
      // 작품 사전(QUIZ_WORKS)으로 검증 — 서로 다른 작품(title 기준) 3개가 모여야 통과
      var works = qs.map(function (v) { return U.quizWork(v); });
      var badAt = -1;
      works.forEach(function (w, i) { if (!w && badAt < 0) badAt = i; });
      if (badAt >= 0)
        return fail('‘' + U.esc(qs[badAt]) + '’ 은(는) 박지훈 작품이 아니에요. 예: 약한영웅 / 연애혁명 / 환상연가');
      var titles = works.map(function (w) { return w.title; });
      var uniq = titles.filter(function (t, i) { return titles.indexOf(t) === i; });
      if (uniq.length < 3)
        return fail('서로 다른 작품 3개를 적어주세요.');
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
        '<li>오두막 벽 <b>액자</b>에 내 사진 걸기 · <b>포스터</b> 붙이기 · <b>TV</b>로 지훈 노래 듣기</li>' +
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

    var inside = o.img
      ? '<img src="' + o.img + '" alt="">'
      : '<span class="emo" style="font-size:66px">' + U.esc(o.emoji || '🎄') + '</span>';

    var body =
      '<div class="card-top">' +
        '<button class="cbtn" id="btnVisit">🏡 집 놀러가기</button>' +
        (threads ? '<a class="cbtn blush" target="_blank" rel="noopener" href="https://www.threads.net/@' + threads + '" style="display:flex;align-items:center;justify-content:center;text-decoration:none">🧵 @' + U.esc(threads) + '</a>' : '') +
      '</div>' +
      (o.msg ? '<p class="card-msg" style="margin:0 0 10px">' + U.esc(o.msg) + '</p>' : '') +
      '<div class="card-hero">' +
        '<div class="gb ball-xl' + (o.gold ? ' gold' : '') + '">' +
          '<span class="hanger"></span><span class="hook"></span><span class="cap"></span>' +
          '<span class="ball">' + inside + '</span><span class="glass"></span>' +
        '</div>' +
        '<div class="hero-badge">' + (o.gold ? '🏅 ' : '') + U.fmtNo(o.no) + ' · ' + U.esc(o.nick) + (isMine ? ' (나)' : '') + '</div>' +
        '<div class="hero-meta">' + U.fmtDate(o.createdAt) + ' · 💖 <span id="likeN">' + (o.likes || 0) + '</span></div>' +
      '</div>' +
      '<div class="card-like">' +
        '<button class="cbtn' + (liked ? ' blush' : ' light') + '" id="btnLike">' + (liked ? '💖 좋아요 취소' : '💖 좋아요') + '</button>' +
        '<button class="cbtn gold keep" id="btnKeep">📸 추억 카드 저장 / 공유</button>' +
      '</div>';

    MV.ui.modal({ title: '🎄 트리에 달린 유리구슬', sub: '트리에 걸린 메이들의 한 마디', body: body, onOpen: function () {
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
        MV.share.openCard(MV.share.infoFor(o.no, o.id));
      };
    } });
  }

  /* ============ 집 카드 ============ */
  function openHouse(no) {
    if (no === 'J') {
      MV.ui.modal({
        title: '★ 지훈이의 집',
        sub: '마을 광장 트리 옆, 단 한 채뿐인 특별관',
        body:
          '<div style="display:flex;justify-content:center;padding:0 0 8px">' +
          '<div style="width:172px;height:190px">' + (MV.village.jihoonSVG ? MV.village.jihoonSVG() : '') + '</div></div>' +
          '<p class="sub" style="margin:0 0 10px">지훈이 사진이 걸린 <b>벽 액자</b>, <b>방명록</b>, 오르곤과 <b>지훈 TV</b>가 있는 집이에요.<br>529채 입주민 집과는 별개인 특별관이라 누구나 놀러올 수 있어요.</p>' +
          '<button class="cbtn gold" id="goJ" style="width:100%">🏡 지훈이의 집에 놀러가기</button>',
        onOpen: function () {
          U.$('#goJ').onclick = function () { MV.ui.close(); MV.app.openCabin('J'); };
        }
      });
      return;
    }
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
      (orn ? '<div class="mrow"><button class="cbtn light" id="goOrn" style="width:100%">🎄 트리 유리구슬 보기</button></div>' : '') +
      '<div class="mrow"><button class="cbtn light" id="goCard" style="width:100%">📸 이 집 추억 카드 만들기</button></div>' +
      (threads ? '<div class="mrow"><a class="cbtn blush" target="_blank" rel="noopener" href="https://www.threads.net/@' + threads + '" style="display:flex;align-items:center;justify-content:center;text-decoration:none">🧵 @' + U.esc(threads) + '</a></div>' : '') +
      '<p class="note">' + U.fmtDate(h.createdAt) + ' 입주</p>';
    MV.ui.modal({ title: '🏡 오두막', sub: '이 집의 주인에게 인사해 보세요.', body: body, onOpen: function () {
      U.$('#goCabin').onclick = function () { MV.ui.close(); MV.app.openCabin(no); };
      var g = U.$('#goOrn'); if (g) g.onclick = function () { openCard(orn.id); };
      U.$('#goCard').onclick = function () { MV.share.openCard(MV.share.infoFor(no, orn ? orn.id : null)); };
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
    var bonus = 20;
    if (S.me()) S.addCoins(bonus);
    var o = S.addOrnament({ gold: true, emoji: '🦌', msg: '17:29, 소심이 썰매를 잡았다! 황금 소심이 ✨' });
    U.sfx.good();
    MV.village.refresh();
    U.hearts(w.innerWidth / 2, w.innerHeight / 2, 14);
    MV.ui.modal({
      title: '🏅 황금 소심이 장식 획득!',
      sub: '17시 29분의 기적을 잡았어요.',
      body: '<div style="text-align:center;font-size:64px;padding:2px 0 10px">🦌✨</div>' +
        '<p class="sub" style="text-align:center">큰 트리에 <b>황금 소심이</b>가 반짝이며 걸렸어요.<br>한정 <b>❄️ 눈송이 +' + bonus + '</b>도 함께 받았어요!</p>' +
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

  /* ============ 지훈 TV 리모컨 (방 안 TV 화면에서 바로 재생) ============ */
  function openTv() {
    var PL = MV.data.TV_PLAYLIST;
    var st = MV.cabin.tvState ? MV.cabin.tvState() : { i: -1 };
    var rows = PL.list.map(function (v, i) {
      return '<button class="tv-item' + (i === st.i ? ' on' : '') + '" data-i="' + i + '">' +
        '<span class="ti-em">' + v.em + '</span>' +
        '<span class="ti-meta"><b>' + U.esc(v.t) + '</b><span>' + U.esc(v.sub) + '</span></span>' +
        '<span class="ti-play">▶</span></button>';
    }).join('');

    var nowCard = st.i >= 0
      ? '<div class="tv-now on">📺 <b>' + U.esc(PL.list[st.i].t) + '</b> 방 안 TV에서 나오는 중</div>' +
        '<div class="mrow" style="margin:0 0 10px">' +
          '<button class="cbtn light sm" id="tvAgain" style="flex:1">▶ 다시 재생</button>' +
          '<button class="cbtn light sm" id="tvStop" style="flex:1">📴 TV 끄기</button>' +
        '</div>'
      : '<div class="tv-now">📺 방 안 TV 화면에서 채널이 바로 나와요</div>';

    var body =
      '<div class="tv-modal">' +
        '<div class="tv-remote">' +
          '<span class="rm-antenna"></span>' +
          '<div class="rm-body">' +
            '<div class="rm-brand">JIHOON TV</div>' +
            '<div class="rm-dial"><i></i></div>' +
            '<div class="rm-grill"><i></i><i></i><i></i><i></i></div>' +
          '</div>' +
        '</div>' +
        nowCard +
        '<div class="tv-list" id="tvList">' + rows + '</div>' +
        '<p class="note">채널을 고르면 창이 닫히고 방 안 TV에서 그 영상이 틀어져요.<br>TV를 끄면 오르골 음악이 다시 흘러요.</p>' +
      '</div>';

    MV.ui.modal({
      title: '📺 지훈 TV 리모컨', sub: '채널을 골라 방 안 TV로 봐요', body: body, wide: true,
      onOpen: function () {
        var list = U.$('#tvList');
        if (list) list.onclick = function (e) {
          var btn = e.target.closest('.tv-item');
          if (!btn) return;
          var i = parseInt(btn.dataset.i, 10);
          U.sfx.pop();
          MV.ui.close();
          setTimeout(function () { MV.cabin.playChannel(i); }, 160);
        };
        var stop = U.$('#tvStop');
        if (stop) stop.onclick = function () {
          U.sfx.tap();
          MV.cabin.stopTv(false);
          MV.ui.close();
        };
        var again = U.$('#tvAgain');
        if (again) again.onclick = function () {
          var idx = MV.cabin.tvState().i;
          U.sfx.tap();
          MV.ui.close();
          if (idx >= 0) setTimeout(function () { MV.cabin.playChannel(idx); }, 160);
        };
      },
      onClose: function () {}
    });
  }

  /* ============ 벽 액자 ============ */
  function openFrame() {
    var special = MV.cabin.isSpecial();
    var host = MV.cabin.host;
    var me = S.me();
    var src = MV.cabin.frameFor(host);

    if (special) {
      MV.ui.modal({
        title: '🖼️ 지훈이의 집 액자',
        sub: '이 집 주인이 걸어둔 사진',
        body: (src ? '<div class="frame-view"><img src="' + src + '" alt="지훈이 사진"></div>' : '<div class="frame-view empty"><span>🖼️</span></div>') +
          '<p class="note">지훈이의 집 액자는 언제나 지훈이 사진이 걸려 있어요.<br>내 오두막 액자에는 내 사진을 걸 수 있어요.</p>'
      });
      return;
    }
    if (!me || !MV.cabin.isMine()) {
      MV.ui.modal({
        title: '🖼️ 벽 액자',
        sub: '이웃집 액자',
        body: src
          ? '<div class="frame-view"><img src="' + src + '" alt="액자 사진"></div>' +
            '<p class="note">이 집 주인이 걸어둔 사진이에요. 내 오두막에서도 나만의 사진을 걸 수 있어요.</p>'
          : '<div class="frame-view empty"><span>🖼️</span><p>아직 사진이 걸리지 않은 빈 액자예요</p></div>' +
            '<p class="note">내 오두막 벽 액자를 누르면 좋아하는 사진을 걸 수 있어요.</p>'
      });
      return;
    }

    var picked = null;
    var body =
      '<div class="frame-view' + (src ? '' : ' empty') + '" id="frView">' +
        (src ? '<img src="' + src + '" alt="액자 사진">' : '<span>🖼️</span><p>아직 빈 액자예요</p>') +
      '</div>' +
      '<input type="file" id="frFile" accept="image/*" style="display:none">' +
      '<button class="cbtn" id="frPick" style="width:100%">📷 사진 고르기</button>' +
      '<button class="cbtn gold" id="frGo" style="width:100%;margin-top:8px" disabled>🖼️ 벽에 걸기</button>' +
      (src ? '<button class="cbtn light" id="frClear" style="width:100%;margin-top:8px">액자 비우기</button>' : '') +
      '<p class="note">사진은 4:5 로 자동 압축(WebP)돼요. 이웃이 놀러오면 걸린 사진을 볼 수 있어요.</p>';

    MV.ui.modal({
      title: '🖼️ 벽 액자', sub: '오두막 벽에 좋아하는 사진을 걸어보세요', body: body,
      onOpen: function () {
        var fi = U.$('#frFile'), go = U.$('#frGo'), view = U.$('#frView');
        U.$('#frPick').onclick = function () { fi.click(); };
        fi.onchange = function () {
          var f = fi.files && fi.files[0];
          if (!f) return;
          U.toast('사진을 다듬는 중…', 1200);
          U.compressImage(f, { w: 480, h: 600, q: 0.78, type: 'image/webp' }).then(function (r) {
            if (U.dataURLSize(r.dataURL) > 140000) {
              return U.compressImage(f, { w: 420, h: 525, q: 0.6, type: 'image/webp' });
            }
            return r;
          }).then(function (r) {
            picked = r.dataURL;
            view.className = 'frame-view';
            view.innerHTML = '<img src="' + picked + '" alt="액자 사진">';
            go.disabled = false;
            U.sfx.pop();
            U.toast('약 ' + Math.round(U.dataURLSize(picked) / 1024) + 'KB · ' + (r.mime || 'image/webp'));
          }).catch(function (err) { U.toast(err.message || '사진을 불러오지 못했어요'); });
        };
        go.onclick = function () {
          if (!picked) { U.toast('사진을 먼저 골라 주세요'); return; }
          var meNow = S.me();
          if (!meNow) return;
          meNow.frameImg = picked;
          var hh = S.state.houses[String(meNow.no)];
          if (hh) hh.frame = picked;
          S.save();
          MV.cabin.renderFrame();
          U.sfx.good();
          MV.ui.close();
          U.toast('🖼️ 액자에 사진을 걸었어요!', 2400);
        };
        var clr = U.$('#frClear');
        if (clr) clr.onclick = function () {
          var meNow = S.me();
          if (meNow) delete meNow.frameImg;
          var hh = meNow ? S.state.houses[String(meNow.no)] : null;
          if (hh) delete hh.frame;
          S.save();
          MV.cabin.renderFrame();
          MV.ui.close();
          U.sfx.pop();
          U.toast('액자를 비웠어요');
        };
      }
    });
  }

  /* ============ 벽 포스터 ============ */
  function savePosters(list) {
    var me = S.me();
    if (!me) return;
    me.posters = list.filter(Boolean);
    var hh = S.state.houses[String(me.no)];
    if (hh) hh.posters = me.posters.slice();
    S.save();
    MV.cabin.renderPosters();
  }

  function openPoster(idx) {
    var me = S.me();
    if (!me || !MV.cabin.isMine()) {
      U.toast('내 오두막에서만 포스터를 붙일 수 있어요 📰');
      return;
    }
    var list = (me.posters || []).slice();
    var src = list[idx];
    var picked = null;

    var body =
      '<div class="poster-view' + (src ? '' : ' empty') + '" id="psView">' +
        (src ? '<img src="' + src + '" alt="포스터">' : '<span>📰</span><p>아직 비어 있는 포스터 자리예요</p>') +
      '</div>' +
      '<input type="file" id="psFile" accept="image/*" style="display:none">' +
      '<button class="cbtn" id="psPick" style="width:100%">🖼️ 사진 고르기</button>' +
      '<button class="cbtn gold" id="psGo" style="width:100%;margin-top:8px" disabled>📰 벽에 붙이기</button>' +
      (src ? '<button class="cbtn light" id="psClear" style="width:100%;margin-top:8px">포스터 떼기</button>' : '') +
      '<p class="note">세로 포스터(3:4)로 자동 압축돼요. 마스킹테이프로 붙인 느낌으로 벽에 걸려요.<br>이웃이 놀러오면 내 벽 포스터도 보여요.</p>';

    MV.ui.modal({
      title: '📰 벽 포스터', sub: '좋아하는 포스터·사진으로 방 벽을 채워요', body: body,
      onOpen: function () {
        var fi = U.$('#psFile'), go = U.$('#psGo'), view = U.$('#psView');
        U.$('#psPick').onclick = function () { fi.click(); };
        fi.onchange = function () {
          var f = fi.files && fi.files[0];
          if (!f) return;
          U.toast('포스터를 다듬는 중…', 1200);
          U.compressImage(f, { w: 384, h: 512, q: 0.74, type: 'image/webp' }).then(function (r) {
            if (U.dataURLSize(r.dataURL) > 110000) {
              return U.compressImage(f, { w: 324, h: 432, q: 0.62, type: 'image/webp' });
            }
            return r;
          }).then(function (r) {
            picked = r.dataURL;
            view.className = 'poster-view';
            view.innerHTML = '<img src="' + picked + '" alt="포스터">';
            go.disabled = false;
            U.sfx.pop();
            U.toast('약 ' + Math.round(U.dataURLSize(picked) / 1024) + 'KB · ' + (r.mime || 'image/webp'));
          }).catch(function (err) { U.toast(err.message || '사진을 불러오지 못했어요'); });
        };
        go.onclick = function () {
          if (!picked) { U.toast('사진을 먼저 골라 주세요'); return; }
          list[idx] = picked;
          savePosters(list);
          U.sfx.good();
          MV.ui.close();
          U.toast('📰 벽에 포스터를 붙였어요!', 2400);
        };
        var clr = U.$('#psClear');
        if (clr) clr.onclick = function () {
          delete list[idx];
          savePosters(list);
          MV.ui.close();
          U.sfx.pop();
          U.toast('포스터를 뗐어요');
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
        setTimeout(function () {
          MV.cabin.renderBook();
          setTimeout(function () {
            MV.cabin.openBook(true);
            U.toast('📖 『' + title + '』 팝업북이 벌떡 펼쳐졌어요!', 3000);
          }, 120);
        }, 200);
      };
    } });
  }

  /* ============ 오르골 라디오 (BGM) ============ */
  function openJukebox() {
    var mine = MV.cabin.isMine();
    var me = S.me();
    var host = MV.cabin.host;
    var h = host ? S.house(host) : null;
    var cur = (h && h.bgm) || 'carol';
    var list = [{ id: 'carol', t: '메이마을 겨울밤', sub: '오르골 캐롤 메들리' }].concat(MV.data.SONGS);

    var rows = list.map(function (s) {
      var on = s.id === cur;
      var yt = s.yt ? '<a class="yt" href="https://www.youtube.com/watch?v=' + s.yt + '" target="_blank" rel="noopener" style="font-size:10.5px;color:#c9555a;font-weight:800;text-decoration:none">MV ↗</a>' : '';
      return '<div class="song' + (on ? ' on' : '') + '" data-id="' + s.id + '">' +
        '<button class="play" data-play="' + s.id + '">▶</button>' +
        '<div class="meta"><b>' + U.esc(s.t) + '</b><span>' + U.esc(s.sub) + '</span></div>' +
        yt +
        (mine ? '<button class="pick' + (on ? ' on' : '') + '" data-pick="' + s.id + '">' + (on ? '대표 BGM ✓' : '대표 BGM') + '</button>' : '') +
        '</div>';
    }).join('');

    var body =
      '<p class="sub" style="margin:0 0 10px">라디오에서 흘러나오는 <b>오르골 연주</b>. 12월의 집을 채울 곡을 골라보세요.' +
      (mine ? '<br>고른 곡은 <b>내 집의 대표 BGM</b>이 되어, 놀러온 메이에게도 들려요.' : '<br>지금은 ‘' + U.esc((h && h.nick) || '이웃') + '’ 님이 골라둔 곡이 흐르고 있어요.') + '</p>' +
      rows +
      '<div class="mrow"><button class="cbtn light" id="bgmStop" style="width:100%">🔇 잠시 멈추기</button></div>' +
      '<p class="note">오르골은 이 기기에서 실시간으로 연주돼요(오디오 파일 아님).<br>상단 🔊 버튼으로 언제든 끌 수 있어요.</p>';

    MV.ui.modal({ title: '📻 오르골 라디오', body: body, onOpen: function () {
      U.$('.mbody').onclick = function (e) {
        var stop = e.target.closest('#bgmStop');
        if (stop) { MV.music.stop(); U.toast('오르골을 멈췄어요'); return; }

        var play = e.target.closest('[data-play]');
        if (play) {
          MV.music.play(play.dataset.play);
          U.sfx.pop();
          U.toast('🎶 오르골 연주를 시작해요');
          return;
        }
        var pick = e.target.closest('[data-pick]');
        if (pick) {
          var id = pick.dataset.pick;
          var meNow = S.me();
          if (!meNow) return;
          var hh = S.state.houses[String(meNow.no)];
          if (hh) hh.bgm = id;
          meNow.bgm = id;
          S.save();
          MV.music.play(id);
          U.sfx.good();
          U.toast('🏡 내 집 대표 BGM으로 저장했어요');
          MV.ui.close();
          setTimeout(openJukebox, 160);
        }
      };
    } });
  }

  /* ============ 도움말 ============ */
  function openHelp(mode) {
    var villageBody =
      '<ul style="font-size:13px;line-height:2;padding-left:18px;color:#5a4636;margin:0 0 8px">' +
      '<li>🧤 <b>끌어서 이동</b>, 두 손가락 <b>핀치</b> 또는 ＋/− 로 확대</li>' +
      '<li>🏠 <b>집</b>을 누르면 그 집 오두막에 놀러가요</li>' +
      '<li>🪧 <b>빈 터</b>는 눈발 위의 작은 팻말로 보여요 — 아직 임자가 없어요</li>' +
      '<li>🎄 <b>마을 트리를 좌우로 드래그</b>하면 구슬이 360° 돌아가요 (구슬을 톡 누르면 카드)</li>' +
      '<li>★ <b>지훈이의 집</b> — 광장 트리 옆 단 한 채뿐인 특별관</li>' +
      '<li>🌟 <b>장식 달기</b>: 내 사진 1장 + 한 마디 (1회)</li>' +
      '<li>🕔 <b>17시 29분</b>이 되면 하늘에 소심이 썰매가 지나가요 — 잡으면 황금 장식!</li>' +
      '<li>⛄ 마을 남쪽 <b>눈더미</b>를 눌러 눈사람을 만들어 보세요</li>' +
      '</ul>';
    var cabinBody =
      '<ul style="font-size:13px;line-height:2;padding-left:18px;color:#5a4636;margin:0 0 8px">' +
      '<li>🧦 벽난로 위 <b>양말</b> → 12월 운세 편지 (1회)</li>' +
      '<li>🖼️ <b>벽 액자</b> → 내 사진 걸기 (이웃에게도 보여요)</li>' +
      '<li>📺 <b>지훈 TV</b>를 누르면 리모컨 → 고른 채널이 방 안 TV 화면에서 바로 나와요 (오르골은 잠시 멈춤)</li>' +
      '<li>📰 <b>벽 포스터</b> 빈 자리를 눌러 좋아하는 포스터를 붙여요 (이웃에게도 보여요)</li>' +
      '<li>🕰️ <b>벽시계</b>를 5시 29분으로 맞춰보세요 (이스터에그!)</li>' +
      '<li>📖 책상을 누르면 <b>입체 팝업북</b>을 만들 수 있어요 (1회) · 누르면 벌떡 펴져요</li>' +
      '<li>📻 라디오 → <b>오르골</b> 곡 고르기, 🎄 트리 → 꾸미기</li>' +
      '<li>◀ ▶ <b>바닥 화살표</b>로 오두막 안을 둘러볼 수 있어요</li>' +
      '</ul>';
    MV.ui.modal({
      title: '💡 메이마을 안내서',
      sub: mode === 'cabin' ? '오두막에서 할 수 있는 것들' : '마을에서 할 수 있는 것들',
      body: (mode === 'cabin' ? cabinBody : villageBody) +
        '<p class="note">소리는 상단 🔊 버튼으로 끌 수 있어요.</p>'
    });
  }

  /* ============ 방명록 ============ */
  function openGuestbook(no) {
    var h = S.house(no); if (!h) return;
    var me = S.me();
    var mine = !!(me && me.no === no);
    var notes = S.notes(no);
    var rows = notes.length ? notes.map(function (n) {
      return '<div class="gb-note">' +
        '<div class="gb-who">' + U.esc(n.nick || '메이') +
          (n.no ? ' <small>No. ' + U.pad3(n.no) + '</small>' : '') +
          '<span class="gb-time">' + U.fmtDate(n.at || Date.now()) + '</span></div>' +
        '<div class="gb-text">' + U.esc(n.text) + '</div></div>';
    }).join('') : '<p class="note" style="margin:6px 0 12px">아직 방명록이 비어 있어요. 첫 한마디를 남겨보세요 ✨</p>';

    var body =
      '<p class="sub" style="margin:0 0 8px">' + (mine ? '내 집에 놀러온 메이들이 남긴 한마디' : '💌 ' + U.esc(h.nick) + ' 님의 집 방명록') +
      ' · ❄️ <b>' + S.coins() + '</b></p>' +
      '<div class="gb-list">' + rows + '</div>' +
      (me
        ? '<div class="field" style="margin-top:12px"><label>' + (mine ? '나도 한마디' : '따뜻한 한마디') + '</label>' +
          '<textarea id="guestTxt" maxlength="80" placeholder="이 집 주인에게 남길 말 (80자)"></textarea>' +
          '<div class="help">' + (mine ? '내 집 방명록에는 언제든 쓸 수 있어요.' : '다른 사람 집에 오늘 처음 남기면 ❄️ 눈송이 +5') + '</div></div>' +
          '<button class="cbtn gold" id="guestGo" style="width:100%">🕊 방명록 남기기</button>'
        : '<p class="note">입주하면 방명록을 남길 수 있어요.</p>');

    MV.ui.modal({ title: '📖 방명록', body: body, onOpen: function () {
      var go = U.$('#guestGo'); if (!go) return;
      go.onclick = function () {
        var txt = (U.$('#guestTxt').value || '').trim();
        if (txt.length < 2) { U.toast('한마디를 적어주세요'); U.sfx.error(); return; }
        var r = S.addNote(no, txt);
        if (!r) { U.toast('방명록을 남기지 못했어요'); return; }
        if (r.dup) { U.toast('이 집에는 오늘 이미 한마디 남겼어요 🙂'); U.sfx.error(); return; }
        U.sfx.good();
        if (r.reward) { U.toast('방명록을 남겼어요 · ❄️ 눈송이 +' + r.reward, 2600); U.hearts(w.innerWidth / 2, w.innerHeight * 0.4, 6); }
        else U.toast('방명록을 남겼어요 🕊');
        MV.village.refresh();
        MV.ui.close();
        setTimeout(function () { openGuestbook(no); }, 160);
      };
    } });
  }

  /* ============ 마을 상점 ============ */
  function openShop() {
    var me = S.me();
    var eq = S.equipped();
    var rows = MV.data.SHOP.map(function (it) {
      var owned = S.owns(it.id);
      var on = eq.indexOf(it.id) >= 0;
      var btn = owned
        ? '<button class="pick' + (on ? ' on' : '') + '" data-eq="' + it.id + '">' + (on ? '장착중 ✓' : '장착') + '</button>'
        : '<button class="pick buy" data-buy="' + it.id + '" style="background:#ffe7bd;color:#8a5a12">❄️ ' + it.p + ' 구매</button>';
      return '<div class="song"><div class="shop-emoji">' + it.e + '</div>' +
        '<div class="meta"><b>' + U.esc(it.n) + '</b><span>' + U.esc(it.d) + '</span></div>' + btn + '</div>';
    }).join('');

    var body =
      '<p class="sub" style="margin:0 0 10px">모은 <b>❄️ 눈송이 ' + S.coins() + '</b> 개로 우리 집을 꾸며보세요.<br>방명록·아침 출석·어드벤트·지훈시 썰매로 모을 수 있어요.</p>' +
      rows +
      (me ? '' : '<div class="mrow"><button class="cbtn gold" id="shopApply" style="width:100%">📜 먼저 입주하기</button></div>') +
      '<p class="note">구매한 소품은 내 집에 바로 나타나요. 장착을 끄면 숨겨집니다.</p>';

    MV.ui.modal({ title: '🏪 마을 상점', body: body, onOpen: function () {
      var ap = U.$('#shopApply');
      if (ap) ap.onclick = function () { MV.ui.close(); openApply(); };
      U.$('.mbody').onclick = function (e) {
        var buy = e.target.closest('[data-buy]');
        if (buy) {
          var item = MV.data.SHOP.filter(function (x) { return x.id === buy.dataset.buy; })[0];
          if (!item) return;
          if (S.coins() < item.p) { U.toast('눈송이가 모자라요 (❄️ ' + S.coins() + '/' + item.p + ')'); U.sfx.error(); return; }
          if (S.buy(item)) {
            U.sfx.good(); U.sfx.sparkle();
            U.toast('🎁 ' + item.n + ' 구매 완료!');
            MV.village.refresh();
            if (MV.cabin.renderDecor) MV.cabin.renderDecor();
          }
          MV.ui.close();
          setTimeout(openShop, 150);
          return;
        }
        var eqb = e.target.closest('[data-eq]');
        if (eqb) {
          var id = eqb.dataset.eq;
          var on = S.toggleEquip(id);
          U.sfx.pop();
          U.toast(on ? '내 집에 장착했어요' : '잠시 숨겼어요');
          MV.village.refresh();
          if (MV.cabin.renderDecor) MV.cabin.renderDecor();
          MV.ui.close();
          setTimeout(openShop, 150);
        }
      };
    } });
  }

  /* ============ 어드벤트 캘린더 ============ */
  function openAdvent() {
    var me = S.me();
    var t = U.kstParts();
    var isDec = t.mo === 12;
    var today = isDec ? t.d : 0;
    var A = MV.data.ADVENT;
    var cells = '';
    for (var d = 1; d <= 31; d++) {
      var opened = S.adventHas(d);
      var locked = (today && d > today);
      var cls = 'adv-cell' + (opened ? ' opened' : '') + (d === today ? ' today' : '') + (locked ? ' locked' : '');
      cells += '<button class="' + cls + '" data-d="' + d + '" ' + (opened || locked ? 'disabled' : '') + '>' +
        '<span class="adv-d">' + d + '</span>' +
        '<span class="adv-e">' + (opened ? A.stickers[(d - 1) % A.stickers.length] : (locked ? '🔒' : '🎁')) + '</span></button>';
    }
    var body =
      '<p class="sub" style="margin:0 0 10px">12월 하루에 한 칸씩 — 오늘의 지훈 포춘과 한정 스티커, <b>❄️ 눈송이</b>가 들어 있어요.' +
      (isDec ? '<br>오늘은 <b>12월 ' + today + '일</b>' : '<br>어드벤트는 12월에 열려요') + '</p>' +
      '<div class="adv-grid">' + cells + '</div>' +
      '<p class="note">❄️ 보유 눈송이 <b>' + S.coins() + '</b> · 지난 날짜도 지금 열 수 있어요.</p>';

    MV.ui.modal({ title: '🎁 어드벤트 캘린더', body: body, wide: true, onOpen: function () {
      U.$('.mbody').onclick = function (e) {
        var b = e.target.closest('.adv-cell'); if (!b || b.disabled) return;
        var d = parseInt(b.dataset.d, 10);
        var pack = { sticker: A.stickers[(d - 1) % A.stickers.length], coins: A.coins[(d - 1) % A.coins.length], fortune: A.fortunes[(d - 1) % A.fortunes.length] };
        if (!me) { U.toast('입주하면 눈송이 보상을 받을 수 있어요'); }
        var r = S.adventOpen(d, pack);
        if (!r) return;
        U.sfx.good();
        U.hearts(w.innerWidth / 2, w.innerHeight * 0.45, 8);
        MV.ui.close();
        var f = MV.data.FORTUNES[pack.fortune];
        MV.ui.modal({
          title: '🎁 12월 ' + d + '일',
          sub: '어드벤트 한 칸을 열었어요!',
          body: '<div style="text-align:center;padding:4px 0 6px">' +
            '<div style="font-size:58px;line-height:1.1">' + pack.sticker + '</div>' +
            '<div style="font-size:13.5px;font-weight:900;color:#2f5b46;margin:8px 0 4px">' + U.esc(f.t) + '</div>' +
            '<div style="font-size:12.5px;color:#5a4636;line-height:1.7;white-space:pre-wrap">' + U.esc(f.d) + '</div>' +
            '<div style="margin-top:12px;font-size:13px;font-weight:900;color:#8a5a12">❄️ 눈송이 +' + pack.coins + '</div>' +
            '</div>' +
            '<div class="mrow"><button class="cbtn gold" id="advOk" style="width:100%">확인</button></div>',
          onOpen: function () { U.$('#advOk').onclick = function () { MV.ui.close(); }; }
        });
      };
    } });
  }

  MV.flow = {
    openApply: openApply, openOrnamentForm: openOrnamentForm, openCard: openCard,
    openHouse: openHouse, openFind: openFind, openGolden: openGolden, openSnowman: openSnowman,
    openClock: openClock, openTree: openTree, openBookShop: openBookShop,
    openTv: openTv, openFrame: openFrame, openPoster: openPoster,
    openJukebox: openJukebox, openHelp: openHelp, welcome: welcome,
    openGuestbook: openGuestbook, openShop: openShop, openAdvent: openAdvent
  };
})(window, document);
