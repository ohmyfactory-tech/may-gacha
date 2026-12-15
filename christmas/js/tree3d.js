/* ============================================================
   메이마을 v3 — 3D 클레이 트리 360° 뷰어
   · Three.js ES module 을 CDN 에서 '지연 로드' (unpkg → jsdelivr 폴백)
   · 오너먼트(최대 529개)를 황금각(golden angle) 나선으로 트리 둘레에 배치
   · 구슬 탭 = 레이캐스팅 → 기존 장식 카드 팝업(MV.flow.openCard)
   · 텍스처는 캔버스로 만들어 캐시(ornament id 기준), 이미지 텍스처는
     동시 4장씩 지연 로드 → 모바일에서도 부드럽게
   ============================================================ */
(function (w, d) {
  'use strict';
  var MV = w.MV = w.MV || {};
  var U = MV.util, S = MV.store;

  var CDN = [
    'https://unpkg.com/three@0.160.0/build/three.module.js',
    'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js'
  ];

  /* ---------- 트리 기하 ---------- */
  var BASEY = -1.45, N = 5, TIER_H = 0.95, TIER_STEP = 0.4925, R0 = 1.0;
  var APEX = 1.47;
  var tiers = [];
  function buildTiers() {
    tiers = [];
    for (var i = 0; i < N; i++) {
      var yb = BASEY + i * TIER_STEP;
      tiers.push({ yb: yb, yt: yb + TIER_H, rb: R0 * (1 - i * 0.17) });
    }
  }
  /* 높이 y 에서 보이는 트리 실루엣 반지름 */
  function silhouette(y) {
    var m = 0;
    for (var i = 0; i < tiers.length; i++) {
      var t = tiers[i];
      if (y < t.yb || y > t.yt) continue;
      var r = t.rb * (1 - (y - t.yb) / (t.yt - t.yb));
      if (r > m) m = r;
    }
    return m;
  }

  /* ---------- 상태 ---------- */
  var THREE = null, loading = null, opened = false;
  var renderer = null, scene = null, camera = null, root = null, ballGroup = null;
  var starMesh = null, glowRing = null, snowPts = null, lightPts = null, caps = null, fillLight = null;
  var balls = [], raycaster = null;
  var yaw = 0.45, pitch = 0.13, dist = 4.6, distT = 4.6;
  var dragging = false, autoSpin = true, pointers = new Map();
  var moved = 0, pinchD = 0, pinchS = 0, downAt = 0, downX = 0, downY = 0;
  var raf = null, lastT = 0, spin = 0;
  var texCache = {}, texQueue = [], texBusy = 0;
  var builtSig = '', lastOrnCount = 0;
  var dom = {};
  var CAM_Y = 0.05;

  /* ---------- 캔버스 텍스처 ---------- */
  var PALETTE = [
    ['#ffe9ec', '#e8737f', '#9c2f3d'],
    ['#e8fff4', '#5fbf95', '#1e6b4d'],
    ['#fff7d9', '#eec25c', '#9c6a13'],
    ['#eaf1ff', '#7f9fe0', '#2c4b8f'],
    ['#f8ecff', '#b98fd6', '#5f3b7d'],
    ['#fff1e2', '#e9a071', '#8f4a1e'],
    ['#e9fbfa', '#68c2be', '#1d6b68']
  ];

  function baseTexture(orn, size, hues) {
    var c = d.createElement('canvas');
    c.width = c.height = size;
    var g = c.getContext('2d');
    var grd = g.createLinearGradient(0, 0, size * 0.9, size);
    grd.addColorStop(0, hues[0]);
    grd.addColorStop(0.28, hues[1]);
    grd.addColorStop(0.72, hues[2]);
    grd.addColorStop(1, '#2a160c');
    g.fillStyle = grd;
    g.fillRect(0, 0, size, size);
    return { c: c, g: g };
  }

  function finishTexture(g, size) {
    /* 유리구슬 하이라이트 */
    var hx = size * 0.34, hy = size * 0.27, hr = size * 0.22;
    var h = g.createRadialGradient(hx, hy, 1, hx, hy, hr);
    h.addColorStop(0, 'rgba(255,255,255,1)');
    h.addColorStop(0.35, 'rgba(255,255,255,.55)');
    h.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = h;
    g.fillRect(0, 0, size, size);
    /* 가장자리 살짝 어둡게(구슬감) */
    var v = g.createRadialGradient(size / 2, size / 2, size * 0.18, size / 2, size / 2, size * 0.62);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(0.72, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(40,16,4,.42)');
    g.fillStyle = v;
    g.fillRect(0, 0, size, size);
  }

  function emojiTexture(orn, size, hues) {
    var b = baseTexture(orn, size, hues);
    /* 구슬 테두리 링 — 이모지가 없는 환경에서도 장식 구슬처럼 보이게 */
    b.g.strokeStyle = 'rgba(255,255,255,.34)';
    b.g.lineWidth = Math.max(1, size * 0.022);
    b.g.beginPath();
    b.g.arc(size / 2, size / 2, size * 0.335, 0, 6.2832);
    b.g.stroke();
    b.g.fillStyle = 'rgba(255,255,255,.14)';
    b.g.beginPath();
    b.g.arc(size / 2, size / 2, size * 0.4, 0, 6.2832);
    b.g.fill();
    b.g.font = Math.round(size * 0.52) + 'px "Apple Color Emoji","Segoe UI Emoji",system-ui,sans-serif';
    b.g.textAlign = 'center';
    b.g.textBaseline = 'middle';
    b.g.fillText(orn.emoji || '🎄', size / 2, size * 0.55);
    finishTexture(b.g, size);
    return b.c;
  }

  function photoTexture(img, size) {
    var b = baseTexture(null, size, ['#fdf3d8', '#e8c884', '#a9772a']);
    try {
      var s = Math.max(size / img.width, size / img.height);
      var cw = img.width * s, ch = img.height * s;
      b.g.drawImage(img, (size - cw) / 2, (size - ch) / 2, cw, ch);
    } catch (e) {}
    finishTexture(b.g, size);
    return b.c;
  }

  var FALLBACK = [0xef6b6b, 0x7ec4a0, 0xf5c76b, 0x9db8e8, 0xd6a3d6, 0xf2a7a7, 0x8fd3b4];

  function texSize(n) { return n > 220 ? 96 : n > 90 ? 128 : 160; }

  function makeTex(orn, size, hues) {
    var t = new THREE.CanvasTexture(emojiTexture(orn, size, hues));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 2;
    return t;
  }

  function loadPhotoTex(orn, size) {
    return new Promise(function (resolve) {
      var img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = function () {
        var t = new THREE.CanvasTexture(photoTexture(img, size));
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 2;
        resolve(t);
      };
      img.onerror = function () { resolve(null); };
      img.src = orn.img;
    });
  }

  function pumpQueue() {
    while (texBusy < 4 && texQueue.length) {
      var job = texQueue.shift();
      texBusy++;
      loadPhotoTex(job.orn, job.size).then(function (t) {
        texBusy--;
        if (job.done) return;
        if (t) {
          texCache[job.orn.id] = t;
          job.mesh.material.map = t;
          job.mesh.material.color.setHex(0xffffff);
          job.mesh.material.needsUpdate = true;
        }
      });
    }
  }

  /* ---------- 씬 ---------- */
  function initThree(mod) {
    THREE = mod;
    raycaster = new THREE.Raycaster();
    buildTiers();

    var canvas = dom.canvas;
    renderer = new THREE.WebGLRenderer({
      canvas: canvas, antialias: true, alpha: true, powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(w.devicePixelRatio || 1, 1.75));
    renderer.setSize(w.innerWidth, w.innerHeight, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;

    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x140d12, 0.055);

    camera = new THREE.PerspectiveCamera(fitFov(4.6), w.innerWidth / w.innerHeight, 0.1, 60);

    root = new THREE.Group();
    scene.add(root);
    scene.add(new THREE.Object3D());

    /* 조명 — 촛불 같은 따뜻한 밤 */
    var hemi = new THREE.HemisphereLight(0xffe6c2, 0x33211a, 1.08);
    scene.add(hemi);
    var key = new THREE.DirectionalLight(0xfff0d2, 1.62);
    key.position.set(2.4, 3.6, 2.8);
    scene.add(key);
    var rim = new THREE.DirectionalLight(0xa8c8ff, 0.62);
    rim.position.set(-3, 1.2, -2.4);
    scene.add(rim);
    var warm1 = new THREE.PointLight(0xffb867, 6.5, 8, 2);
    warm1.position.set(1.15, -0.35, 1.05);
    scene.add(warm1);
    var warm2 = new THREE.PointLight(0xffcf8a, 3.2, 7, 2);
    warm2.position.set(-1.2, 0.55, 0.6);
    scene.add(warm2);
    var topLight = new THREE.PointLight(0xfff0b0, 2.6, 5, 2);
    topLight.position.set(0, APEX + 0.5, 0.35);
    scene.add(topLight);

    /* 카메라를 따라다니는 은은한 앞조명 — 어느 각도에서 돌려도 구슬이 살아 있게 */
    fillLight = new THREE.DirectionalLight(0xfff0dc, 1.02);
    scene.add(fillLight);

    buildTree();
    buildSnow();
    resize();
    applyCamera();
    startLoop();
  }

  function buildTree() {
    var greenDark = new THREE.MeshStandardMaterial({ color: 0x1b3f2d, roughness: 0.92, metalness: 0.0 });
    var greenMid = new THREE.MeshStandardMaterial({ color: 0x22503a, roughness: 0.88, metalness: 0.0 });
    var snowMat = new THREE.MeshStandardMaterial({ color: 0xf3f8ff, roughness: 0.62, metalness: 0.0 });
    var trunkMat = new THREE.MeshStandardMaterial({ color: 0x4d2f1d, roughness: 0.95 });

    /* 줄기 */
    var trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.14, 0.34, 16), trunkMat);
    trunk.position.y = BASEY - 0.06;
    root.add(trunk);

    /* 층층이 쌓인 부드러운 원뿔 */
    for (var i = 0; i < tiers.length; i++) {
      var t = tiers[i];
      var h = t.yt - t.yb;
      var cone = new THREE.Mesh(
        new THREE.ConeGeometry(t.rb, h, 40, 1, false),
        i % 2 ? greenMid : greenDark
      );
      cone.position.y = t.yb + h / 2;
      root.add(cone);

      /* 눈이 살짝 앉은 층 끝자락 */
      var rim = new THREE.Mesh(new THREE.TorusGeometry(t.rb * 0.955, 0.03, 8, 44), snowMat);
      rim.rotation.x = -Math.PI / 2;
      rim.position.y = t.yb + 0.016;
      rim.scale.y = 1.0;
      root.add(rim);

      /* 가지 끝 눈뭉치 몇 개 */
      var blobs = i === 0 ? 6 : 4;
      for (var b = 0; b < blobs; b++) {
        var ang = (b / blobs) * Math.PI * 2 + i * 1.7;
        var yy = t.yb + h * (0.12 + 0.16 * ((b * 7 + i * 3) % 5) / 5);
        var rr = t.rb * (1 - (yy - t.yb) / h) * 0.99;
        var blob = new THREE.Mesh(new THREE.SphereGeometry(0.052 + (b % 3) * 0.012, 10, 8), snowMat);
        blob.position.set(Math.cos(ang) * rr, yy, Math.sin(ang) * rr);
        blob.scale.y = 0.55;
        root.add(blob);
      }
    }

    /* 꼭대기 눈 + 금색 별 */
    var cap = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.2, 20), snowMat);
    cap.position.y = APEX - 0.06;
    root.add(cap);

    var shape = new THREE.Shape();
    var spikes = 5, outer = 0.132, inner = 0.056;
    for (var s = 0; s < spikes * 2; s++) {
      var r = s % 2 ? inner : outer;
      var a = (s / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
      if (s === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    shape.closePath();
    var goldMat = new THREE.MeshStandardMaterial({
      color: 0xffcf5e, metalness: 0.85, roughness: 0.24,
      emissive: 0xffb03a, emissiveIntensity: 0.55
    });
    starMesh = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape, { depth: 0.055, bevelEnabled: true, bevelSize: 0.014, bevelThickness: 0.012, bevelSegments: 2 }),
      goldMat
    );
    starMesh.position.set(0, APEX + 0.115, -0.025);
    root.add(starMesh);
    var starLight = new THREE.PointLight(0xffd98a, 1.6, 2.4, 2);
    starLight.position.set(0, APEX + 0.2, 0.2);
    root.add(starLight);

    /* 꼬마전구 — 나선으로 감은 따뜻한 불빛 */
    var bulbs = 76, bGeo = new THREE.SphereGeometry(0.0165, 8, 6);
    var bMat = new THREE.MeshBasicMaterial({ color: 0xffdc9c });
    lightPts = new THREE.InstancedMesh(bGeo, bMat, bulbs);
    var m4 = new THREE.Matrix4();
    for (var k = 0; k < bulbs; k++) {
      var u = (k + 0.5) / bulbs;
      var yy2 = (BASEY + 0.28) + u * (APEX - BASEY - 0.45);
      var rr2 = silhouette(yy2) * 0.985 + 0.02;
      var aa = u * Math.PI * 2 * 7.2;
      m4.makeTranslation(Math.cos(aa) * rr2, yy2, Math.sin(aa) * rr2);
      lightPts.setMatrixAt(k, m4);
    }
    lightPts.instanceMatrix.needsUpdate = true;
    root.add(lightPts);

    /* 바닥 그림자 */
    var shadowTex = softShadowTexture();
    var shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 3.2),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.55, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = BASEY - 0.23;
    root.add(shadow);

    /* 오너먼트 그룹 */
    ballGroup = new THREE.Group();
    root.add(ballGroup);
  }

  function softShadowTexture() {
    var c = d.createElement('canvas');
    c.width = c.height = 128;
    var g = c.getContext('2d');
    var r = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    r.addColorStop(0, 'rgba(30,12,6,.62)');
    r.addColorStop(0.55, 'rgba(30,12,6,.28)');
    r.addColorStop(1, 'rgba(30,12,6,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
    var t = new THREE.CanvasTexture(c);
    return t;
  }

  function buildSnow() {
    var n = 170, pos = new Float32Array(n * 3), spd = [];
    for (var i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 6;
      pos[i * 3 + 1] = -1.6 + Math.random() * 4.6;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 6;
      spd.push(0.16 + Math.random() * 0.42);
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var dot = snowTexture();
    var m = new THREE.PointsMaterial({
      size: 0.055, map: dot, transparent: true, opacity: 0.85,
      depthWrite: false, sizeAttenuation: true, color: 0xffffff, blending: THREE.AdditiveBlending
    });
    snowPts = new THREE.Points(g, m);
    snowPts.userData.spd = spd;
    root.add(snowPts);
  }

  function snowTexture() {
    var c = d.createElement('canvas');
    c.width = c.height = 32;
    var g = c.getContext('2d');
    var r = g.createRadialGradient(16, 16, 0, 16, 16, 15);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.4, 'rgba(255,255,255,.72)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.beginPath(); g.arc(16, 16, 15, 0, 6.2832); g.fill();
    return new THREE.CanvasTexture(c);
  }

  /* ---------- 오너먼트 배치 (황금각 나선) ---------- */
  function buildOrnaments(force) {
    var list = S.ornaments().sort(function (a, b) { return (a.createdAt || 0) - (b.createdAt || 0); });
    var n = list.length;
    var sig = n + ':' + (list.map(function (o) { return o.id; }).join(',') ).length + ':' + list.map(function (o) { return o.id; }).slice(-1)[0];
    if (!force && sig === builtSig) return;
    builtSig = sig;
    lastOrnCount = n;

    /* 기존 구슬 정리 */
    while (ballGroup.children.length) {
      var ch = ballGroup.children.pop();
      if (ch.geometry) ch.geometry.dispose();
      if (ch.material) ch.material.dispose();
    }
    balls = [];
    if (caps) { root.remove(caps); caps.geometry.dispose(); caps = null; }

    var countChip = dom.count;
    if (countChip) countChip.innerHTML = '🎄 장식 <b>' + n + '</b>개';
    if (dom.empty) dom.empty.classList.toggle('on', n === 0);

    var GA = Math.PI * (3 - Math.sqrt(5));   // 황금각 ≈ 2.39996
    var yTop = APEX - 0.34, yBot = BASEY + 0.32;
    var ballR = U.clamp(0.105 * Math.sqrt(28 / Math.max(n, 12)), 0.04, 0.086);
    var size = texSize(n);
    var geo = new THREE.SphereGeometry(1, n > 260 ? 10 : 16, n > 260 ? 8 : 12);

    for (var i = 0; i < n; i++) {
      var o = list[i];
      var u = (i + 0.5) / n;                       // 0 = 꼭대기, 1 = 바닥
      var t = Math.sqrt(u);                        // 원뿔 표면적 기준 균등 분포
      var y = yTop - t * (yTop - yBot);
      var rad = silhouette(y) * 0.985 + ballR * 0.42;
      var ang = i * GA + (o.no || 0) * 0.37;
      var sc = ballR * (0.88 + ((i * 37) % 23) / 23 * 0.24);

      var mat = new THREE.MeshStandardMaterial({
        color: texCache[o.id] ? 0xffffff : FALLBACK[i % FALLBACK.length],
        roughness: 0.26, metalness: 0.12,
        emissive: 0x241609, emissiveIntensity: 1
      });
      var m = new THREE.Mesh(geo, mat);
      m.scale.setScalar(sc);
      m.position.set(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
      m.userData.orn = o;
      m.userData.base = sc;
      m.userData.pop = 0;
      ballGroup.add(m);
      balls.push(m);

      if (o.img) {
        if (texCache[o.id]) {
          mat.map = texCache[o.id];
          mat.color.setHex(0xffffff);
          mat.needsUpdate = true;
        } else {
          texQueue.push({ orn: o, mesh: m, size: size });
        }
      } else {
        var et = makeTex(o, size, PALETTE[i % PALETTE.length]);
        texCache[o.id] = et;
        mat.map = et;
        mat.color.setHex(0xffffff);
        mat.needsUpdate = true;
      }
    }
    pumpQueue();

    /* 금색 캡 — 인스턴스 한 번에 */
    if (n) {
      var capGeo = new THREE.CylinderGeometry(0.34, 0.30, 0.5, 12);
      var capMat = new THREE.MeshStandardMaterial({ color: 0xffd277, metalness: 0.9, roughness: 0.26 });
      caps = new THREE.InstancedMesh(capGeo, capMat, n);
      var m4 = new THREE.Matrix4();
      for (var j = 0; j < n; j++) {
        var b2 = balls[j];
        var s2 = b2.userData.base;
        m4.compose(
          new THREE.Vector3(b2.position.x, b2.position.y + s2 * 1.0, b2.position.z),
          new THREE.Quaternion(),
          new THREE.Vector3(s2, s2, s2)
        );
        caps.setMatrixAt(j, m4);
      }
      caps.instanceMatrix.needsUpdate = true;
      root.add(caps);
    }
  }

  /* ---------- 카메라 / 루프 ---------- */
  /* 화면 비율에 맞춰 트리 전체가 들어오도록 수직 화각을 계산 */
  function fitFov(d) {
    var aspect = w.innerWidth / Math.max(1, w.innerHeight);
    var need = Math.max(1.92, 1.16 / aspect);
    return U.clamp(2 * Math.atan(need / d) * 180 / Math.PI, 26, 82);
  }

  function applyCamera() {
    if (!camera) return;
    var cp = Math.cos(pitch), sp = Math.sin(pitch);
    camera.position.set(Math.sin(yaw) * cp * dist, CAM_Y + sp * dist + 0.08, Math.cos(yaw) * cp * dist);
    camera.lookAt(0, CAM_Y + 0.04, 0);
    if (fillLight) {
      fillLight.position.copy(camera.position);
      fillLight.target.position.set(0, CAM_Y, 0);
      fillLight.target.updateMatrixWorld();
    }
  }

  function resize() {
    if (!renderer || !camera) return;
    var ww = w.innerWidth, hh = w.innerHeight;
    renderer.setPixelRatio(Math.min(w.devicePixelRatio || 1, 1.75));
    renderer.setSize(ww, hh, false);
    camera.aspect = ww / hh;
    camera.fov = fitFov(4.6);
    camera.updateProjectionMatrix();
  }

  function startLoop() {
    if (raf) return;
    lastT = performance.now();
    var tick = function (now) {
      raf = requestAnimationFrame(tick);
      var dt = Math.min(0.05, (now - lastT) / 1000) || 0.016;
      lastT = now;

      /* 살짝 흔들리는 자동 회전 */
      if (autoSpin && !dragging) yaw += 0.16 * dt;
      yaw += spin * dt;
      spin *= 0.92;
      dist += (distT - dist) * Math.min(1, dt * 9);
      applyCamera();

      if (starMesh) {
        starMesh.rotation.y = Math.sin(now / 2600) * 0.35;
        starMesh.material.emissiveIntensity = 0.5 + Math.sin(now / 500) * 0.16;
      }
      if (snowPts) {
        var p = snowPts.geometry.attributes.position, arr = p.array, spd = snowPts.userData.spd;
        for (var i = 0; i < spd.length; i++) {
          arr[i * 3 + 1] -= spd[i] * dt;
          arr[i * 3] += Math.sin(now / 1400 + i) * 0.0016;
          if (arr[i * 3 + 1] < BASEY - 0.3) {
            arr[i * 3 + 1] = APEX + 0.9;
            arr[i * 3] = (Math.random() - 0.5) * 5.4;
            arr[i * 3 + 2] = (Math.random() - 0.5) * 5.4;
          }
        }
        p.needsUpdate = true;
      }
      for (var b = 0; b < balls.length; b++) {
        var m = balls[b];
        if (m.userData.pop > 0) {
          m.userData.pop = Math.max(0, m.userData.pop - dt * 2.6);
          var k = 1 + Math.sin((1 - m.userData.pop) * Math.PI) * 0.35 * m.userData.pop;
          m.scale.setScalar(m.userData.base * k);
        }
      }
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(tick);
  }

  function stopLoop() {
    if (raf) cancelAnimationFrame(raf);
    raf = null;
  }

  /* ---------- 입력 ---------- */
  function setPointerHandlers() {
    var el = dom.canvas;
    el.style.touchAction = 'none';

    el.addEventListener('pointerdown', function (e) {
      el.setPointerCapture && el.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      dragging = true;
      moved = 0;
      downX = e.clientX; downY = e.clientY; downAt = Date.now();
      if (pointers.size === 2) {
        var pts = Array.from(pointers.values());
        pinchD = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        pinchS = distT;
        moved = 999;
      }
    });

    el.addEventListener('pointermove', function (e) {
      var p = pointers.get(e.pointerId);
      if (!p) return;
      var dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      moved += Math.abs(dx) + Math.abs(dy);
      if (pointers.size === 1) {
        yaw -= dx * 0.0085;
        pitch = U.clamp(pitch + dy * 0.0052, -0.42, 0.86);
        applyCamera();
      } else if (pointers.size === 2) {
        var pts = Array.from(pointers.values());
        var dd = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (pinchD > 0) distT = U.clamp(pinchS * (pinchD / dd), 2.2, 8.2);
      }
    });

    function up(e) {
      if (!pointers.has(e.pointerId)) return;
      var small = moved < 10 && Date.now() - downAt < 700;
      pointers.delete(e.pointerId);
      if (pointers.size === 0) dragging = false;
      if (small && pointers.size === 0) {
        if (autoSpin) { autoSpin = false; paintAuto(); }
        tap(e.clientX, e.clientY);
      }
      pinchD = 0;
    }
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);

    el.addEventListener('wheel', function (e) {
      e.preventDefault();
      distT = U.clamp(distT + e.deltaY * 0.0016, 2.2, 8.2);
    }, { passive: false });
  }

  function tap(cx, cy) {
    if (!raycaster || !camera) return;
    var r = dom.canvas.getBoundingClientRect();
    var nx = ((cx - r.left) / r.width) * 2 - 1;
    var ny = -((cy - r.top) / r.height) * 2 + 1;
    raycaster.setFromCamera(new THREE.Vector2(nx, ny), camera);
    var hit = raycaster.intersectObjects(balls, false);
    if (!hit.length) return;
    var m = hit[0].object, orn = m.userData.orn;
    if (!orn) return;
    m.userData.pop = 1;
    U.sfx.pop();
    U.hearts(cx, cy, 5);
    setTimeout(function () { MV.flow.openCard(orn.id); }, 90);
  }

  /* ---------- 열고 닫기 ---------- */
  function cacheDom() {
    if (dom.canvas) return;
    dom.canvas = U.$('#tree3dCanvas');
    dom.layer = U.$('#tree3d');
    dom.loading = U.$('#t3Loading');
    dom.count = U.$('#t3Count');
    dom.hint = U.$('#t3Hint');
    dom.empty = U.$('#t3Empty');
    dom.auto = U.$('#t3Auto');
  }

  function paintAuto() {
    if (!dom.auto) return;
    dom.auto.classList.toggle('on', autoSpin);
    dom.auto.innerHTML = autoSpin ? '🔄 <span class="lbl">자동 회전</span>' : '⏸ <span class="lbl">회전 멈춤</span>';
  }

  function loadThree() {
    if (loading) return loading;
    loading = new Promise(function (resolve, reject) {
      var i = 0;
      function next() {
        if (i >= CDN.length) { reject(new Error('three-load')); return; }
        import(CDN[i]).then(function (mod) {
          resolve(mod);
        }).catch(function () { i++; next(); });
      }
      next();
    });
    return loading;
  }

  function open() {
    cacheDom();
    if (!dom.layer) return;
    wire();
    opened = true;
    dom.layer.classList.add('on');
    dom.layer.setAttribute('aria-hidden', 'false');
    if (!THREE && dom.loading) dom.loading.classList.add('on');
    if (dom.hint) { dom.hint.classList.remove('hide'); setTimeout(function () { dom.hint && dom.hint.classList.add('hide'); }, 6000); }
    U.sfx.open();

    var go = THREE ? Promise.resolve(THREE) : loadThree().then(function (mod) {
      if (!renderer) initThree(mod);
      return mod;
    });

    go.then(function () {
      if (dom.loading) dom.loading.classList.remove('on');
      buildOrnaments(false);
      resize();
      startLoop();
    }).catch(function () {
      if (dom.loading) dom.loading.classList.remove('on');
      U.toast('3D 뷰를 불러오지 못했어요. 잠시 후 다시 시도해 주세요');
      close();
    });
  }

  function close() {
    opened = false;
    if (dom.layer) {
      dom.layer.classList.remove('on');
      dom.layer.setAttribute('aria-hidden', 'true');
    }
    stopLoop();
    U.sfx.tap();
  }

  function isOpen() { return opened; }

  function wire() {
    cacheDom();
    if (!dom.canvas || dom.canvas.dataset.wired) return;
    dom.canvas.dataset.wired = '1';
    setPointerHandlers();
    paintAuto();
    S.onChange(function () { if (opened && THREE) buildOrnaments(false); });

    U.$('#t3Close').onclick = function () { close(); };
    if (dom.auto) dom.auto.onclick = function () {
      autoSpin = !autoSpin;
      paintAuto();
      U.sfx.tap();
    };
    var rst = U.$('#t3Reset');
    if (rst) rst.onclick = function () {
      yaw = 0.45; pitch = 0.13; distT = 4.6; spin = 0;
      applyCamera();
      U.sfx.tap();
    };
    var addBtn = U.$('#t3Add');
    if (addBtn) addBtn.onclick = function () {
      U.sfx.open();
      var me = S.me();
      if (!me) { MV.flow.openApply(); return; }
      var mine = S.myOrnament();
      if (mine) MV.flow.openCard(mine.id);
      else MV.flow.openOrnamentForm();
    };
    w.addEventListener('resize', function () { if (opened) resize(); });
  }

  MV.tree3d = {
    open: open, close: close, isOpen: isOpen, wire: wire,
    projectBall: function (i) {
      if (!THREE || !camera || !balls[i]) return null;
      var v = new THREE.Vector3();
      balls[i].getWorldPosition(v);
      v.project(camera);
      var r = dom.canvas.getBoundingClientRect();
      return { x: (v.x * 0.5 + 0.5) * r.width + r.left, y: (-v.y * 0.5 + 0.5) * r.height + r.top };
    },
    count: function () { return balls.length; },
    faceFront: function () { yaw = 0.45; pitch = 0.13; distT = 4.6; applyCamera(); },
    rotateTo: function (rad) { yaw = rad; applyCamera(); },
    get yaw() { return yaw; },
    refresh: function () { if (THREE && opened) buildOrnaments(true); }
  };
})(window, document);
