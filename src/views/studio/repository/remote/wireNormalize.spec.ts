/**
 * 契约测试：后端 write-numbers-as-strings 线缆 → 业务 number（P2-T38-02 / D20.14）。
 * 用「字符串数字」fixture 守门；revision 算术不得变成字符串拼接。
 * 20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import {
  normalizeCanvas,
  normalizeFolder,
  normalizeList,
  normalizePage,
  normalizeProject,
  toNumber
} from './wireNormalize';

describe('toNumber 契约', () => {
  it('字符串数字还原为 number', () => {
    expect(toNumber('12')).toBe(12);
    expect(toNumber('12') + 1).toBe(13); // 防 revision 12+1=121
  });

  it('有限 number 原样；非法回 fallback', () => {
    expect(toNumber(3.5)).toBe(3.5);
    expect(toNumber(Number.NaN, 7)).toBe(7);
    expect(toNumber('x', 9)).toBe(9);
    expect(toNumber(null, 0)).toBe(0);
  });
});

describe('normalizeProject 契约', () => {
  it('线缆字符串宽高/revision → number；Flag 保 0/1', () => {
    const row = normalizeProject({
      id: '9001',
      projectName: 'demo',
      projectType: 'design',
      description: null,
      canvasWidth: '1440',
      canvasHeight: '900',
      coverUrl: null,
      starred: '1',
      status: '0',
      revision: '12',
      // 列表接口带回来的页数同样是字符串（write-numbers-as-strings）
      pageCount: '3',
      createBy: 'u',
      createTime: '2026-09-23',
      updateBy: 'u',
      updateTime: '2026-09-23'
    });
    expect(row.canvasWidth).toBe(1440);
    expect(row.canvasHeight).toBe(900);
    expect(row.revision).toBe(12);
    expect(row.revision + 1).toBe(13);
    expect(row.starred).toBe('1');
    expect(row.status).toBe('0');
  });
});

describe('normalizePage 契约', () => {
  it('sortOrder/width/height/revision 字符串还原；canvasId 转字符串', () => {
    const row = normalizePage({
      id: 'p1',
      projectId: '9001',
      canvasId: 9002,
      pageName: '页',
      sortOrder: '3',
      width: '1440',
      height: '900',
      background: null,
      content: '{}',
      revision: '5',
      createBy: 'u',
      createTime: 't',
      updateBy: 'u',
      updateTime: 't'
    });
    expect(row.canvasId).toBe('9002');
    expect(row.sortOrder).toBe(3);
    expect(row.width).toBe(1440);
    expect(row.height).toBe(900);
    expect(row.revision + 1).toBe(6);
  });

  it('空 canvasId 归一为 null', () => {
    expect(normalizePage({ canvasId: '', sortOrder: 0, width: 1, height: 1, revision: 0 }).canvasId).toBeNull();
  });
});

describe('normalizeCanvas / Folder 契约', () => {
  it('画布 id/projectId 强制字符串；数字字段还原', () => {
    const row = normalizeCanvas({
      id: 11,
      projectId: 22,
      canvasName: 'c',
      sortOrder: '1',
      folderId: 33,
      width: '800',
      height: '600',
      background: null,
      deletedAt: null,
      revision: '2',
      createBy: 'u',
      createTime: 't',
      updateBy: 'u',
      updateTime: 't'
    });
    expect(row.id).toBe('11');
    expect(row.projectId).toBe('22');
    expect(row.folderId).toBe('33');
    expect(row.width).toBe(800);
    expect(row.revision).toBe(2);
  });

  it('文件夹名以服务端为准：缺失即空串，前端不补默认名', () => {
    const row = normalizeFolder({
      id: 1,
      projectId: 2,
      sortOrder: '0'
    });
    // 后端 insert 已写 DEFAULT_NAME，前端再补一份会成为第二个真相源
    expect(row.folderName).toBe('');
    expect(row.sortOrder).toBe(0);
  });
});

describe('normalizeList', () => {
  it('非数组 → []', () => {
    expect(normalizeList(null, normalizeProject)).toEqual([]);
  });

  it('过滤空洞元素，不产出 id 为 undefined 的幽灵记录', () => {
    const rows = normalizeList([{ id: '1' }, null, undefined, { id: '2' }], normalizeProject);
    expect(rows.map(row => row.id)).toEqual(['1', '2']);
  });
});
