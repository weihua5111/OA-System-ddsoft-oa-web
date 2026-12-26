/**
 * persistBridge 纯函数单测（不打 HTTP）
 * 20260923-chenweihua
 */
import { describe, expect, it } from 'vitest';
import type { StudioPage } from '../../types';
import type { StudioEventRecord } from '../../repository/remote/studioEventHttp';
import {
  applyEventRecordsToPage,
  collectPageEvents,
  isSnowflakeId,
  recordToEvent,
  recordToVariable,
  remapEventIds
} from './persistBridge';

describe('isSnowflakeId', () => {
  it('接受 15–20 位纯数字', () => {
    expect(isSnowflakeId('1234567890123456789')).toBe(true);
    expect(isSnowflakeId('ev_abc1')).toBe(false);
    expect(isSnowflakeId('')).toBe(false);
  });
});

describe('recordToEvent / recordToVariable', () => {
  it('解析 actions JSON 与 triggerParam 数字', () => {
    const ev = recordToEvent({
      id: '1',
      projectId: 'p',
      pageId: 'pg',
      nodeId: '',
      scope: 'page',
      trigger: 'pageLoad',
      triggerParam: '200',
      actions: '[{"type":"navigate"}]',
      sortNo: 0,
      enabled: '1',
      revision: 0
    });
    expect(ev.triggerParam).toBe(200);
    expect(ev.actions[0]?.type).toBe('navigate');
    expect(ev.enabled).toBe(true);
  });

  it('变量 boolean / number', () => {
    expect(
      recordToVariable({
        id: '1',
        projectId: 'p',
        pageId: null,
        scope: 'global',
        name: 'on',
        value: 'true',
        valueType: 'boolean',
        sortNo: 0,
        revision: 0
      }).defaultValue
    ).toBe(true);
    expect(
      recordToVariable({
        id: '2',
        projectId: 'p',
        pageId: 'pg',
        scope: 'page',
        name: 'n',
        value: '3.5',
        valueType: 'number',
        sortNo: 0,
        revision: 0
      }).defaultValue
    ).toBe(3.5);
  });
});

describe('collect / apply / remap', () => {
  function page(): StudioPage {
    return {
      id: 'pg1',
      name: 'P',
      canvasId: 'c1',
      background: null,
      components: [
        {
          id: 'n1',
          type: 'frame',
          name: 'F',
          geometry: { x: 0, y: 0, width: 10, height: 10 },
          events: [{ id: 'ev_old', trigger: 'click', actions: [] }]
        } as unknown as StudioPage['components'][number]
      ],
      comments: [],
      view: { x: 0, y: 0, zoom: 1 },
      events: [{ id: 'ev_page', trigger: 'pageLoad', actions: [] }]
    };
  }

  it('collectPageEvents 分页面与节点', () => {
    const { pageEvents, nodeEvents } = collectPageEvents(page());
    expect(pageEvents).toHaveLength(1);
    expect(nodeEvents).toEqual([{ nodeId: 'n1', events: expect.any(Array) }]);
  });

  it('applyEventRecordsToPage 覆盖内嵌', () => {
    const p = page();
    const rows: StudioEventRecord[] = [
      {
        id: '100',
        projectId: 'p',
        pageId: 'pg1',
        nodeId: '',
        scope: 'page',
        trigger: 'pageShow',
        triggerParam: null,
        actions: '[]',
        sortNo: 0,
        enabled: '1',
        revision: 1
      },
      {
        id: '101',
        projectId: 'p',
        pageId: 'pg1',
        nodeId: 'n1',
        scope: 'component',
        trigger: 'hoverEnter',
        triggerParam: null,
        actions: '[]',
        sortNo: 0,
        enabled: '1',
        revision: 0
      }
    ];
    applyEventRecordsToPage(p, rows);
    expect(p.events?.[0]?.trigger).toBe('pageShow');
    expect(p.components[0]?.events?.[0]?.trigger).toBe('hoverEnter');
  });

  it('remapEventIds 替换临时 id', () => {
    const p = page();
    remapEventIds(
      p,
      new Map([
        ['ev_old', '999'],
        ['ev_page', '888']
      ])
    );
    expect(p.events?.[0]?.id).toBe('888');
    expect(p.components[0]?.events?.[0]?.id).toBe('999');
  });
});
