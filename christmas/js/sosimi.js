/* ==========================================================================
   메이마을 크리스마스 대작전 — 소심이 인형 옷입히기 (js/sosimi.js)
   전역 노출: window.MV.sosimi = { mountCabin, openModal }
   ========================================================================== */
(function () {
  "use strict";

  const MV = (window.MV = window.MV || {});

  const STORAGE_FALLBACK_KEY = "MV_SOSIMI_FALLBACK_V1";

  const CATEGORIES = [
    { id: "hat", label: "모자" },
    { id: "top", label: "상의·망토" },
    { id: "scarf", label: "목도리" },
    { id: "prop", label: "손 소품" }
  ];

  const DEFAULT_OUTFIT = Object.freeze({
    hat: "none",
    top: "none",
    scarf: "none",
    prop: "none"
  });

  const DEFAULT_OWNED = Object.freeze([
    "hat_none",
    "hat_santa",
    "top_none",
    "top_cape_burgundy",
    "scarf_none",
    "scarf_candy",
    "prop_none",
    "prop_candy_cane"
  ]);

  /**
   * 파츠 카탈로그
   * price: 0이면 기본 무료, >0이면 눈송이 코인(me.coins)으로 구매
   */
  const PARTS_CATALOG = [
    // ---------------- 모자 / 머리장식 (hat) ----------------
    {
      id: "hat_none",
      slot: "hat",
      value: "none",
      name: "맨머리",
      price: 0,
      renderThumb: () => `
        <svg viewBox="0 0 64 64">
          <circle cx="32" cy="34" r="18" fill="#f7e6c4" stroke="#5b3822" stroke-width="2"/>
          <path d="M22 18 Q18 8 24 10 Q27 14 26 19 Z" fill="#5b3822"/>
          <path d="M42 18 Q46 8 40 10 Q37 14 38 19 Z" fill="#5b3822"/>
          <circle cx="26" cy="34" r="2.2" fill="#3a2318"/>
          <circle cx="38" cy="34" r="2.2" fill="#3a2318"/>
        </svg>`
    },
    {
      id: "hat_santa",
      slot: "hat",
      value: "santa_hat",
      name: "산타 모자",
      price: 0,
      renderThumb: () => `
        <svg viewBox="0 0 64 64">
          <path d="M14 40 Q18 14 36 12 Q50 11 54 28 L46 31 Q43 20 34 21 Q24 22 22 40 Z" fill="#a82433" stroke="#5d2233" stroke-width="2"/>
          <rect x="11" y="36" width="42" height="10" rx="5" fill="#fff8eb" stroke="#d8c3a5" stroke-width="1.8"/>
          <circle cx="53" cy="30" r="6.5" fill="#fff8eb" stroke="#d8c3a5" stroke-width="1.8"/>
        </svg>`
    },
    {
      id: "hat_rudolph_ribbon",
      slot: "hat",
      value: "rudolph_ribbon",
      name: "루돌프 리본",
      price: 25,
      renderThumb: () => `
        <svg viewBox="0 0 64 64">
          <path d="M32 32 L15 19 Q12 29 24 34 Z" fill="#8e2532" stroke="#5d2233" stroke-width="1.8"/>
          <path d="M32 32 L49 19 Q52 29 40 34 Z" fill="#8e2532" stroke="#5d2233" stroke-width="1.8"/>
          <path d="M32 34 L17 47 Q13 38 25 34 Z" fill="#7d2f3f" stroke="#5d2233" stroke-width="1.8"/>
          <path d="M32 34 L47 47 Q51 38 39 34 Z" fill="#7d2f3f" stroke="#5d2233" stroke-width="1.8"/>
          <circle cx="32" cy="33" r="6" fill="#e6bd72" stroke="#8a5528" stroke-width="1.8"/>
          <circle cx="32" cy="45" r="4" fill="#c92a2a"/>
        </svg>`
    },
    {
      id: "hat_berry_beret",
      slot: "hat",
      value: "berry_beret",
      name: "베리 베레모",
      price: 40,
      renderThumb: () => `
        <svg viewBox="0 0 64 64">
          <ellipse cx="33" cy="33" rx="22" ry="13" transform="rotate(-10 33 33)" fill="#7d2f3f" stroke="#5d2233" stroke-width="2"/>
          <path d="M33 19 L34 12" stroke="#5b3822" stroke-width="3" stroke-linecap="round"/>
          <ellipse cx="32" cy="43" rx="14" ry="4.5" fill="#5d2233"/>
        </svg>`
    },
    {
      id: "hat_gold_crown",
      slot: "hat",
      value: "gold_crown",
      name: "골드 왕관",
      price: 60,
      renderThumb: () => `
        <svg viewBox="0 0 64 64">
          <path d="M13 44 L17 20 L27 31 L32 15 L37 31 L47 20 L51 44 Z" fill="#f2cb7e" stroke="#8a5528" stroke-width="2" stroke-linejoin="round"/>
          <rect x="13" y="42" width="38" height="7" rx="3" fill="#e6bd72" stroke="#8a5528" stroke-width="1.8"/>
          <circle cx="32" cy="45.5" r="2.3" fill="#8e2532"/>
          <circle cx="21" cy="45.5" r="1.8" fill="#2b7a78"/>
          <circle cx="43" cy="45.5" r="1.8" fill="#2b7a78"/>
        </svg>`
    },

    // ---------------- 상의 / 망토 (top) ----------------
    {
      id: "top_none",
      slot: "top",
      value: "none",
      name: "기본 몸통",
      price: 0,
      renderThumb: () => `
        <svg viewBox="0 0 64 64">
          <ellipse cx="32" cy="36" rx="18" ry="16" fill="#f7e6c4" stroke="#8a5528" stroke-width="1.8"/>
          <ellipse cx="32" cy="38" rx="9" ry="10" fill="#f7c7ce"/>
        </svg>`
    },
    {
      id: "top_cape_burgundy",
      slot: "top",
      value: "burgundy_cape",
      name: "버건디 망토",
      price: 0,
      renderThumb: () => `
        <svg viewBox="0 0 64 64">
          <path d="M18 16 Q32 22 46 16 L54 48 Q32 54 10 48 Z" fill="#6e2436" stroke="#471320" stroke-width="2" stroke-linejoin="round"/>
          <path d="M22 17 Q32 25 42 17" fill="none" stroke="#e6bd72" stroke-width="3" stroke-linecap="round"/>
          <circle cx="32" cy="24" r="4" fill="#e6bd72" stroke="#8a5528" stroke-width="1.5"/>
        </svg>`
    },
    {
      id: "top_knit_sweater",
      slot: "top",
      value: "knit_sweater",
      name: "크림 니트",
      price: 30,
      renderThumb: () => `
        <svg viewBox="0 0 64 64">
          <path d="M18 18 L10 32 L17 36 L20 28 L20 50 L44 50 L44 28 L47 36 L54 32 L46 18 L38 22 Q32 26 26 22 Z" fill="#fff7e8" stroke="#8a5528" stroke-width="1.8" stroke-linejoin="round"/>
          <path d="M23 35 H41 M23 42 H41" stroke="#c75246" stroke-width="2" stroke-dasharray="4 3"/>
        </svg>`
    },
    {
      id: "top_velvet_coat",
      slot: "top",
      value: "velvet_coat",
      name: "포레스트 코트",
      price: 50,
      renderThumb: () => `
        <svg viewBox="0 0 64 64">
          <path d="M18 16 L11 33 L18 36 L20 51 L44 51 L46 36 L53 33 L46 16 L32 20 Z" fill="#2c5e4f" stroke="#18382e" stroke-width="2" stroke-linejoin="round"/>
          <path d="M32 20 L32 51" stroke="#e6bd72" stroke-width="2"/>
          <circle cx="32" cy="30" r="2.5" fill="#e6bd72"/>
          <circle cx="32" cy="40" r="2.5" fill="#e6bd72"/>
        </svg>`
    },

    // ---------------- 목도리 (scarf) ----------------
    {
      id: "scarf_none",
      slot: "scarf",
      value: "none",
      name: "목도리 없음",
      price: 0,
      renderThumb: () => `
        <svg viewBox="0 0 64 64">
          <circle cx="32" cy="32" r="18" fill="none" stroke="#b89f82" stroke-width="2" stroke-dasharray="4 4"/>
          <text x="32" y="36" text-anchor="middle" font-size="11" fill="#7c6252" font-weight="700">NONE</text>
        </svg>`
    },
    {
      id: "scarf_candy",
      slot: "scarf",
      value: "candy_stripe",
      name: "캔디 스트라이프",
      price: 0,
      renderThumb: () => `
        <svg viewBox="0 0 64 64">
          <rect x="13" y="20" width="38" height="12" rx="6" fill="#b82938" stroke="#5d2233" stroke-width="1.8"/>
          <path d="M21 20 V32 M31 20 V32 M41 20 V32" stroke="#fff8eb" stroke-width="3.5"/>
          <path d="M38 30 L47 50 L37 52 L31 32 Z" fill="#b82938" stroke="#5d2233" stroke-width="1.8" stroke-linejoin="round"/>
          <path d="M34 39 L43 37 M36 46 L45 44" stroke="#fff8eb" stroke-width="3"/>
        </svg>`
    },
    {
      id: "scarf_gold_muffler",
      slot: "scarf",
      value: "gold_muffler",
      name: "골드 니트 목도리",
      price: 35,
      renderThumb: () => `
        <svg viewBox="0 0 64 64">
          <rect x="13" y="21" width="38" height="12" rx="6" fill="#d9a44b" stroke="#6e4718" stroke-width="1.8"/>
          <path d="M20 31 L16 50 L26 52 L30 32 Z" fill="#e6bd72" stroke="#6e4718" stroke-width="1.8" stroke-linejoin="round"/>
          <line x1="16" y1="50" x2="14" y2="56" stroke="#6e4718" stroke-width="2"/>
          <line x1="21" y1="51" x2="21" y2="57" stroke="#6e4718" stroke-width="2"/>
          <line x1="25" y1="52" x2="27" y2="57" stroke="#6e4718" stroke-width="2"/>
        </svg>`
    },

    // ---------------- 손 소품 (prop) ----------------
    {
      id: "prop_none",
      slot: "prop",
      value: "none",
      name: "빈 손",
      price: 0,
      renderThumb: () => `
        <svg viewBox="0 0 64 64">
          <circle cx="32" cy="32" r="18" fill="none" stroke="#b89f82" stroke-width="2" stroke-dasharray="4 4"/>
          <text x="32" y="36" text-anchor="middle" font-size="11" fill="#7c6252" font-weight="700">NONE</text>
        </svg>`
    },
    {
      id: "prop_candy_cane",
      slot: "prop",
      value: "candy_cane",
      name: "사탕지팡이",
      price: 0,
      renderThumb: () => `
        <svg viewBox="0 0 64 64">
          <path d="M24 52 L36 20 A8 8 0 0 1 51 25" fill="none" stroke="#fff9ef" stroke-width="7.5" stroke-linecap="round"/>
          <path d="M24 52 L36 20 A8 8 0 0 1 51 25" fill="none" stroke="#c92a2a" stroke-width="7.5" stroke-linecap="round" stroke-dasharray="5 6"/>
          <path d="M24 52 L36 20 A8 8 0 0 1 51 25" fill="none" stroke="#5d2233" stroke-width="1.4" opacity="0.45"/>
        </svg>`
    },
    {
      id: "prop_mini_lightstick",
      slot: "prop",
      value: "mini_lightstick",
      name: "미니 응원봉",
      price: 45,
      renderThumb: () => `
        <svg viewBox="0 0 64 64">
          <rect x="29" y="34" width="6" height="19" rx="3" fill="#5d2233" stroke="#3a2318" stroke-width="1.6"/>
          <circle cx="32" cy="24" r="11" fill="#fff3c4" stroke="#e6bd72" stroke-width="2.2"/>
          <polygon points="32,16 34.4,21.2 40,21.9 35.9,25.8 37,31.4 32,28.6 27,31.4 28.1,25.8 24,21.9 29.6,21.2" fill="#e6bd72"/>
        </svg>`
    },
    {
      id: "prop_gift_box",
      slot: "prop",
      value: "gift_box",
      name: "선물 상자",
      price: 35,
      renderThumb: () => `
        <svg viewBox="0 0 64 64">
          <rect x="16" y="25" width="32" height="26" rx="5" fill="#8e2532" stroke="#5d2233" stroke-width="2"/>
          <rect x="14" y="20" width="36" height="8" rx="3" fill="#a82d3c" stroke="#5d2233" stroke-width="1.8"/>
          <line x1="32" y1="20" x2="32" y2="51" stroke="#e6bd72" stroke-width="4.5"/>
          <line x1="14" y1="24" x2="50" y2="24" stroke="#e6bd72" stroke-width="3.5"/>
        </svg>`
    }
  ];

  // 내부 상태
  let activeCategory = "hat";
  let draftOutfit = { ...DEFAULT_OUTFIT };
  let currentCabinHostNo = null;
  let currentCabinIsMine = false;
  let currentCabinPlaneEl = null;
  let modalEl = null;

  /* ------------------------------------------------------------------------
     스토어 / 코인 / 유틸 연동 헬퍼
     ------------------------------------------------------------------------ */
  function readFallbackStore() {
    try {
      const raw = localStorage.getItem(STORAGE_FALLBACK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          coins: typeof parsed.coins === "number" ? parsed.coins : 100,
          sosimiOutfit: { ...DEFAULT_OUTFIT, ...(parsed.sosimiOutfit || {}) },
          sosimiOwned: Array.isArray(parsed.sosimiOwned) && parsed.sosimiOwned.length
            ? [...parsed.sosimiOwned]
            : [...DEFAULT_OWNED]
        };
      }
    } catch (_) {
      // ignore storage errors
    }
    return {
      coins: 100,
      sosimiOutfit: { ...DEFAULT_OUTFIT },
      sosimiOwned: [...DEFAULT_OWNED]
    };
  }

  let memoryFallback = readFallbackStore();

  function writeFallbackStore() {
    try {
      localStorage.setItem(STORAGE_FALLBACK_KEY, JSON.stringify(memoryFallback));
    } catch (_) {
      // ignore storage errors
    }
  }

  function getMe() {
    if (MV.store && typeof MV.store.me === "function") {
      const me = MV.store.me();
      if (me) {
        if (typeof me.coins !== "number") me.coins = 100;
        if (!me.sosimiOutfit || typeof me.sosimiOutfit !== "object") {
          me.sosimiOutfit = { ...DEFAULT_OUTFIT };
        } else {
          me.sosimiOutfit = { ...DEFAULT_OUTFIT, ...me.sosimiOutfit };
        }
        if (!Array.isArray(me.sosimiOwned) || me.sosimiOwned.length === 0) {
          me.sosimiOwned = [...DEFAULT_OWNED];
        }
        return me;
      }
    }
    return memoryFallback;
  }

  function saveMe() {
    if (MV.store && typeof MV.store.save === "function") {
      MV.store.save();
    }
    writeFallbackStore();
    syncCoinHud();
  }

  /* 내 착장을 내 집 기록에도 남겨 이웃이 봤을 때 같은 옷이 보이게 */
  function syncHouseOutfit(me) {
    if (!me || me.no == null) return;
    if (!MV.store || typeof MV.store.house !== "function") return;
    const house = MV.store.house(me.no);
    if (house) {
      house.sosimiOutfit = { ...DEFAULT_OUTFIT, ...(me.sosimiOutfit || {}) };
    }
  }

  /* 마을 HUD 눈송이 코인 숫자 맞추기 (마을 화면으로 돌아가지 않아도 어긋나지 않게) */
  function syncCoinHud() {
    const el = document.getElementById("coinN");
    if (!el) return;
    const me = getMe();
    if (me && typeof me.coins === "number") el.textContent = String(me.coins);
  }

  function getOutfitForHost(hostNo, isMine) {
    if (isMine) {
      return { ...DEFAULT_OUTFIT, ...getMe().sosimiOutfit };
    }
    if (MV.store && typeof MV.store.house === "function" && hostNo != null) {
      const house = MV.store.house(hostNo);
      if (house && house.sosimiOutfit && typeof house.sosimiOutfit === "object") {
        return { ...DEFAULT_OUTFIT, ...house.sosimiOutfit };
      }
    }
    return { ...DEFAULT_OUTFIT };
  }

  function showToast(msg) {
    if (MV.util && typeof MV.util.toast === "function") {
      MV.util.toast(msg);
    } else {
      console.log("[MV.sosimi]", msg);
    }
  }

  function playPop() {
    if (MV.util && MV.util.sfx && typeof MV.util.sfx.pop === "function") {
      MV.util.sfx.pop();
    }
  }

  function playSparkle() {
    if (MV.util && MV.util.sfx && typeof MV.util.sfx.sparkle === "function") {
      MV.util.sfx.sparkle();
    }
  }

  function findPart(slot, value) {
    return PARTS_CATALOG.find((item) => item.slot === slot && item.value === value) || null;
  }

  function isPartOwned(part) {
    if (!part) return false;
    if (part.price <= 0) return true;
    const me = getMe();
    return me.sosimiOwned.includes(part.id);
  }

  /* ------------------------------------------------------------------------
     3D 클레이풍 소심이 SVG 레이어 생성기
     (크림색 몸, 작은 갈색 뿔, 별빛 눈, 볼터치, 분홍 배 + hat/top/scarf/prop)
     ------------------------------------------------------------------------ */
  function renderBaseClaySvg() {
    return `
      <svg viewBox="0 0 180 240" aria-hidden="true">
        <defs>
          <radialGradient id="clayFurGrad" cx="38%" cy="30%" r="70%">
            <stop offset="0%" stop-color="#fff4da"/>
            <stop offset="62%" stop-color="#f6e3be"/>
            <stop offset="100%" stop-color="#dfc18d"/>
          </radialGradient>
          <radialGradient id="clayBellyGrad" cx="45%" cy="35%" r="65%">
            <stop offset="0%" stop-color="#ffe0e5"/>
            <stop offset="100%" stop-color="#f2b8c2"/>
          </radialGradient>
          <linearGradient id="clayHornGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#7c4e32"/>
            <stop offset="100%" stop-color="#472816"/>
          </linearGradient>
        </defs>

        <!-- 갈색 뿔 (작고 동글동글한 사슴 뿔) -->
        <path d="M54 56 C44 36, 48 22, 58 24 C65 25, 65 36, 63 45 C69 37, 77 39, 75 49 C73 56, 64 59, 54 56 Z"
              fill="url(#clayHornGrad)" stroke="#3a2318" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M126 56 C136 36, 132 22, 122 24 C115 25, 115 36, 117 45 C111 37, 103 39, 105 49 C107 56, 116 59, 126 56 Z"
              fill="url(#clayHornGrad)" stroke="#3a2318" stroke-width="2.4" stroke-linejoin="round"/>

        <!-- 양쪽 사슴 귀 -->
        <ellipse cx="32" cy="76" rx="14" ry="10" transform="rotate(-18 32 76)"
                 fill="url(#clayFurGrad)" stroke="#3a2318" stroke-width="2.2"/>
        <ellipse cx="33" cy="76" rx="8" ry="5" transform="rotate(-18 33 76)" fill="#f7c7ce"/>
        <ellipse cx="148" cy="76" rx="14" ry="10" transform="rotate(18 148 76)"
                 fill="url(#clayFurGrad)" stroke="#3a2318" stroke-width="2.2"/>
        <ellipse cx="147" cy="76" rx="8" ry="5" transform="rotate(18 147 76)" fill="#f7c7ce"/>

        <!-- 왼팔 / 오른팔 -->
        <path d="M40 132 C22 134, 18 152, 28 160 C36 166, 48 156, 52 145 Z"
              fill="url(#clayFurGrad)" stroke="#3a2318" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M140 132 C158 134, 162 152, 152 160 C144 166, 132 156, 128 145 Z"
              fill="url(#clayFurGrad)" stroke="#3a2318" stroke-width="2.4" stroke-linejoin="round"/>

        <!-- 두 발 -->
        <ellipse cx="66" cy="204" rx="22" ry="15" fill="url(#clayFurGrad)" stroke="#3a2318" stroke-width="2.4"/>
        <ellipse cx="114" cy="204" rx="22" ry="15" fill="url(#clayFurGrad)" stroke="#3a2318" stroke-width="2.4"/>

        <!-- 크림색 통통한 몸통 -->
        <path d="M48 124 C42 154, 46 190, 68 196 L112 196 C134 190, 138 154, 132 124 Z"
              fill="url(#clayFurGrad)" stroke="#3a2318" stroke-width="2.4" stroke-linejoin="round"/>

        <!-- 분홍 배 -->
        <ellipse cx="90" cy="162" rx="23" ry="25" fill="url(#clayBellyGrad)" opacity="0.92"/>

        <!-- 동글동글 얼굴 -->
        <ellipse cx="90" cy="86" rx="58" ry="48" fill="url(#clayFurGrad)" stroke="#3a2318" stroke-width="2.5"/>

        <!-- 별빛 눈 (좌/우) -->
        <g transform="translate(64, 88)">
          <ellipse cx="0" cy="0" rx="13" ry="14" fill="#3a2318"/>
          <circle cx="-3" cy="-5" r="4.2" fill="#ffffff"/>
          <polygon points="3,1 4.6,4.4 8.3,4.9 5.6,7.5 6.3,11.2 3,9.4 -0.3,11.2 0.4,7.5 -2.3,4.9 1.4,4.4"
                   fill="#fff6e6"/>
        </g>
        <g transform="translate(116, 88)">
          <ellipse cx="0" cy="0" rx="13" ry="14" fill="#3a2318"/>
          <circle cx="-3" cy="-5" r="4.2" fill="#ffffff"/>
          <polygon points="3,1 4.6,4.4 8.3,4.9 5.6,7.5 6.3,11.2 3,9.4 -0.3,11.2 0.4,7.5 -2.3,4.9 1.4,4.4"
                   fill="#fff6e6"/>
        </g>

        <!-- 볼터치 -->
        <ellipse cx="46" cy="100" rx="8.5" ry="5.5" fill="#e57368" opacity="0.52"/>
        <ellipse cx="134" cy="100" rx="8.5" ry="5.5" fill="#e57368" opacity="0.52"/>

        <!-- 작은 코 & 소심한 입 -->
        <ellipse cx="90" cy="96" rx="5.5" ry="4" fill="#472816"/>
        <path d="M84 104 Q90 109 96 104" fill="none" stroke="#472816" stroke-width="2.2" stroke-linecap="round"/>
      </svg>`;
  }

  function renderTopLayerSvg(value) {
    if (!value || value === "none") return "";
    if (value === "burgundy_cape") {
      return `
        <svg viewBox="0 0 180 240" aria-hidden="true">
          <path d="M46 122 C36 146, 30 174, 34 190 C68 198, 112 198, 146 190 C150 174, 144 146, 134 122 C112 132, 68 132, 46 122 Z"
                fill="#782436" stroke="#3a2318" stroke-width="2.4" stroke-linejoin="round"/>
          <path d="M52 125 Q90 138 128 125" fill="none" stroke="#e6bd72" stroke-width="4" stroke-linecap="round"/>
          <circle cx="90" cy="133" r="5.5" fill="#e6bd72" stroke="#3a2318" stroke-width="1.8"/>
        </svg>`;
    }
    if (value === "knit_sweater") {
      return `
        <svg viewBox="0 0 180 240" aria-hidden="true">
          <path d="M48 124 L26 144 L35 156 L48 144 L48 188 L132 188 L132 144 L145 156 L154 144 L132 124 L110 132 Q90 140 70 132 Z"
                fill="#fff8ec" stroke="#3a2318" stroke-width="2.4" stroke-linejoin="round"/>
          <path d="M54 156 H126 M54 170 H126" stroke="#b82938" stroke-width="3" stroke-dasharray="7 5" stroke-linecap="round"/>
        </svg>`;
    }
    if (value === "velvet_coat") {
      return `
        <svg viewBox="0 0 180 240" aria-hidden="true">
          <path d="M48 123 L25 145 L34 157 L48 145 L48 192 L132 192 L132 145 L146 157 L155 145 L132 123 L90 131 Z"
                fill="#2d5e4e" stroke="#1b382e" stroke-width="2.4" stroke-linejoin="round"/>
          <line x1="90" y1="131" x2="90" y2="192" stroke="#e6bd72" stroke-width="2.6"/>
          <circle cx="90" cy="148" r="3.4" fill="#e6bd72"/>
          <circle cx="90" cy="166" r="3.4" fill="#e6bd72"/>
        </svg>`;
    }
    return "";
  }

  function renderScarfLayerSvg(value) {
    if (!value || value === "none") return "";
    if (value === "candy_stripe") {
      return `
        <svg viewBox="0 0 180 240" aria-hidden="true">
          <rect x="44" y="118" width="92" height="19" rx="9.5" fill="#c42b3a" stroke="#3a2318" stroke-width="2.3"/>
          <path d="M62 118 V137 M82 118 V137 M102 118 V137 M122 118 V137" stroke="#fff8ec" stroke-width="5"/>
          <path d="M108 134 L124 178 L104 182 L92 136 Z" fill="#c42b3a" stroke="#3a2318" stroke-width="2.3" stroke-linejoin="round"/>
          <path d="M97 152 L115 148 M101 166 L119 162" stroke="#fff8ec" stroke-width="4.5"/>
        </svg>`;
    }
    if (value === "gold_muffler") {
      return `
        <svg viewBox="0 0 180 240" aria-hidden="true">
          <rect x="44" y="119" width="92" height="19" rx="9.5" fill="#dca649" stroke="#3a2318" stroke-width="2.3"/>
          <path d="M64 135 L54 178 L74 182 L82 136 Z" fill="#e6bd72" stroke="#3a2318" stroke-width="2.3" stroke-linejoin="round"/>
          <line x1="56" y1="178" x2="52" y2="189" stroke="#3a2318" stroke-width="2.2"/>
          <line x1="64" y1="180" x2="63" y2="191" stroke="#3a2318" stroke-width="2.2"/>
          <line x1="71" y1="181" x2="74" y2="191" stroke="#3a2318" stroke-width="2.2"/>
        </svg>`;
    }
    return "";
  }

  function renderHatLayerSvg(value) {
    if (!value || value === "none") return "";
    if (value === "santa_hat") {
      return `
        <svg viewBox="0 0 180 240" aria-hidden="true">
          <path d="M40 58 C46 22, 86 10, 124 22 C142 28, 152 44, 154 56 L136 60 C132 46, 120 36, 98 34 C74 32, 58 42, 54 60 Z"
                fill="#b82535" stroke="#3a2318" stroke-width="2.4" stroke-linejoin="round"/>
          <rect x="36" y="48" width="108" height="18" rx="9" fill="#fff9ef" stroke="#3a2318" stroke-width="2.2"/>
          <circle cx="153" cy="57" r="12" fill="#fff9ef" stroke="#3a2318" stroke-width="2.2"/>
        </svg>`;
    }
    if (value === "rudolph_ribbon") {
      return `
        <svg viewBox="0 0 180 240" aria-hidden="true">
          <g transform="translate(90, 34)">
            <path d="M0 0 L-32 -22 C-38 -6, -24 6, -4 4 Z" fill="#9c2736" stroke="#3a2318" stroke-width="2.2"/>
            <path d="M0 0 L32 -22 C38 -6, 24 6, 4 4 Z" fill="#9c2736" stroke="#3a2318" stroke-width="2.2"/>
            <path d="M0 2 L-28 22 C-34 8, -20 -2, -4 2 Z" fill="#7d2f3f" stroke="#3a2318" stroke-width="2.2"/>
            <path d="M0 2 L28 22 C34 8, 20 -2, 4 2 Z" fill="#7d2f3f" stroke="#3a2318" stroke-width="2.2"/>
            <circle cx="0" cy="1" r="8.5" fill="#e6bd72" stroke="#3a2318" stroke-width="2"/>
            <circle cx="0" cy="17" r="5.5" fill="#d62828" stroke="#3a2318" stroke-width="1.6"/>
          </g>
        </svg>`;
    }
    if (value === "berry_beret") {
      return `
        <svg viewBox="0 0 180 240" aria-hidden="true">
          <ellipse cx="94" cy="40" rx="54" ry="24" transform="rotate(-8 94 40)"
                   fill="#822c3e" stroke="#3a2318" stroke-width="2.4"/>
          <line x1="94" y1="16" x2="96" y2="6" stroke="#3a2318" stroke-width="3.5" stroke-linecap="round"/>
          <ellipse cx="90" cy="54" rx="34" ry="8" fill="#5d2233" stroke="#3a2318" stroke-width="1.8"/>
        </svg>`;
    }
    if (value === "gold_crown") {
      return `
        <svg viewBox="0 0 180 240" aria-hidden="true">
          <path d="M54 52 L60 22 L78 36 L90 14 L102 36 L120 22 L126 52 Z"
                fill="#f4cf82" stroke="#3a2318" stroke-width="2.2" stroke-linejoin="round"/>
          <rect x="54" y="47" width="72" height="11" rx="5" fill="#e6bd72" stroke="#3a2318" stroke-width="2"/>
          <circle cx="90" cy="52.5" r="3.4" fill="#8e2532"/>
          <circle cx="70" cy="52.5" r="2.6" fill="#2c5e4e"/>
          <circle cx="110" cy="52.5" r="2.6" fill="#2c5e4e"/>
        </svg>`;
    }
    return "";
  }

  function renderPropLayerSvg(value) {
    if (!value || value === "none") return "";
    if (value === "candy_cane") {
      return `
        <svg viewBox="0 0 180 240" aria-hidden="true">
          <g transform="translate(148, 146) rotate(14)">
            <path d="M0 32 L0 -26 A13 13 0 0 1 26 -26" fill="none" stroke="#fff9ef" stroke-width="11" stroke-linecap="round"/>
            <path d="M0 32 L0 -26 A13 13 0 0 1 26 -26" fill="none" stroke="#c92a2a" stroke-width="11" stroke-linecap="round" stroke-dasharray="7 9"/>
            <path d="M0 32 L0 -26 A13 13 0 0 1 26 -26" fill="none" stroke="#3a2318" stroke-width="2" opacity="0.5"/>
          </g>
        </svg>`;
    }
    if (value === "mini_lightstick") {
      return `
        <svg viewBox="0 0 180 240" aria-hidden="true">
          <g transform="translate(152, 134) rotate(16)">
            <rect x="-4.5" y="10" width="9" height="32" rx="4.5" fill="#5d2233" stroke="#3a2318" stroke-width="2"/>
            <circle cx="0" cy="-6" r="18" fill="#fff4c8" stroke="#e6bd72" stroke-width="3"/>
            <polygon points="0,-19 3.8,-11 12.5,-9.8 6.2,-3.7 7.8,5 0,0.8 -7.8,5 -6.2,-3.7 -12.5,-9.8 -3.8,-11"
                     fill="#e6bd72" stroke="#8a5528" stroke-width="1"/>
          </g>
        </svg>`;
    }
    if (value === "gift_box") {
      return `
        <svg viewBox="0 0 180 240" aria-hidden="true">
          <g transform="translate(148, 162)">
            <rect x="-18" y="-12" width="36" height="28" rx="5" fill="#8e2532" stroke="#3a2318" stroke-width="2.2"/>
            <rect x="-21" y="-18" width="42" height="9" rx="3.5" fill="#a82d3c" stroke="#3a2318" stroke-width="2"/>
            <line x1="0" y1="-18" x2="0" y2="16" stroke="#e6bd72" stroke-width="5"/>
            <line x1="-21" y1="-13.5" x2="21" y2="-13.5" stroke="#e6bd72" stroke-width="4"/>
          </g>
        </svg>`;
    }
    return "";
  }

  function createStageElement(outfit, extraClass) {
    const stage = document.createElement("div");
    stage.className = "sosimi-stage" + (extraClass ? " " + extraClass : "");
    stage.innerHTML = `
      <div class="sosimi-layer sosimi-layer--base" data-part="base">${renderBaseClaySvg()}</div>
      <div class="sosimi-layer sosimi-layer--top" data-part="top">${renderTopLayerSvg(outfit.top)}</div>
      <div class="sosimi-layer sosimi-layer--scarf" data-part="scarf">${renderScarfLayerSvg(outfit.scarf)}</div>
      <div class="sosimi-layer sosimi-layer--hat" data-part="hat">${renderHatLayerSvg(outfit.hat)}</div>
      <div class="sosimi-layer sosimi-layer--prop" data-part="prop">${renderPropLayerSvg(outfit.prop)}</div>
    `;
    return stage;
  }

  function updateStageOutfit(stageEl, outfit, changedSlot) {
    if (!stageEl) return;
    const normalized = { ...DEFAULT_OUTFIT, ...(outfit || {}) };

    const map = {
      top: renderTopLayerSvg(normalized.top),
      scarf: renderScarfLayerSvg(normalized.scarf),
      hat: renderHatLayerSvg(normalized.hat),
      prop: renderPropLayerSvg(normalized.prop)
    };

    Object.keys(map).forEach((slot) => {
      const layer = stageEl.querySelector(`.sosimi-layer--${slot}`);
      if (!layer) return;
      layer.innerHTML = map[slot];
      if (changedSlot && changedSlot === slot) {
        layer.classList.remove("is-pop");
        void layer.offsetWidth;
        layer.classList.add("is-pop");
        setTimeout(() => layer.classList.remove("is-pop"), 240);
      }
    });
  }

  /* ------------------------------------------------------------------------
     오두막 방 안(#cabinPlane) 마운트 API: MV.sosimi.mountCabin
     ------------------------------------------------------------------------ */
  function mountCabin(cabinPlaneEl, hostNo, isMine) {
    const plane =
      cabinPlaneEl && cabinPlaneEl.nodeType === 1
        ? cabinPlaneEl
        : document.getElementById("cabinPlane");
    if (!plane) return null;

    currentCabinPlaneEl = plane;
    currentCabinHostNo = hostNo != null ? hostNo : null;
    currentCabinIsMine = Boolean(isMine);

    let container = plane.querySelector("#cabinSosimi");
    if (!container) {
      container = document.createElement("div");
      container.id = "cabinSosimi";
      plane.appendChild(container);
    }

    container.className = "cabin-sosimi" + (currentCabinIsMine ? "" : " is-readonly");
    container.setAttribute("role", currentCabinIsMine ? "button" : "img");
    container.setAttribute(
      "aria-label",
      currentCabinIsMine ? "소심이 인형 옷입히기 열기" : "이웃집 소심이 인형"
    );

    const outfit = getOutfitForHost(currentCabinHostNo, currentCabinIsMine);

    let stage = container.querySelector(".sosimi-stage");
    if (!stage) {
      container.innerHTML = "";
      stage = createStageElement(outfit);
      container.appendChild(stage);

      const badge = document.createElement("span");
      badge.className = "sosimi-badge";
      badge.textContent = "옷입히기";
      container.appendChild(badge);
    } else {
      updateStageOutfit(stage, outfit);
    }

    container.onclick = function (e) {
      e.stopPropagation();
      if (!currentCabinIsMine) {
        showToast(
          MV.store && typeof MV.store.me === "function" && MV.store.me()
            ? "이웃집 소심이 착장 구경 중이에요!"
            : "입주하고 내 오두막에서 소심이 옷을 입혀보세요 📜"
        );
        return;
      }
      playPop();
      if (MV.sfx && MV.sfx.sosimi) { try { MV.sfx.sosimi(); } catch (e2) {} }
      openModal();
    };

    return container;
  }

  /* ------------------------------------------------------------------------
     옷입히기 전용 모달 UI: MV.sosimi.openModal
     ------------------------------------------------------------------------ */
  function ensureModal() {
    if (modalEl && document.body.contains(modalEl)) return modalEl;

    const bg = document.createElement("div");
    bg.className = "modal-bg sosimi-modal-bg";
    bg.id = "sosimiOutfitModalBg";
    bg.style.display = "none";

    bg.innerHTML = `
      <div class="modal sosimi-modal" role="dialog" aria-modal="true" aria-labelledby="sosimiModalTitle">
        <div class="sosimi-modal__header">
          <h3 class="sosimi-modal__title" id="sosimiModalTitle">소심이 옷입히기</h3>
          <span class="sosimi-coin-pill" id="sosimiCoinBadge">❄️ 0</span>
        </div>

        <div class="sosimi-preview-box">
          <button type="button" class="cbtn sosimi-reset-mini" id="sosimiResetBtn">모두 벗기기</button>
          <div class="sosimi-preview-stage" id="sosimiPreviewMount"></div>
        </div>

        <div class="sosimi-tabs" id="sosimiCategoryTabs" role="tablist"></div>

        <div class="sosimi-grid" id="sosimiPartsGrid"></div>

        <div class="sosimi-modal__footer">
          <button type="button" class="cbtn" id="sosimiCancelBtn">닫기</button>
          <button type="button" class="cbtn gold" id="sosimiSaveBtn">착장 저장</button>
        </div>
      </div>
    `;

    bg.addEventListener("click", function (e) {
      if (e.target === bg) {
        closeModal();
      }
    });

    bg.querySelector("#sosimiResetBtn").addEventListener("click", function () {
      playPop();
      draftOutfit = { ...DEFAULT_OUTFIT };
      refreshPreviewStage();
      renderPartsGrid();
      showToast("모든 파츠를 기본 상태로 돌렸어요.");
    });

    bg.querySelector("#sosimiCancelBtn").addEventListener("click", function () {
      playPop();
      closeModal();
    });

    bg.querySelector("#sosimiSaveBtn").addEventListener("click", function () {
      const me = getMe();
      me.sosimiOutfit = { ...DEFAULT_OUTFIT, ...draftOutfit };
      syncHouseOutfit(me);
      saveMe();
      playSparkle();
      showToast("소심이 착장이 오두막에 저장되었어요!");

      if (currentCabinPlaneEl) {
        mountCabin(currentCabinPlaneEl, currentCabinHostNo, currentCabinIsMine);
      } else {
        const existingCabin = document.getElementById("cabinSosimi");
        if (existingCabin) {
          const stage = existingCabin.querySelector(".sosimi-stage");
          updateStageOutfit(stage, me.sosimiOutfit);
        }
      }
      closeModal();
    });

    document.body.appendChild(bg);
    modalEl = bg;
    return modalEl;
  }

  function refreshPreviewStage(changedSlot) {
    if (!modalEl) return;
    const mount = modalEl.querySelector("#sosimiPreviewMount");
    if (!mount) return;

    let stage = mount.querySelector(".sosimi-stage");
    if (!stage) {
      stage = createStageElement(draftOutfit, "sosimi-preview-stage");
      mount.innerHTML = "";
      mount.appendChild(stage);
    } else {
      updateStageOutfit(stage, draftOutfit, changedSlot);
    }
  }

  function refreshCoinBadge() {
    if (!modalEl) return;
    const badge = modalEl.querySelector("#sosimiCoinBadge");
    if (!badge) return;
    const me = getMe();
    badge.textContent = `❄️ ${me.coins} 코인`;
  }

  function renderCategoryTabs() {
    if (!modalEl) return;
    const tabsWrap = modalEl.querySelector("#sosimiCategoryTabs");
    if (!tabsWrap) return;

    tabsWrap.innerHTML = "";
    CATEGORIES.forEach((cat) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sosimi-tab" + (activeCategory === cat.id ? " is-active" : "");
      btn.textContent = cat.label;
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", activeCategory === cat.id ? "true" : "false");
      btn.addEventListener("click", function () {
        playPop();
        activeCategory = cat.id;
        renderCategoryTabs();
        renderPartsGrid();
      });
      tabsWrap.appendChild(btn);
    });
  }

  function renderPartsGrid() {
    if (!modalEl) return;
    const grid = modalEl.querySelector("#sosimiPartsGrid");
    if (!grid) return;

    const me = getMe();
    const items = PARTS_CATALOG.filter((p) => p.slot === activeCategory);
    grid.innerHTML = "";

    items.forEach((part) => {
      const owned = isPartOwned(part);
      const equipped = draftOutfit[part.slot] === part.value;

      const card = document.createElement("button");
      card.type = "button";
      card.className = "sosimi-item-card" + (equipped ? " is-equipped" : "");

      let tagClass = "sosimi-item-card__tag--free";
      let tagText = "무료";
      if (equipped) {
        tagClass = "sosimi-item-card__tag--equipped";
        tagText = "착용 중";
      } else if (owned && part.price > 0) {
        tagClass = "sosimi-item-card__tag--owned";
        tagText = "보유됨";
      } else if (!owned && part.price > 0) {
        tagClass = "sosimi-item-card__tag--price";
        tagText = `❄️ ${part.price}`;
      }

      card.innerHTML = `
        <div class="sosimi-item-card__thumb">${part.renderThumb()}</div>
        <div class="sosimi-item-card__name">${part.name}</div>
        <span class="sosimi-item-card__tag ${tagClass}">${tagText}</span>
      `;

      card.addEventListener("click", function () {
        if (owned) {
          playPop();
          draftOutfit[part.slot] = part.value;
          refreshPreviewStage(part.slot);
          renderPartsGrid();
          return;
        }

        // 미보유 코인 파츠 구매 처리
        if (me.coins < part.price) {
          playPop();
          showToast(`눈송이 코인이 부족해요! (필요: ${part.price}, 보유: ${me.coins})`);
          return;
        }

        me.coins -= part.price;
        if (!me.sosimiOwned.includes(part.id)) {
          me.sosimiOwned.push(part.id);
        }
        draftOutfit[part.slot] = part.value;
        me.sosimiOutfit = { ...DEFAULT_OUTFIT, ...draftOutfit };
        syncHouseOutfit(me);
        saveMe();

        playSparkle();
        refreshCoinBadge();
        refreshPreviewStage(part.slot);
        renderPartsGrid();
        showToast(`${part.name} 구매 및 착용 완료!`);
      });

      grid.appendChild(card);
    });
  }

  function openModal() {
    const bg = ensureModal();
    const me = getMe();
    draftOutfit = { ...DEFAULT_OUTFIT, ...me.sosimiOutfit };
    activeCategory = activeCategory || "hat";

    refreshCoinBadge();
    renderCategoryTabs();
    refreshPreviewStage();
    renderPartsGrid();

    bg.style.display = "flex";
  }

  function closeModal() {
    if (!modalEl) return;
    modalEl.style.display = "none";
  }

  MV.sosimi = {
    mountCabin,
    openModal
  };
})();
