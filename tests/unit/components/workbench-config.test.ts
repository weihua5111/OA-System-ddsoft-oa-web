/**
 * 工作台卡片开关合并（20261013）
 *
 * 「日历事项」与「待办数据」两张卡已在工作台页合并成一张，对外的开关也合并为 `todoCalendarCard`。
 * 老配置里只有 `todoCard` / `calendarCard`，需要能正确并入，且不丢用户「两个都关掉」的意图。
 */
import { describe, expect, it, vi } from 'vitest';

const load = vi.fn();

vi.mock('@/service/api/system/user-config', () => ({
  ConfigType: { WORKBENCH: 'workbench' },
  fetchUserConfig: (...args: unknown[]) => load(...args),
  saveUserConfig: vi.fn().mockResolvedValue(undefined)
}));

vi.mock('@/views/wecom/data', async () => {
  const actual = await vi.importActual<typeof import('@/views/wecom/data')>('@/views/wecom/data');
  return actual;
});

async function parse(raw: Record<string, unknown>) {
  vi.resetModules();
  load.mockResolvedValue(JSON.stringify(raw));
  const mod = await import('@/views/wecom/components/workbench-config');
  return mod.initWorkbenchConfig();
}

describe('工作台卡片开关 · 日历待办合并', () => {
  it('默认配置里只有 todoCalendarCard 一个开关，没有 todoCard/calendarCard', async () => {
    const config = await parse({});
    expect(config.todoCalendarCard).toBe(true);
    expect('todoCard' in config).toBe(false);
    expect('calendarCard' in config).toBe(false);
  });

  it('老配置：两个旧开关都为 true → 合并卡为开', async () => {
    const config = await parse({ todoCard: true, calendarCard: true });
    expect(config.todoCalendarCard).toBe(true);
  });

  it('老配置：只有一个旧开关为开 → 合并卡也为开（任一为开即显示）', async () => {
    expect((await parse({ todoCard: true, calendarCard: false })).todoCalendarCard).toBe(true);
    expect((await parse({ todoCard: false, calendarCard: true })).todoCalendarCard).toBe(true);
  });

  it('老配置：两个旧开关都显式关掉 → 合并卡为关（不丢用户意图）', async () => {
    const config = await parse({ todoCard: false, calendarCard: false });
    expect(config.todoCalendarCard).toBe(false);
  });

  it('新字段优先于旧字段：新配置显式关掉时，即使旧字段为 true 也以新字段为准', async () => {
    const config = await parse({ todoCalendarCard: false, todoCard: true, calendarCard: true });
    expect(config.todoCalendarCard).toBe(false);
  });

  it('卡片键集合里日历待办只有一个 key', async () => {
    vi.resetModules();
    load.mockResolvedValue(null);
    const mod = await import('@/views/wecom/components/workbench-config');
    await mod.initWorkbenchConfig();
    expect(mod.ALL_CARD_KEYS).toContain('todoCalendarCard');
    expect(mod.ALL_CARD_KEYS).not.toContain('todoCard');
    expect(mod.ALL_CARD_KEYS).not.toContain('calendarCard');
  });
});
