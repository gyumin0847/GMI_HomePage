# 한동글로벌사명원 (GMI) 홈페이지

🔗 https://gmihomepage.vercel.app

HTML / CSS / JavaScript로 만든 정적 홈페이지입니다. 별도 설치 없이 바로 열 수 있어요.

## 폴더 구조
```
index.html          메인 페이지 (메뉴, 슬라이드)
about.html          소개 페이지 (인사말, GMI 목적, GMI 활동, 오시는 길)
gallery.html        포토갤러리 (연도별 앨범, 사진 크게 보기)
programs.html       프로그램 소개 (사명 발견 / 선교 훈련 / 선교 현장 / 국제학생)
notice.html         공지사항 (목록, 글 보기, 관리자 글쓰기)
contact.html        문의 (자주 묻는 질문, 메일 문의 안내)
library.html        자료실 (뉴스레터, 브로셔, 리플렛 PDF)
api/notices.js      공지사항 저장·비밀번호 확인 (Vercel 서버에서 실행)
data/notices.json   기본 공지 (저장소 연결 전, VS Code 미리보기에서 보이는 글)
images/notices/     기본 공지에 붙은 포스터 이미지
files/library/      자료실 PDF 파일
images/gallery/     포토갤러리 사진 (앨범별 폴더, 01.jpg 큰 사진 / 01_t.jpg 작은 사진)
css/style.css       디자인 (색상은 맨 위 :root 에서 변경)
fonts/pretendard/   본문 글꼴 (Pretendard, 무료 글꼴)
js/main.js          메뉴 동작, 슬라이드 자동 전환
js/notice.js        공지사항 목록·글쓰기 화면, 메인 페이지 최신 공지 5개와 포스터 2개
images/photos/      메인 슬라이드 사진 넣는 곳
images/og.jpg       카카오톡 등에 링크를 보냈을 때 보이는 사진
404.html            없는 주소로 들어왔을 때 보이는 안내 페이지
```

## 내 컴퓨터에서 보고 수정하기

