import { VAULT } from "./vault.js";

const HINT = "한글 이름을 입력하세요";
const MISS = "등록된 이름이 아니에요";
const $ = id => document.getElementById(id);
const box = $("box");
const field = $("field");
const input = $("input");
const send = $("send");
const greeting = $("greeting");
const account = $("account");
const password = $("password");
const live = $("live");
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const play = (element, frames, options) => motion.matches ? null : element.animate(frames, options);
const bytes = text => Uint8Array.from(atob(text), char => char.charCodeAt(0));
const salt = bytes(VAULT.salt);
const sealed = VAULT.entries.map(entry => ({ iv: bytes(entry.iv), data: bytes(entry.data) }));

let busy = false;
let composing = false;
let enterAt = 0;
let generation = 0;
let hintTimer;
let inputAnimation;

// 입력한 이름에서 만든 키로 풀리는 항목만 보여 줍니다. 이름·아이디·비밀번호는 소스에 평문으로 없습니다.
async function unseal(name) {
  const { subtle } = crypto;
  const base = await subtle.importKey("raw", new TextEncoder().encode(name), "PBKDF2", false, ["deriveKey"]);
  const key = await subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: VAULT.iterations },
    base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]
  );
  for (const { iv, data } of sealed) {
    try {
      const found = JSON.parse(new TextDecoder().decode(await subtle.decrypt({ name: "AES-GCM", iv }, key, data)));
      if (typeof found?.id === "string" && typeof found?.password === "string") return found;
    } catch {
      // 다른 사람의 항목이라 풀리지 않았습니다.
    }
  }
  return null;
}

function sync() {
  field.classList.toggle("filled", input.value.length > 0);
  send.disabled = busy || !input.value.trim();
}

function setBusy(value) {
  busy = value;
  input.readOnly = value;
  box.setAttribute("aria-busy", String(value));
  sync();
}

function hint(text, isError = false, quiet = false) {
  const old = field.querySelector(".ph:last-child");
  const next = Object.assign(document.createElement("span"), {
    className: "ph" + (isError ? " error" : ""), textContent: text
  });
  next.setAttribute("aria-hidden", "true");
  field.append(next);
  input.setAttribute("aria-label", text);
  live.textContent = text;
  if (old && quiet) old.remove();
  const out = old && !quiet && play(old, [
    { opacity: 1, transform: "translateY(-50%)", filter: "blur(0)" },
    { opacity: 0, transform: "translateY(-120%)", filter: "blur(6px)" }
  ], { duration: 320, easing: "cubic-bezier(.4, 0, 1, 1)", fill: "forwards" });
  if (out) out.onfinish = () => old.remove();
  else if (old?.isConnected) old.remove();
  play(next, [
    { opacity: 0, transform: "translateY(20%)", filter: "blur(6px)" },
    { opacity: 1, transform: "translateY(-50%)", filter: "blur(0)" }
  ], { duration: 620, delay: 90, easing: "cubic-bezier(.2, 1.25, .3, 1)", fill: "backwards" });
}

async function clearTyped(current) {
  const animation = input.value && play(input, [
    { opacity: 1, transform: "none", filter: "blur(0)" },
    { opacity: 0, transform: "translateY(-12px)", filter: "blur(5px)" }
  ], { duration: 260, easing: "ease-in", fill: "forwards" });
  inputAnimation = animation;
  if (animation) await animation.finished.catch(() => {});
  if (current !== generation) return;
  input.value = "";
  if (animation) animation.cancel();
  inputAnimation = null;
  sync();
}

const jelly = () => play(box, [
  { transform: "scale(1)" }, { transform: "scale(1.02, .95)" },
  { transform: "scale(.994, 1.014)" }, { transform: "scale(1)" }
], { duration: 600, easing: "ease-out", composite: "add" });

const shake = () => play(box, [
  { transform: "translateX(0)" }, { transform: "translateX(-10px)" },
  { transform: "translateX(8px)" }, { transform: "translateX(-5px)" },
  { transform: "translateX(3px)" }, { transform: "translateX(0)" }
], { duration: 480, easing: "ease-out", composite: "add" });

