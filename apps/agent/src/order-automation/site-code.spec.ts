import { resolveSiteCodes } from './site-code.js';

describe('resolveSiteCodes', () => {
  it('reads Site A and Site B keywords from the query', () => {
    expect(resolveSiteCodes('SITE_A 주문 파일을 다운로드해줘')).toEqual(['SITE_A']);
    expect(resolveSiteCodes('거래처 B CSV 받아줘')).toEqual(['SITE_B']);
    expect(resolveSiteCodes('Site A와 Site-B 주문 파일')).toEqual([
      'SITE_A',
      'SITE_B',
    ]);
    expect(resolveSiteCodes('LCN 로그인해줘')).toEqual(['LCN']);
    expect(resolveSiteCodes('롯데 사이트 로그인')).toEqual(['LCN']);
    expect(resolveSiteCodes('킴스클럽 로그인해줘')).toEqual(['KIMSCLUB']);
    expect(resolveSiteCodes('KIMS CLUB 로그인')).toEqual(['KIMSCLUB']);
  });

  it('returns an empty list when no site keyword is present', () => {
    expect(resolveSiteCodes('최근 주문 배송 상태를 알려줘')).toEqual([]);
  });
});
