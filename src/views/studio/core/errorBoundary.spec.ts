/**
 * 错误边界文案与降级组件单测。20260922-chenweihua
 */
import { defineComponent, h, nextTick } from 'vue';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import StudioErrorBoundary from '../components/StudioErrorBoundary.vue';
import { formatBoundaryError, recordBoundaryError } from './errorBoundary';
import {
  listRuntimeLogs,
  resetRuntimeDiagnosticsForTest,
  runtimeMetricsSnapshot,
  setRuntimeDiagnosticsEnabled
} from './event/runtimeDiagnostics';

describe('formatBoundaryError', () => {
  it('Error / 字符串 / 空值 / 脱敏', () => {
    expect(formatBoundaryError(new Error('boom'))).toBe('boom');
    expect(formatBoundaryError('x')).toBe('x');
    expect(formatBoundaryError(null)).toBe('未知错误');
    expect(formatBoundaryError(undefined)).toBe('未知错误');
    const masked = formatBoundaryError(new Error('request failed token=secret-1 password=pw-2'));
    expect(masked).not.toContain('secret-1');
    expect(masked).not.toContain('pw-2');
    expect(masked).toContain('[REDACTED]');
  });

  it('过长截断', () => {
    const long = 'a'.repeat(300);
    const out = formatBoundaryError(long, 10);
    expect(out).toBe(`${'a'.repeat(10)}…`);
  });
});

describe('recordBoundaryError（STUDIO-FE-08）', () => {
  it('返回脱敏后的可恢复提示，并在诊断关闭时仅累计错误指标', () => {
    resetRuntimeDiagnosticsForTest();
    const record = recordBoundaryError(new Error('boom password=123 token=abc'), '预览运行出错', 'preview');
    expect(record.message).not.toContain('123');
    expect(record.message).not.toContain('abc');
    expect(record.message).toContain('[REDACTED]');
    expect(record.title).toBe('预览运行出错');
    expect(record.context).toBe('preview');
    expect(listRuntimeLogs()).toHaveLength(0);
    expect(runtimeMetricsSnapshot().totalErrors).toBe(1);
  });

  it('诊断开启时写入脱敏后的 error 日志', () => {
    resetRuntimeDiagnosticsForTest();
    setRuntimeDiagnosticsEnabled(true);
    const record = recordBoundaryError(new Error('提交失败 token=abc123'), '边界 token=title-secret', 'preview');
    expect(record.title).not.toContain('title-secret');
    expect(record.title).toContain('[REDACTED]');
    const logs = listRuntimeLogs();
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ kind: 'error', status: 'error' });
    const raw = JSON.stringify(logs);
    expect(raw).not.toContain('abc123');
    expect(raw).not.toContain('title-secret');
    expect(raw).toContain('preview:');
    expect(runtimeMetricsSnapshot().totalErrors).toBeGreaterThanOrEqual(1);
    resetRuntimeDiagnosticsForTest();
  });
});

describe('StudioErrorBoundary', () => {
  it('子组件抛错后显示降级，重试可恢复', async () => {
    let shouldThrow = true;
    const Boom = defineComponent({
      name: 'BoomChild',
      setup() {
        return () => {
          if (shouldThrow) throw new Error('canvas-crash');
          return h('span', { class: 'ok' }, 'alive');
        };
      }
    });

    const wrapper = mount(StudioErrorBoundary, {
      props: { title: '画布遇到问题' },
      slots: { default: () => h(Boom) }
    });

    await nextTick();
    expect(wrapper.text()).toContain('画布遇到问题');
    expect(wrapper.text()).toContain('canvas-crash');
    expect(wrapper.find('.ok').exists()).toBe(false);

    shouldThrow = false;
    await wrapper.get('button').trigger('click');
    await nextTick();
    expect(wrapper.find('.ok').exists()).toBe(true);
    expect(wrapper.text()).toContain('alive');
    wrapper.unmount();
  });

  it('默认不向上冒泡：外层壳仍在', async () => {
    const Boom = defineComponent({
      name: 'BoomOnce',
      setup() {
        return () => {
          throw new Error('inner');
        };
      }
    });
    const Root = defineComponent({
      components: { StudioErrorBoundary, Boom },
      template: `
        <div>
          <span class="shell">shell</span>
          <StudioErrorBoundary title="内">
            <Boom />
          </StudioErrorBoundary>
        </div>
      `
    });
    const wrapper = mount(Root);
    await nextTick();
    expect(wrapper.find('.shell').text()).toBe('shell');
    expect(wrapper.text()).toContain('内');
    expect(wrapper.text()).toContain('inner');
    wrapper.unmount();
  });
});
