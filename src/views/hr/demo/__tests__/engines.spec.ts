// src/views/hr/demo/__tests__/engines.spec.ts
// 20261115-chenweihua：列表/表单两引擎是后续 15 个 hr 页面的共享底座，这里锁死它们的对外契约：
// 分页过滤、render 列、行点击与勾选互不串扰、必填留痕、新增行即时可见、日期本地日历日往返、附件 demo://、
// 附件删除按 id 定位（R20）、rows 整体替换勾选复位同步父级（R21）、expose filtered 供页面同口径消费（R23）。
// 测试侧三处兜底（组件本体不背）：
// 1) vitest 只挂 @vitejs/plugin-vue，没有 unplugin-vue-components，模板 N* 按名解析不到，
//    故按 hr-sensitive.spec.ts 先例在测试注册真组件（R6 只禁组件本体手动 import）；
// 2) jsdom 无 ResizeObserver，NDataTable/NDatePicker 的测量依赖会直接抛错，
//    tests/vitest-setup.ts 未 stub（已核实），按简报 Step 5 在本文件补；
// 3) HrForm 是受控组件（只 emit 不私改模型），测试必须接住 update:modelValue 回写 props，
//    否则新增行不渲染，scrollIntoView/高亮断言无从谈起；attachTo body 是裁决 R4（document.querySelector 找新行）。
import { h, nextTick } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import {
  NButton,
  NDataTable,
  NDatePicker,
  NEmpty,
  NFormItem,
  NInput,
  NInputNumber,
  NPagination,
  NSelect,
  NSpace,
  NUpload
} from 'naive-ui';
import { afterEach, describe, expect, it, vi } from 'vitest';
import HrCrudTable from '../../components/hr-crud-table.vue';
import HrForm from '../../components/hr-form.vue';
import type { HrSection } from '../../components/hr-form.vue';

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe = vi.fn();
    unobserve = vi.fn();
    disconnect = vi.fn();
  }
);

const tableComponents = { NDataTable, NInput, NSpace, NPagination, NEmpty };
const formComponents = { NFormItem, NInput, NInputNumber, NSelect, NDatePicker, NButton, NUpload };

const columns = [
  { key: 'name', title: '姓名' },
  { key: 'dept', title: '部门' }
];
const rows = Array.from({ length: 45 }, (_, i) => ({ id: `r${i}`, name: `员工${i}`, dept: i % 2 ? '研发' : '人事' }));

// 20261115-chenweihua：R49——sections 显式 HrSection[]：字面量窄化推断会与引擎 props 类型不兼容。
const sections: HrSection[] = [
  {
    title: '基本信息',
    fields: [
      { key: 'name', label: '姓名', type: 'text' as const, required: true },
      { key: 'entryDate', label: '入职日期', type: 'date' as const }
    ]
  },
  {
    title: '教育经历',
    fields: [
      {
        key: 'edu',
        label: '教育经历',
        type: 'rows' as const,
        rowColumns: [
          { key: 'school', label: '学校' },
          { key: 'degree', label: '学历', type: 'select' as const, options: [{ label: '本科', value: '本科' }] }
        ]
      }
    ]
  }
];

const extraSections: HrSection[] = [
  {
    title: '扩展字段',
    fields: [
      { key: 'salary', label: '薪资', type: 'number' as const },
      { key: 'level', label: '职级', type: 'select' as const, options: [{ label: 'P5', value: 'P5' }] },
      { key: 'remark', label: '备注', type: 'textarea' as const },
      { key: 'files', label: '附件', type: 'attachment' as const }
    ]
  }
];

// attachTo body 的 wrapper 不 unmount 会残留 DOM 污染后续用例（R4），统一登记清理。
const wrappers: { unmount(): void }[] = [];
afterEach(() => {
  wrappers.forEach(w => w.unmount());
  wrappers.length = 0;
});

function mountTable(props: Record<string, any> = {}, options: Record<string, any> = {}) {
  const wrapper = mount(HrCrudTable, {
    props: { rows, columns, searchKeys: ['name', 'dept'], rowKey: 'id', ...props },
    attachTo: document.body,
    global: { components: tableComponents },
    ...options
  });
  wrappers.push(wrapper);
  return wrapper;
}

