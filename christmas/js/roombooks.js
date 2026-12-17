/* ============================================================
   메이마을 v15 — 📖 방명록 & 📸 포카 바인더
   ------------------------------------------------------------
   · 방 안: 겉모습(투명 PNG) 소품 → 누르면 펼친 내부 화면
   · 방명록 내부: 펼친 페이지 위 반투명 글 카드(최신 글 위) + 하단 입력칸
       - 내 방: "받은 글 n개" · 방 주인만 삭제(×)
       - 남의 방: 하루 1회 ❄️ +5 보상 (store.addNote 가 처리)
   · 바인더 내부: 좌 2×3 + 우 2×3 = 12포켓에 보유 포카를 12장씩
       - 빈 포켓은 점선 테두리만 · 중복은 xN 배지 · 탭하면 크게 보기
       - 상단 n / 780장 + 잡지 분철/포스터 탭 유지 · 하단 페이지 넘기기
   ============================================================ */
(function (w, d) {
  'use strict';
  var MV = w.MV = w.MV || {};
  var U = MV.util, S = MV.store;

  /* 방 안 소품 위치(%) — #cabinScene 기준. l=왼쪽, b=바닥에서 띄운 높이, w=너비 */
  var PROP = {
    /* 침대 발치 마루 — 진열장(24%)의 30~40% 크기 */
    guestbook: { img: 'assets/guestbook_cover.webp', l: 56.0, b: 15.2, w: 7.2, label: '📖 방명록' },
    binder:    { img: 'assets/binder_cover.webp',    l: 64.4, b: 15.4, w: 6.6, label: '📸 포카 바인더' }
  };

  /* 바인더 내부 포켓 좌표(%) — binder-interior.webp(1008×2128) 실측 */
  var COLS = [[15.0, 33.6], [34.6, 49.4], [55.6, 70.0], [71.3, 85.8]];
  var ROWS = [[17.2, 32.8], [35.2, 50.4], [53.4, 63.4]];
  var POCKETS = (function () {
    var out = [];
    for (var r = 0; r < 3; r++) {
      for (var c = 0; c < 4; c++) {
        out.push({
          l: COLS[c][0], w: COLS[c][1] - COLS[c][0],
          t: ROWS[r][0], h: ROWS[r][1] - ROWS[r][0]
        });
      }
    }
    return out;
  })();

  /* ---------------- 방 안 소품 ---------------- */
  function renderProps(hostNo, isMine) {
    var host = U.$('#cabinScene') || U.$('#cabinPlane');
    if (!host) return;
    var box = U.$('#rbProps');
    if (!box) {
      box = U.el('div', '');
      box.id = 'rbProps';
      box.style.cssText = 'position:absolute;inset:0;pointer-events:none;';
      host.appendChild(box);
    }
    box.innerHTML = '';
    Object.keys(PROP).forEach(function (k) {
      var p = PROP[k];
      var b = U.el('button', 'rb-prop' + (k === 'guestbook' ? ' ping' : ''));
      b.type = 'button';
      b.dataset.rb = k;
      b.style.left = p.l + '%';
      b.style.bottom = p.b + '%';
      b.style.width = p.w + '%';
      b.style.pointerEvents = 'auto';
      b.setAttribute('aria-label', p.label + ' 열기');
      b.innerHTML = '<img src="' + p.img + '" alt=""><span class="rb-tag">' + p.label + '</span>';
      b.onclick = function (e) {
        e.stopPropagation();
        if (MV.cabin && MV.cabin.editing) return;
        U.sfx.open();
        if (k === 'guestbook') openGuestbook(hostNo);
        else openBinder(hostNo);
      };
      box.appendChild(b);
    });
    setTimeout(function () {
      var g = box.querySelector('[data-rb="guestbook"]');
      if (g) g.classList.remove('ping');
    }, 6500);
  }

  function closeProps() {
    var old = U.$('#rbProps');
    if (old) old.remove();
  }

  /* ============================================================
     📖 방명록 내부
     ============================================================ */
  var gbEl = null;

  function buildGuestbook() {
    if (gbEl) return gbEl;
    gbEl = U.el('div', 'rbook gb-screen');
    gbEl.id = 'gbScreen';
    d.body.appendChild(gbEl);
    return gbEl;
  }

  function openGuestbook(no) {
    var h = S.house(no);
    var me = S.me();
    if (!h && !(me && me.no === no)) { U.toast('집을 찾을 수 없어요'); return; }
    var el = buildGuestbook();
    var mine = !!(me && Number(me.no) === Number(no));
    var hostNick = h ? h.nick : (me ? me.nickname : '메이');

    el.innerHTML =
      '<div class="rb-stage">' +
        '<div class="gb-page">' +
          '<img src="assets/guestbook-interior.webp" alt="">' +
          '<div class="gb-sheet">' +
            '<div class="gb-list" id="gbList"></div>' +
            (mine
              ? '<div class="gb-received" id="gbReceived"></div>'
              : (me
                  ? '<div class="gb-write">' +
                      '<div class="row">' +
                        '<input id="gbInput" type="text" maxlength="60" placeholder="' + U.esc(hostNick) + ' 님에게 한마디 (60자)" autocomplete="off">' +
                        '<button class="send" id="gbSend" type="button">남기기</button>' +
                      '</div>' +
                      '<div class="cnt"><span>❄️ 오늘 처음 남기면 +5</span><span><b id="gbCount">0</b>/60</span></div>' +
                    '</div>'
                  : '<div class="gb-received">입주하면 방명록을 남길 수 있어요 · <b>' + S.coins() + '</b> ❄️</div>')) +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="rb-head">' +
        '<div class="rb-h"><h2>📖 방명록</h2><p>' + (mine ? '내 집에 놀러온 메이들의 한마디' : U.esc(hostNick) + ' 님의 방명록') + '</p></div>' +
        '<button class="rb-close" id="gbClose" type="button" aria-label="닫기">✕</button>' +
      '</div>';

    el.classList.add('on');
    paintNotes(no, mine);

    U.$('#gbClose', el).onclick = function () { U.sfx.close ? U.sfx.close() : U.sfx.tap(); closeGuestbook(); };

    var send = U.$('#gbSend', el);
    if (send) {
      var inp = U.$('#gbInput', el), cnt = U.$('#gbCount', el);
      inp.oninput = function () { if (cnt) cnt.textContent = String(inp.value.length); };
      send.onclick = function () {
        var txt = (inp.value || '').trim();
        if (txt.length < 2) { U.sfx.error(); U.toast('한마디를 적어주세요 (2자 이상)', 2000); return; }
        var r = S.addNote(no, txt.slice(0, 60));
        if (!r) { U.toast('방명록을 남기지 못했어요'); return; }
        if (r.dup) { U.sfx.error(); U.toast('이 집에는 오늘 이미 한마디 남겼어요 🙂', 2400); return; }
        U.sfx.good();
        if (r.reward) {
          U.toast('방명록을 남겼어요 · ❄️ 눈송이 +' + r.reward, 2600);
          U.hearts(w.innerWidth / 2, w.innerHeight * 0.45, 6);
        } else U.toast('방명록을 남겼어요 🕊', 1800);
        inp.value = ''; if (cnt) cnt.textContent = '0';
        paintNotes(no, mine);
        if (MV.ui && MV.ui.syncCoins) MV.ui.syncCoins();
        if (MV.town && MV.town.syncCoins) { try { MV.town.syncCoins(); } catch (e) {} }
      };
    }
    U.sfx.open();
  }

  function paintNotes(no, mine) {
    var list = U.$('#gbList');
    if (!list) return;
    var notes = S.notes(no);
    if (!notes.length) {
      list.innerHTML = '<div class="gb-empty"><span class="em">💌</span>아직 방명록이 비어 있어요.<br>' +
        (mine ? '첫 글을 기다려 볼까요?' : '첫 한마디를 남겨 보세요!') + '</div>';
    } else {
      list.innerHTML = notes.map(function (n) {
        return '<div class="gb-note" data-note="' + U.esc(n.id) + '">' +
          '<div class="who">' + U.esc(n.nick || '메이') +
            (n.no ? '<small>No.' + U.pad3(n.no) + '</small>' : '') +
            '<span class="when">' + U.fmtDate(n.at || Date.now()) + '</span>' +
          '</div>' +
          '<div class="txt">' + U.esc(n.text) + '</div>' +
          (mine ? '<button class="del" data-del="' + U.esc(n.id) + '" type="button" aria-label="글 삭제">✕</button>' : '') +
        '</div>';
      }).join('');
    }
    var rec = U.$('#gbReceived');
    if (rec) rec.innerHTML = '받은 글 <b>' + notes.length + '</b>개 · 따뜻한 한마디 고마워요 💌';
    if (mine) {
      list.onclick = function (e) {
        var del = e.target.closest('[data-del]');
        if (!del) return;
        e.stopPropagation();
        var id = del.dataset.del;
        if (!w.confirm) { doDelete(id); return; }
        doDelete(id);
      };
      function doDelete(id) {
        if (S.removeNote) S.removeNote(no, id);
        U.sfx.pop(); U.toast('글을 지웠어요', 1600);
        paintNotes(no, true);
      }
    }
  }

  function closeGuestbook() {
    if (gbEl) gbEl.classList.remove('on');
  }

  /* ============================================================
     📸 포카 바인더 내부
     ============================================================ */
  var bdEl = null, bdPage = 0, bdTab = 'poca';

  function buildBinder() {
    if (bdEl) return bdEl;
    bdEl = U.el('div', 'rbook bd-screen');
    bdEl.id = 'bdScreen';
    d.body.appendChild(bdEl);
    return bdEl;
  }

  /* 바인더에 꽂을 포카 목록 — 포카 상점 780종 + 마법사집 연성 포카 */
  function pocaEntries() {
    var out = [];
    var me = S.me();
    if (MV.poca && MV.poca.ownedItems) {
      MV.poca.ownedItems().forEach(function (p) {
        out.push({
          key: 'poca:' + p.id, id: p.id, img: p.img, name: p.n,
          album: p.album, category: p.category, custom: false
        });
      });
    }
    ((me && me.customItems) || []).forEach(function (c) {
      if (!c || c.kind !== 'poca' || !c.img) return;
      out.push({
        key: 'custom:' + c.id, id: c.id, img: c.img, name: c.n || '연성 포카',
        album: '연성 굿판', category: c.mak || '기타', custom: true
      });
    });
    return out;
  }

  function totalPoca() { return (MV.poca && MV.poca.total) ? MV.poca.total() : 780; }

  function openBinder(hostNo) {
    var el = buildBinder();
    bdPage = 0; bdTab = 'poca';
    var entries = pocaEntries();
    var own = entries.filter(function (e) { return !e.custom; }).length;

    el.innerHTML =
      '<div class="rb-stage">' +
        '<div class="bd-page">' +
          '<img src="assets/binder-interior.webp" alt="">' +
          '<div id="bdPockets" style="position:absolute;inset:0"></div>' +
        '</div>' +
      '</div>' +
      '<div class="rb-head">' +
        '<div class="rb-h"><h2>📸 포카 바인더</h2><p><b id="bdOwn">' + own + '</b> / ' + totalPoca() + '장 · 좌우 6칸씩 12포켓</p></div>' +
        '<button class="rb-close" id="bdClose" type="button" aria-label="닫기">✕</button>' +
      '</div>' +
      '<div class="bd-tabs" id="bdTabs">' +
        '<button type="button" data-bdtab="poca" class="on">📸 포카</button>' +
        '<button type="button" data-bdtab="cut">✂️ 잡지 분철</button>' +
        '<button type="button" data-bdtab="poster">📰 포스터</button>' +
      '</div>' +
      '<div class="bd-pager">' +
        '<button type="button" id="bdPrev">◀ 이전</button>' +
        '<span class="pg" id="bdPg">1 / 1 페이지</span>' +
        '<button type="button" id="bdNext">다음 ▶</button>' +
      '</div>' +
      '<div class="bd-big" id="bdBig"></div>' +
      '<div class="bd-empty-note" id="bdEmptyNote" hidden>' +
        '<span class="em">📸</span>' +
        '<b>아직 포카가 없어요</b>' +
        '<p>포카 상점에서 뽑으면 이 바인더에 차곡차곡 꽂혀요</p>' +
        '<button type="button" id="bdGoShop">📸 포카 상점으로</button>' +
      '</div>';

    el.classList.add('on');
    U.$('#bdClose', el).onclick = function () { U.sfx.close ? U.sfx.close() : U.sfx.tap(); closeBinder(); };
    U.$('#bdPrev', el).onclick = function () { if (bdPage > 0) { bdPage--; paintPockets(entries); U.sfx.tap(); } };
    U.$('#bdNext', el).onclick = function () {
      var pages = Math.max(1, Math.ceil(entries.length / 12));
      if (bdPage < pages - 1) { bdPage++; paintPockets(entries); U.sfx.tap(); }
    };
    U.$('#bdTabs', el).onclick = function (e) {
      var b = e.target.closest('[data-bdtab]');
      if (!b) return;
      var t = b.dataset.bdtab;
      if (t === 'poca') {
        bdTab = 'poca';
        U.$$('[data-bdtab]', el).forEach(function (x) { x.classList.toggle('on', x === b); });
        U.sfx.tap();
        paintPockets(entries);
        return;
      }
      // 기존 바인더(잡지 분철·포스터) 기능 유지 — 모달로 그대로 연결
      U.sfx.tap();
      closeBinder();
      if (MV.binder && MV.binder.open) MV.binder.open(t === 'cut' ? 'cut' : 'poster');
    };
    paintPockets(entries);
    var emptyBox = U.$('#bdEmptyNote'), goShop = U.$('#bdGoShop');
    if (emptyBox) emptyBox.hidden = entries.length > 0;
    if (goShop) goShop.onclick = function () {
      U.sfx.tap();
      closeBinder();
      if (MV.app && MV.app.goTown) MV.app.goTown();
      setTimeout(function () { if (MV.poca && MV.poca.openShop) MV.poca.openShop(); }, 500);
    };
    U.sfx.open();
  }

  function paintPockets(entries) {
    var box = U.$('#bdPockets');
    if (!box) return;
    var pages = Math.max(1, Math.ceil(entries.length / 12));
    if (bdPage > pages - 1) bdPage = pages - 1;
    // 같은 포카가 여러 장이면 xN 배지
    var count = {};
    entries.forEach(function (e) { count[e.key] = (count[e.key] || 0) + 1; });
    var slice = entries.slice(bdPage * 12, bdPage * 12 + 12);
    var html = '';
    for (var i = 0; i < 12; i++) {
      var c = POCKETS[i];
      var e = slice[i];
      var style = 'left:' + c.l + '%;top:' + c.t + '%;width:' + c.w + '%;height:' + c.h + '%';
      if (e) {
        html += '<button class="bd-pocket" type="button" style="' + style + '" data-bdkey="' + U.esc(e.key) + '" aria-label="' + U.esc(e.name) + '">' +
          '<img src="' + U.esc(e.img) + '" alt="">' +
          (count[e.key] > 1 ? '<span class="dup">x' + count[e.key] + '</span>' : '') +
        '</button>';
      } else {
        html += '<span class="bd-pocket empty" style="' + style + '"><span class="plus">＋</span></span>';
      }
    }
    box.innerHTML = html;
    var pg = U.$('#bdPg');
    if (pg) pg.textContent = (bdPage + 1) + ' / ' + pages + ' 페이지' + (entries.length ? ' · ' + entries.length + '장' : '');
    U.$('#bdPrev').disabled = bdPage <= 0;
    U.$('#bdNext').disabled = bdPage >= pages - 1;

    box.onclick = function (ev) {
      var b = ev.target.closest('[data-bdkey]');
      if (!b) return;
      var key = b.dataset.bdkey;
      var e = null;
      for (var j = 0; j < entries.length; j++) if (entries[j].key === key) e = entries[j];
      if (!e) return;
      U.sfx.tap();
      showBig(e);
    };
  }

  function showBig(e) {
    var big = U.$('#bdBig');
    if (!big) return;
    big.innerHTML =
      '<div class="card">' +
        '<img src="' + U.esc(e.img) + '" alt="">' +
        '<div class="nm">' + U.esc(e.name) + '<br><span style="font-weight:800;opacity:.78">' + U.esc(e.album || '') + ' · ' + U.esc(e.category || '') + '</span></div>' +
        '<div class="acts">' +
          '<button type="button" class="gold" data-big-show="1">🪄 방에 전시하기</button>' +
          '<button type="button" data-big-frame="1">🖼️ 액자에 넣기</button>' +
          '<button type="button" data-big-close="1">닫기</button>' +
        '</div>' +
      '</div>';
    big.classList.add('on');
    big.onclick = function (ev) {
      if (ev.target === big || ev.target.closest('[data-big-close]')) { big.classList.remove('on'); U.sfx.tap(); return; }
      if (ev.target.closest('[data-big-show]')) {
        if (!S.me()) { U.sfx.error(); U.toast('입주하면 방에 전시할 수 있어요 🏡', 2200); return; }
        var key = e.custom ? e.id : ('poca:' + e.id);
        var cell = S.shelfAuto(key);
        if (MV.cabin && MV.cabin.renderShelf) { try { MV.cabin.renderShelf(); } catch (er) {} }
        U.sfx.pop();
        big.classList.remove('on');
        U.toast('🪄 지훈존 진열대 ' + (cell + 1) + '번 칸에 전시했어요', 2400);
        return;
      }
      if (ev.target.closest('[data-big-frame]')) {
        var idx = S.firstEmptyPoster ? S.firstEmptyPoster() : -1;
        if (idx < 0) idx = 0;
        S.setPoster(idx, e.img);
        U.sfx.poster ? U.sfx.poster() : U.sfx.pop();
        big.classList.remove('on');
        U.toast('🖼️ 벽 ' + (idx + 1) + '번 액자에 넣었어요', 2200);
      }
    };
  }

  function closeBinder() {
    if (bdEl) { bdEl.classList.remove('on'); var big = U.$('#bdBig'); if (big) big.classList.remove('on'); }
  }

  /* Esc 로도 닫기 (모달처럼) */
  d.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var big = U.$('#bdBig');
    if (big && big.classList.contains('on')) { big.classList.remove('on'); return; }
    if (gbEl && gbEl.classList.contains('on')) { closeGuestbook(); return; }
    if (bdEl && bdEl.classList.contains('on')) { closeBinder(); return; }
  });

  MV.roombooks = {
    renderProps: renderProps, closeProps: closeProps,
    openGuestbook: openGuestbook, openBinder: openBinder,
    closeGuestbook: closeGuestbook, closeBinder: closeBinder,
    POCKETS: POCKETS,
    isOpen: function () {
      return !!((gbEl && gbEl.classList.contains('on')) || (bdEl && bdEl.classList.contains('on')));
    }
  };
})(window, document);
