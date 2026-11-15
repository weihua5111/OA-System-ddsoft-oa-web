/**
 * 20261115-chenweihua：P0-04 流式 SHA-256 正确性回归。
 * 用 NIST 标准向量 + 与 node:crypto 逐块对拍，验证增量 update/digest 在任意分块边界下都正确。
 * 哈希一旦算错，秒传/去重会内容错配，故必须实测而非自评。
 */
/* eslint-disable no-bitwise, no-plusplus -- 测试数据生成用伪随机字节（位运算/自增），非业务逻辑 */
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { Sha256 } from '@/utils/sha256';

function hex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

function nodeSha256(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

describe('Sha256 —— NIST 标准向量', () => {
  it('空输入', () => {
    const h = new Sha256();
    expect(h.digest()).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  });

  it('abc', () => {
    const h = new Sha256();
    h.update(new TextEncoder().encode('abc'));
    expect(h.digest()).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('448-bit 双块向量', () => {
    const h = new Sha256();
    h.update(new TextEncoder().encode('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq'));
    expect(h.digest()).toBe('248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1');
  });

  it('896-bit 多块向量', () => {
    const h = new Sha256();
    h.update(
      new TextEncoder().encode(
        'abcdefghbcdefghicdefghijdefghijkefghijklfghijklmghijklmnhijklmnoijklmnopjklmnopqklmnopqrlmnopqrsmnopqrstnopqrstu'
      )
    );
    expect(h.digest()).toBe('cf5b16a778af8380036ce59e7b0492370b249b11e8f07a51afac45037afee9d1');
  });
});

describe('Sha256 —— 与 node:crypto 对拍（任意分块边界）', () => {
  const sizes = [1, 55, 56, 63, 64, 65, 127, 128, 1000, 4096, 100000];
  const chunkSplits = [1, 7, 64, 1024];

  for (const size of sizes) {
    for (const split of chunkSplits) {
      it(`size=${size} chunk=${split}`, () => {
        // 用可辨识的伪随机字节（非全 0），避免与兜底值撞车
        const bytes = new Uint8Array(size);
        for (let i = 0; i < size; i++) bytes[i] = (i * 31 + 17) & 0xff;

        const h = new Sha256();
        for (let off = 0; off < size; off += split) {
          h.update(bytes.subarray(off, Math.min(off + split, size)));
        }
        expect(h.digest()).toBe(nodeSha256(bytes));
      });
    }
  }

  it('一次性 update 与分块 update 结果一致', () => {
    const bytes = new Uint8Array(5000);
    for (let i = 0; i < bytes.length; i++) bytes[i] = (i * 13 + 5) & 0xff;
    const oneShot = new Sha256();
    oneShot.update(bytes);
    const chunked = new Sha256();
    for (let off = 0; off < bytes.length; off += 333) {
      chunked.update(bytes.subarray(off, Math.min(off + 333, bytes.length)));
    }
    // digest() 会终结内部状态，只能调用一次，故各取一次摘要再比较
    const oneShotDigest = oneShot.digest();
    const chunkedDigest = chunked.digest();
    expect(chunkedDigest).toBe(oneShotDigest);
    expect(oneShotDigest).toBe(nodeSha256(bytes));
  });

  it('hex 辅助函数与摘要长度自洽', () => {
    const h = new Sha256();
    h.update(new TextEncoder().encode('filemanager'));
    const digest = h.digest();
    expect(digest).toHaveLength(64);
    expect(digest).toBe(nodeSha256(new TextEncoder().encode('filemanager')));
    expect(hex(new Uint8Array([0, 15, 255]))).toBe('000fff');
  });
});
