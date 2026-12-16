/* ============================================================
   메이마을 v2 — 저장소
   ★ StorageAdapter: 지금은 localStorage. 나중에 Supabase로
     갈아끼울 때는 read()/write()/clear() 세 메서드만 구현하면 된다.
   ============================================================ */
(function (w) {
  'use strict';
  var MV = w.MV = w.MV || {};
  var U = MV.util;
  var CONFIG = MV.data.CONFIG;

  /* 광장 트리 옆 특별관 '지훈이의 집' — 529채 카운트에는 들어가지 않는 가상 집 */
  function specialHouse() {
    var J = MV.data.JIHOON;
    if (!J.house) {
      J.house = {
        no: 'J', nick: J.nick, special: true, threads: '',
        roof: J.roof, door: J.door, bgm: J.bgm, frame: J.frame,
        book: J.book, createdAt: Date.UTC(2026, 11, 1, 0, 0, 0), mine: false
      };
    }
    return J.house;
  }

  /* ---------------- 어댑터 ---------------- */
  var LocalStorageAdapter = {
    name: 'localStorage',
    read: function () {
      var raw = U.ls.get(CONFIG.STORE_KEY, null);
      return Promise.resolve(raw);
    },
    write: function (state) {
      var ok = U.ls.set(CONFIG.STORE_KEY, state);
      return Promise.resolve(ok);
    },
    clear: function () { U.ls.del(CONFIG.STORE_KEY); return Promise.resolve(true); }
  };

  /* 다음 단계: Supabase 어댑터 (같은 인터페이스)
     var SupabaseAdapter = {
       name: 'supabase',
       read:  () => supabase.from('village_state').select('*').eq('id','main').single(),
       write: (state) => supabase.from('village_state').upsert({ id:'main', data: state }),
       clear: () => supabase.from('village_state').delete().eq('id','main')
     };
     MV.store.useAdapter(SupabaseAdapter);
  */

  /* ---------------- 상태 ---------------- */
  function blankState() {
    return {
      version: 2,
      me: null,          // { no, nickname, threads, roof, door, movedAt, flags:{...}, note }
      houses: {},        // { "3": {no, nick, threads, roof, door, createdAt, seed, mine} }
      ornaments: [],     // [{id, no, nick, img, emoji, msg, createdAt, likes, gold}]
      likes: {},         // { ornamentId: true }
      flags: {},         // 사용자 1회성 플래그
      guestbooks: {},    // { "7": [ {id, nick, no, text, at} ] }
      advent: {},        // { "15": {sticker, coins, fortune, at} }
      lastAttend: '',    // 마지막 출석일 (YYYY-MM-DD)
      pendingCoins: 0,   // 비입주자가 모아둔 눈송이 (입주할 때 합산)
      lockPreview: false,
      updatedAt: 0
    };
  }

  function seed(state) {
    var t = Date.now() - 1000 * 60 * 60 * 24 * 3;
    MV.data.SEED_HOUSES.forEach(function (h, i) {
      if (!state.houses[String(h.no)]) {
        state.houses[String(h.no)] = {
          no: h.no, nick: h.nick, threads: '', roof: h.roof, door: h.door,
          createdAt: t + i * 60000, seed: true
        };
      }
    });
    MV.data.SEED_ORNAMENTS.forEach(function (o, i) {
      var id = 'seed-' + o.houseNo;
      if (!state.ornaments.some(function (x) { return x.id === id; })) {
        state.ornaments.push({
          id: id, no: o.houseNo, nick: o.nick, emoji: o.emoji, msg: o.msg,
          createdAt: t + i * 60000, likes: 3 + ((o.houseNo * 7) % 23), seed: true
        });
      }
    });
    MV.data.SEED_NOTES.forEach(function (n, i) {
      var k = String(n.no);
      if (!state.guestbooks[k] || !state.guestbooks[k].length) {
        state.guestbooks[k] = [{
          id: 'note-seed-' + n.no + '-' + i, nick: n.nick, no: null,
          text: n.text, at: Date.now() - (i + 1) * 3600 * 1000, seed: true
        }];
      }
    });
    return state;
  }

  function normalize(s) {
    if (!s || typeof s !== 'object') return null;
    var b = blankState();
    Object.keys(b).forEach(function (k) { if (s[k] === undefined) s[k] = b[k]; });
    if (!Array.isArray(s.ornaments)) s.ornaments = [];
    if (!s.houses || typeof s.houses !== 'object') s.houses = {};
    if (!s.likes || typeof s.likes !== 'object') s.likes = {};
    if (!s.flags || typeof s.flags !== 'object') s.flags = {};
    if (!s.guestbooks || typeof s.guestbooks !== 'object') s.guestbooks = {};
    if (!s.advent || typeof s.advent !== 'object') s.advent = {};
    if (typeof s.pendingCoins !== 'number' || !isFinite(s.pendingCoins)) s.pendingCoins = 0;
    if (s.me) {
      if (typeof s.me.coins !== 'number') s.me.coins = 0;
      if (!Array.isArray(s.me.inventory)) s.me.inventory = [];
      if (!Array.isArray(s.me.equipped)) s.me.equipped = [];
      // 벽 포스터는 항상 4칸(자리 번호 유지)
      var pc = (MV.data.POSTERS || []).length || 4;
      if (!Array.isArray(s.me.posters)) s.me.posters = [];
      while (s.me.posters.length < pc) s.me.posters.push(null);
      s.me.posters = s.me.posters.slice(0, pc);
      if (!s.me.cabinLayout || typeof s.me.cabinLayout !== 'object') s.me.cabinLayout = {};
      if (s.me.tvColor !== 'pink' && s.me.tvColor !== 'purple') s.me.tvColor = 'purple';
      if (s.me.book && s.me.book.openPct == null) s.me.book.openPct = 100;
    }
    return s;
  }

  var listeners = [];
  var Store = {
    adapter: LocalStorageAdapter,
    state: blankState(),
    ready: false,

    useAdapter: function (a) { this.adapter = a; },

    init: function () {
      var self = this;
      return this.adapter.read().then(function (raw) {
        var s = normalize(raw) || blankState();
        self.state = seed(s);
        self.ready = true;
        return self.save();
      }).then(function () { return self.state; });
    },

    save: function () {
      this.state.updatedAt = Date.now();
      var snapshot = this.state;
      return this.adapter.write(snapshot).then(function (ok) {
        listeners.forEach(function (fn) { try { fn(snapshot); } catch (e) {} });
        return ok;
      });
    },

    onChange: function (fn) { listeners.push(fn); },

    /* ----- 조회 ----- */
    me: function () { return this.state.me; },
    houses: function () {
      var s = this.state, out = [];
      Object.keys(s.houses).forEach(function (k) { out.push(s.houses[k]); });
      return out.sort(function (a, b) { return a.no - b.no; });
    },
    house: function (no) {
      if (no === 'J' || no === 'j') return specialHouse();
      return this.state.houses[String(no)] || null;
    },
    count: function () { return Object.keys(this.state.houses).length; },
    ornaments: function () { return this.state.ornaments.slice(); },
    ornament: function (id) { return this.state.ornaments.filter(function (o) { return o.id === id; })[0] || null; },
    myOrnament: function () {
      var me = this.state.me;
      if (!me) return null;
      return this.state.ornaments.filter(function (o) { return o.no === me.no && !o.gold; })[0] || null;
    },
    nextFreeNo: function () {
      var s = this.state, used = {};
      Object.keys(s.houses).forEach(function (k) { used[k] = 1; });
      for (var i = 1; i <= CONFIG.MAX_HOUSES; i++) if (!used[String(i)]) return i;
      return null;
    },

    /* ----- 변경 ----- */
    moveIn: function (info) {
      var s = this.state;
      var no = this.nextFreeNo();
      if (no == null) return null;
      var house = {
        no: no, nick: info.nickname, threads: info.threads || '',
        roof: info.roof, door: info.door, createdAt: Date.now(), mine: true
      };
      s.houses[String(no)] = house;
      var carry = Math.max(0, s.pendingCoins || 0);   // 비입주자로 모아둔 눈송이 합산
      s.pendingCoins = 0;
      s.me = {
        no: no, nickname: info.nickname, threads: info.threads || '',
        roof: info.roof, door: info.door, movedAt: Date.now(),
        coins: 20 + carry, inventory: [], equipped: ['wreath'],
        posters: [null, null, null, null], cabinLayout: {},
        tvColor: 'purple',
        flags: { stocking: false, snowman: false, golden: false, tree: [], lights: true }
      };
      this.save();
      return house;
    },

    addOrnament: function (o) {
      var me = this.state.me;
      if (!me) return null;
      if (!o.gold && this.myOrnament()) return null; // 사진 장식은 1회 제한
      var item = {
        id: 'o-' + me.no + '-' + Date.now(),
        no: me.no, nick: me.nickname, img: o.img || null, emoji: o.emoji || null,
        msg: o.msg || '', createdAt: Date.now(), likes: 0, gold: !!o.gold
      };
      this.state.ornaments.push(item);
      this.save();
      return item;
    },

    like: function (id) {
      var o = this.ornament(id);
      if (!o) return 0;
      if (this.state.likes[id]) { delete this.state.likes[id]; o.likes = Math.max(0, o.likes - 1); }
      else { this.state.likes[id] = true; o.likes = (o.likes || 0) + 1; }
      this.save();
      return o.likes;
    },
    liked: function (id) { return !!this.state.likes[id]; },

    removeOrnament: function (id) {
      this.state.ornaments = this.state.ornaments.filter(function (o) { return o.id !== id; });
      delete this.state.likes[id];
      this.save();
    },
    removeHouse: function (no) {
      delete this.state.houses[String(no)];
      this.state.ornaments = this.state.ornaments.filter(function (o) { return o.no !== no; });
      if (this.state.me && this.state.me.no === no) this.state.me = null;
      this.save();
    },

    /* 내 1회성 플래그 */
    flag: function (k, v) {
      var me = this.state.me;
      if (!me) return v === undefined ? null : this;
      if (!me.flags) me.flags = {};
      if (v === undefined) return me.flags[k];
      me.flags[k] = v;
      this.save();
      return v;
    },
    hasFlag: function (k) {
      var me = this.state.me;
      return !!(me && me.flags && me.flags[k]);
    },

    /* ---------- 눈송이 코인 (비입주자는 pendingCoins 에 쌓는다) ---------- */
    coins: function () {
      var me = this.state.me;
      if (me) return typeof me.coins === 'number' ? me.coins : 0;
      return Math.max(0, this.state.pendingCoins || 0);
    },
    addCoins: function (n) {
      var me = this.state.me;
      if (!me) {
        this.state.pendingCoins = Math.max(0, (this.state.pendingCoins || 0) + n);
        this.save();
        return this.state.pendingCoins;
      }
      me.coins = Math.max(0, (me.coins || 0) + n);
      this.save();
      return me.coins;
    },
    spend: function (n) {
      var me = this.state.me;
      if (!me || (me.coins || 0) < n) return false;
      me.coins -= n;
      this.save();
      return true;
    },

    /* ---------- 상점 ---------- */
    owns: function (id) {
      var me = this.state.me;
      return !!(me && me.inventory && me.inventory.indexOf(id) >= 0);
    },
    buy: function (item) {
      var me = this.state.me;
      if (!me) return false;
      if (this.owns(item.id)) return false;
      if ((me.coins || 0) < item.p) return false;
      me.coins -= item.p;
      me.inventory.push(item.id);
      if (me.equipped.indexOf(item.id) < 0) me.equipped.push(item.id);
      this.save();
      return true;
    },
    toggleEquip: function (id) {
      var me = this.state.me;
      if (!me) return false;
      var i = me.equipped.indexOf(id);
      if (i >= 0) me.equipped.splice(i, 1);
      else me.equipped.push(id);
      this.save();
      return me.equipped.indexOf(id) >= 0;
    },
    equipped: function () {
      var me = this.state.me;
      return (me && me.equipped) || [];
    },
    equippedOf: function (no) {
      var h = this.house(no);
      var me = this.state.me;
      if (me && me.no === no) return me.equipped || [];
      return (h && h.equipped) || [];
    },

    /* ---------- 방명록 ---------- */
    notes: function (no) {
      return (this.state.guestbooks[String(no)] || []).slice().sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
    },
    addNote: function (no, text) {
      var me = this.state.me;
      if (!me) return null;
      var k = String(no);
      var today = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
      var list = this.state.guestbooks[k] || (this.state.guestbooks[k] = []);
      if (this.wroteToday(no, today)) return { dup: true };
      var note = {
        id: 'note-' + no + '-' + Date.now(), nick: me.nickname, no: me.no,
        text: text, at: Date.now(), day: today
      };
      list.push(note);
      var reward = 0;
      if (no !== me.no && !this.wroteToday(no, today)) {
        reward = 5;
        me.flags = me.flags || {};
        var w = me.flags.wrote = me.flags.wrote || {};
        w[String(no) + '@' + today] = true;
        me.coins = (me.coins || 0) + reward;
      }
      this.save();
      return { note: note, reward: reward };
    },
    wroteToday: function (no, day) {
      var me = this.state.me;
      if (!me || !me.flags || !me.flags.wrote) return false;
      return !!me.flags.wrote[String(no) + '@' + day];
    },

    /* ---------- 어드벤트 ---------- */
    adventOpen: function (day, pack) {
      var me = this.state.me;
      var key = String(day);
      if (this.state.advent[key]) return null;
      this.state.advent[key] = { sticker: pack.sticker, coins: pack.coins, fortune: pack.fortune, at: Date.now() };
      if (me) me.coins = (me.coins || 0) + pack.coins;
      else this.state.pendingCoins = Math.max(0, (this.state.pendingCoins || 0) + pack.coins);
      this.save();
      return this.state.advent[key];
    },
    adventHas: function (day) { return !!this.state.advent[String(day)]; },

    /* ---------- 출석 ---------- */
    attend: function () {
      var me = this.state.me;
      var today = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
      if (this.state.lastAttend === today) return 0;
      this.state.lastAttend = today;
      if (me) me.coins = (me.coins || 0) + 3;
      else this.state.pendingCoins = Math.max(0, (this.state.pendingCoins || 0) + 3);
      this.save();
      return 3;
    },

    resetAll: function () {
      var self = this;
      return this.adapter.clear().then(function () {
        self.state = seed(blankState());
        return self.save();
      });
    }
  };

  MV.store = Store;
})(window);
