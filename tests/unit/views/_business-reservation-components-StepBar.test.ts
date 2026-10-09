/**
 * StepBar.vue —— 流程步骤条。
 * 覆盖：current 定位、无 current 时落在末尾、三种 status 映射、有/无时间。
 */
import { describe, expect, it, vi } from 'vitest';
import StepBar from '@/views/_business/reservation/components/StepBar.vue';
import { mountRsv } from './reservation-harness';

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());

type Step = { key: string; label: string; status: 'done' | 'current' | 'pending'; time?: string };

function mountSteps(steps: Step[]) {
  return mountRsv(StepBar, { props: { steps } });
}

describe('StepBar', () => {
  it('有 current 时 activeIndex = 其下标 + 1', () => {
    const wrapper = mountSteps([
      { key: 'a', label: '提交', status: 'done' },
      { key: 'b', label: '受理', status: 'current' },
      { key: 'c', label: '完成', status: 'pending' }
    ]);
    expect(wrapper.findComponent({ name: 'NSteps' }).props('current')).toBe(2);
  });

  it('没有 current 时 activeIndex = 步骤总数（全部走完）', () => {
    const wrapper = mountSteps([
      { key: 'a', label: '提交', status: 'done' },
      { key: 'b', label: '受理', status: 'done' }
    ]);
    expect(wrapper.findComponent({ name: 'NSteps' }).props('current')).toBe(2);
  });

  it('三种状态分别映射 finish / process / wait', () => {
    const wrapper = mountSteps([
      { key: 'a', label: 'A', status: 'done' },
      { key: 'b', label: 'B', status: 'current' },
      { key: 'c', label: 'C', status: 'pending' }
    ]);
    const statuses = wrapper.findAllComponents({ name: 'NStep' }).map(s => s.props('status'));
    expect(statuses).toEqual(['finish', 'process', 'wait']);
  });

  it('title 取 label；有时间才渲染时间', () => {
    const wrapper = mountSteps([
      { key: 'a', label: '提交', status: 'done', time: '2026-10-09 09:00' },
      { key: 'b', label: '受理', status: 'pending' }
    ]);
    const steps = wrapper.findAllComponents({ name: 'NStep' });
    expect(steps[0].props('title')).toBe('提交');
    expect(steps[0].find('.rsv-stepbar__time').text()).toBe('2026-10-09 09:00');
    expect(steps[1].find('.rsv-stepbar__time').exists()).toBe(false);
  });

  it('空步骤列表不报错，current 为 0', () => {
    const wrapper = mountSteps([]);
    expect(wrapper.findComponent({ name: 'NSteps' }).props('current')).toBe(0);
  });
});
