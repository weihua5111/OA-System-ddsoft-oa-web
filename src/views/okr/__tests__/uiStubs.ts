/**
 * OKR 测试用的 naive-ui 替身
 *
 * 20261106-chenweihua：`vitest.config.ts` 只挂了 `@vitejs/plugin-vue`，没有
 * unplugin-vue-components，所以模板里自动按需导入的 `N*` 组件在单测中解析不到。
 * 未解析标签会把**默认插槽的内容**照原样渲染出来（页面里的 `NAlert` / `NTabPane`
 * 文案就是这么被测到的），但两类组件靠替身才能被测：
 *
 * 1. 「数据走 props、内容靠 render 函数」的组件（`NDataTable` / `NSelect`）——
 *    不替身就一行都渲染不出来，「后端数据到底进没进表格」等于没测；
 * 2. 「交互驱动」的组件（`NButton` / `NInput` / `NModal` / `NPopconfirm`）——
 *    写链路必须能真的点、真的填、真的提交，所以替身要把 naive-ui 的事件契约
 *    （`click` / `update:value` / `positive-click` / `show`）映射成原生 DOM 事件。
 *
 * 🔴 替身刻意只实现「被测行为」，不做视觉还原：`NModal` / `NDrawer` 只认 `show`
 * （false 时不挂载，和 naive-ui 的懒挂载一致），`NButton` 的 `disabled` / `loading`
 * 一律映射成原生 `disabled`，这样「提交中不能重复点」这类断言才有意义。
 */
import { h } from 'vue';
import type { VNode } from 'vue';
import type { Stubs } from '@vue/test-utils';

type Row = Record<string, unknown>;
type Column = { key?: string; title?: string; render?: (row: Row, index: number) => unknown };

type StubSlots = Record<string, (() => VNode[]) | undefined>;
type StubContext = {
  attrs: Record<string, unknown>;
  slots: StubSlots;
  emit: (event: string, ...args: unknown[]) => void;
};

function cellText(column: Column, row: Row, index: number): unknown {
  if (column.render) return column.render(row, index);
  const key = column.key ?? '';
  return row[key];
}

/** `NDataTable` 替身：逐行逐列渲染成 `<span>`，保留页面自己的格式化结果 */
export const NDataTableStub = {
  name: 'NDataTable',
  props: {
    columns: { type: Array, default: () => [] },
    data: { type: Array, default: () => [] }
  },
  setup(props: { columns: Column[]; data: Row[] }) {
    return () =>
      h(
        'div',
        { class: 'stub-data-table' },
        props.data.flatMap((row, rowIndex) =>
          props.columns.map((column, colIndex) => {
            const cell = cellText(column, row, rowIndex);
            const isVNode = typeof cell === 'object' && cell !== null && 'children' in (cell as VNode);
            return h('span', { key: `${rowIndex}-${colIndex}` }, [isVNode ? (cell as VNode) : String(cell ?? '')]);
          })
        )
      );
  }
};

/**
 * `NSelect` 替身：渲染成原生 `<select>` + `<option>`。
 * 选项文本进入 `wrapper.text()`，可以断言「下拉真的拿到了数组而不是 Ref 对象」；
 * `change` 事件回抛 `update:value`，写链路用例能真的选中一项。
 */
export const NSelectStub = {
  name: 'NSelect',
  props: {
    options: { type: Array, default: () => [] },
    value: { type: [String, Number, Array, null], default: null }
  },
  emits: ['update:value'],
  setup(props: { options: Array<{ label?: string; value?: unknown }>; value: unknown }, { attrs, emit }: StubContext) {
    return () =>
      h(
        'select',
        {
          ...attrs,
          class: ['stub-select', attrs.class as string | undefined],
          onChange: (event: Event) => emit('update:value', (event.target as HTMLSelectElement).value)
        },
        [
          h('option', { value: '' }, ''),
          ...props.options.map((option, index) =>
            h(
              'option',
              { key: index, value: String(option?.value ?? '') },
              String(option?.label ?? option?.value ?? '')
            )
          )
        ]
      );
  }
};

/** `NButton` 替身：原生 button，`disabled` / `loading` 都映射成真实禁用态 */
export const NButtonStub = {
  name: 'NButton',
  props: {
    disabled: { type: Boolean, default: false },
    loading: { type: Boolean, default: false },
    type: { type: String, default: 'default' }
  },
  emits: ['click'],
  setup(props: { disabled: boolean; loading: boolean }, { attrs, slots, emit }: StubContext) {
    return () =>
      h(
        'button',
        {
          ...attrs,
          class: ['stub-button', attrs.class as string | undefined],
          disabled: props.disabled || props.loading,
          onClick: (event: Event) => emit('click', event)
        },
        slots.default?.()
      );
  }
};

/** `NInput` / `NInputNumber` 替身：原生 input，`input` 事件回抛 `update:value` */
function createInputStub(name: string, cast: (raw: string) => unknown) {
  return {
    name,
    props: {
      value: { type: [String, Number, null], default: '' },
      type: { type: String, default: 'text' },
      disabled: { type: Boolean, default: false }
    },
    emits: ['update:value'],
    setup(props: { value: string | number | null }, { attrs, emit }: StubContext) {
      return () =>
        h('input', {
          ...attrs,
          class: ['stub-input', attrs.class as string | undefined],
          value: props.value === null || props.value === undefined ? '' : String(props.value),
          disabled: Boolean(attrs.disabled),
          onInput: (event: Event) => emit('update:value', cast((event.target as HTMLInputElement).value))
        });
    }
  };
}

