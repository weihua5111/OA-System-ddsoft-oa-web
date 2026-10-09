/**
 * StatusTag.vue —— 预约状态标签。
 * 重点：颜色必须来自门户 statusLabels，且 hex 要走 alpha() 转成浅底/描边；
 * 非 hex 色值要原样透传（分支覆盖）。
 */
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usePortalStore } from '@/store/modules/reservation';
import StatusTag from '@/views/_business/reservation/components/StatusTag.vue';

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());

function tagColorOf(status: string, small = false) {
  const wrapper = mount(StatusTag, { props: { status, small } });
  const tag = wrapper.findComponent({ name: 'NTag' });
  return { wrapper, color: tag.props('color') as Record<string, string>, tag };
}

beforeEach(() => {
  setActivePinia(createPinia());
});

describe('StatusTag', () => {
  it('文案走门户 statusLabels；未配置时回落状态码本身', () => {
    const store = usePortalStore();
    store.config = {
      portalKey: 'booking',
      statusLabels: { submitted: { label: '已提交', color: '#B45309' } }
    } as never;

    const a = mount(StatusTag, { props: { status: 'submitted' } });
    expect(a.text()).toBe('已提交');

    const b = mount(StatusTag, { props: { status: 'unknown_status' } });
    expect(b.text()).toBe('unknown_status');
  });

  it('hex 状态色转成「浅底 + 同色文字 + 同色描边」', () => {
    const store = usePortalStore();
    store.config = { portalKey: 'booking', statusLabels: {} } as never;

    const { color } = tagColorOf('completed');
    // STATUS_FALLBACK_COLOR.completed = #16A34A → rgb(22, 163, 74)
    expect(color.textColor).toBe('#16A34A');
    expect(color.color).toBe('rgba(22, 163, 74, 0.12)');
    expect(color.borderColor).toBe('rgba(22, 163, 74, 0.35)');
  });

  it('门户配了非 hex 色值时 alpha() 原样返回，不产生 rgba(...)', () => {
    const store = usePortalStore();
    store.config = {
      portalKey: 'booking',
      statusLabels: { servicing: { label: '服务中', color: 'var(--rsv-primary)' } }
    } as never;

    const { color } = tagColorOf('servicing');
    expect(color.textColor).toBe('var(--rsv-primary)');
    expect(color.color).toBe('var(--rsv-primary)');
    expect(color.borderColor).toBe('var(--rsv-primary)');
  });

  it('未知状态且门户无配置时用 #94A3B8 兜底', () => {
    setActivePinia(createPinia());
    const { color } = tagColorOf('totally_unknown');
    expect(color.textColor).toBe('#94A3B8');
    expect(color.color).toBe('rgba(148, 163, 184, 0.12)');
  });

  it('small 透传到 NTag 的 size；默认 medium', () => {
    setActivePinia(createPinia());
    expect(tagColorOf('submitted', true).tag.props('size')).toBe('small');
    expect(tagColorOf('submitted', false).tag.props('size')).toBe('medium');
  });
});
