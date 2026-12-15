/* 메이마을 v2 — 설정·시드 데이터 (실제 SNS 아이디 없음) */
(function (w) {
  'use strict';

  var CONFIG = {
    MAX_HOUSES: 529,
    MAP_SIZE: 2000,          // 마을 평면 크기(px)
    TREE_W: 496,             // 큰 트리 이미지 크기
    TREE_H: 796,
    LOCK_AT_UTC: Date.UTC(2026, 11, 31, 15, 0, 0), // 2027-01-01 00:00 KST
    SLEIGH_HOUR: 17,
    SLEIGH_MIN: 29,
    ADMIN_HASH: 'a5f4f1f0c3c0f5b0f1e5c0e3b4f1e3f0f5c0e3b4f1e3f0f5c0e3b4f1e3f0fa', // placeholder → app.js에서 실제 해시 사용
    STORE_KEY: 'mayvillage.v2'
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

  /* ---- 시드 주민 12명 (가상 닉네임) ---- */
  var SEED_HOUSES = [
    { no: 3,   nick: '메이1호',      roof: 'mint',  door: 'pine'  },
    { no: 7,   nick: '단짠단짠',     roof: 'blush', door: 'berry' },
    { no: 12,  nick: '윙크요정',     roof: 'gold',  door: 'wood'  },
    { no: 29,  nick: '눈꽃송이',     roof: 'blue',  door: 'navy'  },
    { no: 45,  nick: '포도알',       roof: 'plum',  door: 'cream' },
    { no: 88,  nick: '코코아한잔',   roof: 'cream', door: 'wood'  },
    { no: 117, nick: '겨울숲',       roof: 'sage',  door: 'pine'  },
    { no: 164, nick: '별똥별',       roof: 'blue',  door: 'cream' },
    { no: 210, nick: '진저브레드',   roof: 'red',   door: 'wood'  },
    { no: 289, nick: '솜사탕',       roof: 'blush', door: 'cream' },
    { no: 377, nick: '루돌프',       roof: 'mint',  door: 'berry' },
    { no: 529, nick: '산타모자',     roof: 'red',   door: 'pine'  }
  ];

  /* ---- 시드 트리 장식 (사진 없이 이모지) ---- */
  var SEED_ORNAMENTS = [
    { houseNo: 3,   nick: '메이1호',    emoji: '🧣', msg: '메이들과 함께하는 첫 크리스마스!\n모두 따뜻하게 보내요 🎄' },
    { houseNo: 7,   nick: '단짠단짠',   emoji: '🍪', msg: '지훈아 올해도 고마웠어.\n내년에도 같이 가자 💛' },
    { houseNo: 12,  nick: '윙크요정',   emoji: '✨', msg: '윙크 한 번에 하루가 반짝였어 ✨' },
    { houseNo: 29,  nick: '눈꽃송이',   emoji: '❄️', msg: '첫눈 오는 날 생각나는 사람은\n언제나 너야.' },
    { houseNo: 45,  nick: '포도알',     emoji: '🍇', msg: '오늘도 무대 위에서 반짝여줘서 고마워!' },
    { houseNo: 88,  nick: '코코아한잔', emoji: '☕', msg: '추운 날엔 코코아 한 잔 하며\n이 마을에서 만나요.' },
    { houseNo: 117, nick: '겨울숲',     emoji: '🌲', msg: '메리 크리스마스! 모두가 행복한 12월이 되길 🎄' },
    { houseNo: 164, nick: '별똥별',     emoji: '⭐', msg: '소원은 이미 이뤘어.\n바로 너를 좋아하게 된 것.' },
    { houseNo: 210, nick: '진저브레드', emoji: '🍬', msg: '올 한 해도 수고 많았어.\n따뜻한 겨울 보내자!' },
    { houseNo: 289, nick: '솜사탕',     emoji: '☁️', msg: '메이마을에서 만난 모든 메이들에게\n행운이 가득하길 🌟' },
    { houseNo: 377, nick: '루돌프',     emoji: '🦌', msg: '루돌프보다 빛나는 산타 지훈 🎅\n메리 크리스마스!' },
    { houseNo: 529, nick: '산타모자',   emoji: '🎅', msg: '마지막 529호까지 함께해요!\n우리 마을 완성 🎉' }
  ];

  /* ---- 양말 속 운세 편지 ---- */
  var FORTUNES = [
    { t: '따뜻한 코코아 한 잔', d: '12월의 네 하루는 따뜻한 코코아처럼\n서서히, 그러나 오래 달콤할 거야.' },
    { t: '반짝이는 무대 조명', d: '이번 주 어딘가에서 칭찬 한 마디가\n네 하루를 무대처럼 환하게 비춰줄 거예요.' },
    { t: '소소한 행운 봉투', d: '잃어버린 줄 알았던 것이 다시 나타나거나,\n오래 미뤄둔 일이 술술 풀릴 거예요.' },
    { t: '마음의 눈사람', d: '오늘은 애쓰지 않아도 괜찮아요.\n마음에 둥글둥글 눈사람 하나쯤 굴려둬요.' },
    { t: '네 컵의 대탈출', d: '좋아하는 사람과의 대화에서\n웃음이 터질 예정. 조금만 더 기다려요.' },
    { t: '겨울 숲 산책', d: '머리가 복잡할 땐 10분만 걸어보세요.\n답은 발밑에 떨어져 있을지도요.' },
    { t: '크리스마스 편지', d: '오늘 누군가에게 먼저 안부를 물어보세요.\n그 한 마디가 양쪽 모두를 데워줄 거예요.' },
    { t: '금빛 장식 하나', d: '작은 성취 하나를 오늘 꼭 스스로 칭찬해 주세요.\n그게 이번 겨울의 가장 큰 장식이에요.' }
  ];

  var SONGS = [
    { id: '4VRrQf_BSxQ', t: 'L.O.V.E', sub: '박지훈' },
    { id: '6Fibpj267H0', t: '360', sub: '박지훈' },
    { id: '_Gn-bfrembY', t: 'Wing', sub: '박지훈' },
    { id: '5U9_FjHELnY', t: 'Blank Effect', sub: '박지훈' }
  ];

  /* 시계 위치(오두막 배경 대비 %) */
  var CLOCK = { cx: 36.5, cy: 24.0, r: 261 / 1402 * 100 * 0.5 };

  w.MV = w.MV || {};
  w.MV.data = {
    CONFIG: CONFIG, TITLES: TITLES, ROOFS: ROOFS, DOORS: DOORS,
    SEED_HOUSES: SEED_HOUSES, SEED_ORNAMENTS: SEED_ORNAMENTS,
    FORTUNES: FORTUNES, SONGS: SONGS, CLOCK: CLOCK
  };
})(window);