export const NInputStub = createInputStub('NInput', raw => raw);
export const NInputNumberStub = createInputStub('NInputNumber', raw => (raw === '' ? null : Number(raw)));

/**
 * 外壳替身：只认 `show`。
 * naive-ui 的抽屉/弹框在 `show=false` 时不挂载内容，替身必须照做，
 * 否则「点新建才出现表单」这条链路会被替身抹平。
 * `footer` / `trigger` 具名插槽一并渲染：写入口的提交按钮就在 footer 里。
 */
export function createShellStub(name: string, slotNames: string[] = ['default', 'footer']) {
  return {
    name,
    props: {
      show: { type: Boolean, default: true }
    },
    setup(props: { show: boolean }, { attrs, slots }: StubContext) {
      return () =>
        props.show
          ? h(
              'div',
              { ...attrs, class: [`stub-${name.toLowerCase()}`, attrs.class as string | undefined] },
              slotNames.flatMap(slotName => slots[slotName]?.() ?? [])
            )
          : null;
    }
  };
}

/** `NPopconfirm` 替身：渲染触发节点 + 一个真的「确认」按钮来回抛 `positive-click` */
export const NPopconfirmStub = {
  name: 'NPopconfirm',
  props: {
    positiveText: { type: String, default: '确认' }
  },
  emits: ['positive-click'],
  setup(props: { positiveText: string }, { slots, emit }: StubContext) {
    return () =>
      h('div', { class: 'stub-popconfirm' }, [
        ...(slots.trigger?.() ?? []),
        ...(slots.default?.() ?? []),
        h(
          'button',
          {
            class: 'stub-popconfirm-positive',
            onClick: () => emit('positive-click')
          },
          props.positiveText
        )
      ]);
  }
};

/**
 * `NEmpty` 替身：空态文案是 props 而不是插槽，不替身就连「空态说了什么」都测不到 ——
 * 而「空态不许写占位词」正是本模块的口径要求。
 */
export const NEmptyStub = {
  name: 'NEmpty',
  props: {
    description: { type: String, default: '' }
  },
  setup(props: { description: string }) {
    return () => h('div', { class: 'stub-empty' }, props.description);
  }
};

/**
 * 人员 / 部门选择器替身
 *
 * 20261107-chenweihua：这两个组件在 setup 里直接调用 useMessage / useDialog，
 * 而单测的 mount 没有挂 NMessageProvider / NDialogProvider，真组件一挂载就抛错；
 * 另外它们要打开组织树、拉人员分页，属于集成测试范畴。
 * 写链路只关心「选完人后表单有没有拿到 ownerId」，所以这里换成纯占位节点，
 * 由用例手动 emit('confirm', [...]) 模拟用户选中。
 *
 * 20261110-chenweihua:补一个空 `show()`。真选择器是命令式弹框（`ref.show(users?)` 打开），
 * 表单里点参与人 / 抄送人 / 指定成员输入框都会调它；替身没有同名方法时
 * `peopleSelectorRef.value?.show(...)` 会直接抛 TypeError，「点输入框 → 选人」这条链路根本测不了。
 */
export const SelectorStub = {
  name: 'OkrSelectorStub',
  emits: ['confirm', 'cancel'],
  methods: {
    show() {
      // 替身不渲染弹层，只需要让调用方拿到一个可调用的同名方法
    }
  },
  setup(_: unknown, { attrs }: StubContext) {
    return () => h('div', { ...attrs, class: 'stub-selector' });
  }
};

/** 页面级用例统一传入的替身表（冒烟与写链路共用同一套，避免两种环境结论不一致）。
 *
 * 🔴 结尾转换的原因：VTU 的 `Stub = boolean | Component | Directive`，而 `Component` 要求
 * setup 形参能接住任意 props 对象；函数形参在 strictFunctionTypes 下逆变，
 * 这些「窄形参 setup」的替身会逐个顶回 TS2322。替身的 props 契约由测试自己定义，
 * 所以只在唯一的使用边界转一次，而不是把每个 setup 形参改宽丢掉替身内部的类型。
 */
export const naiveStubs = {
  teleport: true,
  NDataTable: NDataTableStub,
  NSelect: NSelectStub,
  NButton: NButtonStub,
  NInput: NInputStub,
  NInputNumber: NInputNumberStub,
  NPopconfirm: NPopconfirmStub,
  NEmpty: NEmptyStub,
  NModal: createShellStub('NModal'),
  NDrawer: createShellStub('NDrawer'),
  NDrawerContent: createShellStub('NDrawerContent', ['default', 'footer', 'header']),
  NSpace: createShellStub('NSpace'),
  NSpin: createShellStub('NSpin'),
  // script setup 里 import 的组件按「导入名」匹配替身（VTU 从 setupState 反查）
  UserSelector: SelectorStub,
  DeptSelectorModal: SelectorStub,
  // FileUpload 内部用 JSX 写提示文案，vitest 没挂 JSX 转换器，真组件一挂载就报 React is not defined
  FileUpload: createShellStub('FileUpload'),
  /**
   * 20261110-chenweihua：KR 详情页挂了「新建任务」抽屉（与日历页共用同一个组件）。
   * 它 setup 第一行就是 useMessage()，而线上消息由 app-provider 的 NMessageProvider 提供、
   * 单测的裸 mount 没有这层祖先，真组件一挂载就抛「No outer n-message-provider」把整页带崩；
   * 且它打开时要拉人员、任务候选、项目选项三类数据，属于集成测试范畴。
   * 本页用例只关心「点新建有没有把抽屉打开」，替身足矣。
   */
  TaskFormDrawer: createShellStub('TaskFormDrawer')
} as unknown as Stubs;
