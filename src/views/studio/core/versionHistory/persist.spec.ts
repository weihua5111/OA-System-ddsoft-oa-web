/**
 * 版本历史持久化单测。
 * 20260919-chenweihua
 */

import { beforeEach, describe, expect, it } from 'vitest';
import type { StudioPage } from '../../types';
import {
  AUTO_VERSION_GAP_MS,
  LS_VERSIONS,
  VERSION_MAX,
  capturePageSlices,
  decodeVersionData,
  deleteVersion,
  encodeVersionData,
  findVersion,
  listVersions,
  pushVersion,
  renameVersion,
  shouldAutoVersion
} from './persist';

function page(id: string, left = 0): StudioPage {
  return {
    id,
    canvasId: 'cv',
    name: id,
    sortOrder: 0,
    components: [
      {
        id: 'n1',
        type: 'rect',
        left,
        top: 0,
        width: 10,
        height: 10,
        rotate: 0,
        name: 'n',
        zIndex: 0,
        locked: false,
        hidden: false,
        groupId: null,
        parentId: null,
        style: {},
        radius: 0,
        opacity: 1,
        props: {}
      }
    ],
    comments: [],
    view: { x: 0, y: 0, zoom: 1 },
    background: null,
    guides: []
  };
}

describe('versionHistory/persist', () => {
  beforeEach(() => {
    localStorage.removeItem(LS_VERSIONS);
  });

  it('相同内容不重复记版本', () => {
    const p = [page('p1')];
    expect(pushVersion('prj', p, '手动')).toBeTruthy();
    expect(pushVersion('prj', p, '手动')).toBeNull();
    expect(listVersions('prj')).toHaveLength(1);
  });

  it('内容变化后可记，列表新在前', () => {
    pushVersion('prj', [page('p1', 0)], 'a');
    pushVersion('prj', [page('p1', 5)], 'b');
    const list = listVersions('prj');
    expect(list.map(item => item.label)).toEqual(['b', 'a']);
    const found = findVersion('prj', list[0].id);
    expect(decodeVersionData(found!.data)?.[0].components[0].left).toBe(5);
  });

  it('超过上限裁掉最旧', () => {
    for (let i = 0; i < VERSION_MAX + 3; i += 1) {
      pushVersion('prj', [page('p1', i)], `v${i}`);
    }
    expect(listVersions('prj')).toHaveLength(VERSION_MAX);
  });

  it('自动间隔未到则 false', () => {
    pushVersion('prj', [page('p1')], '自动保存');
    expect(shouldAutoVersion('prj')).toBe(false);
    expect(shouldAutoVersion('prj', Date.now() + AUTO_VERSION_GAP_MS + 1)).toBe(true);
  });

  it('capture 与编码往返', () => {
    const slices = capturePageSlices([page('p1', 3)]);
    const again = decodeVersionData(encodeVersionData(slices));
    expect(again?.[0].components[0].left).toBe(3);
  });

  it('命名标签原样落库', () => {
    const entry = pushVersion('prj', [page('p1', 1)], '上线前备份');
    expect(entry?.label).toBe('上线前备份');
    expect(listVersions('prj')[0].label).toBe('上线前备份');
  });

  it('renameVersion 改名；空串失败；删除后列表空', () => {
    const entry = pushVersion('prj', [page('p1', 1)], '旧名');
    expect(entry).toBeTruthy();
    expect(renameVersion('prj', entry!.id, '  新名  ')?.label).toBe('新名');
    expect(renameVersion('prj', entry!.id, '   ')).toBeNull();
    expect(listVersions('prj')[0].label).toBe('新名');
    expect(deleteVersion('prj', entry!.id)).toBe(true);
    expect(listVersions('prj')).toHaveLength(0);
    expect(deleteVersion('prj', entry!.id)).toBe(false);
  });
});
