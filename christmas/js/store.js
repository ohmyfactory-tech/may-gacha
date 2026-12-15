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
    house: function (no) { return this.state.houses[String(no)] || null; },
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
      s.me = {
        no: no, nickname: info.nickname, threads: info.threads || '',
        roof: info.roof, door: info.door, movedAt: Date.now(),
        flags: { drawers: [false, false, false], safe: false, stocking: false, snowman: false, golden: false, tree: [], lights: true }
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
