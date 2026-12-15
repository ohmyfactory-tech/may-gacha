/* 메이마을 v2 — 팬/핀치 줌 스테이지 (마을·오두막 공용) */
(function (w) {
  'use strict';
  var MV = w.MV = w.MV || {};
  var U = MV.util;

  function PZ(opts) {
    this.stage = opts.stage;
    this.plane = opts.plane;
    this.planeW = opts.planeW;
    this.planeH = opts.planeH;
    this.minScale = opts.minScale || 0.2;
    this.maxScale = opts.maxScale || 2;
    this.panOnly = !!opts.panOnly;
    this.clampTight = opts.clampTight !== false;
    this.x = 0; this.y = 0; this.s = 1;
    this.pointers = new Map();
    this.moved = 0;
    this.lastTap = 0;
    this.onTap = opts.onTap || null;
    this.onChange = opts.onChange || null;
    this._bind();
    this.resize(true);
  }

  PZ.prototype.resize = function (keep) {
    var r = this.stage.getBoundingClientRect();
    this.vw = r.width; this.vh = r.height;
    if (!keep) {
      this.x = (this.vw - this.planeW * this.s) / 2;
      this.y = (this.vh - this.planeH * this.s) / 2;
    }
    this.apply();
  };

  PZ.prototype.apply = function () {
    this.plane.style.transform = 'translate3d(' + this.x + 'px,' + this.y + 'px,0) scale(' + this.s + ')';
    if (this.onChange) this.onChange(this);
  };

  PZ.prototype.fitScale = function (mode) {
    var sx = this.vw / this.planeW, sy = this.vh / this.planeH;
    return mode === 'cover' ? Math.max(sx, sy) : Math.min(sx, sy);
  };

  PZ.prototype.setScale = function (s, cx, cy) {
    cx = cx == null ? this.vw / 2 : cx;
    cy = cy == null ? this.vh / 2 : cy;
    var ns = U.clamp(s, this.minScale, this.maxScale);
    if (ns === this.s) return;
    this.x = cx - (cx - this.x) * (ns / this.s);
    this.y = cy - (cy - this.y) * (ns / this.s);
    this.s = ns;
    this.clampPan();
    this.apply();
  };

  PZ.prototype.zoomBy = function (f, cx, cy) { this.setScale(this.s * f, cx, cy); };

  PZ.prototype.clampPan = function () {
    var pw = this.planeW * this.s, ph = this.planeH * this.s;
    var mx = Math.max(0, (this.vw - pw) / 2), my = Math.max(0, (this.vh - ph) / 2);
    if (pw <= this.vw) this.x = (this.vw - pw) / 2;
    else this.x = U.clamp(this.x, this.vw - pw - 0, 0);
    if (ph <= this.vh) this.y = (this.vh - ph) / 2;
    else this.y = U.clamp(this.y, this.vh - ph - 0, 0);
  };

  PZ.prototype.centerOn = function (px, py, s, animate) {
    if (s != null) this.s = U.clamp(s, this.minScale, this.maxScale);
    var tx = this.vw / 2 - px * this.s;
    var ty = this.vh / 2 - py * this.s;
    this.animateTo(tx, ty, animate);
  };

  PZ.prototype.animateTo = function (tx, ty, animate) {
    // 목표에서 clamp 계산
    var pw = this.planeW * this.s, ph = this.planeH * this.s;
    if (pw <= this.vw) tx = (this.vw - pw) / 2; else tx = U.clamp(tx, this.vw - pw, 0);
    if (ph <= this.vh) ty = (this.vh - ph) / 2; else ty = U.clamp(ty, this.vh - ph, 0);
    if (!animate) { this.x = tx; this.y = ty; this.apply(); return; }
    var sx = this.x, sy = this.y, self = this, t0 = performance.now(), dur = 420;
    function step(t) {
      var k = Math.min(1, (t - t0) / dur);
      var e = 1 - Math.pow(1 - k, 3);
      self.x = sx + (tx - sx) * e;
      self.y = sy + (ty - sy) * e;
      self.apply();
      if (k < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  };

  PZ.prototype._bind = function () {
    var self = this, st = this.stage;
    st.style.touchAction = 'none';

    st.addEventListener('pointerdown', function (e) {
      // 버튼·집·장식·핫스팟 위에서 시작한 누름은 그 요소가 처리하게 둔다
      if (e.target.closest && e.target.closest('button,a,input,textarea,select,label,.hud,.hs,.book-spot,.cabin-tree,.cabin-sosimi,.wall-frame,.retro-tv,.jhouse,.plaza-tree,#plazaTree,.poster,.tv-live,.furn')) return;
      st.setPointerCapture && st.setPointerCapture(e.pointerId);
      self.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY });
      self.moved = 0;
      st.classList.add('dragging');
      if (self.pointers.size === 2) self._pinchStart();
    });

    st.addEventListener('pointermove', function (e) {
      var p = self.pointers.get(e.pointerId);
      if (!p) return;
      var dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      self.moved += Math.abs(dx) + Math.abs(dy);

      if (self.pointers.size === 1) {
        self.x += dx; self.y += dy;
        self.clampPanSoft(); self.apply();
      } else if (self.pointers.size === 2) {
        self._pinchMove();
      }
    });

    function up(e) {
      var p = self.pointers.get(e.pointerId);
      if (!p) return;
      var wasSingle = self.pointers.size === 1;
      var totalMove = Math.abs(e.clientX - p.sx) + Math.abs(e.clientY - p.sy);
      self.pointers.delete(e.pointerId);
      if (self.pointers.size === 0) st.classList.remove('dragging');

      if (wasSingle && self.pointers.size === 0 && totalMove < 8) {
        // 탭
        var now = Date.now();
        var dbl = now - self.lastTap < 320;
        self.lastTap = now;
        if (dbl && !self.panOnly && self.onDblTap) { self.onDblTap(e.clientX, e.clientY); return; }
        if (self.onTap) self.onTap(e.clientX, e.clientY, e);
      }
      if (self.pointers.size < 2) self._pinch = null;
      self.clampPan();
      self.apply();
    }
    st.addEventListener('pointerup', up);
    st.addEventListener('pointercancel', up);
    st.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse' && e.buttons === 0) up(e); });

    // 휠 줌
    st.addEventListener('wheel', function (e) {
      if (self.panOnly) return;
      e.preventDefault();
      var f = Math.pow(1.0016, -e.deltaY);
      self.zoomBy(f, e.clientX - st.getBoundingClientRect().left, e.clientY - st.getBoundingClientRect().top);
    }, { passive: false });

    // 움직이는 동안은 부드럽게(살짝 튀어나갈 수 있게)
    this._softClamp = true;
  };

  PZ.prototype.clampPanSoft = function () {
    var pw = this.planeW * this.s, ph = this.planeH * this.s;
    var over = 90;
    if (pw <= this.vw) this.x = (this.vw - pw) / 2;
    else this.x = U.clamp(this.x, this.vw - pw - over, over);
    if (ph <= this.vh) this.y = (this.vh - ph) / 2;
    else this.y = U.clamp(this.y, this.vh - ph - over, over);
  };

  PZ.prototype._pinchStart = function () {
    var pts = Array.from(this.pointers.values());
    var dx = pts[0].x - pts[1].x, dy = pts[0].y - pts[1].y;
    this._pinch = {
      dist: Math.hypot(dx, dy),
      cx: (pts[0].x + pts[1].x) / 2,
      cy: (pts[0].y + pts[1].y) / 2,
      s: this.s,
      x: this.x, y: this.y
    };
    this.moved = 999;
  };

  PZ.prototype._pinchMove = function () {
    if (!this._pinch) return this._pinchStart();
    var pts = Array.from(this.pointers.values());
    var dx = pts[0].x - pts[1].x, dy = pts[0].y - pts[1].y;
    var dist = Math.hypot(dx, dy);
    var cx = (pts[0].x + pts[1].x) / 2, cy = (pts[0].y + pts[1].y) / 2;
    var r = this._pinch;
    var ns = U.clamp(r.s * (dist / Math.max(1, r.dist)), this.minScale, this.maxScale);
    var k = ns / r.s;
    this.s = ns;
    this.x = cx - (r.cx - r.x) * k;
    this.y = cy - (r.cy - r.y) * k;
    this.clampPanSoft();
    this.apply();
  };

  MV.PZ = PZ;
})(window);
