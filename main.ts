import { closeSync, fstatSync, openSync, readdirSync, readSync, writeSync } from 'node:fs';

// 字符映射：0-9 -> 0..9，A-Z/a-z -> 10..35，空格 -> -1，换行 -> -2，其余 -> -3
const CHAR_VAL = new Int8Array(256).fill(-3);
CHAR_VAL[32] = -1;
CHAR_VAL[10] = -2;
for (let i = 48; i <= 57; i++) CHAR_VAL[i] = i - 48;
for (let i = 65; i <= 90; i++) CHAR_VAL[i] = i - 55;
for (let i = 97; i <= 122; i++) CHAR_VAL[i] = i - 87;

// 小范围模 97 查表（覆盖头部校验后缀最大 519）
const MOD97 = new Uint8Array(1000);
for (let i = 0; i < 1000; i++) MOD97[i] = i % 97;

// 预计算目标余数：BBAN 余数 r 需满足 r * 27 + s ≡ 1 (mod 97)，27 的模 97 逆元为 18
const TARGET_R = new Uint8Array(97);
for (let s = 0; s < 97; s++) TARGET_R[s] = ((98 - s) * 18) % 97;

// 97 * 128 状态转移表（约 12.4 KB，常驻 L1 缓存），一次查表完成大小写折叠、合法性校验与模 97 更新
const FSM = new Int8Array(97 * 128).fill(-3);
for (let r = 0; r < 97; r++) {
  const base = r << 7;
  FSM[base + 32] = -1;
  FSM[base + 10] = -2;
  for (let d = 0; d < 10; d++) FSM[base + 48 + d] = (r * 10 + d) % 97;
  for (let l = 0; l < 26; l++) {
    const nr = (r * 3 + 10 + l) % 97;
    FSM[base + 65 + l] = nr;
    FSM[base + 97 + l] = nr;
  }
}

// 扩容输出缓冲
function grow(out, need) {
  const next = new Uint8Array(Math.max(out.length * 2, need + 65536));
  next.set(out);
  return next;
}

// 写入 CC VALID\n 或 CC INVALID\n
function writeInvalid(out, pos, c0, c1) {
  out[pos] = c0;
  out[pos + 1] = c1;
  out[pos + 2] = 32;
  out[pos + 3] = 73;
  out[pos + 4] = 78;
  out[pos + 5] = 86;
  out[pos + 6] = 65;
  out[pos + 7] = 76;
  out[pos + 8] = 73;
  out[pos + 9] = 68;
  out[pos + 10] = 10;
  return pos + 11;
}

function validateBuffer(u8, n) {
  let out = new Uint8Array(n > 65536 ? (n >> 1) + 65536 : 65536);
  let outCap = out.length - 16;
  let outPos = 0;
  let i = 0;
  const tbl = CHAR_VAL;
  const fsm = FSM;
  const mod = MOD97;
  const tgt = TARGET_R;

  while (i < n) {
    if (outPos > outCap) {
      out = grow(out, outPos + 65536);
      outCap = out.length - 16;
    }

    // 读取前 2 个非空字符，必须均为 ASCII 字母
    let b = u8[i++];
    while (b === 32) b = u8[i++];
    if (b === 10) {
      outPos = writeInvalid(out, outPos, 88, 88);
      continue;
    }
    const v0 = tbl[b];
    if (v0 < 10) {
      while (u8[i] !== 10) i++;
      i++;
      outPos = writeInvalid(out, outPos, 88, 88);
      continue;
    }

    b = u8[i++];
    while (b === 32) b = u8[i++];
    if (b === 10) {
      outPos = writeInvalid(out, outPos, 88, 88);
      continue;
    }
    const v1 = tbl[b];
    if (v1 < 10) {
      while (u8[i] !== 10) i++;
      i++;
      outPos = writeInvalid(out, outPos, 88, 88);
      continue;
    }
    const u0 = v0 + 55;
    const u1 = v1 + 55;

    // 读取第 3、4 个非空字符，必须均为 ASCII 数字
    b = u8[i++];
    while (b === 32) b = u8[i++];
    if (b === 10) {
      outPos = writeInvalid(out, outPos, u0, u1);
      continue;
    }
    const d2 = b - 48;
    if ((d2 >>> 0) > 9) {
      while (u8[i] !== 10) i++;
      i++;
      outPos = writeInvalid(out, outPos, u0, u1);
      continue;
    }

    b = u8[i++];
    while (b === 32) b = u8[i++];
    if (b === 10) {
      outPos = writeInvalid(out, outPos, u0, u1);
      continue;
    }
    const d3 = b - 48;
    if ((d3 >>> 0) > 9) {
      while (u8[i] !== 10) i++;
      i++;
      outPos = writeInvalid(out, outPos, u0, u1);
      continue;
    }

    // 扫描 BBAN，跳过空格并累计模 97 余数与去空格字符数
    let acc = 0;
    let count = 4;
    let ok = true;
    while (true) {
      b = u8[i++];
      if (b === 32) continue;
      if (b === 10) break;
      if (b < 128) {
        const ns = fsm[(acc << 7) + b];
        if (ns >= 0) {
          acc = ns;
          if (++count > 34) {
            ok = false;
            while (u8[i] !== 10) i++;
            i++;
            break;
          }
          continue;
        }
      }
      ok = false;
      while (u8[i] !== 10) i++;
      i++;
      break;
    }

    if (ok && count >= 15 && acc === tgt[mod[v0 * 9 + v1 * 3 + d2 * 10 + d3]]) {
      out[outPos] = u0;
      out[outPos + 1] = u1;
      out[outPos + 2] = 32;
      out[outPos + 3] = 86;
      out[outPos + 4] = 65;
      out[outPos + 5] = 76;
      out[outPos + 6] = 73;
      out[outPos + 7] = 68;
      out[outPos + 8] = 10;
      outPos += 9;
    } else {
      outPos = writeInvalid(out, outPos, u0, u1);
    }
  }

  return out.subarray(0, outPos);
}

// 读取 /input 下唯一测试文件并写入 /output/<id>.out
const inFile = readdirSync('/input').find((name) => name.endsWith('.in'));
if (!inFile) {
  throw new Error('no .in file found in /input');
}
const inPath = `/input/${inFile}`;
const outPath = `/output/${inFile.slice(0, -3)}.out`;

const inFd = openSync(inPath, 'r');
const size = fstatSync(inFd).size;
let outBytes;
if (size === 0) {
  closeSync(inFd);
  outBytes = new Uint8Array(0);
} else {
  // 额外预留 1 字节哨兵 LF，使热循环无需判断文件末尾边界
  const raw = Buffer.allocUnsafe(size + 1);
  let off = 0;
  while (off < size) {
    const read = readSync(inFd, raw, off, size - off, null);
    if (read === 0) break;
    off += read;
  }
  closeSync(inFd);
  let total = off;
  if (raw[off - 1] !== 10) {
    raw[off] = 10;
    total = off + 1;
  }
  const u8 = new Uint8Array(raw.buffer, raw.byteOffset, total);
  outBytes = validateBuffer(u8, total);
}

const outFd = openSync(outPath, 'w');
let written = 0;
while (written < outBytes.length) {
  written += writeSync(outFd, outBytes, written, outBytes.length - written);
}
closeSync(outFd);
