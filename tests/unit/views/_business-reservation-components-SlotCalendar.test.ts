/**
 * SlotCalendar.vue —— 时段选择器。
 * 覆盖：quota 形态、上午/下午分组与空组过滤、可约/约满按钮、session 用资源名、
 * 选中态 secondary/type 切换、点击 emit。
 */
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SlotCalendar from '@/views/_business/reservation/components/SlotCalendar.vue';
import { mountRsv } from './reservation-harness';

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());

beforeEach(() => {
  setActivePinia(createPinia());
});

function slot(opts: { id: string; slotTime: string; remain: number; endTime?: string; resourceName?: string }) {
  const { id, slotTime, remain, endTime = slotTime, resourceName } = opts;
  return { id, slotTime, endTime, remain, capacity: 10, bookedCount: 10 - remain, resourceName };
}

const MORNING = slot({ id: 's1', slotTime: '2026-10-09 09:00:00', remain: 3, endTime: '2026-10-09 09:30:00' });
const AFTERNOON = slot({ id: 's2', slotTime: '2026-10-09 14:00:00', remain: 0, endTime: '2026-10-09 14:30:00' });

describe('SlotCalendar', () => {
  it('quota 形态：只显示余量合计，不渲染具体时段', () => {
    const wrapper = mountRsv(SlotCalendar, {
      props: { slots: [MORNING, AFTERNOON], slotMode: 'quota' }
    });
    expect(wrapper.find('.rsv-slotcal__quota-num').text()).toBe('3');
    expect(wrapper.findAll('.rsv-slotcal__cell')).toHaveLength(0);
  });

  it('interval 形态：按上午/下午分组，空组不渲染', () => {
    const wrapper = mountRsv(SlotCalendar, {
      props: { slots: [MORNING], slotMode: 'interval' }
    });
    const groups = wrapper.findAll('.rsv-slotcal__group');
    expect(groups).toHaveLength(1); // 只有上午有数据
    // 20261228-chenweihua：分组文案已中文化为「上午/下午」
    expect(groups[0].find('.rsv-slotcal__grouplabel').text()).toBe('上午');
  });

  it('下午时段归到 PM 组', () => {
    const wrapper = mountRsv(SlotCalendar, {
      props: { slots: [AFTERNOON], slotMode: 'interval' }
    });
    const groups = wrapper.findAll('.rsv-slotcal__group');
    expect(groups).toHaveLength(1);
    expect(groups[0].find('.rsv-slotcal__grouplabel').text()).toBe('下午');
  });

  it('时间显示为 HH:mm-HH:mm；余量为 0 时显示 0 且按钮禁用', () => {
    const wrapper = mountRsv(SlotCalendar, {
      props: { slots: [MORNING, AFTERNOON], slotMode: 'interval' }
    });
    const cells = wrapper.findAll('.rsv-slotcal__cell');
    expect(cells[0].find('.rsv-slotcal__time').text()).toBe('09:00-09:30');
    expect(cells[0].find('.rsv-slotcal__remain').text()).toBe('3');
    expect(cells[1].find('.rsv-slotcal__remain').text()).toBe('0');
    expect(cells[1].attributes('disabled')).toBeDefined();
  });

  it('session 形态优先用资源名，缺资源名时回落到时间段', () => {
    const named = slot({
      id: 's3',
      slotTime: '2026-10-09 10:00:00',
      remain: 2,
      endTime: '2026-10-09 11:00:00',
      resourceName: '3 号诊室'
    });
    const wrapper = mountRsv(SlotCalendar, {
      props: { slots: [named, MORNING], slotMode: 'session' }
    });
    const times = wrapper.findAll('.rsv-slotcal__time').map(n => n.text());
    expect(times).toEqual(['3 号诊室', '09:00-09:30']);
  });

  it('点击可约时段 emit update:modelValue；约满时段不 emit', async () => {
    const wrapper = mountRsv(SlotCalendar, {
      props: { slots: [MORNING, AFTERNOON], slotMode: 'interval' }
    });
    const cells = wrapper.findAllComponents({ name: 'NButton' });
    // 约满的按钮带 disabled，DOM 上派发 click 不会冒到监听器，故直接走组件 emit
    cells[0].vm.$emit('click');
    cells[1].vm.$emit('click');
    await wrapper.vm.$nextTick();
    const emitted = wrapper.emitted('update:modelValue');
    expect(emitted).toHaveLength(1);
    expect(emitted?.[0]).toEqual(['s1']);
  });

  it('选中态：命中 modelValue 的格子变 primary 且非 secondary', () => {
    const wrapper = mountRsv(SlotCalendar, {
      props: { slots: [MORNING, AFTERNOON], slotMode: 'interval', modelValue: 's1' }
    });
    const cells = wrapper.findAllComponents({ name: 'NButton' });
    expect(cells[0].props('type')).toBe('primary');
    expect(cells[0].props('secondary')).toBe(false);
    expect(cells[1].props('type')).toBe('default');
    expect(cells[1].props('secondary')).toBe(true);
  });

  it('modelValue 缺省为 null（不报错）', () => {
    const wrapper = mountRsv(SlotCalendar, { props: { slots: [MORNING], slotMode: 'interval' } });
    expect(wrapper.findAllComponents({ name: 'NButton' })[0].props('secondary')).toBe(true);
  });
});