function mountForm(model: Record<string, any>, secs: HrSection[] = sections) {
  // R49：holder 显式 VueWrapper<any>——裸 ReturnType<typeof mount> 丢组件泛型，
  // props('modelValue') 的键约束会塌成 never。
  const holder: { wrapper?: VueWrapper<any> } = {};
  holder.wrapper = mount(HrForm, {
    props: {
      sections: secs,
      modelValue: model,
      'onUpdate:modelValue': (v: Record<string, any>) => holder.wrapper?.setProps({ modelValue: v })
    },
    attachTo: document.body,
    global: { components: formComponents }
  });
  wrappers.push(holder.wrapper);
  return holder.wrapper;
}

describe('HrCrudTable', () => {
  it('默认分页 20 条，关键字过滤命中姓名', async () => {
    const wrapper = mountTable();
    expect(wrapper.findAll('tbody tr').length).toBe(20);
    await wrapper.find('input').setValue('员工1');
    await nextTick();
    // 员工1/10-19 共 11 条
    expect(wrapper.findAll('tbody tr').length).toBe(11);
  });

  it('空数据渲染空态且容器高度不塌陷', () => {
    const wrapper = mountTable({ rows: [], searchKeys: [] });
    expect(wrapper.text()).toContain('暂无数据');
    expect(wrapper.find('.hr-crud__empty').exists()).toBe(true);
  });

  it('自定义列走 Naive 标准 render（字符串与 VNode 均可）', () => {
    const wrapper = mountTable({
      columns: [
        { key: 'name', title: '姓名' },
        { key: 'no', title: '编号', render: (row: any) => `#${row.id}` },
        { key: 'tag', title: '标记', render: (row: any) => h('span', { class: 'render-vnode' }, row.dept) }
      ]
    });
    const firstRow = wrapper.findAll('tbody tr')[0];
    expect(firstRow.text()).toContain('#r0');
    expect(firstRow.find('.render-vnode').text()).toBe('人事');
  });

  it('actions 插槽按行作用域渲染，点击行内按钮不触发 row-click', async () => {
    const wrapper = mountTable(
      {},
      { slots: { actions: (props: any) => h('button', { class: 'act-edit' }, `编辑${props.row.id}`) } }
    );
    const btn = wrapper.findAll('tbody tr')[0].find('.act-edit');
    expect(btn.text()).toBe('编辑r0');
    await btn.trigger('click');
    expect(wrapper.emitted('row-click')).toBeUndefined();
  });

  it('点击普通单元格 emit row-click；勾选 emit update:checked 且不触发 row-click', async () => {
    const wrapper = mountTable();
    await wrapper.findAll('tbody tr')[0].findAll('td')[1].trigger('click');
    expect(wrapper.emitted('row-click')![0][0]).toMatchObject({ id: 'r0' });
    await wrapper.find('tbody .n-data-table-td--selection .n-checkbox').trigger('click');
    expect(wrapper.emitted('update:checked')![0][0]).toEqual(['r0']);
    expect(wrapper.emitted('row-click')).toHaveLength(1);
  });

  it('翻页后关键字过滤回到第 1 页', async () => {
    const wrapper = mountTable();
    const page2 = wrapper.findAll('.n-pagination-item').find(el => el.text() === '2');
    await page2!.trigger('click');
    expect(wrapper.findAll('tbody tr')[0].text()).toContain('员工20');
    await wrapper.find('input').setValue('员工2');
    await nextTick();
    // 员工2/20-29 共 11 条；若停留在第 2 页会空页，故须回第 1 页从员工2 显示
    expect(wrapper.findAll('tbody tr').length).toBe(11);
    expect(wrapper.findAll('tbody tr')[0].text()).toContain('员工2');
  });

  it('rows 整体替换重置勾选并同步父级 update:checked([])（审查 R21）', async () => {
    const wrapper = mountTable();
    await wrapper.find('tbody .n-data-table-td--selection .n-checkbox').trigger('click');
    expect(wrapper.emitted('update:checked')![0][0]).toEqual(['r0']);
    await wrapper.setProps({ rows: rows.map(r => ({ ...r })) });
    const emitted = wrapper.emitted('update:checked')!;
    expect(emitted[emitted.length - 1][0]).toEqual([]);
    expect(wrapper.find('tbody .n-checkbox--checked').exists()).toBe(false);
    // 勾选已空时再替换 rows 不应重复 emit（仅非空复位才同步）
    const count = emitted.length;
    await wrapper.setProps({ rows: [...rows] });
    expect(wrapper.emitted('update:checked')!).toHaveLength(count);
  });

  it('defineExpose filtered 与关键字过滤同口径，供页面计数/导出消费（审查 R23）', async () => {
    const wrapper = mountTable();
    // 无关键字时即全量 rows（页面计数兜底口径）
    expect((wrapper.vm as any).filtered).toHaveLength(45);
    await wrapper.find('input').setValue('员工1');
    await nextTick();
    // 员工1/10-19 共 11 条：expose 的 filtered 须与表格命中集一致，而非全量
    const hit = (wrapper.vm as any).filtered;
    expect(hit).toHaveLength(11);
    expect(hit.every((r: any) => r.name.includes('员工1'))).toBe(true);
    await wrapper.find('input').setValue('');
    await nextTick();
    expect((wrapper.vm as any).filtered).toHaveLength(45);
  });
});

