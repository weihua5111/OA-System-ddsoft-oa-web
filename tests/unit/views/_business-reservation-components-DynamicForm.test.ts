/**
 * DynamicForm.vue —— form-create 动态表单包装。
 * 覆盖：取值三种情形（ref 未挂载 / 子组件无 getFormData / 正常返回）、props 默认值透传。
 */
import { h } from 'vue';
import { describe, expect, it, vi } from 'vitest';
import DynamicForm from '@/views/_business/reservation/components/DynamicForm.vue';
import { mountRsv } from './reservation-harness';

const fcr = vi.hoisted(() => ({ exposeGetFormData: true, value: { a: 1 } as Record<string, unknown> }));

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());
vi.mock('@/views/_business/workflow/workflow/form/components/FormCreateRenderer.vue', () => ({
  default: {
    name: 'FormCreateRenderer',
    props: ['formId', 'rules', 'initialValues', 'readOnly'],
    setup(_p: unknown, ctx: { expose: (o: Record<string, unknown>) => void }) {
      if (fcr.exposeGetFormData) ctx.expose({ getFormData: () => fcr.value });
      return () => h('div', { class: 'fcr' });
    }
  }
}));

describe('DynamicForm', () => {
  it('getFormData 透传子渲染器的返回值', () => {
    fcr.exposeGetFormData = true;
    fcr.value = { name: '张三' };
    const wrapper = mountRsv(DynamicForm, { props: { rules: [] } });
    expect((wrapper.vm as unknown as { getFormData: () => unknown }).getFormData()).toEqual({ name: '张三' });
  });

  it('子组件没有 getFormData 时返回空对象', () => {
    fcr.exposeGetFormData = false;
    const wrapper = mountRsv(DynamicForm, { props: { rules: [] } });
    expect((wrapper.vm as unknown as { getFormData: () => unknown }).getFormData()).toEqual({});
  });

  it('未挂载子组件时返回空对象', () => {
    fcr.exposeGetFormData = false;
    const wrapper = mountRsv(DynamicForm, { props: { rules: [] }, global: { stubs: { FormCreateRenderer: true } } });
    expect((wrapper.vm as unknown as { getFormData: () => unknown }).getFormData()).toEqual({});
  });

  it('默认 props：formId 用预约专用键、readOnly=false、initialValues 空对象', () => {
    const wrapper = mountRsv(DynamicForm, { props: { rules: [{ type: 'input' }] } });
    const child = wrapper.findComponent({ name: 'FormCreateRenderer' });
    expect(child.props('formId')).toBe('reservation-dynamic');
    expect(child.props('readOnly')).toBe(false);
    expect(child.props('initialValues')).toEqual({});
  });

  it('传入的 props 原样透传（快照回显 + 只读态）', () => {
    const wrapper = mountRsv(DynamicForm, {
      props: { rules: [], initialValues: { x: 1 }, readOnly: true, formId: 'snapshot-9' }
    });
    const child = wrapper.findComponent({ name: 'FormCreateRenderer' });
    expect(child.props('formId')).toBe('snapshot-9');
    expect(child.props('readOnly')).toBe(true);
    expect(child.props('initialValues')).toEqual({ x: 1 });
  });
});
