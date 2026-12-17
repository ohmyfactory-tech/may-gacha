/* 메이마을 v2 — 설정·시드 데이터 (실제 SNS 아이디 없음) */
(function (w) {
  'use strict';

  var CONFIG = {
    MAX_HOUSES: 529,
    MAP_SIZE: 2000,          // 마을 평면 크기(px)
    TREE_W: 500,             // 큰 트리 이미지 크기 (민무늬 전나무 · 807x1412)
    TREE_H: 875,
    LOCK_AT_UTC: Date.UTC(2026, 11, 31, 15, 0, 0), // 2027-01-01 00:00 KST
    SLEIGH_HOUR: 17,
    SLEIGH_MIN: 29,
    ADMIN_HASH: 'a5f4f1f0c3c0f5b0f1e5c0e3b4f1e3f0f5c0e3b4f1e3f0f5c0e3b4f1e3f0fa', // placeholder → app.js에서 실제 해시 사용
    STORE_KEY: 'mayvillage.v2',

    /* ---- 실시간 공유 DB (Supabase) ----------------------------------
       개인 상태(내 집·출석·좋아요)는 이 기기의 localStorage 에 남고,
       공유 상태(집·트리 장식·방명록)만 이 DB 로 모인다.
       두 값을 비우면 예전처럼 이 기기 저장만으로 동작한다.
       ※ service_role(secret) 키는 절대 넣지 않는다 — 공개 publishable(anon) 키만. */
    SUPABASE_URL: 'https://tvjzmnsblueolevfzwld.supabase.co',
    SUPABASE_KEY: 'sb_publishable_GIMJjy7efPLKyAqvBeaFjA_lDGTMB9f',
    SUPABASE_TABLES: {
      houses: 'village_houses',
      ornaments: 'village_ornaments',
      notes: 'village_guestbooks'
    },
    SUPABASE_POLL_MS: 20000     // 공유 DB 새로고침 주기 (20초)
  };

  /* ---- 박지훈 작품 목록 (공백·대소문자·가운뎃점 무시) ---- */
  var TITLES = [
    '약한영웅', '약한영웅클래스1', '약한영웅class1', '약한영웅클래스2', '약한영웅class2',
    '연애혁명',
    '멀리서보면푸른봄', '멀푸봄', 'atadistance springisgreen',
    '환상연가',
    '꽃파당', '꽃파당조선혼담공작소', '조선혼담공작소', '조선혼담공작소꽃파당',
    '세상참예쁜오드리', '세상에서제일예쁜오드리',
    '취사병', '취사병전설이되다',
    '왕과사는남자', '왕과사는남자더시리즈',
    '메이드인코리아'
  ];

  /* ---- 박지훈 출연작 퀴즈 정답 사전 (제목 + 줄임말·캐릭터명) ----------------
     입주신청서 퀴즈는 이 사전으로 검증하고, 서로 다른 title 3개가 모이면 통과한다.
     매칭은 js/util.js 의 quizWork() 가 담당(공백·대소문자·가운뎃점 무시, ’클래스’=’class’). */
  var QUIZ_WORKS = [
    { title: '조선혼담공작소 꽃파당', keys: ['조선혼담공작소꽃파당', '조선혼담공작소 꽃파당', '꽃파당', '고영수', '영수'] },
    { title: '연애혁명', keys: ['연애혁명', '연혁', '공주영', '주영'] },
    { title: '멀리서 보면 푸른 봄', keys: ['멀리서보면푸른봄', '멀리서 보면 푸른 봄', '멀푸봄', '여준'] },
    { title: '약한영웅 Class 1', keys: ['약한영웅class1', '약한영웅 class 1', '약한영웅1', '약한영웅 1', '약한영웅', '약영', '약영1', '연시은', '시은'] },
    { title: '환상연가', keys: ['환상연가', '환연', '사조현', '사조 현', '악희'] },
    { title: '약한영웅 Class 2', keys: ['약한영웅class2', '약한영웅 class 2', '약한영웅2', '약한영웅 2', '약영2', '연시은', '시은'] },
    { title: '취사병 전설이 되다', keys: ['취사병전설이되다', '취사병 전설이 되다', '취사병전설', '취사병 전설', '취사병', '강성재', '성재'] },
    { title: '세상 참 예쁜 오드리', keys: ['세상참예쁜오드리', '세상 참 예쁜 오드리', '오드리', '강기훈', '기훈'] },
    { title: '왕과 사는 남자', keys: ['왕과사는남자', '왕과 사는 남자', '왕사남', '이홍위', '홍위'] }
  ];

  /* ---- 집 색 ---- */
  var ROOFS = [
    { id: 'mint', c: '#8fd3b4', n: '민트' },
    { id: 'blush', c: '#f2a7a7', n: '블러시' },
    { id: 'cream', c: '#f6e3c5', n: '크림' },
    { id: 'red', c: '#d96969', n: '체리' },
    { id: 'blue', c: '#9bbfe0', n: '아이스' },
    { id: 'sage', c: '#b8c9a3', n: '세이지' },
    { id: 'gold', c: '#f3c76b', n: '골드' },
    { id: 'plum', c: '#c1a0c9', n: '플럼' }
  ];
  var DOORS = [
    { id: 'wood', c: '#8d5a33', n: '원목' },
    { id: 'pine', c: '#3f7358', n: '파인' },
    { id: 'berry', c: '#b8545a', n: '베리' },
    { id: 'cream', c: '#efe3cd', n: '크림' },
    { id: 'navy', c: '#3c5b7a', n: '네이비' }
  ];

  /* ---- 시드 주민 · 시드 장식 · 시드 방명록 ----------------------------------
     v8.1: 가짜 예시 집을 전부 제거했습니다. 마을에는 실제로 입주한 메이(공유 DB
     village_houses 의 실제 행)만 보입니다. 광장의 특별관 '지훈이의 집'(no:'J')은
     529채 카운트 밖의 특별관이라 그대로 유지됩니다. */
  var SEED_HOUSES = [];
  var SEED_ORNAMENTS = [];
  var SEED_NOTES = [];

  /* ---- 양말 속 운세 편지 ---- */
  var FORTUNES = [
    { t: '따뜻한 코코아 한 잔', d: '12월의 네 하루는 따뜻한 코코아처럼\n서서히, 그러나 오래 달콤할 거야.' },
    { t: '반짝이는 무대 조명', d: '이번 주 어딘가에서 칭찬 한 마디가\n네 하루를 무대처럼 환하게 비춰줄 거예요.' },
    { t: '소소한 행운 봉투', d: '잃어버린 줄 알았던 것이 다시 나타나거나,\n오래 미뤄둔 일이 술술 풀릴 거예요.' },
    { t: '마음의 눈사람', d: '오늘은 애쓰지 않아도 괜찮아요.\n마음에 둥글둥글 눈사람 하나쯤 굴려둬요.' },
    { t: '네 컵의 대탈출', d: '좋아하는 사람과의 대화에서\n웃음이 터질 예정. 조금만 더 기다려요.' },
    { t: '겨울 숲 산책', d: '머리가 복잡할 땐 10분만 걸어보세요.\n답은 발밑에 떨어져 있을지도요.' },
    { t: '크리스마스 편지', d: '오늘 누군가에게 먼저 안부를 물어보세요.\n그 한 마디가 양쪽 모두를 데워줄 거예요.' },
    { t: '금빛 장식 하나', d: '작은 성취 하나를 오늘 꼭 스스로 칭찬해 주세요.\n그게 이번 겨울의 가장 큰 장식이에요.' },
    { t: '따끈한 붕어빵 두 개', d: '오늘은 웃을 일이 두 번 찾아와요.\n하나는 작고, 하나는 꽤 오래 남을 거예요.' },
    { t: '눈송이 우편배달', d: '미뤄둔 연락 하나에 답이 올 거예요.\n먼저 보낸 그 한 마디가 문을 열어요.' },
    { t: '빨간 리본의 용기', d: '평소 망설였던 그 한 마디, 오늘은 잘 풀려요.\n작게 시작해도 충분해요.' },
    { t: '오르골 한 소절', d: '기분이 가라앉으면 좋아하는 노래 한 소절만 들어보세요.\n겨울이 조금 부드러워질 거예요.' },
    { t: '장갑 속 온기', d: '손이 시린 날엔 누군가의 말이 더 따뜻하게 들려요.\n오늘 그 말을 흘려 듣지 마세요.' },
    { t: '트리 꼭대기 별', d: '오늘의 선택 하나가 이번 달 방향을 정해요.\n제일 마음이 편한 쪽으로 골라요.' },
    { t: '포장하지 않은 마음', d: '꾸미지 않아도 전해지는 게 있어요.\n오늘은 솔직한 쪽이 더 예뻐 보일 거예요.' },
    { t: '서리 내린 창가', d: '잠깐 멍하니 바깥을 보는 시간이\n생각보다 좋은 답을 데려다줘요.' },
    { t: '작은 눈사람의 약속', d: '오늘 시작한 작은 일은 내일도 이어져요.\n완벽하지 않아도 괜찮아요.' },
    { t: '따뜻한 목도리', d: '몸을 아끼는 하루가 마음도 아껴요.\n오늘은 조금 더 천천히 걸어도 돼요.' }
  ];

  var SONGS = [
    { id: 'love', yt: '4VRrQf_BSxQ', t: 'L.O.V.E', sub: '박지훈 · O’CLOCK' },
    { id: 's360', yt: '6Fibpj267H0', t: '360', sub: '박지훈' },
    { id: 'wing', yt: '_Gn-bfrembY', t: 'Wing', sub: '박지훈' },
    { id: 'blank', yt: '5U9_FjHELnY', t: 'Blank Effect', sub: '박지훈' }
  ];

  /* ------------------------------------------------------------
     오르골 BGM 악보 — 직접 연주·루프 재생 (Web Audio)
     mel : "음이름:박자" 를 띄어쓰기로.  '-' 는 쉼표.
     chords : 한 마디(4박)에 하나씩, 반주 아르페지오용.
     ※ 박지훈 4곡은 공개된 코드 진행을 바탕으로 이 마을을 위해
        직접 편곡한 오르골 선율입니다. data.js의 문자열만 고치면
        연주 음을 그대로 바꿀 수 있어요.
     ------------------------------------------------------------ */
  var BGM = {
    carol: {
      id: 'carol', t: '메이마을 겨울밤', sub: '오르골 캐롤 메들리', bpm: 72,
      chords: ['C', 'Am', 'F', 'C', 'C', 'C', 'C', 'C', 'F', 'C', 'G', 'C', 'C', 'G', 'C', 'C'],
      mel: 'C5:1 E5:1 G5:2  A5:1 G5:1 E5:2  F5:1 E5:1 D5:2  C5:4  ' +
           'E5:1 E5:1 E5:2  E5:1 E5:1 E5:2  E5:1 G5:1 C6:1 D6:1  E6:4  ' +
           'F6:1 F6:1 F6:1 D6:1  F6:1 E6:1 E6:1 D6:1  E6:0.5 D6:0.5 D6:0.5 C6:0.5 D6:1 G5:2  ' +
           'G4:1.5 A4:0.5 G4:2  D5:1 D5:1 B4:2  C5:1 C5:1 G4:2  C5:1 E5:1 G5:2'
    },
    love: {
      id: 'love', t: 'L.O.V.E', sub: '오르골 어레인지', bpm: 76,
      chords: ['Em', 'C', 'G', 'D', 'Em', 'C', 'G', 'D'],
      mel: 'B4:1 E5:1 G5:1 F#5:1  E5:1 D5:1 C5:2  B4:1 D5:1 G5:1 F#5:1  D5:3 -:1  ' +
           'B4:1 E5:1 G5:1 A5:1  G5:1 E5:1 C5:2  D5:1 E5:1 D5:1 B4:1  G4:3 -:1'
    },
    s360: {
      id: 's360', t: '360', sub: '오르골 어레인지', bpm: 108,
      chords: ['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'G'],
      mel: 'E5:0.5 G5:0.5 C6:1 B5:0.5 G5:0.5 A5:1  G5:1 E5:1 D5:2  C5:1 E5:1 A5:1 G5:1  F5:2 E5:1 D5:1  ' +
           'E5:1 G5:1 C6:1 E6:1  D6:1 C6:1 A5:2  F5:1 A5:1 C6:1 A5:1  G5:2 F5:1 D5:1'
    },
    wing: {
      id: 'wing', t: 'Wing', sub: '오르골 어레인지', bpm: 86,
      chords: ['F', 'C', 'Dm', 'Bb', 'F', 'C', 'Bb', 'C'],
      mel: 'A4:1 C5:1 F5:2  E5:1 D5:1 C5:2  D5:1 F5:1 A5:2  G5:2 F5:1 D5:1  ' +
           'A4:1 C5:1 F5:1 A5:1  G5:1 E5:1 C5:2  Bb4:1 D5:1 F5:1 G5:1  F5:2 -:2'
    },
    blank: {
      id: 'blank', t: 'Blank Effect', sub: '오르골 어레인지', bpm: 94,
      chords: ['Am', 'F', 'C', 'G', 'Am', 'F', 'C', 'G'],
      mel: 'A4:1 E5:1 A5:1 G5:1  F5:1 E5:1 C5:2  E5:1 G5:1 C6:1 B5:1  A5:2 G5:1 D5:1  ' +
           'A4:1 C5:1 E5:1 A5:1  G5:1 F5:1 E5:2  D5:1 E5:1 G5:1 A5:1  G5:2 -:2'
    }
  };

  /* ---- 지훈 TV 유튜브 목록 (오두막 레트로 TV) ---- */
  var TV_PLAYLIST = {
    title: '지훈 TV',
    list: [
      { yt: '4VRrQf_BSxQ', t: 'L.O.V.E', sub: '박지훈 · O’CLOCK', em: '💛' },
      { yt: 'ZM1ymtVHqzM', t: '360', sub: '박지훈', em: '🎡' },
      { yt: '_Gn-bfrembY', t: 'Wing', sub: '박지훈', em: '🕊' },
      { yt: '_n_wnZVSOYQ', t: 'Gallery', sub: '박지훈', em: '🖼️' },
      { yt: '5U9_FjHELnY', t: 'Blank Effect', sub: '박지훈', em: '🌫' },
      { yt: 'b7n1VN0a1rI', t: '지훈이와 함께 들어요 Playlist', sub: '연속 재생 플레이리스트', em: '🎧' }
    ]
  };

  /* ---- 광장 트리 옆 '지훈이의 집' (529채 카운트 제외 · 특별관) ---- */
  var JIHOON = {
    no: 'J',
    nick: '지훈이',
    special: true,
    roof: 'gold',
    door: 'berry',
    bgm: 'love',
    threads: '',
    frame: 'assets/santa_photo.webp',
    book: { title: '지훈이의 겨울 기록', img: 'assets/santa_photo.webp' },
    pos: { x: 1352, y: 1288 },
    house: null   // store.js 에서 정의 시 채움
  };

  /* ---- 마을 상점 아이템 (눈송이 코인으로 구매) ---- */
  var SHOP = [
    { id: 'roofsnow', n: '지붕 눈뭉치', e: '❄️', p: 30, d: '내 집 지붕에 폭신한 눈을 한 겹 더' },
    { id: 'wreath', n: '문 앞 크리스마스 리스', e: '🌿', p: 40, d: '현관문에 초록 리스를 달아요' },
    { id: 'firewood', n: '벽난로 장작 소품', e: '🪵', p: 35, d: '벽난로 옆에 장작 더미' },
    { id: 'garland', n: '벽난로 가랜드', e: '🎊', p: 50, d: '벽난로 위 초록 가랜드' },
    { id: 'snowglobe', n: '미니 스노우볼', e: '🔮', p: 60, d: '서랍장 위 작은 스노우볼' },
    { id: 'lamp', n: '마당 미니 가로등', e: '🏮', p: 70, d: '우리 집 앞 따뜻한 가로등' },
    /* 소모품 — 살 때마다 3회 충전. 다 쓰면 사라지고 다시 살 수 있다 */
    { id: 'dryer', n: '분철용 드라이기 (3회권)', e: '💨', p: 30, d: '잡지 본드 녹이기 3회분 · 쓰면 없어져요', uses: 3, consumable: true }
  ];

  /* ==================================================================
     ✂️ 잡지 분철 미니게임
     ==================================================================
     · MAG_CUT_PAGES : 스와이프로 넘겨 보는 잡지 페이지. kind:'photo' 만 분철할 수 있다.
       실제 화보 사진을 받으면 img·title·sub 만 바꾸면 된다(배열만 교체).
     · MAG_CUT      : 게임 수치(성공 보상·안전 폭·속도 제한 등) */
  var MAG_CUT_PAGES = [
    { id: 'ad_cocoa',  kind: 'ad',      tag: '광고', title: 'COCOA TIME',    sub: '핫초코 브랜드 광고',   img: 'assets/orn_ginger.webp',  tone: '#6b4324' },
    { id: 'art_may',   kind: 'article', tag: '기사', title: '12월의 메이',   sub: '팬레터 인터뷰',        img: 'assets/village_bg.webp',  tone: '#26485f' },
    { id: 'photo_1',   kind: 'photo',   tag: '화보', title: 'WINTER JIHOON', sub: '화보 1 · 산타 지훈',   img: 'assets/santa_photo.webp', tone: '#5d2233', poster: true },
    { id: 'ad_star',   kind: 'ad',      tag: '광고', title: 'MERRY SALE',    sub: '크리스마스 특가 광고', img: 'assets/orn_star.webp',    tone: '#2f5b46' },
    { id: 'art_town',  kind: 'article', tag: '기사', title: '메이마을 소식', sub: '529채 이웃 이야기',    img: 'assets/sosimi_cut.webp',  tone: '#3b3a5a' },
    { id: 'photo_2',   kind: 'photo',   tag: '화보', title: 'GOLDEN NIGHT',  sub: '화보 2 · 골든 나이트', img: 'assets/santa_cut.webp',   tone: '#7a5a12', poster: true }
  ];

  var MAG_CUT = {
    REWARD: 20,        // 분철 성공 눈송이
    SUCCESS_AT: 0.88,  // 이만큼(88%) 따라 그으면 성공
    /* 드라이기 온도 구간(0~100) · 초록 안전 구간 */
    TEMP_MAX: 100,
    TEMP_MS: 2400,     // 0 → 100 까지 걸리는 시간
    SAFE_LO: 58,
    SAFE_HI: 82,
    OVERHEAT: 94,
    /* 4단계 안전 폭(캔버스 px 반지름) · 속도 제한(px/ms) — 드라이기 보정에 따라 달라짐 */
    BAND_COLD: 11, BAND_WARM: 17, BAND_PERFECT: 25,
    SPEED_COLD: 2.1, SPEED_WARM: 2.7, SPEED_PERFECT: 3.4,
    RIP_LIMIT: 46      // 칼선 밖으로 벗어난 누적(px) 이 이상이면 찢어짐
  };

  /* ---- 이웃집 방명록 시드 (가상 닉네임) ---- */
  var SEED_NOTES = [
    { no: 3,   nick: '단짠단짠',   text: '와 드디어 입주했네! 1호 자리 최고다 🎄' },
    { no: 3,   nick: '눈꽃송이',   text: '창문 밖 눈이 예뻐서 한참 봤어요 ❄️' },
    { no: 7,   nick: '메이1호',    text: '오두막 벽에 사진 걸어두는 거 너무 좋다 🖼️' },
    { no: 29,  nick: '솜사탕',     text: '큰 진열장 생긴 거 봤어요? 이제 굿즈 놓을 자리가 생겼네요 ✨' },
    { no: 88,  nick: '별똥별',     text: '코코아 한 잔 하러 놀러왔어요 ☕' },
    { no: 529, nick: '겨울숲',     text: '마지막 529호! 마을 완성 축하해요 🎉' },
    { no: 'J', nick: '메이1호',    text: '지훈이의 집 벽에 붙은 사진이 너무 예뻐요 😍' },
    { no: 'J', nick: '눈꽃송이',   text: 'TV 틀어서 L.O.V.E 듣고 갑니다 🎶 메리 크리스마스!' }
  ];

  /* ---- 어드벤트 캘린더 보상 (12월 1~31일) ---- */
  var ADVENT = {
    stickers: ['🎄', '⛄', '🦌', '🎁', '🔔', '🧦', '🕯️', '❄️', '🍪', '🎅', '⭐', '🧸', '🍬', '🌿', '💌'],
    coins: [5, 5, 8, 8, 10, 10, 12],
    fortunes: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]
  };

  /* ---- v11 벽걸이 어드벤트 달력 — 새 아트(1312×1182 · 4열×6행 = 24칸) ----
     · max  : 서랍(도어) 개수. 나중에 25일을 넣을 때 여기부터 손대면 된다
     · art  : 배경 그림. 숫자는 그림 안에 인쇄되어 있고, 그 위에 투명 도어를 얹는다
     · cols/rows : 그림 안에서 각 도어의 위치·크기(%) — 이미지 리사이즈와 무관
     · 번호는 행 우선(1~4 / 5~8 / 9~12 / 13~16 / 17~20 / 21~24) */
  var ADVENT_CAL = {
    max: 24,                 // 서랍(도어) 24칸 — 25일은 달력 옆 선물상자(gift)로 따로
    art: 'assets/adv_calendar.webp',
    gift: { l: 7.2, t: 80.4, w: 19.1, h: 12.2, day: 25 },   // 그림 속 빨간·초록 선물상자 자리
    cols: [
      { l: 27.13, w: 10.98 },
      { l: 39.10, w: 11.05 },
      { l: 51.07, w: 11.13 },
      { l: 63.11, w: 11.13 }
    ],
    rows: [
      { t: 38.41, h: 7.61 },
      { t: 47.04, h: 7.87 },
      { t: 56.01, h: 7.87 },
      { t: 64.97, h: 7.95 },
      { t: 74.03, h: 8.04 },
      { t: 83.16, h: 8.04 }
    ]
  };

  /* ---- 🎁 어드벤트 서랍 아이템 (1~24일) ----
     서랍을 열면 그 날 아이템이 나온다. 파일명 순서 = 날짜.
     · 25일(선물상자) 아이템은 아직 미정 — 배열에 25번째를 더하면 그대로 쓰인다
     · 이름만 바꾸고 싶으면 n 만 고치면 된다. */
  var ADVENT_ITEM_SRC = [
    ['01-hollyberry', '홀리베리'],
    ['02-moongi-doll', '문기 인형'],
    ['03-poca-top-loader', '포카 탑로더'],
    ['04-strawberry-juice', '딸기 주스'],
    ['05-ppoomi-doll', '쁘미 인형'],
    ['06-alien', '외계인'],
    ['07-wink-eye-mask', '윙크 안대'],
    ['08-grape-ade', '포도 에이드'],
    ['09-mint-ball', '민트 볼'],
    ['10-highball-bottle', '하이볼 병'],
    ['11-strawberry-cream-donut', '딸기 크림 도넛'],
    ['12-milk-cleanser', '밀크 클렌저'],
    ['13-cotton-clean-perfume', '코튼 클린 퍼퓸'],
    ['14-sosimi-doll', '소심이 인형'],
    ['15-spaceship', '우주선'],
    ['16-jihoon-ornament', '지훈 오너먼트'],
    ['17-white-choco-popcorn', '화이트초코 팝콘'],
    ['18-red-ribbon-ornament', '빨간 리본 오너먼트'],
    ['19-wink-snowman', '윙크 눈사람'],
    ['20-glass-marble', '유리구슬'],
    ['21-highball-can', '하이볼 캔'],
    ['22-lavender-toothpaste', '라벤더 치약'],
    ['23-sun-serum', '썬 세럼'],
    ['24-may-ornament', '메이 오너먼트']
  ];
  var ADVENT_ITEMS = ADVENT_ITEM_SRC.map(function (it, i) {
    return { d: i + 1, id: it[0].replace(/^\d+-/, ''), n: it[1],
      img: 'assets/advent/' + it[0] + '.webp',          // 흰 배경 카드(모달 썸네일)
      cut: 'assets/advent/cut/' + it[0] + '.webp' };    // 투명 컷아웃(트리 오너먼트)
  });

  /* ==================================================================
     오두막 방 배경 — v11 넓은 방 (1992 × 941)
     · 왼쪽 1672 × 941 은 원래 장면(cabin_bg.webp) 그대로 — 그 위에 얹히는
       모든 요소 좌표는 지금처럼 '원래 장면(1672) 기준 %' 를 쓴다.
       (index.html 의 #cabinScene 래퍼가 1672/1992 = 81.96% 폭을 차지한다)
     · 오른쪽 320px 은 통나무 벽 + 마루가 이어지는 확장 영역(assets/cabin_bg_wide.webp)
     · 확장 폭만큼 진열장(JIHOON_ZONE)이 방 끝에 붙지 않고 벽 여백을 갖는다
     · 배경 아트를 새로 받으면 CABIN_BG / ROOM / JIHOON_ZONE 만 갈아 끼우면 된다
     ================================================================== */
  var ROOM = { w: 1992, h: 941, base: 1672, ext: 320 };
  var CABIN_BG = { src: 'assets/cabin_bg_wide.webp', base: 'assets/cabin_bg.webp' };

  /* 시계 바늘 위치(배경 %) — 배경에 그려진 벽시계 얼굴 위에 바늘만 얹는다 */
  var CLOCK = { cx: 20.5, cy: 26.4, d: 6.0 };

  /* 벽 포스터 자리 4칸(2행 × 2열) — 시계와 둥근 창 사이 통나무 벽 */
  var POSTERS = [
    { l: 23.8, t: 7.0,  w: 5.2, h: 12.4, rot: -1.8 },
    { l: 30.0, t: 7.0,  w: 5.2, h: 12.4, rot: 1.5 },
    { l: 23.8, t: 20.2, w: 5.2, h: 12.4, rot: 1.2 },
    { l: 30.0, t: 20.2, w: 5.2, h: 12.4, rot: -1.4 }
  ];

  /* '지훈존' 정면 3×3 모던 책장 — 오두막 오른쪽 대형 진열대 자리를 덮는다
     l/t/w/h = 배경 % (좌상단 기준). cells = 책장 상자 안에서의 비율(0~1) */
  var JIHOON_ZONE = {
    /* 좌표는 다른 방 요소와 같이 '원래 장면(1672) 기준 %' 다 (#cabinScene 안).
       v14 — 우드+핑크 리본 3단 진열장(shelf_ribbon.webp 900×600)을 아담하게(58%) 줄이고,
       새 오른쪽 벽(수평 통나무)의 마루 위 — 침대와 비슷한 크기 — 에 세운다.
       가로:세로 = 900:600 = 1.5 — 그림이 찌그러지지 않게 같은 비율로 둔다. */
    l: 93.70, t: 39.6, w: 24.0, h: 28.4,
    art: 'assets/shelf_ribbon.webp',
    /* 칸 좌표(진열장 그림 기준 0~1) — 핑크 선반 3단 위에 3×3 로 올린다.
       v14 — 안쪽 벽면(그림 x 78~850)과 선반 사이 높이를 꽉 채워 아이템이 크게 보이게.
       · 가로: 안쪽 벽면을 3등분(칸 사이 3px)
       · 세로: 칸 바닥 = 각 선반 윗면, 칸 천장 = 위 선반 밑면 */
    cells: [
      { l: 0.0867, t: 0.130, w: 0.2856, h: 0.197, n: '왼쪽 위' },
      { l: 0.3722, t: 0.130, w: 0.2856, h: 0.197, n: '가운데 위' },
      { l: 0.6578, t: 0.130, w: 0.2856, h: 0.197, n: '오른쪽 위' },
      { l: 0.0867, t: 0.403, w: 0.2856, h: 0.160, n: '왼쪽 가운데' },
      { l: 0.3722, t: 0.403, w: 0.2856, h: 0.160, n: '가운데' },
      { l: 0.6578, t: 0.403, w: 0.2856, h: 0.160, n: '오른쪽 가운데' },
      { l: 0.0867, t: 0.633, w: 0.2856, h: 0.200, n: '왼쪽 아래' },
      { l: 0.3722, t: 0.633, w: 0.2856, h: 0.200, n: '가운데 아래' },
      { l: 0.6578, t: 0.633, w: 0.2856, h: 0.200, n: '오른쪽 아래' }
    ]
  };

  /* 둥근 창문(배경 %) — 창문 눈 애니메이션 마스크(타원 · 십자 살 없음) */
  var WINDOW = { cx: 42.5, cy: 28.2, rx: 6.0, ry: 12.5 };

  /* 방 핫스팟 (배경 %) */
  var HOTSPOTS = {
    fire:  { l: 5.6,  t: 33.0, w: 12.6, h: 16.5 },
    clock: { l: 17.0, t: 20.0, w: 7.2, h: 13.0 },
    desk:  { l: 26.8, t: 42.0, w: 15.4, h: 14.5 }
  };

  /* ---------------- 가구 배치 편집(슬롯 스왑) ----------------
     slots : 가구가 놓이는 자리 (l, t = 바닥 기준점 / 배경 %)
     items : 옮길 수 있는 가구 (w, h = 배경 % 크기, slot = 처음 놓이는 자리) */
  var FURN = {
    slots: {
      bench:     { l: 20.0, t: 49.6, n: '책상 왼쪽 스툴 위' },
      desk:      { l: 33.0, t: 46.8, n: '책상 위' },
      deskR:     { l: 39.5, t: 46.8, n: '책상 오른쪽' },
      floorMid:  { l: 45.0, t: 76.0, n: '방 가운데 바닥' },
      floorR:    { l: 60.0, t: 78.0, n: '침대 앞 바닥' },
      floorL:    { l: 26.0, t: 82.5, n: '왼쪽 앞 마루' },   /* v14 — 화분 트리: 화분 받침이 하단 독 바 바로 위 마루에 */
      floorFire: { l: 13.0, t: 78.0, n: '벽난로 앞 바닥' }
    },
    items: [
      { id: 'tv',     n: '지훈 TV',        w: 10.2, h: 15.0, slot: 'bench' },
      { id: 'book',   n: '팝업북',         w: 9.6,  h: 5.7,  slot: 'desk' },
      { id: 'globe',  n: '스노우볼',       w: 3.6,  h: 6.4,  slot: 'deskR' },
      { id: 'sosimi', n: '소심이 인형',    w: 8.6,  h: 20.3, slot: 'floorFire' },
      { id: 'tree',   n: '오두막 트리', w: 19.6, h: 45.0, slot: 'floorL' }
    ]
  };

  /* ==================================================================
     쇼핑타운 — 보이스 키링 · 응원봉 · 잡지 · 지훈 마법사집
     ================================================================== */
  /* 연성 중 재생하는 지훈 마법 클립 (assets/magic_jihoon.mp4 · 무음)
     · 클립을 못 읽는 환경에서만 아래 유튜브 영상으로 폴백한다 */
  var MAGIC_VIDEO_ID = '5U9_FjHELnY';   // 폴백용 유튜브 ID (박지훈 'Blank Effect')

  var TOWN = {
    shops: [
      {
        id: 'voice', n: '보이스 키링 부티크', e: '🎤', tone: 'rose',
        sub: '지훈의 목소리가 담긴 미니 TV 키링',
        note: '진열대에 놓고 톡 누르면 지훈의 크리스마스 한마디가 들려요',
        items: [
          { id: 'keyring_purple', n: '퍼플 보이스 키링', p: 18, e: '📺', kind: 'keyring',
            img: 'assets/keyring_purple.webp', color: '#a824c8',
            d: '보라빛 미니 TV 속 지훈이 — 톡 누르면 짧은 보이스 메시지' },
          { id: 'keyring_pink', n: '핑크 보이스 키링', p: 18, e: '📺', kind: 'keyring',
            img: 'assets/keyring_pink.webp', color: '#f0a3c2',
            d: '분홍 미니 TV 속 지훈이 — 톡 누르면 짧은 보이스 메시지' }
        ]
      },
      {
        id: 'stick', n: '응원봉 숍', e: '🪄', tone: 'mint',
        sub: '메이 공식 3색 응원봉',
        note: '진열대에서 켜고 끄고, 깜빡이고, 잡아서 흔들 수 있어요',
        items: [
          { id: 'lightstick', n: '메이 공식 응원봉', p: 24, e: '🪄', kind: 'stick',
            d: '초록·노랑·코랄핑크 3색 · 켜기/끄기/깜빡이/흔들기' }
        ]
      },
      {
        id: 'mag', n: '매거진 서점', e: '📖', tone: 'cream',
        sub: '박지훈 매거진 화보 굿즈',
        note: '진열대에 꽂히고, 누르면 화보를 크게 볼 수 있어요',
        items: [
          { id: 'mag_winter', n: 'WINTER 메이 에디션', p: 14, e: '📖', kind: 'mag',
            cover: { title: 'WINTER', sub: 'MAY EDITION · No.0529', img: 'assets/santa_photo.webp', tone: '#2f5b46' },
            d: '겨울 화보 24p · 포스터 컷 수록' },
          { id: 'mag_night', n: 'NIGHT 메이 에디션', p: 14, e: '📖', kind: 'mag',
            cover: { title: 'NIGHT', sub: 'CHRISTMAS SPECIAL', img: 'assets/santa_cut.webp', tone: '#5d2233' },
            d: '크리스마스 스페셜 · 비하인드 컷' }
        ]
      },
      {
        id: 'magic', n: '지훈 마법사집', e: '🪄', tone: 'purple',
        sub: '사진 한 장이 굿즈가 되는 마법',
        note: '사진을 넣으면 배경을 지우고 스티커·폴라로이드로 연성해요',
        magic: true, items: []
      },
      {
        id: 'poca', n: '포카 상점', e: '📸', tone: 'ice',
        sub: '지훈 780종 포카 랜덤팩',
        note: '앨범별 랜덤 포카 뽑기 · 780종 도감 · 메이 바인더 연동',
        poca: true, items: []
      }
    ]
  };

  /* ---- 오두막 트리 오너먼트 (3D 클레이 6종 — 이미지) ----
     저장값은 'orn:<id>' 문자열. 예전에 저장된 이모지 값도 그대로 렌더된다. */
  var TREE_ORNAMENTS = [
    { id: 'bauble',  n: '유리구슬 트리', e: '🔮', img: 'assets/orn_bauble.webp' },
    { id: 'bunny',   n: '산타 토끼',     e: '🐰', img: 'assets/orn_bunny.webp' },
    { id: 'snowman', n: '눈사람',        e: '⛄', img: 'assets/orn_snowman.webp' },
    { id: 'ginger',  n: '진저브레드',    e: '🍪', img: 'assets/orn_ginger.webp' },
    { id: 'star',    n: '금색 별',       e: '⭐', img: 'assets/orn_star.webp' },
    { id: 'gift',    n: '초록 선물상자', e: '🎁', img: 'assets/orn_gift.webp' }
  ];

  /* 🧺 메이 플리마켓 — 유저 제작 굿즈 거래 */
  var MARKET = {
    TABLE_ITEMS: 'village_market_items',
    TABLE_SALES: 'village_sales',
    PRICES: [30, 50, 100],
    DEFAULT_PRICE: 50,
    /* 다른 메이가 이미 올려둔 것처럼 보이는 시드 (가상 닉네임 · 정산 없음) */
    SEED: [
      { id: 'seed-mk-1', seller_house_no: 29, seller_nick: '눈꽃송이', name: '메이 겨울 스티커',
        kind: 'etc', frame: 'sticker', img: '', emoji: '🎄', price: 30, seed: true },
      { id: 'seed-mk-2', seller_house_no: 88, seller_nick: '코코아한잔', name: '지훈 곰돌이 인형',
        kind: 'doll', frame: 'clean', img: '', emoji: '🧸', price: 50, seed: true }
    ]
  };

  /* 연성 아이템 종류 · 프레임 */
  var MAGIC_KINDS = [
    { id: 'poca', n: '포카', e: '🖼️' },
    { id: 'keyring', n: '키링', e: '🔑' },
    { id: 'doll', n: '인형', e: '🧸' },
    { id: 'mag', n: '잡지', e: '📖' },
    { id: 'etc', n: '기타', e: '✨' }
  ];
  var MAGIC_FRAMES = [
    { id: 'clean', n: '투명 배경', e: '✨' },
    { id: 'sticker', n: '둥근 스티커', e: '⚪' },
    { id: 'polaroid', n: '폴라로이드', e: '🖼️' }
  ];

  /* 응원봉 메이 공식 3색 */
  var STICK_COLORS = [
    { id: 'green', n: '초록', c: '#6EC574' },
    { id: 'yellow', n: '노랑', c: '#F9E547' },
    { id: 'coral', n: '코랄핑크', c: '#FA9A85' }
  ];

  /* 키링을 누르면 들려주는 지훈의 크리스마스 보이스 메시지 (말풍선 + 오르골 톤) */
  var VOICE_LINES = [
    { t: '메리 크리스마스! 메이야, 올해도 고마웠어 🎄', notes: [784, 988, 1175, 1568] },
    { t: '우리 마을에 놀러와 줘서 고마워. 즐거운 12월 보내!', notes: [880, 1046, 1318, 1760] },
    { t: '메이, 오늘 하루도 반짝반짝 빛나길 ⭐', notes: [698, 880, 1046, 1397] },
    { t: '산타 지훈이 준비한 선물, 마음에 들었어? 🎁', notes: [784, 932, 1175, 1568] }
  ];

  w.MV = w.MV || {};
  w.MV.data = {
    CONFIG: CONFIG, TITLES: TITLES, QUIZ_WORKS: QUIZ_WORKS, ROOFS: ROOFS, DOORS: DOORS,
    SEED_HOUSES: SEED_HOUSES, SEED_ORNAMENTS: SEED_ORNAMENTS,
    FORTUNES: FORTUNES, SONGS: SONGS, BGM: BGM, CLOCK: CLOCK,
    WINDOW: WINDOW, SHOP: SHOP, SEED_NOTES: SEED_NOTES, ADVENT: ADVENT, ADVENT_CAL: ADVENT_CAL,
    ADVENT_ITEMS: ADVENT_ITEMS,
    TV_PLAYLIST: TV_PLAYLIST, JIHOON: JIHOON, POSTERS: POSTERS, FURN: FURN,
    JIHOON_ZONE: JIHOON_ZONE,
    ROOM: ROOM, CABIN_BG: CABIN_BG, HOTSPOTS: HOTSPOTS,
    TOWN: TOWN, MAGIC_VIDEO_ID: MAGIC_VIDEO_ID, MAGIC_KINDS: MAGIC_KINDS,
    MAGIC_FRAMES: MAGIC_FRAMES, STICK_COLORS: STICK_COLORS, VOICE_LINES: VOICE_LINES, MARKET: MARKET, TREE_ORNAMENTS: TREE_ORNAMENTS,
    MAG_CUT_PAGES: MAG_CUT_PAGES, MAG_CUT: MAG_CUT
  };
})(window);