describe('HrForm', () => {
  it('必填校验：空姓名 validate=false 并显示错误', async () => {
    const wrapper = mountForm({ name: '', edu: [] });
    expect((wrapper.vm as any).validate()).toBe(false);
    await nextTick();
    expect(wrapper.text()).toContain('姓名必填');
  });

  it('新增明细行即时可见：调用 scrollIntoView 且带高亮类', async () => {
    const scrollSpy = vi.fn();
    Element.prototype.scrollIntoView = scrollSpy;
    const model: any = { name: '张三', edu: [] };
    const wrapper = mountForm(model);
    await wrapper.find('[data-test="add-row-edu"]').trigger('click');
    await nextTick();
    const emitted = wrapper.emitted('update:modelValue')!;
    const last = emitted[emitted.length - 1][0] as any;
    expect(last.edu.length).toBe(1);
    expect(scrollSpy).toHaveBeenCalledWith({ behavior: 'auto' });
    expect(wrapper.find('.hr-form__row--new').exists()).toBe(true);
  });

  it('日期空值传 null（防 NDatePicker 崩溃）', () => {
    const wrapper = mountForm({ name: 'x', entryDate: null, edu: [] });
    expect(wrapper.findComponent({ name: 'DatePicker' }).exists() || wrapper.html().includes('date')).toBe(true);
    expect(wrapper.findComponent({ name: 'DatePicker' }).props('value')).toBeNull();
  });

  it('日期与时间戳按本地日历日互转（UTC+8 不回退一天）', async () => {
    const wrapper = mountForm({ name: 'x', entryDate: '2026-11-15', edu: [] });
    const picker = wrapper.findComponent({ name: 'DatePicker' });
    const localMidnight = new Date(2026, 10, 15).getTime();
    expect(picker.props('value')).toBe(localMidnight);
    picker.vm.$emit('update:value', localMidnight);
    await nextTick();
    const emitted = wrapper.emitted('update:modelValue')!;
    expect((emitted[emitted.length - 1][0] as any).entryDate).toBe('2026-11-15');
  });

  it('明细行单元格编辑回写、删除行即时生效', async () => {
    const wrapper = mountForm({ name: '张三', edu: [] });
    await wrapper.find('[data-test="add-row-edu"]').trigger('click');
    await wrapper.find('[data-test="add-row-edu"]').trigger('click');
    await wrapper.findAll('.hr-form__row')[0].find('input').setValue('清华大学');
    expect((wrapper.props('modelValue') as any).edu[0].school).toBe('清华大学');
    await wrapper.findAll('.hr-form__row')[1].find('input').setValue('北京大学');
    await wrapper.findAll('.hr-form__row')[0].find('button').trigger('click');
    const edu = (wrapper.props('modelValue') as any).edu;
    expect(edu).toHaveLength(1);
    expect(edu[0].school).toBe('北京大学');
  });

  it('附件存 {name,url}，演示态 url 为 demo://文件名', async () => {
    const wrapper = mountForm({ name: 'x', files: [] }, extraSections);
    wrapper.findComponent({ name: 'Upload' }).vm.$emit('update:fileList', [{ name: '合同.pdf' }]);
    await nextTick();
    expect((wrapper.props('modelValue') as any).files).toEqual([{ name: '合同.pdf', url: 'demo://合同.pdf' }]);
  });

  it('附件删除走 NUpload 真实路径：删第二个保留第一个（审查 R20）', async () => {
    // 真实 DOM 删除路径：UploadFile 的 remove 按钮 → handleRemove → doChange 按 file.id findIndex 定位。
    // 旧实现 fileList 缺 id/status：id 全 undefined 时 findIndex 恒命中第 0 项（删第二实删第一），
    // 且 status 缺失时 remove 按钮根本不渲染（showRemoveButton 只认 finished）。
    const wrapper = mountForm(
      {
        name: 'x',
        files: [
          { name: '合同.pdf', url: 'demo://合同.pdf' },
          { name: '简历.pdf', url: 'demo://简历.pdf' }
        ]
      },
      extraSections
    );
    const list = wrapper.findComponent({ name: 'Upload' }).props('fileList') as any[];
    expect(list.map(f => f.id)).toEqual(['demo://合同.pdf', 'demo://简历.pdf']);
    expect(list.every(f => f.status === 'finished')).toBe(true);
    const removeBtns = wrapper.findAll('.n-upload-file .n-upload-file-info__action button');
    expect(removeBtns).toHaveLength(2);
    await removeBtns[1].trigger('click');
    // handleRemove 经 Promise.then 异步 doChange，须flush 微任务与回写渲染
    await flushPromises();
    expect((wrapper.props('modelValue') as any).files).toEqual([{ name: '合同.pdf', url: 'demo://合同.pdf' }]);
  });

  it('同名附件 fileList 映射 id 仍唯一且 status=finished（审查 R20）', () => {
    const wrapper = mountForm(
      {
        name: 'x',
        files: [
          { name: '合同.pdf', url: 'demo://合同.pdf' },
          { name: '合同.pdf', url: 'demo://合同.pdf' }
        ]
      },
      extraSections
    );
    const list = wrapper.findComponent({ name: 'Upload' }).props('fileList') as any[];
    expect(list).toHaveLength(2);
    expect(new Set(list.map(f => f.id)).size).toBe(2);
    expect(list.every(f => f.status === 'finished')).toBe(true);
  });

  it('补填必填后错误即时清除，validate 通过', async () => {
    const wrapper = mountForm({ name: '', edu: [] });
    expect((wrapper.vm as any).validate()).toBe(false);
    await nextTick();
    expect(wrapper.text()).toContain('姓名必填');
    await wrapper.find('input').setValue('李四');
    expect(wrapper.text()).not.toContain('姓名必填');
    expect((wrapper.vm as any).validate()).toBe(true);
  });

  it('number/select/textarea 字段渲染并回写模型', async () => {
    const wrapper = mountForm({ name: 'x', salary: null, level: null, remark: '', files: [] }, extraSections);
    expect(wrapper.findComponent({ name: 'InputNumber' }).exists()).toBe(true);
    expect(wrapper.findComponent({ name: 'Select' }).exists()).toBe(true);
    expect(wrapper.find('textarea').exists()).toBe(true);
    wrapper.findComponent({ name: 'Select' }).vm.$emit('update:value', 'P5');
    await nextTick();
    expect((wrapper.props('modelValue') as any).level).toBe('P5');
    await wrapper.find('textarea').setValue('备注内容');
    expect((wrapper.props('modelValue') as any).remark).toBe('备注内容');
  });
});
