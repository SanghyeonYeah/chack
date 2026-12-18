// 관광 홈 섹션 중 아직 DB 가 없는 것들 (축제·행사, 할인 가맹점)
// 전부 [임시]. 기획에서 실제 자료 오면 관리자 화면 + API 로 옮길 것
// image 가 null 이면 카드가 아이콘 자리표시로 그림

export const FESTIVAL_FILTERS = ['전체', '축제', '공연', '체험'];
export const FESTIVALS = [
  { id: 'f1', category: '축제', title: '[임시] 성웅 이순신 축제', desc: '아산 · 4월 예정', icon: 'festival', badges: ['hot'], image: null },
  { id: 'f2', category: '체험', title: '[임시] 외암마을 짚풀 문화제', desc: '아산 외암민속마을', icon: 'agriculture', badges: ['new'], image: null },
  { id: 'f3', category: '공연', title: '[임시] 현충사 야간 국악 공연', desc: '아산 · 매주 토요일', icon: 'theater_comedy', badges: [], image: null },
  { id: 'f4', category: '축제', title: '[임시] 천안 흥타령 축제', desc: '천안 · 9월 예정', icon: 'celebration', badges: ['hot'], image: null },
  { id: 'f5', category: '체험', title: '[임시] 전통 활쏘기 체험', desc: '현충사 활터', icon: 'sports_martial_arts', badges: [], image: null },
];

export const DEAL_FILTERS = ['전체', '음식', '카페', '숙박', '기념품'];
export const DEALS = [
  { id: 'd1', category: '음식', title: '[임시] 온양 순대국밥', desc: '키링 보여주면 10% 할인', icon: 'restaurant', badges: ['sale'], image: null },
  { id: 'd2', category: '카페', title: '[임시] 외암 한옥 찻집', desc: '음료 1,000원 할인', icon: 'local_cafe', badges: ['sale', 'new'], image: null },
  { id: 'd3', category: '숙박', title: '[임시] 온양온천 스테이', desc: '평일 숙박 15% 할인', icon: 'hotel', badges: ['sale'], image: null },
  { id: 'd4', category: '기념품', title: '[임시] 아산 기념품 가게', desc: '도장 5개 이상 사은품', icon: 'redeem', badges: [], image: null },
  { id: 'd5', category: '음식', title: '[임시] 천안 호두과자 본점', desc: '포장 5% 할인', icon: 'bakery_dining', badges: ['sale'], image: null },
];