function morph(change) {
  const before = box.getBoundingClientRect().height;
  const beforeRadius = getComputedStyle(box).borderRadius;
  change();
  const after = box.getBoundingClientRect().height;
  const afterRadius = getComputedStyle(box).borderRadius;
  play(box, [
    { height: before + "px", borderRadius: beforeRadius },
    { height: after + "px", borderRadius: afterRadius }
  ], { duration: 780, easing: "cubic-bezier(.2, 1.12, .3, 1)" });
}

function fail(message) {
  shake();
  input.value = "";
  input.setAttribute("aria-invalid", "true");
  sync();
  hint(message, true, true);
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => hint(HINT), 2600);
  input.focus();
}

function clearAccount() {
  greeting.textContent = "";
  account.textContent = "";
  password.textContent = "";
}

function show(name, found) {
  const at = found.id.lastIndexOf("@");
  greeting.textContent = `${name}님, 반가워요!`;
  // 좁은 화면에서는 @ 뒤에서 줄을 바꿉니다.
  account.replaceChildren(...(at > 0
    ? [found.id.slice(0, at + 1), document.createElement("wbr"), found.id.slice(at + 1)]
    : [found.id]));
  password.textContent = found.password;
  morph(() => box.classList.add("done"));
  [...box.querySelectorAll(".head, .cred > div, .note")].forEach((element, i) => play(element, [
    { opacity: 0, transform: "translateY(10px)", filter: "blur(6px)" },
    { opacity: 1, transform: "none", filter: "blur(0)" }
  ], { duration: 640, delay: 160 + i * 90, easing: "cubic-bezier(.2, 1, .3, 1)", fill: "backwards" }));
  greeting.focus({ preventScroll: true });
  live.textContent = "아이디와 초기 비밀번호를 확인하세요.";
}

function restart(quiet = false) {
  generation++;
  clearTimeout(hintTimer);
  if (inputAnimation) inputAnimation.cancel();
  inputAnimation = null;
  enterAt = 0;
  input.value = "";
  input.removeAttribute("aria-invalid");
  clearAccount();
  if (box.classList.contains("done")) {
    if (quiet) box.classList.remove("done");
    else morph(() => box.classList.remove("done"));
  }
  setBusy(false);
  hint(HINT, false, quiet);
  if (!quiet) input.focus();
}

async function submit() {
  enterAt = 0;
  const name = input.value.trim().normalize("NFC");
  if (busy || !name || box.classList.contains("done")) return;
  const current = generation;
  clearTimeout(hintTimer);
  setBusy(true);
  let found;
  try {
    found = await unseal(name);
  } catch {
    found = undefined;
  }
  if (current !== generation) return;
  if (!found) {
    setBusy(false);
    fail(found === null ? MISS
      : globalThis.crypto?.subtle ? "확인하지 못했어요. 새로고침 후 다시 해 보세요" : "HTTPS 주소로 열어 주세요");
    return;
  }
  jelly();
  await clearTyped(current);
  if (current !== generation) return;
  setBusy(false);
  show(name, found);
}

input.addEventListener("input", () => {
  sync();
  if (input.hasAttribute("aria-invalid")) {
    input.removeAttribute("aria-invalid");
    clearTimeout(hintTimer);
    hint(HINT, false, true);
  }
});
// 한글 조합 중 Enter는 조합이 끝난 뒤 한 번만 처리합니다.
input.addEventListener("compositionstart", () => { composing = true; });
input.addEventListener("compositionend", () => {
  composing = false;
  if (enterAt && performance.now() - enterAt < 1000) setTimeout(submit);
  enterAt = 0;
});
input.addEventListener("keydown", event => {
  if (event.key !== "Enter") return;
  if (event.isComposing || composing) {
    enterAt = performance.now();
    return;
  }
  event.preventDefault();
  submit();
});
send.addEventListener("click", submit);
$("again").addEventListener("click", () => restart());
box.addEventListener("click", event => {
  if (!box.classList.contains("done") && !event.target.closest("button")) input.focus();
});
box.addEventListener("pointermove", event => {
  const rect = box.getBoundingClientRect();
  box.style.setProperty("--x", event.clientX - rect.left + "px");
  box.style.setProperty("--y", event.clientY - rect.top + "px");
});
addEventListener("pagehide", () => restart(true));
