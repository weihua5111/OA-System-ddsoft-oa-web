/**
 * 20261106-chenweihua-日历统一条目模型 单测
 *
 * 覆盖几条容易回归的口径：
 *  1. 个人日程没有结束时间时按默认 30 分钟画（否则时间轴上高度为 0，等于不可见）；
 *  2. 全天日程的有效终点是最后一天的次日零点（多天全天不能压成一天）；
 *  3. 分类 / 人员过滤对「流程」和「个人日程」的判定必须按来源分开，不能混用；
 *  4. 重复日程每次发生必须有独立 key，结束于零点的事件不能多切出一天，重叠片段分列只在块内比较。
 */
import { describe, expect, it } from 'vitest';
import type { PersonalCalendarEvent } from '@/service/api/oa/calendar';
import type { CalendarItemSegment } from '../calendarItems';
import type { FlowCalendarEvent } from '../flowEvents';
import {
  buildCalendarItems,
  buildItemSegments,
  groupItemsByDay,
  itemMatchesCategory,
  itemMatchesKeyword,
  itemMatchesPersons,
  layoutSegments,
  toPersonalItem
} from '../calendarItems';

function personal(overrides: Partial<PersonalCalendarEvent> = {}): PersonalCalendarEvent {
  return {
    id: '1001',
    title: '周会',
    startTime: '2026-11-06 09:00:00',
    endTime: '2026-11-06 10:00:00',
    allDay: false,
    eventType: 'meeting',
    ...overrides
  };
}

function flow(overrides: Partial<FlowCalendarEvent> = {}): FlowCalendarEvent {
  const start = new Date(2026, 10, 6, 14, 0, 0);
  const end = new Date(2026, 10, 6, 16, 0, 0);
  return {
    instId: 'i-1',
    title: '请假流程',
    sn: 'SN001',
    starterName: '张三',
    curhandler: '李四',
    stepName: '部门审批',
    start,
    end,
    effectiveEnd: end,
    state: 'running',
    taskId: 't-1',
    formId: 'f-1',
    procKey: 'leave',
    ...overrides
  };
}

describe('toPersonalItem', () => {
  it('保留后端给的起止时间', () => {
    const item = toPersonalItem(personal());
    expect(item).not.toBeNull();
    expect(item?.start.getHours()).toBe(9);
    expect(item?.end?.getHours()).toBe(10);
  });

  it('没有结束时间时按默认 30 分钟延长', () => {
    const item = toPersonalItem(personal({ endTime: null }));
    const minutes = (item!.effectiveEnd.getTime() - item!.start.getTime()) / 60000;
    expect(minutes).toBe(30);
  });

  it('全天日程的有效终点是次日零点', () => {
    const item = toPersonalItem(personal({ allDay: true, startTime: '2026-11-06 00:00:00', endTime: null }));
    expect(item!.effectiveEnd).toEqual(new Date(2026, 10, 7, 0, 0, 0));
  });

  it('多天全天日程的有效终点是最后一天的次日零点', () => {
    const item = toPersonalItem(
      personal({ allDay: true, startTime: '2026-11-06 00:00:00', endTime: '2026-11-08 23:59:59' })
    );
    expect(item!.effectiveEnd).toEqual(new Date(2026, 10, 9, 0, 0, 0));
  });

  it('重复日程的 key 带上本次发生时间，同一天多条发生不会撞 key', () => {
    const first = toPersonalItem(personal({ id: '7', startTime: '2026-11-02 09:00:00', recurring: true }));
    const second = toPersonalItem(personal({ id: '7', startTime: '2026-11-09 09:00:00', recurring: true }));
    expect(first!.key).not.toBe(second!.key);
  });

  it('开始时间非法时返回 null（不臆造数据）', () => {
    expect(toPersonalItem(personal({ startTime: '' }))).toBeNull();
  });
});

describe('buildCalendarItems', () => {
  it('合并两个数据源并按开始时间排序', () => {
    const items = buildCalendarItems([flow()], [personal()]);
    expect(items).toHaveLength(2);
    expect(items[0].source).toBe('personal');
    expect(items[1].source).toBe('flow');
  });
});

describe('buildItemSegments', () => {
  it('跨天条目在每一天各留一段，且首尾标记正确', () => {
    const items = buildCalendarItems(
      [],
      [personal({ startTime: '2026-11-06 22:00:00', endTime: '2026-11-07 02:00:00' })]
    );
    const segments = buildItemSegments(items);

    const first = segments.get('2026-11-06')?.[0];
    const second = segments.get('2026-11-07')?.[0];
    expect(first?.startMinute).toBe(22 * 60);
    expect(first?.endMinute).toBe(24 * 60);
    expect(first?.isFirstDay).toBe(true);
    expect(first?.isLastDay).toBe(false);
    expect(second?.startMinute).toBe(0);
    expect(second?.endMinute).toBe(2 * 60);
    expect(second?.isFirstDay).toBe(false);
    expect(second?.isLastDay).toBe(true);
  });

  it('同一天内全天条目排在普通条目之前', () => {
    const items = buildCalendarItems(
      [],
      [
        personal({ id: 'a', title: '上午会', startTime: '2026-11-06 09:00:00', endTime: '2026-11-06 10:00:00' }),
        personal({ id: 'b', title: '团建', startTime: '2026-11-06 00:00:00', allDay: true, endTime: null })
      ]
    );
    const day = buildItemSegments(items).get('2026-11-06') ?? [];
    expect(day.map(segment => segment.item.title)).toEqual(['团建', '上午会']);
  });

  it('结束时间为次日 00:00:00 时不切出多余的次日片段', () => {
    const items = buildCalendarItems(
      [],
      [personal({ startTime: '2026-11-06 22:00:00', endTime: '2026-11-07 00:00:00' })]
    );
    const segments = buildItemSegments(items);

    expect(segments.get('2026-11-06')?.[0]?.endMinute).toBe(24 * 60);
    expect(segments.has('2026-11-07')).toBe(false);
  });
});

