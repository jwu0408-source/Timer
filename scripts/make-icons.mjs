// 임시 앱 아이콘을 만든다: 라임색 배경에 어두운 스톱워치 모양.
// 실행: node scripts/make-icons.mjs  (public/ 폴더에 PNG를 쓴다)
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

const LIME = [0xc8, 0xf5, 0x3c];
const DARK = [0x0d, 0x0e, 0x10];

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

// 선분까지의 거리 (둥근 끝의 막대를 그릴 때 쓴다)
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

// 0~1 좌표에서 어두운 색이 칠해질 정도(0~1)를 돌려준다.
function darkness(x, y, px) {
  const cx = 0.5;
  const cy = 0.54;
  const cover = (d) => Math.max(0, Math.min(1, 0.5 - d / px)); // d<0 이면 안쪽
  const r = Math.hypot(x - cx, y - cy);
  const ring = Math.abs(r - 0.27) - 0.035;
  const hand = segDist(x, y, cx, cy, cx + 0.115, cy - 0.115) - 0.03;
  const hub = r - 0.045;
  const crown = segDist(x, y, cx, 0.2, cx, 0.14) - 0.035;
  const top = segDist(x, y, cx - 0.07, 0.125, cx + 0.07, 0.125) - 0.03;
  return cover(Math.min(ring, hand, hub, crown, top));
}

function makePng(size) {
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) {
    const row = y * (size * 3 + 1);
    raw[row] = 0; // 필터 없음
    for (let x = 0; x < size; x++) {
      const a = darkness((x + 0.5) / size, (y + 0.5) / size, 1 / size);
      for (let c = 0; c < 3; c++) {
        raw[row + 1 + x * 3 + c] = Math.round(LIME[c] * (1 - a) + DARK[c] * a);
      }
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // 비트 깊이
  ihdr[9] = 2; // RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync('public', { recursive: true });
for (const size of [180, 192, 512]) {
  writeFileSync(`public/icon-${size}.png`, makePng(size));
  console.log(`public/icon-${size}.png`);
}
