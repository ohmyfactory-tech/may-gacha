/* 메이마을 v4 — 모든 모달 플로우 (입주·장식·카드·포스터·지훈TV·시계·팝업북 등) */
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
    var busy = false;
    if (S.me()) { U.toast('이미 입주했어요! ' + U.fmtNo(S.me().no)); return; }
    if (S.count() >= MV.data.CONFIG.MAX_HOUSES) { U.toast('앗, 529채가 모두 찼어요 😢'); return; }
    var roof = 'mint', door = 'wood';
    var body =
      '<button class="cbtn light" id="applyRestore" type="button" style="width:100%;min-height:44px;margin:0 0 12px;font-size:12.5px">🔑 이미 집이 있어요 (스레드 ID로 불러오기)</button>' +
      '<div class="quiz" id="quizBox">' +
      '<div class="q">🎬 박지훈 작품 3개를 적어주세요 <span class="req">*</span></div>' +
      '<div class="field" style="margin-bottom:8px"><input type="text" id="q1" placeholder="첫 번째 작품" autocomplete="off" style="font-size:14px;padding:10px 12px"></div>' +
      '<div class="field" style="margin-bottom:8px"><input type="text" id="q2" placeholder="두 번째 작품" autocomplete="off" style="font-size:14px;padding:10px 12px"></div>' +
      '<div class="field" style="margin-bottom:2px"><input type="text" id="q3" placeholder="세 번째 작품" autocomplete="off" style="font-size:14px;padding:10px 12px"></div>' +
      '<div class="help" id="quizHelp">공백·대소문자 상관없어요. 줄임말·캐릭터 이름도 OK</div>' +
      '</div>' +
      '<div class="field"><label>스레드 아이디 <span class="req">*</span></label>' +
      '<input type="text" id="threads" placeholder="@쓰레드 아이디" maxlength="31" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" inputmode="latin">' +
      '<div class="help">마을에 이 아이디로 집이 세워져요. (@ 빼고 적어도 돼요)<br>집 문패 · 방명록 · 트리 장식 카드에 내 스레드가 표시돼요.</div></div>' +
      '<div class="field"><span class="swlabel">지붕 색</span><div class="swatches" id="roofSw"></div></div>' +
      '<div class="field"><span class="swlabel">문 색</span><div class="swatches" id="doorSw"></div></div>' +
      '<p class="note" style="margin:2px 0 8px">빈 번호 중 가장 앞 번호의 집이 배정돼요.<br>입주 후에는 방문객이 내 오두막에 놀러올 수 있어요.</p>' +
      '<div class="apply-foot"><button class="cbtn gold" id="applyGo" style="width:100%">🏡 입주하기 · 선착순 529채</button></div>';

    MV.ui.modal({ title: '📜 입주신청서', sub: '메이마을 주민이 되려면 박지훈 작품 3개를 맞혀주세요!', body: body, wide: true, modalClass: 'apply-modal', bodyClass: 'apply-body', onOpen: function () {
      var rsBtn = U.$('#applyRestore');
      if (rsBtn) rsBtn.onclick = function () {
        U.sfx.open();
        if (MV.restore) MV.restore.open({ handle: (U.$('#threads') || {}).value });
      };
      swatches(U.$('#roofSw'), MV.data.ROOFS, roof, function (id) { roof = id; });
      swatches(U.$('#doorSw'), MV.data.DOORS, door, function (id) { door = id; });
      var tf = U.$('#threads');
      if (tf) tf.oninput = function () { var f = tf.closest('.field'); if (f) f.classList.remove('err'); };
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
      if (busy) return;
      var qs = [U.$('#q1').value, U.$('#q2').value, U.$('#q3').value].map(function (v) { return v.trim(); });
      if (qs.some(function (v) { return !v; })) return fail('작품 3개를 모두 적어주세요.');
      // 작품 사전(QUIZ_WORKS)으로 검증 — 서로 다른 작품(title 기준) 3개가 모여야 통과
      var works = qs.map(function (v) { return U.quizWork(v); });
      var badAt = -1;
      works.forEach(function (w, i) { if (!w && badAt < 0) badAt = i; });
      if (badAt >= 0)
        return fail('‘' + U.esc(qs[badAt]) + '’ 은(는) 박지훈 작품이 아니에요. 다시 확인해 주세요.');
      var titles = works.map(function (w) { return w.title; });
      var uniq = titles.filter(function (t, i) { return titles.indexOf(t) === i; });
      if (uniq.length < 3)
        return fail('서로 다른 작품 3개를 적어주세요.');
      // v13 — 닉네임 칸 없이 스레드 아이디 하나로 통일 (표시용 @handle ➜ threads 에는 handle)
      var rawHandle = String(U.$('#threads').value || '').trim().replace(/^@+/, '');
      if (!rawHandle) {
        var hf = U.$('#threads').closest('.field'); if (hf) hf.classList.add('err');
        U.sfx.error(); return U.toast('스레드 아이디를 적어주세요');
      }
      if (!/^[A-Za-z0-9._]{1,30}$/.test(rawHandle)) {
        var hf2 = U.$('#threads').closest('.field'); if (hf2) hf2.classList.add('err');
        U.sfx.error(); return U.toast('스레드 아이디는 영문·숫자·_·. 만 (30자 이하) 적어주세요', 2600);
      }
      var handle = rawHandle;
      var nick = '@' + handle;
      var threads = handle;

      // 입주는 공유 DB 에 먼저 자리를 잡아본다 (그사이 다른 메이가 먼저 차지했으면 409)
      busy = true;
      var goBtn = U.$('#applyGo');
      if (goBtn) { goBtn.disabled = true; goBtn.textContent = '🏡 자리 잡는 중…'; }

      // v15 — 이미 이 스레드 아이디로 지은 집이 있으면 '불러올까요?' 로 먼저 안내
      function proceed() {
      Promise.resolve(S.moveIn({ nickname: nick, threads: threads, roof: roof, door: door })).then(function (r) {
        busy = false;
        if (!r || !r.ok || !r.house) {
          if (goBtn) { goBtn.disabled = false; goBtn.textContent = '🏡 입주하기 · 선착순 529채'; }
          if (r && r.reason === 'conflict') {
            // 다른 메이가 방금 같은 번호를 먼저 차지했다 → 친절한 안내 후 다시 고르게 한다
            U.sfx.error();
            U.toast('앗, 방금 다른 메이가 먼저 입주한 집이에요! 빈 집터를 다시 골라 주세요', 3400);
            MV.village.refresh();
            return;
          }
          U.toast('앗, 빈 집이 없어요 😢');
          return;
        }
        U.sfx.good();
        MV.ui.close();
        MV.intro.refresh();
        MV.village.refresh();
        setTimeout(function () { welcome(r.house); }, 200);
      }).catch(function () {
        busy = false;
        if (goBtn) { goBtn.disabled = false; goBtn.textContent = '🏡 입주하기 · 선착순 529채'; }
        U.toast('입주를 마무리하지 못했어요. 잠시 뒤 다시 시도해 주세요');
      });
      }

      if (MV.restore && MV.restore.checkBeforeMoveIn) {
        MV.restore.checkBeforeMoveIn(handle, proceed).then(function (handled) {
          if (!handled) { busy = false; if (goBtn) { goBtn.disabled = false; goBtn.textContent = '🏡 입주하기 · 선착순 529채'; } }
        });
      } else proceed();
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
        '<div style="font-size:11.5px;font-weight:800;color:#a08d7c;margin-top:3px">🧵 스레드 아이디로 입주했어요 · 이웃이 집을 누르면 내 스레드를 찾을 수 있어요</div>' +
        '</div>' +
        '<div class="divider"></div>' +
        '<p class="sub" style="margin:0 0 4px">이제 할 수 있는 것들 🎄</p>' +
        '<ul style="font-size:12.5px;line-height:1.85;color:#5a4636;padding-left:18px;margin:0 0 10px">' +
        '<li>큰 트리에 <b>내 사진 장식</b> 달기 (1회)</li>' +
        '<li>오두막 벽 <b>포스터 4칸</b>에 내 사진 붙이기 · <b>TV</b>로 지훈 노래 듣기 · <b>🪑 가구 배치</b>로 방 꾸미기</li>' +
        '<li><b>5시 29분</b>에 창밖을 보면…?</li>' +
        '<li>‘📸 추억 카드’로 사진첩 저장 & 스레드 공유</li></ul>' +
        '<button class="cbtn gold" id="goHome" style="width:100%">🏡 내 집 보러 가기</button>',
      onOpen: function () {
        U.$('#goHome').onclick = function () {
          MV.ui.close();
          if (MV.village && MV.village.setMode) MV.village.setMode('mae');   // v17 — 내 새 집은 메이마을 지도에
          MV.app.goVillage(false);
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
          '<p class="sub" style="margin:0 0 10px">지훈이 사진이 붙은 <b>벽 포스터</b>, <b>방명록</b>, 오르골과 <b>지훈 TV</b>가 있는 집이에요.<br>529채 입주민 집과는 별개인 특별관이라 누구나 놀러올 수 있어요.</p>' +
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
    var curColor = (MV.cabin.tvColor && MV.cabin.tvColor()) || 'purple';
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
        '</div>' +
        '<div class="mrow" style="margin:0 0 10px">' +
          '<a class="cbtn light sm" id="tvOpenYt" style="flex:1;text-decoration:none" target="_blank" rel="noopener" ' +
          'href="https://www.youtube.com/watch?v=' + (PL.list[st.i] ? PL.list[st.i].yt : '') + '">↗ 유튜브에서 열기</a>' +
        '</div>'
      : '<div class="tv-now">📺 방 안 TV 화면에서 채널이 바로 나와요</div>';

    var colorBar =
      '<div class="tv-colors" id="tvColors" role="group" aria-label="TV 색상 고르기">' +
        '<button type="button" class="tv-color' + (curColor === 'purple' ? ' on' : '') + '" data-tvc="purple" aria-pressed="' + (curColor === 'purple') + '">💜 퍼플</button>' +
        '<button type="button" class="tv-color' + (curColor === 'pink' ? ' on' : '') + '" data-tvc="pink" aria-pressed="' + (curColor === 'pink') + '">🩷 핑크</button>' +
      '</div>';

    var body =
      '<div class="tv-modal' + (curColor === 'pink' ? ' tv-pink' : '') + '" id="tvModal">' +
        colorBar +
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
        '<p class="note">채널을 고르면 창이 닫히고 방 안 TV에서 그 영상이 틀어져요.<br>TV 오른쪽 둥근 버튼을 눌러도 퍼플↔핑크가 바뀌어요.</p>' +
      '</div>';

    MV.ui.modal({
      title: '📺 지훈 TV 리모컨', sub: '채널을 골라 방 안 TV로 봐요', body: body, wide: true,
      onOpen: function () {
        var cols = U.$('#tvColors');
        if (cols) cols.onclick = function (e) {
          var b = e.target.closest('.tv-color');
          if (!b) return;
          var c = b.dataset.tvc === 'pink' ? 'pink' : 'purple';
          U.sfx.pop();
          if (MV.cabin.setTvColor) MV.cabin.setTvColor(c);
          Array.prototype.forEach.call(cols.querySelectorAll('.tv-color'), function (x) {
            var on = x === b;
            x.classList.toggle('on', on);
            x.setAttribute('aria-pressed', on ? 'true' : 'false');
          });
          var modal = U.$('#tvModal');
          if (modal) modal.classList.toggle('tv-pink', c === 'pink');
        };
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

  /* ============ 벽 포스터 ============ */
  function savePosters(list) {
    var me = S.me();
    if (!me) return;
    var n = (MV.data.POSTERS || []).length || 4;
    var out = [];
    for (var i = 0; i < n; i++) out.push(list[i] || null);   // 자리 번호를 유지한다
    me.posters = out;
    var hh = S.state.houses[String(me.no)];
    if (hh) hh.posters = out.slice();
    S.save();
    MV.cabin.renderPosters();
    U.sfx.poster();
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

  /* ============ 트리 꾸미기 (3D 클레이 오너먼트 6종) ============ */
  var TREE_EMOJI = ['🎁', '🔔', '🍬', '🧦', '🕯️', '⭐', '🍪', '🎀'];   // 예전 저장값 호환용
  function openTree() {
    var me = S.me();
    if (!me) return;
    var items = (me.flags.tree || []).slice();
    var ORN = MV.data.TREE_ORNAMENTS || [];
    var MAX = 12;
    // 🎁 이미 연 어드벤트 아이템만 오너먼트로 (안 연 날 아이템은 절대 보여주지 않는다)
    var adv = (MV.data.ADVENT_ITEMS || []).filter(function (it) { return S.adventHas(it.d); });
    var body =
      '<p class="sub" style="margin:0 0 10px">오두막 트리에 장식을 달아보세요. (최대 ' + MAX + '개)</p>' +
      '<div class="orn-grid" id="treeSw"></div>' +
      (adv.length
        ? '<p class="orn-sep">🎁 어드벤트에서 나온 아이템</p><div class="orn-grid" id="treeSwAdv"></div>'
        : '<p class="orn-sep dim">🎁 어드벤트 서랍을 열면 그 아이템을 트리에 달 수 있어요</p>') +
      '<div class="mrow"><button class="cbtn" id="lightBtn" style="width:100%">' + (me.flags.lights === false ? '💡 트리 불 켜기' : '🌙 트리 불 끄기') + '</button></div>' +
      '<div class="mrow"><button class="cbtn gold" id="treeDone" style="width:100%">완료</button></div>';
    MV.ui.modal({ title: '🎄 트리 꾸미기', body: body, onOpen: function () {
      function pickHTML(key, img, name, extra) {
        var b = U.el('button', 'orn-pick' + (extra || '') + (items.indexOf(key) >= 0 ? ' sel' : ''));
        b.type = 'button';
        b.title = name;
        b.innerHTML = '<img src="' + img + '" alt="' + U.esc(name) + '"><span>' + U.esc(name) + '</span>';
        b.onclick = function () {
          if (!S.me()) return;
          var idx = items.indexOf(key);
          if (idx >= 0) items.splice(idx, 1);
          else {
            if (items.length >= MAX) { U.toast('장식은 ' + MAX + '개까지 달 수 있어요', 1800); return; }
            items.push(key);
          }
          b.classList.toggle('sel');
          me.flags.tree = items.slice();
          S.save();
          MV.cabin.renderTree();
          U.sfx.pop();
        };
        return b;
      }
      var box = U.$('#treeSw');
      ORN.forEach(function (o) {
        box.appendChild(pickHTML('orn:' + o.id, o.img, o.n));
      });
      var box2 = U.$('#treeSwAdv');
      if (box2) adv.forEach(function (it) {
        box2.appendChild(pickHTML('adv:' + it.id, it.cut || it.img, it.n, ' adv'));   // 투명 컷아웃으로 보여준다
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
        me.book = { title: title, img: data, createdAt: Date.now(), openPct: 100 };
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
      '<li>🛍️ <b>쇼핑마을</b> — 왼쪽 아래 버튼으로 가는 눈 내리는 상점가 (보이스 키링 부티크 · 응원봉 숍 · 매거진 서점 · 지훈 마법사집 · 메이 플리마켓 · 소심이 &amp; 방 데코 숍)</li>' +
      '</ul>';
    var cabinBody =
      '<ul style="font-size:13px;line-height:2;padding-left:18px;color:#5a4636;margin:0 0 8px">' +
      '<li>🧦 벽난로 위 <b>양말</b> → 12월 운세 편지 (1회)</li>' +
      '<li>📰 <b>벽 포스터 4칸</b> → 내 사진 붙이기 (이웃에게도 보여요)</li>' +
      '<li>📺 <b>지훈 TV</b>를 누르면 리모컨 → 고른 채널이 방 안 TV 화면에서 바로 나와요</li>' +
      '<li>📰 <b>벽 포스터</b> 빈 자리를 눌러 좋아하는 포스터를 붙여요 (이웃에게도 보여요)</li>' +
      '<li>🕰️ <b>벽시계</b>를 5시 29분으로 맞춰보세요 (이스터에그!)</li>' +
      '<li>📖 책상을 누르면 <b>입체 팝업북</b>을 만들 수 있어요 (1회) · 누르면 벌떡 펴져요</li>' +
      '<li>🎄 <b>오두막 트리</b>를 누르면 장식을 달 수 있어요</li>' +
      '<li>◀ ▶ <b>바닥 화살표</b>로 오두막 안을 둘러볼 수 있어요</li>' +
      '<li>🪄 <b>정면 3×3 진열대</b>에 쇼핑타운 굿즈를 진열해요 (빈 칸을 눌러 고르기)</li>' +
      '<li>🎄 <b>벽걸이 어드벤트 달력</b>을 누르면 12월 하루 한 칸 문을 열어 눈송이·포춘을 받아요</li>' +
      '<li>🎤 <b>보이스 키링</b>을 누르면 지훈의 크리스마스 한마디 · 🪄 응원봉은 켜기/깜빡이/3색/흔들기</li>' +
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

  /* ============ 마을 상점 — 🎀 소심이 & 방 데코 숍 (v15 내부 이미지 UI) ============ */
  var DECO_CAT = { roofsnow: '밖', lamp: '밖', wreath: '방', firewood: '방', garland: '방', snowglobe: '방', dryer: '소모' };
  var decoCat = 'all';

  function openShop() {
    var ui = MV.shopui;
    var panel = U.$('#townPanel'); if (!panel) return;
    var me = S.me();

    function itemRow(it) {
      var eq = S.equipped() || [];
      var owned = it.consumable ? false : S.owns(it.id);
      var on = eq.indexOf(it.id) >= 0;
      var html;
      if (it.consumable) {
        var uses = S.dryerUses ? S.dryerUses() : 0;
        html = '<div class="goods shop-card dryer-row" data-goods="' + it.id + '">' +
          '<div class="gd-thumb">' + '<span class="si si-emo" style="display:grid;place-items:center;font-size:30px">💨</span>' + '</div>' +
          '<div class="gd-meta"><b>' + U.esc(it.n) + '</b><span>' + (uses ? '<em style="color:#2f7d58;font-style:normal">' + uses + '회 남음</em> · ' : '') + U.esc(it.d) + '</span></div>' +
          (uses
            ? '<div class="gd-acts"><button class="sb owned" type="button" data-cutgo="1">✂️ 분철</button></div>'
            : ui.btn(me && S.coins() >= it.p ? 'buy' : 'short', it).replace('data-shop-buy', 'data-shop-buy')) +
        '</div>';
        return html;
      }
      var state = !me ? 'buy' : (owned ? 'owned' : (S.coins() < it.p ? 'short' : 'buy'));
      return '<div class="goods shop-card' + (on ? ' on-shelf' : '') + '" data-goods="' + it.id + '">' +
        '<div class="gd-thumb"><span class="si si-emo" style="display:grid;place-items:center;font-size:30px">' + it.e + '</span></div>' +
        '<div class="gd-meta"><b>' + U.esc(it.n) + '</b><span>' + U.esc(it.d) + '</span></div>' +
        '<div class="gd-acts">' + ui.btn(state, it, on ? '장착중 ✓' : '장착하기') + '</div>' +
      '</div>';
    }

    function listHTML() {
      var list = MV.data.SHOP.slice();
      // 장착중 항목을 위로
      var eq = S.me() ? (S.equipped() || []) : [];
      list.sort(function (a, b) {
        var oa = eq.indexOf(a.id) >= 0 ? 0 : 1, ob = eq.indexOf(b.id) >= 0 ? 0 : 1;
        if (oa !== ob) return oa - ob;
        return 0;
      });
      if (decoCat !== 'all') list = list.filter(function (it) { return DECO_CAT[it.id] === decoCat; });
      if (!list.length) return '<p class="note" style="text-align:center;margin:18px 0">여기엔 아직 소품이 없어요</p>';
      return list.map(itemRow).join('');
    }

    function paint() {
      ui.mount(
        ui.hero('deco') +
        ui.sheet({
          title: '🎀 소심이 & 방 데코 숍',
          sub: '모은 눈송이로 내 방을 꾸며요',
          body: '<div class="chips" id="decoChips">' +
                  [['all', '전체'], ['밖', '집 밖'], ['방', '방 안'], ['소모', '소모품']].map(function (c) {
                    return '<button type="button" class="' + (decoCat === c[0] ? 'on' : '') + '" data-deco-cat="' + c[0] + '">' + c[1] + '</button>';
                  }).join('') +
                '</div>' +
                '<div class="tp-list" id="decoList">' + listHTML() + '</div>' +
                (me ? '' : '<div class="mrow" style="margin-top:10px"><button class="cbtn gold" id="shopApply" style="width:100%">📜 먼저 입주하기</button></div>'),
          note: me ? '방명록·출석·어드벤트로 눈송이를 모아요' : '입주하면 눈송이로 살 수 있어요'
        })
      );
      var p2 = U.$('#townPanel');
      ui.bindCommon(p2, buyItem, equipItem);
      var chips = U.$('#decoChips');
      if (chips) chips.onclick = function (e) {
        var b = e.target.closest('[data-deco-cat]');
        if (!b) return;
        U.sfx.tap();
        decoCat = b.dataset.decoCat;
        paint();
      };
      var ap = U.$('#shopApply');
      if (ap) ap.onclick = function () { MV.shopui.close(); openApply(); };
      var cut = p2.querySelector('[data-cutgo]');
      if (cut) cut.onclick = function () {
        U.sfx.open(); MV.shopui.close();
        setTimeout(function () { if (MV.cut) MV.cut.open(); }, 160);
      };
    }

    function buyItem(id) {
      var it = MV.data.SHOP.filter(function (x) { return x.id === id; })[0];
      if (!it) return;
      if (!S.me()) { U.sfx.error(); U.toast('먼저 마을에 입주하면 눈송이로 살 수 있어요 🏡', 2600); return; }
      if (S.coins() < it.p) { U.sfx.error(); U.toast(ui.SHORT_MSG, 2600); return; }
      if (it.consumable) {
        if (S.buyDryer(it)) {
          U.sfx.good(); U.sfx.sparkle();
          U.toast('💨 분철용 드라이기 3회권 구매 완료!', 2400);
          paint();
        }
        return;
      }
      if (S.buy(it)) {
        U.sfx.good(); U.sfx.sparkle();
        U.toast('🎁 ' + it.n + ' 구매 완료! 내 방에 나타났어요', 2400);
        MV.village.refresh();
        if (MV.cabin.renderDecor) MV.cabin.renderDecor();
      }
      paint();
    }

    function equipItem(id) {
      var on = S.toggleEquip(id);
      U.sfx.pop();
      U.toast(on ? '내 방에 장착했어요' : '잠시 숨겼어요', 1800);
      MV.village.refresh();
      if (MV.cabin.renderDecor) MV.cabin.renderDecor();
      paint();
    }

    paint();
    U.sfx.pop();
  }

  /* ============ 어드벤트 캘린더 (v11 — 서랍 24개 아이템 + 25일 선물상자) ============ */
  function adventItemOf(d) {
    var L = MV.data.ADVENT_ITEMS || [];
    for (var i = 0; i < L.length; i++) if (L[i].d === d) return L[i];
    return null;
  }
  /* 저장된 기록의 item 이 없으면(예전 기록) 날짜로 채운다 */
  function adventItemFor(d) {
    var rec = S.adventRecord ? S.adventRecord(d) : null;
    var it = null;
    if (rec && rec.item) {
      var L = MV.data.ADVENT_ITEMS || [];
      for (var i = 0; i < L.length; i++) if (L[i].id === rec.item) it = L[i];
    }
    return it || adventItemOf(d) || null;
  }
  function adventState() {
    var t = U.kstParts();
    var isDec = t.mo === 12;
    var today = isDec ? t.d : 0;
    var C = MV.data.ADVENT_CAL || {};
    var max = C.max || 24;
    return { isDec: isDec, today: today, max: max, giftDay: (C.gift && C.gift.day) || 25 };
  }
  function adventPack(d) {
    var A = MV.data.ADVENT;
    var it = adventItemOf(d);
    return {
      sticker: A.stickers[(d - 1) % A.stickers.length],
      coins: A.coins[(d - 1) % A.coins.length],
      fortune: A.fortunes[(d - 1) % A.fortunes.length],
      item: it ? it.id : null
    };
  }
  function adventCanOpen(d) {
    var st = adventState();
    if (d === st.giftDay) return st.isDec && st.today >= st.giftDay;
    return !st.today || d <= st.today;      // 오늘·지난 날(연말 등 날짜를 모를 때는 모두)
  }

  /* 한 칸 열기(또는 이미 연 칸 다시 보기) → 결과 모달 */
  function openAdventDay(d) {
    var me = S.me();
    var st = adventState();
    var isGift = (d === st.giftDay);
    if (!adventCanOpen(d)) {
      U.sfx.error();
      U.toast(isGift ? '🎁 25일에 열 수 있어요' : '12월 ' + d + '일에 열 수 있어요', 2200);
      return;
    }
    var already = S.adventHas(d);
    var pack = adventPack(d);
    if (!already) {
      var r = S.adventOpen(d, pack);
      if (!r) return;
      if (MV.cabin && MV.cabin.renderAdventCal) MV.cabin.renderAdventCal();
      MV.ui.syncCoins();
      U.sfx.good();
      U.hearts(w.innerWidth / 2, w.innerHeight * 0.45, 8);
    } else {
      U.sfx.pop();
      pack = { sticker: (S.adventRecord(d) || {}).sticker || pack.sticker,
               coins: (S.adventRecord(d) || {}).coins || 0,
               fortune: (S.adventRecord(d) || {}).fortune || 0,
               item: (S.adventRecord(d) || {}).item || pack.item };
    }
    var it = adventItemFor(d);
    var f = MV.data.FORTUNES[pack.fortune] || MV.data.FORTUNES[0];
    var title, sub;
    if (isGift) { title = '🎄 메리 크리스마스!'; sub = '선물상자를 열었어요'; }
    else { title = '🎁 12월 ' + d + '일'; sub = already ? '이미 열어 둔 서랍이에요' : '어드벤트 한 칸을 열었어요!'; }

    var body =
      '<div class="adv-open' + (isGift ? ' gift' : '') + '">' +
        (it
          ? '<div class="adv-item-card"><img src="' + it.img + '" alt="' + U.esc(it.n) + '"></div>'
          : '<div class="adv-item-card gift"><span class="em">' + (isGift ? '🎁' : '🎄') + '</span></div>') +
        '<div class="adv-item-name">' + (it ? U.esc(it.n) : (isGift ? '크리스마스 선물' : '어드벤트 선물')) + '</div>' +
        '<div class="adv-item-day">' + (isGift ? '12월 25일 · 선물상자' : '12월 ' + d + '일 서랍') + '</div>' +
        '<div class="adv-fortune">' +
          '<div class="st">' + pack.sticker + '</div>' +
          '<b>' + U.esc(f.t) + '</b>' +
          '<p>' + U.esc(f.d) + '</p>' +
        '</div>' +
        (already ? '' : '<div class="adv-reward">❄️ 눈송이 +' + pack.coins + '</div>') +
        (!me ? '<div class="note">입주하면 모아둔 눈송이가 내 오두막 코인으로 그대로 합쳐져요 🏡</div>' : '') +
      '</div>' +
      '<div class="mrow"><button class="cbtn gold" id="advOk" style="width:100%">확인</button></div>';

    MV.ui.modal({
      title: title, sub: sub, body: body, wide: false,
      onOpen: function () { U.$('#advOk').onclick = function () { MV.ui.close(); }; },
      onClose: advZoomBackHook
    });
  }

  /* v12 — 확대 어드벤트 달력 모달 (방 안의 작은 달력을 누르면 열린다)
     방에서는 달력 전체가 하나의 버튼 — 여기서만 1~24번 서랍·25일 선물상자를 직접 누른다. */
  var advZoomReturn = false;
  function advZoomBackHook() {
    if (!advZoomReturn) return;
    advZoomReturn = false;
    setTimeout(function () { openAdventZoom(); }, 170);
  }
  function openAdventZoom() {
    var me = S.me();
    if (!me) {
      U.sfx.error();
      U.toast('입주하면 어드벤트 달력을 열 수 있어요 🏡', 2400);
      return;
    }
    var C = MV.data.ADVENT_CAL || {};
    var st = adventState();
    var doors = (MV.cabin && MV.cabin.adventDoorsHTML) ? MV.cabin.adventDoorsHTML() : '';
    var oc = (MV.cabin && MV.cabin.adventOpenedCount) ? MV.cabin.adventOpenedCount() : { opened: 0, max: 24 };
    var body =
      '<div class="adv-zoom" id="advZoom">' +
        '<img class="adv-zoom-art" src="' + (C.art || 'assets/adv_calendar.webp') + '" alt="어드벤트 달력">' +
        '<span class="ac-grid" id="acGridZoom">' + doors + '</span>' +
        '<span class="ac-count-chip" id="acCountZoom">' + oc.opened + ' / ' + oc.max + '</span>' +
      '</div>' +
      '<p class="note">서랍을 누르면 그 날짜 선물이 열려요 · 지난 날짜도 지금 열 수 있어요.<br>' +
        (st.isDec ? '오늘은 <b>12월 ' + st.today + '일</b>' : '어드벤트는 12월에 열려요') +
        ' · ❄️ 보유 눈송이 <b>' + S.coins() + '</b></p>' +
      '<div class="mrow">' +
        '<button class="cbtn light" id="advListBtn" style="flex:1">☰ 목록으로 보기</button>' +
        '<button class="cbtn gold" id="advZoomClose" style="flex:1">닫기</button>' +
      '</div>';
    MV.ui.modal({
      title: '🎄 어드벤트 달력', sub: '서랍 24개 + 25일 선물상자 · 서랍을 눌러 열어 보세요',
      body: body, wide: true,
      onOpen: function () {
        var grid = U.$('#acGridZoom');
        if (grid) grid.onclick = function (e) {
          var cell = e.target.closest && e.target.closest('[data-day]');
          if (!cell) return;
          e.stopPropagation();
          var d = parseInt(cell.dataset.day, 10);
          if (!d) return;
          if (!adventCanOpen(d)) {
            U.sfx.error();
            U.toast(d === st.giftDay ? '🎁 25일에 열 수 있어요' : '12월 ' + d + '일에 열 수 있어요', 2200);
            return;
          }
          U.sfx.pop();
          advZoomReturn = true;
          MV.ui.close();
          setTimeout(function () { openAdventDay(d); }, 130);
        };
        var cl = U.$('#advZoomClose');
        if (cl) cl.onclick = function () { U.sfx.tap(); MV.ui.close(); };
        var lb = U.$('#advListBtn');
        if (lb) lb.onclick = function () {
          U.sfx.tap();
          advZoomReturn = false;
          MV.ui.close();
          setTimeout(function () { openAdvent(); }, 140);
        };
      }
    });
  }

  /* 전체 보기 — 서랍 24칸 + 25일 선물상자 */
  function openAdvent() {
    var me = S.me();
    var st = adventState();
    var A = MV.data.ADVENT;
    var cells = '';
    for (var d = 1; d <= st.max; d++) {
      var opened = S.adventHas(d);
      var locked = st.today && d > st.today;
      var it = opened ? adventItemFor(d) : null;
      cells += '<button class="adv-cell' + (opened ? ' opened' : '') + (d === st.today ? ' today' : '') + (locked ? ' locked' : '') + '"' +
        ' data-d="' + d + '" ' + (locked ? 'disabled' : '') + '>' +
        '<span class="adv-d">' + d + '</span>' +
        (opened && it ? '<img class="adv-th" src="' + it.img + '" alt="">' : '') +
        '</button>';
    }
    var giftOpen = st.isDec && st.today >= st.giftDay;
    var giftHas = S.adventHas(st.giftDay);
    cells += '<button class="adv-cell gift' + (giftHas ? ' opened' : '') + (giftOpen ? ' today' : ' locked') + '"' +
      ' data-d="' + st.giftDay + '" ' + (giftOpen ? '' : 'disabled') + '>' +
      '<span class="adv-gift-em">🎁</span><span class="adv-d">25</span></button>';

    var body =
      '<p class="sub" style="margin:0 0 10px">12월 하루에 한 칸씩 — 서랍마다 작은 <b>지훈 굿즈</b>가 들어 있어요.' +
      (st.isDec ? '<br>오늘은 <b>12월 ' + st.today + '일</b>' : '<br>어드벤트는 12월에 열려요') + '</p>' +
      '<div class="adv-grid">' + cells + '</div>' +
      '<p class="note">❄️ 보유 눈송이 <b>' + S.coins() + '</b> · 지난 날짜도 지금 열 수 있어요.</p>';

    MV.ui.modal({ title: '🎁 어드벤트 캘린더', body: body, wide: true, onOpen: function () {
      U.$('.mbody').onclick = function (e) {
        var b = e.target.closest('.adv-cell'); if (!b || b.disabled) return;
        var d = parseInt(b.dataset.d, 10);
        MV.ui.close();
        setTimeout(function () { openAdventDay(d); }, 120);
      };
    } });
  }

  MV.flow = {
    openApply: openApply, openOrnamentForm: openOrnamentForm, openCard: openCard,
    openHouse: openHouse, openFind: openFind, openGolden: openGolden, openSnowman: openSnowman,
    openClock: openClock, openTree: openTree, openBookShop: openBookShop,
    openTv: openTv, openPoster: openPoster,
    openHelp: openHelp, welcome: welcome,
    openGuestbook: openGuestbook, openShop: openShop, openAdvent: openAdvent,
    openAdventZoom: openAdventZoom,
    openAdventDay: openAdventDay, adventCanOpen: adventCanOpen, adventItemFor: adventItemFor,
    adventState: adventState
  };
})(window, document);
