# 마법사의 홀덤

AI와 대결하는 텍사스 홀덤 게임입니다. 안드로이드는 APK, iPhone/PC는 웹으로 사용할 수 있습니다.

## 다운로드 / 접속

| 플랫폼 | 링크 |
| --- | --- |
| **Android APK** | [최신 APK 다운로드](https://github.com/bossxor/game_Wiz_holdem/releases/latest) |
| **iPhone / 웹** | https://bossxor.github.io/game_Wiz_holdem/ |

- Android: Releases에서 APK 설치
- iPhone: Safari로 위 웹 주소 열고 공유 → 홈 화면에 추가 (오프라인 동작)
- 프로젝트 모음 대시보드: https://bossxor.github.io/works-dashboard/

## 구조

- `www/`가 게임의 대표 소스입니다(PWA와 웹 배포 대상). 루트의 `texas_holdem.html`은 별도의 초기 파일이며 빌드·배포에 사용하지 않습니다.
- `app/` Capacitor Android 프로젝트

## 개발

웹 회귀 확인: `www/`를 로컬 HTTP로 제공하고 빠른 시작 → 게임판 → 기록 → 메인 복귀를 확인합니다. PWA 오프라인 동작은 첫 온라인 로딩을 끝낸 뒤 별도로 확인합니다.

```bash
# APK 빌드
cd app
npm i
npx cap copy android
cd android && ./gradlew assembleDebug

# 웹 배포 (gh-pages 브랜치)
git subtree push --prefix www origin gh-pages
```