describe('layoutSegments', () => {
  function segmentsOf(times: [string, string][]): CalendarItemSegment[] {
    const items = buildCalendarItems(
      [],
      times.map(([startTime, endTime], index) =>
        personal({ id: `s${index}`, startTime: `2026-11-06 ${startTime}:00`, endTime: `2026-11-06 ${endTime}:00` })
      )
    );
    return buildItemSegments(items).get('2026-11-06') ?? [];
  }

  it('重叠片段并排分列，互不重叠的块列宽回落为 1', () => {
    const laid = layoutSegments(
      segmentsOf([
        ['09:00', '12:00'],
        ['10:00', '11:00'],
        ['14:00', '15:00'],
        ['15:00', '16:00']
      ])
    );

    expect(laid.map(segment => segment.col)).toEqual([0, 1, 0, 0]);
    expect(laid.map(segment => segment.cols)).toEqual([2, 2, 1, 1]);
  });

  /*
   * 几十条同时进行中的流程会算出几十栏，每栏宽 4%、标题全被裁掉（周/日视图的实际故障）。
   * 超限后最右侧一栏让给「更多」，其余折叠，剩余栏宽才够显示标题。
   */
  it('重叠列数超过 maxCols 时最右侧一栏折叠，可见条目仍保留可读列宽', () => {
    const laid = layoutSegments(
      segmentsOf([
        ['09:00', '12:00'],
        ['09:10', '12:00'],
        ['09:20', '12:00'],
        ['09:30', '12:00'],
        ['09:40', '12:00'],
        ['09:50', '12:00']
      ]),
      4
    );

    expect(laid.map(segment => segment.cols)).toEqual([4, 4, 4, 4, 4, 4]);
    expect(laid.filter(segment => !segment.overflow).map(segment => segment.col)).toEqual([0, 1, 2]);
    expect(laid.filter(segment => segment.overflow)).toHaveLength(3);
    // 同一天里的这 6 条属于同一个重叠块，「更多」入口据此归组
    expect(new Set(laid.map(segment => segment.cluster)).size).toBe(1);
  });

  it('未超过 maxCols 时不折叠', () => {
    const laid = layoutSegments(
      segmentsOf([
        ['09:00', '12:00'],
        ['10:00', '11:00']
      ]),
      4
    );

    expect(laid.every(segment => !segment.overflow)).toBe(true);
    expect(laid.map(segment => segment.cols)).toEqual([2, 2]);
  });
});

describe('groupItemsByDay', () => {
  it('按开始日期分组并升序排列', () => {
    const items = buildCalendarItems(
      [],
      [
        personal({ id: 'b', startTime: '2026-11-08 09:00:00', endTime: '2026-11-08 10:00:00' }),
        personal({ id: 'a', startTime: '2026-11-06 09:00:00', endTime: '2026-11-06 10:00:00' })
      ]
    );
    expect(groupItemsByDay(items).map(group => group.iso)).toEqual(['2026-11-06', '2026-11-08']);
  });
});

describe('itemMatchesKeyword', () => {
  const item = buildCalendarItems([], [personal({ title: '产品评审', location: 'B301' })])[0];

  it('空关键词不过滤', () => {
    expect(itemMatchesKeyword(item, '   ')).toBe(true);
  });

  it('命中标题与地点，且忽略大小写', () => {
    expect(itemMatchesKeyword(item, '评审')).toBe(true);
    expect(itemMatchesKeyword(item, 'b301')).toBe(true);
  });

  it('未命中时返回 false', () => {
    expect(itemMatchesKeyword(item, '预算')).toBe(false);
  });
});

describe('itemMatchesCategory', () => {
  const flowItem = buildCalendarItems([flow()], [])[0];
  const meetingItem = buildCalendarItems([], [personal({ eventType: 'meeting' })])[0];
  const personalItem = buildCalendarItems([], [personal({ eventType: 'personal' })])[0];

  it('all 或空数组表示不过滤', () => {
    expect(itemMatchesCategory(flowItem, ['all'])).toBe(true);
    expect(itemMatchesCategory(flowItem, [])).toBe(true);
  });

  it('流程只按来源匹配，不被个人日程类型误命中', () => {
    expect(itemMatchesCategory(flowItem, ['flow'])).toBe(true);
    expect(itemMatchesCategory(flowItem, ['meeting'])).toBe(false);
  });

  it('个人日程按 eventType 匹配', () => {
    expect(itemMatchesCategory(meetingItem, ['meeting'])).toBe(true);
    expect(itemMatchesCategory(meetingItem, ['personal'])).toBe(false);
    expect(itemMatchesCategory(personalItem, ['personal'])).toBe(true);
  });
});

describe('itemMatchesPersons', () => {
  const flowItem = buildCalendarItems([flow()], [])[0];
  const personalItem = buildCalendarItems([], [personal()])[0];

  it('按姓名匹配流程的发起人 / 处理人', () => {
    expect(itemMatchesPersons(flowItem, [{ name: '张三' }])).toBe(true);
    expect(itemMatchesPersons(flowItem, [{ name: '李四' }])).toBe(true);
    expect(itemMatchesPersons(flowItem, [{ name: '王五' }])).toBe(false);
  });

  it('个人日程不受人员筛选影响（它只属于当前登录用户）', () => {
    expect(itemMatchesPersons(personalItem, [{ name: '王五' }])).toBe(true);
  });

  it('空人员列表不过滤', () => {
    expect(itemMatchesPersons(flowItem, [])).toBe(true);
  });
});
