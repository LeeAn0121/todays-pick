# 🔑 외부 API 키 발급 가이드 (API Key Acquisition Guide)

이 문서는 '오늘의 픽' 앱에서 실데이터를 가져오기 위해 필요한 API 키 발급 방법을 설명합니다.

---

## 1. 카카오 로컬 API (가장 추천)
카카오톡 계정만 있으면 바로 발급 가능하며, 주변 맛집 검색 성능이 가장 좋습니다.

1.  **[카카오 개발자 센터](https://developers.kakao.com/)** 접속 및 로그인
2.  **내 애플리케이션** -> **애플리케이션 추가하기**
    *   앱 이름: `오늘의 픽` / 사업자명: `개인` (아무거나 입력 가능)
3.  추가된 앱 클릭 -> 요약 정보의 **REST API 키** 복사
4.  **플랫폼** 설정:
    *   **Web**: `http://localhost:8081` (Expo 개발용) 추가
5.  복사한 키를 `.env` 파일의 `EXPO_PUBLIC_KAKAO_REST_API_KEY`에 넣으세요.

---

## 2. 네이버 검색 API (지역 검색)
장소 명칭과 주소 정보를 상세하게 제공합니다.

1.  **[네이버 개발자 센터](https://developers.naver.com/main/)** 접속 및 로그인
2.  **Application** -> **어플리케이션 등록**
    *   사용 API: `검색`
    *   비로그인 오픈 API 서비스 환경: `WEB 설정` (URL은 `http://localhost:8081`)
3.  등록 후 **Client ID**와 **Client Secret** 복사
4.  복사한 키를 `.env` 파일의 `EXPO_PUBLIC_NAVER_CLIENT_ID`, `EXPO_PUBLIC_NAVER_CLIENT_SECRET`에 넣으세요.

---

## 3. 공공 데이터 포털 (소상공인 상권정보)
정부에서 제공하는 공식 데이터이나, 연동 방식이 다소 까다로울 수 있습니다.

1.  **[공공데이터포털](https://www.data.go.kr/)** 접속 및 로그인
2.  **'소상공인시장진흥공단_상가(당)업소정보'** 검색 및 활용 신청
3.  마이페이지 -> 오픈 API -> 개발계정에서 **일반 인증키(Encoding/Decoding)** 복사
4.  복사한 키를 `.env` 파일의 `EXPO_PUBLIC_PUBLIC_DATA_PORTAL_KEY`에 넣으세요.

---

## 💡 적용 방법
프로젝트 루트 디렉토리에 `.env` 파일을 만들고 아래와 같이 작성하세요:

```env
EXPO_PUBLIC_KAKAO_REST_API_KEY=여러분의_카카오_키
EXPO_PUBLIC_NAVER_CLIENT_ID=여러분의_네이버_ID
EXPO_PUBLIC_NAVER_CLIENT_SECRET=여러분의_네이버_SECRET
EXPO_PUBLIC_PUBLIC_DATA_PORTAL_KEY=여러분의_공공데이터_키
```

*참고: `EXPO_PUBLIC_` 접두사를 붙여야 Expo 앱 내에서 접근이 가능합니다.*
