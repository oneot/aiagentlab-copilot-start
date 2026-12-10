# Microsoft 365 Copilot 첫 로그인 안내

QR로 여는 모바일 안내 페이지입니다. 등록된 한글 이름을 입력하면 본인 아이디와 초기 비밀번호, 그리고 노트북 브라우저 주소창에 `copilot.cloud.microsoft`를 입력해 로그인하라는 안내가 나옵니다. 등록되지 않은 이름은 입력창이 흔들리며 "등록된 이름이 아니에요"만 표시합니다. Copilot 링크, 실행 버튼, 자동 이동은 없습니다.

- 배포: https://oneot.github.io/aiagentlab-copilot-start/ (GitHub Pages, `main` 브랜치 `/docs`)
- QR: `qr/first-sign-in-qr.png`, `qr/first-sign-in-qr.svg` (배포 주소만 담음)
- 디자인: [agent-seal](https://oneot.github.io/agent-seal/)의 리퀴드 글래스 입력창

## 계정 정보 봉인

이름·아이디·비밀번호는 저장소에 평문으로 두지 않습니다. `docs/assets/vault.js`에는 입력한 이름에서 만든 키(PBKDF2-SHA256 60만 회)로만 풀리는 AES-GCM 암호문만 있습니다. 확인은 브라우저 안에서만 이루어지며 아무것도 전송하거나 저장하지 않습니다.

공개 저장소이므로 등록된 이름을 아는 사람은 누구나 해당 계정 정보를 볼 수 있습니다. 행사가 끝나면 사용하지 않은 계정의 비밀번호를 바꾸세요.

명단을 바꾸려면 한 줄에 `이름<TAB>아이디<TAB>초기 비밀번호` 형식으로 `roster.tsv`를 만들고(`.gitignore`로 커밋 제외) 다음을 실행합니다.

    node tools/seal-roster.mjs < roster.tsv

로컬 미리보기: `python3 -m http.server -d docs` 실행 후 http://localhost:8000 을 엽니다.
