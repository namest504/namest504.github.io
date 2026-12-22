export const products = {
  arc: { name: 'Arc', ko: '라운지체어', price: 780000 },
  disc: { name: 'Disc', ko: '커피 테이블', price: 420000 },
  grid: { name: 'Grid', ko: '오픈 선반', price: 640000 },
  dome: { name: 'Dome', ko: '플로어 램프', price: 290000 },
};

export const finishes = {
  oak: { ko: '오크', coat: '오크, 무광 오일', felt: '무염색' },
  ink: { ko: '먹', coat: '흑색 스테인, 무광 오일', felt: '무염색' },
  cobalt: { ko: '코발트', coat: '코발트 스테인, 무광 래커', felt: '코발트' },
};

const won = new Intl.NumberFormat('ko-KR');
export const amount = (piece, quantity = 1) => `${won.format(products[piece].price * quantity)}원`;
