/**
 * AI 治理中心页面单测的 naive-ui 替身。20261225-chenweihua：
 * vitest 未挂 unplugin-vue-components，模板里的 N* 组件与渲染函数里的
 * resolveComponent("NTag"/"NButton") 都依赖全局组件注册表解析，这里统一注册替身。
 * 替身只保留被测行为（渲染插槽/文本、把 v-model 事件回抛），不做视觉还原。
 */
import { defineComponent, h, isVNode } from 'vue';
import type { Component, PropType } from 'vue';

interface SelectOption {
  label: string;
  value: string;
}

interface TableColumn {
  key?: string | number;
  title?: string;
  render?: (row: Record<string, unknown>, index: number) => unknown;
}

/** 剔除 naive-ui 专属属性（size/loading/clearable 等），避免透传到原生元素产生 prop 告警 */
function domAttrs(attrs: Record<string, unknown>, omit: string[]): Record<string, unknown> {
  return Object.fromEntries(Object.entries(attrs).filter(([key]) => !omit.includes(key)));
}

/** 无状态容器：原样渲染默认插槽，attrs（class / 事件监听）透传到根节点 */
function slotContainer(name: string, tag = 'div'): Component {
  return defineComponent({
    name,
    inheritAttrs: false,
    setup(_props, { slots, attrs }) {
      return () => h(tag, attrs, slots.default?.() ?? []);
    }
  });
}

const NButtonStub = defineComponent({
  name: 'NButton',
  inheritAttrs: false,
  setup(_props, { slots, attrs }) {
    // 20261226-chenweihua：attrs 必须在每次渲染时读取（如 :disabled 随数据加载变化），
    // 不能在 setup 里快照，否则视图更新后按钮状态仍是首帧值
    return () =>
      h(
        'button',
        { type: 'button', ...domAttrs(attrs, ['size', 'loading', 'text', 'quaternary', 'type']) },
        slots.default?.() ?? []
      );
  }
});

/** 渲染函数内 `h(Tag, props, { default })` 产出的内容要能进入页面文本 */
const NTagStub = slotContainer('NTag', 'span');

const NEmptyStub = defineComponent({
  name: 'NEmpty',
  props: { description: { type: String, default: '' } },
  setup(props) {
    return () => h('div', { class: 'stub-empty' }, props.description);
  }
});

const NResultStub = defineComponent({
  name: 'NResult',
  props: {
    status: { type: [String, Number], default: '' },
    title: { type: String, default: '' },
    description: { type: String, default: '' }
  },
  setup(props) {
    return () => h('div', { class: 'stub-result' }, `${props.status} ${props.title} ${props.description}`);
  }
});

const NSpinStub = defineComponent({
  name: 'NSpin',
  setup() {
    return () => h('span', { class: 'stub-spin' }, '加载中');
  }
});

/**
 * 表格替身：按 columns[].render 逐格渲染，与 naive-ui 的「数据走 props、内容靠 render」
 * 契约一致；空数据时渲染 #empty 插槽，用来断言空态文案。
 */
const NDataTableStub = defineComponent({
  name: 'NDataTable',
  props: {
    columns: { type: Array as PropType<TableColumn[]>, default: () => [] },
    data: { type: Array as PropType<Record<string, unknown>[]>, default: () => [] }
  },
  setup(props, { slots }) {
    return () => {
      if (props.data.length === 0 && slots.empty) {
        return h('div', { class: 'stub-table is-empty' }, slots.empty());
      }
      const cells = props.data.flatMap((row, rowIndex) =>
        props.columns.map((column, colIndex) => {
          const cell = column.render ? column.render(row, rowIndex) : row[String(column.key ?? '')];
          return h('span', { key: `${rowIndex}-${colIndex}`, class: 'stub-cell' }, [
            isVNode(cell) ? cell : String(cell ?? '')
          ]);
        })
      );
      return h('div', { class: 'stub-table' }, cells);
    };
  }
});

const NSelectStub = defineComponent({
  name: 'NSelect',
  inheritAttrs: false,
  props: {
    value: { type: String, default: '' },
    options: { type: Array as PropType<SelectOption[]>, default: () => [] }
  },
  emits: ['update:value'],
  setup(props, { attrs, emit }) {
    return () => {
      const dom = domAttrs(attrs, ['size', 'clearable']);
      return h(
        'select',
        {
          ...dom,
          class: ['stub-select', dom.class],
          value: props.value,
          onChange: (event: Event) => emit('update:value', (event.target as HTMLSelectElement).value)
        },
        props.options.map(option =>
          h('option', { value: option.value, selected: option.value === props.value }, option.label)
        )
      );
    };
  }
});

const NInputStub = defineComponent({
  name: 'NInput',
  inheritAttrs: false,
  props: { value: { type: String, default: '' } },
  emits: ['update:value'],
  setup(props, { attrs, emit }) {
    return () => {
      const dom = domAttrs(attrs, ['size', 'clearable']);
      return h('input', {
        ...dom,
        class: ['stub-input', dom.class],
        value: props.value,
        onInput: (event: Event) => emit('update:value', (event.target as HTMLInputElement).value)
      });
    };
  }
});

const NSwitchStub = defineComponent({
  name: 'NSwitch',
  inheritAttrs: false,
  props: { value: { type: Boolean, default: false } },
  emits: ['update:value'],
  setup(props, { attrs, emit }) {
    return () => {
      const dom = domAttrs(attrs, ['size']);
      return h('input', {
        ...dom,
        type: 'checkbox',
        checked: props.value,
        onChange: (event: Event) => emit('update:value', (event.target as HTMLInputElement).checked)
      });
    };
  }
});

/** 页签容器：全部面板都进 DOM，便于一次冒烟覆盖四个页签的表格 */
const NTabsStub = slotContainer('NTabs');
const NTabPaneStub = slotContainer('NTabPane');

/** 抽屉：仅 show 为真时渲染内容，便于断言表单是否打开 */
const NDrawerStub = defineComponent({
  name: 'NDrawer',
  inheritAttrs: false,
  props: { show: { type: Boolean, default: false } },
  setup(props, { slots }) {
    return () => (props.show ? h('div', { class: 'stub-drawer' }, slots.default?.() ?? []) : null);
  }
});
const NDrawerContentStub = defineComponent({
  name: 'NDrawerContent',
  inheritAttrs: false,
  props: { title: { type: String, default: '' } },
  setup(props, { slots }) {
    return () => h('div', { class: 'stub-drawer-content' }, [h('h4', props.title), slots.default?.() ?? []]);
  }
});

const NCheckboxStub = defineComponent({
  name: 'NCheckbox',
  inheritAttrs: false,
  props: { checked: { type: Boolean, default: false } },
  emits: ['update:checked'],
  setup(props, { emit, slots }) {
    return () =>
      h('label', { class: 'stub-checkbox' }, [
        h('input', {
          type: 'checkbox',
          checked: props.checked,
          onChange: (event: Event) => emit('update:checked', (event.target as HTMLInputElement).checked)
        }),
        slots.default?.() ?? []
      ]);
  }
});

export const centerStubs: Record<string, Component> = {
  NButton: NButtonStub,
  NCheckbox: NCheckboxStub,
  NDataTable: NDataTableStub,
  NDrawer: NDrawerStub,
  NDrawerContent: NDrawerContentStub,
  NEmpty: NEmptyStub,
  NInput: NInputStub,
  NResult: NResultStub,
  NSelect: NSelectStub,
  NSpin: NSpinStub,
  NSwitch: NSwitchStub,
  NTabPane: NTabPaneStub,
  NTabs: NTabsStub,
  NTag: NTagStub
};
