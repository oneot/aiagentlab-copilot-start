// 명단을 이름으로만 풀리는 암호문으로 봉인해 docs/assets/vault.js를 만듭니다.
// 사용법: node tools/seal-roster.mjs < roster.tsv
// roster.tsv 한 줄: 이름<TAB>아이디<TAB>초기 비밀번호 (명단 파일은 커밋하지 마세요)
import { readFileSync, writeFileSync } from "node:fs";

const ITERATIONS = 600000;
const PAD = 128;
const OUT = new URL("../docs/assets/vault.js", import.meta.url);
const { subtle } = globalThis.crypto;
const encoder = new TextEncoder();
const base64 = data => Buffer.from(data).toString("base64");

const rows = readFileSync(0, "utf8").split(/\r?\n/).filter(line => line.trim())
  .map(line => line.split("\t").map(cell => cell.trim()));
if (!rows.length || rows.some(row => row.length !== 3 || row.some(cell => !cell))) {
  console.error("한 줄에 이름<TAB>아이디<TAB>초기 비밀번호 형식으로 입력하세요.");
  process.exit(1);
}
const names = rows.map(([name]) => name.normalize("NFC"));
if (new Set(names).size !== names.length) {
  console.error("같은 이름이 두 번 있습니다.");
  process.exit(1);
}

const salt = crypto.getRandomValues(new Uint8Array(16));
const entries = [];
for (const [i, [, id, password]] of rows.entries()) {
  const json = encoder.encode(JSON.stringify({ id, password }));
  if (json.length > PAD) {
    console.error(`${i + 1}번째 줄이 너무 깁니다.`);
    process.exit(1);
  }
  // 암호문 길이로 계정을 짐작하지 못하도록 모든 항목을 같은 길이로 맞춥니다.
  const plain = new Uint8Array(PAD).fill(0x20);
  plain.set(json);
  const base = await subtle.importKey("raw", encoder.encode(names[i]), "PBKDF2", false, ["deriveKey"]);
  const key = await subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERATIONS },
    base, { name: "AES-GCM", length: 256 }, false, ["encrypt"]
  );
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = new Uint8Array(await subtle.encrypt({ name: "AES-GCM", iv }, key, plain));
  entries.push({ iv: base64(iv), data: base64(data) });
}
for (let i = entries.length - 1; i > 0; i--) {
  const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
  [entries[i], entries[j]] = [entries[j], entries[i]];
}

const vault = { iterations: ITERATIONS, salt: base64(salt), entries };
writeFileSync(OUT, `// tools/seal-roster.mjs로 만든 파일입니다. 직접 고치지 마세요.\nexport const VAULT = ${JSON.stringify(vault, null, 2)};\n`);
console.log(`${entries.length}명 봉인 → docs/assets/vault.js`);
