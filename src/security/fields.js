// Synthetic fixtures only. These aliases and values also appear in the SQL lab.
export const samples = [
  ['P01/07/north', '수신 위도', '12.345678', 5],
  ['P01/07/east', '수신 경도', '-45.678912', 6],
  ['P05/11/label', '지점명', '가상 정류소 A', 2],
  ['P05/11/place', '지점 주소', '가상구 구름길 42', 3],
  ['P08/03/note', '정정 사유', '경유지 입력 정정', 3],
].map(([slot, label, value, visible]) => ({ slot, label, value, visible }));

const utf8 = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });
const encode = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const decode = text => Uint8Array.from(atob(text), char => char.charCodeAt(0));
export const mask = (text, visible) => Array.from(text).slice(0, visible).join('') + '•••';

export function newKey() {
  return crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

function params(slot, iv) {
  return {
    name: 'AES-GCM', iv, tagLength: 128,
    additionalData: utf8.encode(JSON.stringify(['lab-v1', slot])),
  };
}

export async function seal(key, { slot, value }) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(params(slot, iv), key, utf8.encode(value));
  return { version: 1, iv: encode(iv), ciphertext: encode(ciphertext) };
}

// This models a display policy. A browser with the fixtures and key is not
// an access-control boundary. The product checks authorization on the server.
export async function readField(key, { slot, visible }, packet, view) {
  if (view === 'denied') return null;
  if (view !== 'full' && view !== 'masked') throw new Error('Unknown view');
  if (packet.version !== 1) throw new Error('Unknown envelope');
  const original = await crypto.subtle.decrypt(
    params(slot, decode(packet.iv)), key, decode(packet.ciphertext),
  );
  const text = decoder.decode(original);
  return view === 'full' ? text : mask(text, visible);
}