### 1. 준비 (처음 한 번만)
- [VS Code](https://code.visualstudio.com/) 설치
- [Git](https://git-scm.com/downloads) 설치 (Windows는 설치 화면에서 계속 "Next"를 눌러도 됩니다)

### 2. 코드 내려받기
VS Code를 열고 **터미널 → 새 터미널**을 누른 뒤 아래를 입력합니다.
```bash
git clone https://github.com/gyumin0847/GMI_HomePage.git
```
그다음 **파일 → 폴더 열기**로 방금 생긴 `GMI_HomePage` 폴더를 엽니다.

> Git 없이 받으려면: GitHub 저장소 페이지에서 초록색 **Code → Download ZIP** 을 누르고 압축을 풀면 됩니다. (이 경우 아래 5번의 GitHub 올리기는 할 수 없어요.)

### 3. 화면 띄우기
- 폴더를 열면 오른쪽 아래에 **Live Server** 확장 설치 안내가 뜹니다. 설치를 누르세요.
- `index.html` 을 우클릭 → **Open with Live Server**
- 브라우저가 열리고, 코드를 고쳐서 저장(Ctrl+S)할 때마다 화면이 자동으로 새로고침됩니다.

(가장 간단하게는 `index.html` 파일을 더블클릭해도 브라우저에서 열립니다.)

### 4. 어디를 고치면 되나요?
| 바꾸고 싶은 것 | 파일 | 위치 |
|---|---|---|
| 슬라이드 문구, 메인 페이지 내용 | `index.html` | 한글 문구를 찾아서 바로 수정 |
| 인사말, 목적, 활동, 연락처 | `about.html` | 한글 문구를 찾아서 바로 수정 |
| 프로그램 추가·수정 | `programs.html` | 해당 분야의 `<details class="prog">` 블록 복사 (파일 안 설명 참고) |
| 포토갤러리 사진·앨범 추가 | `gallery.html` + `images/gallery/` | 파일 안 설명(주석)대로 `<li>` 한 줄 또는 `<section class="album">` 블록 복사 |
| 자주 묻는 질문 추가·수정, 문의 메일 주소 | `contact.html` | `<details class="faq-item">` 블록 복사 / `gmiteam@handong.edu` 찾아서 수정 |
| 자료실 자료 추가 | `library.html` + `files/library/` | PDF를 폴더에 넣고 `<tr>` 블록 복사 (파일 안 설명 참고). 선교사님 이름·사역지, 개인 연락처가 있는지 먼저 확인 |
| 공지사항 글 쓰기·수정·삭제 | 사이트에서 | 공지사항 페이지 맨 아래 **관리자** → 비밀번호 입력 → **글쓰기** (코드 수정 필요 없음) |
| 메뉴, 맨 아래 주소·연락처 | 모든 `.html` 파일 | 페이지마다 똑같이 들어 있으므로 **전체 파일에서 찾아 바꾸기**(Ctrl+Shift+H)로 한 번에 수정 |
| 전체 색상, 글꼴 | `css/style.css` | 맨 위 `:root { ... }` |
| 메인 프로그램·포토갤러리 사진 | `index.html` | `field-grid`, `gallery-grid` 안의 `<img src=...>` 경로 수정 |
| 메인 포스터 2개 | 사이트에서 | 공지에 세로 포스터를 올리면 최신 글 순서로 자동으로 바뀜 |
| 슬라이드 넘어가는 시간 | `js/main.js` | 맨 위 `SLIDE_INTERVAL` (5000 = 5초) |
| 슬라이드 사진 | `images/photos/` | 아래 "슬라이드 사진 바꾸기" 참고 |

### 5. 고친 내용을 GitHub에 올리기
VS Code 왼쪽의 **소스 제어**(가지 모양 아이콘)에서 메시지를 적고 **커밋** → **변경 내용 동기화**를 누르면 됩니다.
또는 터미널에서:
```bash
git add .
git commit -m "슬라이드 문구 수정"
git push
```

## 슬라이드 사진 바꾸기
1. 사진을 `images/photos/` 폴더에 넣기 (예: `photo1.jpg`)
2. `index.html`에서 `<div class="slide" data-bg="">` 의 `data-bg` 에 경로 입력
   ```html
   <div class="slide" data-bg="images/photos/photo1.jpg">
   ```
3. 슬라이드 수를 늘리려면 `<div class="slide">...</div>` 블록을 복사
4. 전환 시간은 `js/main.js` 맨 위 `SLIDE_INTERVAL` 값 변경 (5000 = 5초)

## 배포 (Vercel)
GitHub에 코드를 올리면(push) Vercel이 자동으로 홈페이지를 다시 배포합니다. (보통 1분 안에 반영)
- 처음 한 번만: https://vercel.com 에서 GitHub로 가입 → **Add New → Project** → `GMI_HomePage` **Import** → **Deploy**
- 주소: https://gmihomepage.vercel.app
- 배포 상황은 Vercel 대시보드에서 확인할 수 있어요.

## 공지사항 글쓰기 설정 (처음 한 번만)
공지사항은 코드를 고치지 않고 사이트에서 바로 올립니다. 글은 Vercel에 연결한 저장소(Upstash Redis, 무료)에 저장되고,
비밀번호는 Vercel 서버에서만 확인하기 때문에 코드나 브라우저에는 드러나지 않습니다.

1. **저장소 연결**: Vercel 대시보드 → `GMI_HomePage` 프로젝트 → **Storage** 탭 → **Create Database** →
   **Upstash for Redis** 선택 → 무료(Free) 요금제로 만들고 이 프로젝트에 연결
   (연결하면 `KV_REST_API_URL`, `KV_REST_API_TOKEN` 환경변수가 자동으로 추가됩니다)
2. **비밀번호 정하기**: 프로젝트 → **Settings → Environment Variables** →
   Key `NOTICE_PASSWORD`, Value 에 선생님들이 쓸 비밀번호 입력 → 환경(Production, Preview) 모두 체크 → **Save**
3. **다시 배포**: **Deployments** → 가장 위 배포의 `⋯` → **Redeploy**
4. 사이트의 공지사항 페이지 맨 아래 **관리자** → 비밀번호 입력 → **글쓰기**

- 비밀번호를 바꾸려면 2번에서 값을 수정하고 3번(Redeploy)을 하면 됩니다.
- 비밀번호를 8번 틀리면 그 기기에서는 15분 동안 글쓰기가 잠깁니다.
- 설정 전에는 `data/notices.json` 에 적힌 기본 공지만 보이고 글쓰기는 막혀 있습니다.
- 처음 글을 저장하면 `data/notices.json` 의 기본 공지가 저장소로 옮겨지고, 그 뒤로는 사이트에서 올린 글이 보입니다.
- 분류가 **모집**인 글은 글쓰기 창에서 **모집 마감일**을 넣으면 그날까지 ‘모집 중’, 다음 날부터 ‘마감’이 목록에 자동으로 표시됩니다. 일찍 마감되면 **모집 마감**을 체크하세요. 둘 다 비워 두면 아무 표시도 나오지 않습니다.
- 글쓰기 창의 **+ 이미지 추가**로 포스터를 올리면 본문 아래에 보이고 첨부파일로도 내려받을 수 있습니다. 이미지는 올릴 때 자동으로 줄여서(긴 변 1800px) 같은 저장소에 보관됩니다. (무료 저장소 256MB 기준 포스터 수백 장 분량)
- 글쓰기 창의 **신청 링크**에 네이버폼·구글폼 주소(https:// 로 시작)를 넣으면 글에 **신청하기** 버튼이 보입니다. 비워 두면 버튼이 없습니다.
- 포스터에 개인 휴대폰 번호가 있으면 올리기 전에 가리는 것을 권장합니다.
