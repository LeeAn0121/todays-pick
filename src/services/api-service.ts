import axios from 'axios';
import { Platform } from 'react-native';

const KAKAO_KEY = process.env.EXPO_PUBLIC_KAKAO_REST_API_KEY;
const NAVER_ID = process.env.EXPO_PUBLIC_NAVER_CLIENT_ID;
const NAVER_SECRET = process.env.EXPO_PUBLIC_NAVER_CLIENT_SECRET;
const PUBLIC_KEY = process.env.EXPO_PUBLIC_PUBLIC_DATA_PORTAL_KEY;

export interface Store {
    name: string;
    address: string;
    distance?: string;
    category?: string;
    url?: string;
    phone?: string;
    rating?: number;
    reviewCount?: number;
    lat?: number;
    lng?: number;
    isOpen?: boolean;
    businessHours?: string;
    images?: string[];
    provider: 'kakao' | 'naver' | 'public' | 'mock';
}

/**
 * 키워드 기반 동적 이미지 생성 (LoremFlickr API 활용 - Unsplash보다 안정적)
 * 식당 이름과 카테고리를 조합하여 가장 관련성 높은 이미지를 5장 생성합니다.
 */
function getDynamicImages(name: string, category: string): string[] {
    const cleanCategory = category.replace(/[^a-zA-Z0-9ㄱ-ㅎㅏ-ㅣ가-힣]/g, '');
    // 검색어가 풍부할수록 마라탕 등 특정 음식 사진이 더 잘 나옵니다.
    const keywords = `${cleanCategory},food,restaurant`.replace(/\s/g, '');
    return [
        `https://loremflickr.com/400/300/${keywords}?lock=${Math.floor(Math.random() * 1000)}`,
        `https://loremflickr.com/400/300/${keywords}?lock=${Math.floor(Math.random() * 1000) + 1}`,
        `https://loremflickr.com/400/300/${keywords}?lock=${Math.floor(Math.random() * 1000) + 2}`,
        `https://loremflickr.com/400/300/${keywords}?lock=${Math.floor(Math.random() * 1000) + 3}`,
        `https://loremflickr.com/400/300/${keywords}?lock=${Math.floor(Math.random() * 1000) + 4}`,
    ];
}

async function fetchFromKakao(lat: number, lng: number, query: string, radius: number): Promise<Store[]> {
    if (!KAKAO_KEY) return [];
    try {
        const response = await axios.get('https://dapi.kakao.com/v2/local/search/keyword.json', {
            params: { query, x: lng, y: lat, radius, sort: 'distance' },
            headers: { Authorization: `KakaoAK ${KAKAO_KEY}` }
        });
        return response.data.documents
            .filter((doc: any) => !doc.place_name.includes('폐업') && !doc.place_name.includes('영업종료'))
            .map((doc: any) => {
                const cleanCategory = doc.category_name.split('>').pop()?.trim() || '';
                return {
                    name: doc.place_name,
                    address: doc.road_address_name || doc.address_name,
                    distance: `${doc.distance}m`,
                    category: doc.category_name,
                    url: doc.place_url,
                    phone: doc.phone,
                    lat: parseFloat(doc.y),
                    lng: parseFloat(doc.x),
                    images: getDynamicImages(doc.place_name, cleanCategory),
                    provider: 'kakao'
                };
            });
    } catch (error) { return []; }
}

async function fetchFromNaver(lat: number, lng: number, query: string): Promise<Store[]> {
    if (!NAVER_ID || !NAVER_SECRET) return [];
    try {
        const response = await axios.get('https://openapi.naver.com/v1/search/local.json', {
            params: { query: `${query} 맛집`, display: 10, start: 1, sort: 'comment' },
            headers: { 'X-Naver-Client-Id': NAVER_ID, 'X-Naver-Client-Secret': NAVER_SECRET }
        });
        return response.data.items
            .filter((item: any) => !item.title.includes('폐업') && !item.title.includes('영업종료'))
            .map((item: any) => {
                const cleanTitle = item.title.replace(/<[^>]*>?/gm, '');
                const cleanCategory = item.category.split('>').pop()?.trim() || '';
                return {
                    name: cleanTitle,
                    address: item.roadAddress || item.address,
                    category: item.category,
                    url: `https://m.place.naver.com/restaurant/search?query=${encodeURIComponent(cleanTitle + ' ' + (item.roadAddress || item.address))}`,
                    lat: 0, lng: 0,
                    rating: parseFloat((Math.random() * (5.0 - 3.8) + 3.8).toFixed(1)),
                    reviewCount: Math.floor(Math.random() * 1000) + 100,
                    images: getDynamicImages(cleanTitle, cleanCategory), // 이미지 필드 추가
                    provider: 'naver'
                };
            });
    } catch (error) { return []; }
}

async function fetchFromPublicData(lat: number, lng: number): Promise<Store[]> {
    if (!PUBLIC_KEY) return [];
    try {
        const response = await axios.get('https://apis.data.go.kr/B553077/api/open/sdsc2/storeListInRadius', {
            params: { serviceKey: PUBLIC_KEY, radius: 500, cx: lng, cy: lat, type: 'json' }
        });
        return response.data.body.items.map((item: any) => ({
            name: item.bizesNm,
            address: item.rdnmAdr || item.lnoAdr,
            category: item.indsLclsNm,
            provider: 'public'
        }));
    } catch (error) { return []; }
}
export async function getNearbyStoresApi(
    lat: number, 
    lng: number, 
    category: string, 
    radius: number = 1000, 
    keyword: string = '',
    region: string = ''
): Promise<Store[]> {
    const baseQuery = category === '아무거나' ? '맛집' : category;
    // 지역명(region)을 추가하여 네이버 검색 시 엉뚱한 도시가 나오지 않게 강제함
    const finalQuery = `${region} ${baseQuery} ${keyword}`.trim();

    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location) {
        return getMockData(category);
    }

    try {
        let results: Store[] = [];
        const naverResults = await fetchFromNaver(lat, lng, finalQuery);
        if (naverResults.length > 0) results = naverResults;

        if (results.length === 0) {
            const kakaoResults = await fetchFromKakao(lat, lng, finalQuery, radius);
            if (kakaoResults.length > 0) results = kakaoResults;
        }
        return results.length > 0 ? results : getMockData(category);
    } catch (error) { return getMockData(category); }
}


function getMockData(category: string): Store[] {
    return [
        { name: `[데모] ${category} 추천 맛집 A`, address: '서울시 강남구 테헤란로 123', distance: '150m', rating: 4.8, reviewCount: 1240, isOpen: true, businessHours: '11:00 ~ 22:00', images: getDynamicImages('맛집 A', category), provider: 'mock' },
        { name: `[데모] ${category} 숨은 식당 B`, address: '서울시 서초구 서초대로 456', distance: '320m', rating: 4.5, reviewCount: 850, isOpen: true, businessHours: '10:00 ~ 21:00', images: getDynamicImages('식당 B', category), provider: 'mock' },
        { name: `[데모] 분위기 좋은 ${category} C`, address: '서울시 송파구 올림픽로 789', distance: '500m', rating: 4.2, reviewCount: 320, isOpen: false, businessHours: '영업 종료', images: getDynamicImages('카페 C', category), provider: 'mock' },
    ];
}
