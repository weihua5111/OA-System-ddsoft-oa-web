/**
 * reservation 视图测试共享脚手架。
 *
 * 为什么需要它：
 *   1. 仓库既有 `tests/unit/views/mocks.ts` 的 naive-ui stub 只渲染插槽、**不派发任何事件**，
 *      用它写的测试只能断言「渲染出来了」，碰不到 `@click` / `@update:value` 分支，
 *      永远达不到规范 §4.7 要求的 `src/views/**` 100% 分支覆盖。
 *      这里每个 stub 都真实 emit，交互分支才可测。
 *   2. 视图会调 `@/service/api/reservation` 的 100+ 个函数；逐个手写 vi.fn 列表既啰嗦
 *      又会在接口新增时静默漏掉。`autoSpyReservationApi()` 从真实模块反射生成 spy，
 *      常量（如 STAT_EXPORT_URL）原样保留。
 *   3. 路由 push 与 route.query 需要被断言/改写，做成模块级单例，测试直接读写。
 *
 * 用法（在测试文件里）：
 *   const { push, routeState } = await import('./reservation-harness');
 *   vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
 *   vi.mock('vue-router', async () => (await import('./reservation-harness')).routerMock());
 *   vi.mock('@/service/api/reservation', async () =>
 *     (await import('./reservation-harness')).autoSpyReservationApi());
 *
 * 注意：`vi.mock` 的工厂是**惰性**执行的，真正调用发生在被测组件 import 那一刻，
 * 那时本模块已求值完毕，所以工厂里 `await import()` 拿到的单例都已初始化，
 * 不存在 TDZ 问题。
 */
import { h, ref } from 'vue';
import { mount as vtMount } from '@vue/test-utils';
import { vi } from 'vitest';

// ===========================================================================
// 路由单例
// ===========================================================================
export const routerPush = vi.fn();
export const routerReplace = vi.fn();
export const routerBack = vi.fn();

/** 测试可写：routeState.query.foo = 'bar' */
export const routeState: {
  query: Record<string, string>;
  params: Record<string, string>;
  path: string;
  fullPath: string;
} = { query: {}, params: {}, path: '/', fullPath: '/' };

export function routerMock() {
  return {
    useRouter: () => ({ push: routerPush, replace: routerReplace, back: routerBack, go: vi.fn() }),
    useRoute: () => routeState,
    RouterLink: { name: 'RouterLink', props: ['to'], setup: () => () => h('a') },
    RouterView: { name: 'RouterView', setup: () => () => h('div') },
    onBeforeRouteLeave: vi.fn(),
    onBeforeRouteUpdate: vi.fn()
  };
}

/** 每个测试开头调用，清空路由副作用 */
export function resetRouter() {
  routerPush.mockReset();
  routerReplace.mockReset();
  routerBack.mockReset();
  routeState.query = {};
  routeState.params = {};
  routeState.path = '/';
  routeState.fullPath = '/';
}

// ===========================================================================
// 响应体助手
// ===========================================================================
/** flat-request 的成功形状 */
export function ok<T>(data: T) {
  return { data, error: null, response: undefined };
}
/** flat-request 的失败形状（视图里的 `if (!res.error)` 分支靠它覆盖） */
export function fail(message = 'boom') {
  return { data: null, error: new Error(message), response: undefined };
}
/** 分页外壳 */
export function pageOk<T>(rows: T[], total = rows.length, pageNum = 1, pageSize = 20) {
  return ok({ rows, total, pageNum, pageSize });
}

/**
 * NForm stub 的校验开关。测试里设 `formValidateState.shouldReject = true`
 * 就能走到 `await formRef.value?.validate()` 抛错的那条 catch 分支。
 */
export const formValidateState = { shouldReject: false, calls: 0 };
export function resetFormValidateState() {
  formValidateState.shouldReject = false;
  formValidateState.calls = 0;
}

// ===========================================================================
// API 自动 spy
// ===========================================================================
/**
 * 反射真实模块生成同名 spy，函数全部替换为 vi.fn()，其余导出（常量/枚举）原样保留。
 * 返回对象直接作为 `vi.mock('@/service/api/reservation', ...)` 的工厂返回值。
 *
 * 必须**递归**处理：`formDefApi` / `slotApi` / `payChannelApi` 这些是「一个对象装几个函数」，
 * 只替换顶层函数的话 `vi.mocked(rsvApi.formDefApi.getByType).mockReset()` 会直接报
 * 「mockReset is not a function」——因为拿到的还是真函数。
 */
function spyify(value: unknown): unknown {
  if (typeof value === 'function') return vi.fn();
  if (value !== null && typeof value === 'object' && !Array.isArray(value) && value.constructor === Object) {
    const out: Record<string, unknown> = {};
    for (const [key, inner] of Object.entries(value)) out[key] = spyify(inner);
    return out;
  }
  return value;
}

export async function autoSpyReservationApi() {
  const actual = await vi.importActual<Record<string, unknown>>('@/service/api/reservation');
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(actual)) out[key] = spyify(value);
  return out;
}

// ===========================================================================
// naive-ui stub
// ===========================================================================
type Slots = Record<string, undefined | (() => unknown)>;
interface StubProps {
  [key: string]: unknown;
}

/** 渲染所有插槽（含 #trigger —— NPopconfirm 的触发按钮在 trigger 里，漏了就点不到删除） */
function allSlots(slots: Slots) {
  return Object.keys(slots)
    .sort()
    .map(k => slots[k]?.())
    .filter(Boolean);
}

function passthrough(name: string, tag = 'div', classes = '', props: string[] = []) {
  return {
    name,
    props,
    setup(p: StubProps, ctx: { slots: Slots; attrs: Record<string, unknown> }) {
      return () => h(tag, { class: classes || undefined, ...ctx.attrs }, allSlots(ctx.slots));
    }
  };
}

function emitter(name: string, tag: string, cls: string, props: string[], events: string[]) {
  return {
    name,
    props,
    emits: events,
    setup(p: StubProps, ctx: { slots: Slots; emit: (e: string, ...a: unknown[]) => void }) {
      const on: Record<string, (...a: unknown[]) => void> = {};
      for (const e of events) {
        on[`on${e.replace(/(^|-)(\w)/g, (_, __, c: string) => c.toUpperCase())}`] = (...a: unknown[]) =>
          ctx.emit(e, ...a);
      }
      return () => h(tag, { class: cls, ...on }, allSlots(ctx.slots));
    }
  };
}

/**
 * 提示类 hook 的单例：每次 `useMessage()` 都返回同一组 spy，
 * 否则测试拿不到组件内部那次调用的引用，无法断言「提示确实弹了」。
 */
export const messageStub = {
  success: vi.fn(),
  error: vi.fn(),
  warning: vi.fn(),
  info: vi.fn(),
  loading: vi.fn(),
  destroyAll: vi.fn()
};
export const dialogStub = {
  success: vi.fn(),
  error: vi.fn(),
  warning: vi.fn(),
  info: vi.fn(),
  create: vi.fn()
};
export const notificationStub = { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() };

/** 清空所有提示类 spy 的调用记录 */
export function resetNotifiers() {
  for (const s of [messageStub, dialogStub, notificationStub]) {
    for (const fn of Object.values(s)) (fn as ReturnType<typeof vi.fn>).mockClear();
  }
}

export const naiveStubs: Record<string, unknown> = {
  // ---- 逻辑钩子 ----
  useMessage: () => messageStub,
  useDialog: () => dialogStub,
  useNotification: () => notificationStub,
  useLoadingBar: () => ({ start: vi.fn(), finish: vi.fn(), error: vi.fn() }),

  // ---- 布局 / 容器 ----
  NCard: passthrough('NCard', 'div', 'n-card', ['title', 'bordered', 'size', 'hoverable', 'contentStyle']),
  NSpace: passthrough('NSpace', 'div', 'n-space', ['size', 'align', 'vertical', 'justify', 'wrap']),
  NGrid: passthrough('NGrid', 'div', 'n-grid', ['cols', 'xGap', 'yGap', 'responsive']),
  NGi: passthrough('NGi', 'div', 'n-gi', ['span']),
  NRow: passthrough('NRow', 'div', 'n-row', ['gutter', 'align', 'justify']),
  NCol: passthrough('NCol', 'div', 'n-col', ['span', 'offset']),
  NCollapse: passthrough('NCollapse', 'div', 'n-collapse', ['defaultExpandedNames', 'accordion']),
  NCollapseItem: passthrough('NCollapseItem', 'div', 'n-collapse-item', ['title', 'name']),

  // ---- 文本 / 展示 ----
  NText: passthrough('NText', 'span', 'n-text', ['depth', 'type', 'strong', 'tag']),
  NTag: passthrough('NTag', 'span', 'n-tag', ['type', 'size', 'color', 'round', 'bordered']),
  NAlert: passthrough('NAlert', 'div', 'n-alert', ['type', 'title', 'showIcon', 'bordered']),
  NEmpty: passthrough('NEmpty', 'div', 'n-empty', ['description', 'size']),
  NSpin: passthrough('NSpin', 'div', 'n-spin', ['show', 'size', 'stroke']),
  NResult: passthrough('NResult', 'div', 'n-result', ['status', 'title', 'description']),
  NBadge: passthrough('NBadge', 'span', 'n-badge', ['value', 'max', 'type']),
  NDivider: passthrough('NDivider', 'div', 'n-divider', ['titlePlacement']),
  NThing: passthrough('NThing', 'div', 'n-thing', ['title', 'description']),
  NList: passthrough('NList', 'div', 'n-list', ['bordered']),
  NListItem: passthrough('NListItem', 'div', 'n-list-item', []),
  NEllipsis: passthrough('NEllipsis', 'span', 'n-ellipsis', ['lineClamp', 'tooltip']),
  NAvatar: passthrough('NAvatar', 'span', 'n-avatar', ['src', 'size', 'round']),
  NImage: passthrough('NImage', 'img', 'n-image', ['src', 'width', 'height', 'previewDisabled']),

  // ---- 表单控件（都要 emit） ----
  NButton: {
    name: 'NButton',
    props: [
      'type',
      'size',
      'loading',
      'disabled',
      'quaternary',
      'secondary',
      'tertiary',
      'dashed',
      'circle',
      'round',
      'ghost',
      'text',
      'strong',
      'color',
      'attrType'
    ],
    emits: ['click'],
    setup(p: StubProps, ctx: { slots: Slots; emit: (e: string) => void }) {
      return () =>
        h(
          'button',
          {
            class: 'n-button',
            disabled: p.disabled || p.loading ? true : undefined,
            onClick: () => ctx.emit('click')
          },
          allSlots(ctx.slots)
        );
    }
  },
  NInput: {
    name: 'NInput',
    props: [
      'value',
      'placeholder',
      'disabled',
      'type',
      'rows',
      'readonly',
      'maxlength',
      'showCount',
      'clearable',
      'size',
      'status',
      'autosize',
      'loading'
    ],
    emits: ['update:value', 'keyup', 'keydown', 'blur', 'focus', 'input'],
    setup(p: StubProps, ctx: { slots: Slots; emit: (e: string, ...a: unknown[]) => void }) {
      return () =>
        h(
          'textarea',
          {
            class: 'n-input',
            value: p.value as string,
            disabled: p.disabled ? true : undefined,
            placeholder: p.placeholder as string,
            onInput: (e: Event) => ctx.emit('update:value', (e.target as HTMLTextAreaElement).value),
            onKeyup: (e: KeyboardEvent) => ctx.emit('keyup', e)
          },
          undefined
        );
    }
  },
  NInputNumber: {
    name: 'NInputNumber',
    props: ['value', 'min', 'max', 'step', 'placeholder', 'disabled', 'precision', 'showButton'],
    emits: ['update:value'],
    setup(p: StubProps, ctx: { emit: (e: string, ...a: unknown[]) => void }) {
      return () =>
        h('input', {
          class: 'n-input-number',
          type: 'number',
          value: p.value as number,
          onInput: (e: Event) => ctx.emit('update:value', Number((e.target as HTMLInputElement).value))
        });
    }
  },
  NSelect: {
    name: 'NSelect',
    props: [
      'value',
      'options',
      'placeholder',
      'multiple',
      'clearable',
      'disabled',
      'filterable',
      'remote',
      'size',
      'consistentMenuWidth',
      'maxTagCount'
    ],
    emits: ['update:value'],
    setup(p: StubProps, ctx: { emit: (e: string, ...a: unknown[]) => void }) {
      return () =>
        h(
          'select',
          {
            class: 'n-select',
            value: p.value as string,
            onChange: (e: Event) => {
              const v = (e.target as HTMLSelectElement).value;
              ctx.emit('update:value', p.multiple ? (v ? v.split(',') : []) : v);
            }
          },
          ((p.options ?? []) as Array<{ label?: string; value?: unknown }>).map(o =>
            h('option', { value: String(o.value) }, o.label ?? String(o.value))
          )
        );
    }
  },
  NSwitch: {
    name: 'NSwitch',
    props: ['value', 'disabled', 'size'],
    emits: ['update:value'],
    setup(p: StubProps, ctx: { emit: (e: string, ...a: unknown[]) => void }) {
      return () =>
        h('input', {
          class: 'n-switch',
          type: 'checkbox',
          checked: Boolean(p.value),
          onChange: (e: Event) => ctx.emit('update:value', (e.target as HTMLInputElement).checked)
        });
    }
  },
  NRate: {
    name: 'NRate',
    props: ['value', 'count', 'readonly', 'allowHalf', 'size'],
    emits: ['update:value'],
    setup(p: StubProps, ctx: { emit: (e: string, ...a: unknown[]) => void }) {
      return () =>
        h('input', {
          class: 'n-rate',
          type: 'number',
          value: p.value as number,
          onInput: (e: Event) => ctx.emit('update:value', Number((e.target as HTMLInputElement).value))
        });
    }
  },
  NColorPicker: {
    name: 'NColorPicker',
    props: ['value', 'showAlpha', 'modes', 'size', 'showPreview'],
    emits: ['update:value'],
    setup(p: StubProps, ctx: { emit: (e: string, ...a: unknown[]) => void }) {
      return () =>
        h('input', {
          class: 'n-color-picker',
          value: p.value as string,
          onInput: (e: Event) => ctx.emit('update:value', (e.target as HTMLInputElement).value)
        });
    }
  },
  NDatePicker: {
    name: 'NDatePicker',
    props: [
      'value',
      'formattedValue',
      'type',
      'valueFormat',
      'size',
      'clearable',
      'disabled',
      'placeholder',
      'isDateDisabled'
    ],
    emits: ['update:value', 'update:formatted-value'],
    setup(p: StubProps, ctx: { emit: (e: string, ...a: unknown[]) => void }) {
      return () =>
        h('input', {
          class: 'n-date-picker',
          value: (p.formattedValue ?? p.value ?? '') as string,
          onInput: (e: Event) => {
            const v = (e.target as HTMLInputElement).value;
            ctx.emit('update:formatted-value', v || null);
            ctx.emit('update:value', v || null);
          }
        });
    }
  },
  NForm: {
    name: 'NForm',
    props: ['model', 'rules', 'labelWidth', 'labelPlacement', 'requireMarkPlacement', 'showRequireMark'],
    setup(_p: StubProps, ctx: { slots: Slots; expose: (o: Record<string, unknown>) => void }) {
      // validate 可被测试置为 reject，用来覆盖提交失败的 catch 分支。
      // 注意必须走 ctx.expose —— setup 返回对象里的 render 会被当成 setup state 而不是渲染函数，
      // 那样整个表单内容会渲染成 <!---->。
      const validate = () => {
        formValidateState.calls += 1;
        if (formValidateState.shouldReject) return Promise.reject(new Error('validate failed'));
        return Promise.resolve();
      };
      ctx.expose({ validate });
      return () => h('form', { class: 'n-form' }, allSlots(ctx.slots));
    }
  },
  // NFormItem 要把 label 渲染成文本，否则断言「标签中文化」时 DOM 里根本没有标签
  NFormItem: {
    name: 'NFormItem',
    props: ['label', 'path', 'rule', 'required', 'showFeedback', 'validationStatus', 'feedback'],
    setup(p: StubProps, ctx: { slots: Slots }) {
      return () =>
        h('div', { class: 'n-form-item' }, [
          p.label !== undefined && p.label !== null
            ? h('label', { class: 'n-form-item__label' }, String(p.label))
            : null,
          ...allSlots(ctx.slots)
        ]);
    }
  },
  NFormItemGi: passthrough('NFormItemGi', 'div', 'n-form-item-gi', ['label', 'path', 'span']),

  // ---- 反馈 / 弹层 ----
  NModal: {
    name: 'NModal',
    props: ['show', 'preset', 'title', 'maskClosable', 'autoFocus', 'transformOrigin', 'style', 'class'],
    emits: ['update:show'],
    setup(p: StubProps, ctx: { slots: Slots; emit: (e: string, ...a: unknown[]) => void }) {
      return () =>
        p.show
          ? h('div', { class: 'n-modal' }, [
              ...allSlots(ctx.slots),
              h('button', { class: 'n-modal__close', onClick: () => ctx.emit('update:show', false) })
            ])
          : null;
    }
  },
  NDrawer: {
    name: 'NDrawer',
    props: ['show', 'width', 'placement', 'maskClosable'],
    emits: ['update:show'],
    setup(p: StubProps, ctx: { slots: Slots; emit: (e: string, ...a: unknown[]) => void }) {
      return () =>
        p.show
          ? h('div', { class: 'n-drawer' }, [
              ...allSlots(ctx.slots),
              h('button', { class: 'n-drawer__close', onClick: () => ctx.emit('update:show', false) })
            ])
          : null;
    }
  },
  NDrawerContent: passthrough('NDrawerContent', 'div', 'n-drawer-content', ['title', 'closable', 'nativeScrollbar']),
  /**
   * NPopconfirm 必须渲染 trigger 插槽，否则触发按钮根本不在 DOM 里；
   * 同时暴露一个 `.n-popconfirm__ok` 供测试点击触发 positive-click。
   *
   * 注意：**不要**把 onPositiveClick 声明成 prop。naive-ui 里它是 prop，
   * 但调用方两种写法都有（AdminCrud 用 `h(NPopconfirm, { onPositiveClick })`，
   * slot 页用 `@positive-click`）。只要不声明成 prop，Vue 会把 vnode 上的
   * `onPositiveClick` 当作 `positive-click` 的监听器，`emit('positive-click')` 一并覆盖两种写法。
   */
  NPopconfirm: {
    name: 'NPopconfirm',
    props: ['show', 'positiveText', 'negativeText'],
    emits: ['update:show', 'positive-click', 'negative-click'],
    setup(_p: StubProps, ctx: { slots: Slots; emit: (e: string) => void }) {
      return () =>
        h('span', { class: 'n-popconfirm' }, [
          ...allSlots(ctx.slots),
          h('button', { class: 'n-popconfirm__ok', onClick: () => ctx.emit('positive-click') }, 'ok')
        ]);
    }
  },
  NTooltip: passthrough('NTooltip', 'span', 'n-tooltip', ['trigger', 'placement']),
  NDropdown: passthrough('NDropdown', 'div', 'n-dropdown', ['options', 'trigger', 'placement']),
  NMenu: passthrough('NMenu', 'div', 'n-menu', ['options', 'value', 'collapsed']),

  // ---- 数据展示 ----
  /**
   * NDataTable 真的按 columns.render 渲染每一行，这样「行内按钮」在 DOM 里可点，
   * 表格页的交互分支才覆盖得到（否则只能断言 props.columns 的形状）。
   */
  NDataTable: {
    name: 'NDataTable',
    props: [
      'columns',
      'data',
      'loading',
      'pagination',
      'rowKey',
      'bordered',
      'size',
      'remote',
      'checkedRowKeys',
      'rowProps',
      'singleLine',
      'striped',
      'maxHeight'
    ],
    emits: ['update:checked-row-keys', 'update:page'],
    setup(p: StubProps, ctx: { emit: (e: string, ...a: unknown[]) => void }) {
      return () => {
        const cols = (p.columns ?? []) as Array<{ key?: string; render?: (row: unknown, i: number) => unknown }>;
        const rows = (p.data ?? []) as unknown[];
        return h(
          'div',
          { class: 'n-data-table' },
          rows.length
            ? rows.map((row, i) =>
                h(
                  'div',
                  {
                    class: 'n-data-table__row',
                    // 调一次 rowKey，让页面里 `rowKey ?? 'id'` 这类分支可覆盖
                    key: typeof p.rowKey === 'function' ? (p.rowKey as (r: unknown, i: number) => string)(row, i) : i
                  },
                  cols.map((col, ci) =>
                    h(
                      'div',
                      { class: 'n-data-table__cell', key: ci, 'data-col': col.key ?? ci },
                      col.render
                        ? (col.render(row, i) as never)
                        : String((row as Record<string, unknown>)[col.key ?? ''] ?? '')
                    )
                  )
                )
              )
            : [h('div', { class: 'n-data-table__empty' })]
        );
      };
    }
  },
  NPagination: {
    name: 'NPagination',
    props: ['page', 'pageCount', 'pageSize', 'itemCount', 'pageSlot', 'showQuickJumper', 'size'],
    emits: ['update:page', 'update:page-size'],
    setup(p: StubProps, ctx: { emit: (e: string, ...a: unknown[]) => void }) {
      return () =>
        h('div', { class: 'n-pagination' }, [
          h(
            'button',
            { class: 'n-pagination__next', onClick: () => ctx.emit('update:page', Number(p.page ?? 1) + 1) },
            'next'
          )
        ]);
    }
  },
  NSteps: passthrough('NSteps', 'div', 'n-steps', ['current', 'size', 'status', 'vertical']),
  NStep: passthrough('NStep', 'div', 'n-step', ['title', 'status', 'description']),
  NTimeline: passthrough('NTimeline', 'div', 'n-timeline', []),
  NTimelineItem: passthrough('NTimelineItem', 'div', 'n-timeline-item', ['title', 'time', 'type', 'lineType']),
  NDescriptions: passthrough('NDescriptions', 'div', 'n-descriptions', [
    'column',
    'labelPlacement',
    'bordered',
    'title'
  ]),
  NDescriptionsItem: passthrough('NDescriptionsItem', 'div', 'n-descriptions-item', ['label', 'span']),
  NTabs: {
    name: 'NTabs',
    props: ['value', 'type', 'animated', 'size', 'justifyContent', 'placement', 'tabsPadding'],
    emits: ['update:value'],
    setup(p: StubProps, ctx: { slots: Slots; emit: (e: string, ...a: unknown[]) => void }) {
      return () =>
        h('div', { class: 'n-tabs' }, [
          h('button', { class: 'n-tabs__switch', onClick: () => ctx.emit('update:value', '__next__') }, 'switch'),
          ...allSlots(ctx.slots)
        ]);
    }
  },
  NTabPane: passthrough('NTabPane', 'div', 'n-tab-pane', ['name', 'tab', 'disabled', 'displayDirective']),
  NProgress: passthrough('NProgress', 'div', 'n-progress', ['type', 'percentage', 'status', 'height', 'color']),
  NStatistic: passthrough('NStatistic', 'div', 'n-statistic', ['label', 'value']),
  NNumberAnimation: passthrough('NNumberAnimation', 'span', 'n-number-animation', ['from', 'to', 'duration']),
  NQrCode: passthrough('NQrCode', 'div', 'n-qr-code', ['value', 'size', 'errorCorrectionLevel']),
  NCountdown: {
    name: 'NCountdown',
    props: ['duration', 'active'],
    emits: ['finish'],
    setup: () => () => h('span', { class: 'n-countdown' })
  },
  NCode: passthrough('NCode', 'pre', 'n-code', ['code', 'language', 'wordWrap']),
  NCarousel: passthrough('NCarousel', 'div', 'n-carousel', ['autoplay', 'effect', 'interval']),
  NUpload: passthrough('NUpload', 'div', 'n-upload', ['fileList', 'customRequest', 'multiple', 'accept', 'max']),
  NUploadDragger: passthrough('NUploadDragger', 'div', 'n-upload-dragger', []),
  NSkeleton: passthrough('NSkeleton', 'div', 'n-skeleton', ['text', 'height', 'width', 'repeat']),
  NScrollbar: passthrough('NScrollbar', 'div', 'n-scrollbar', []),
  NWatermark: passthrough('NWatermark', 'div', 'n-watermark', ['content']),
  NGlobalStyle: passthrough('NGlobalStyle', 'div', 'n-global-style', []),
  NConfigProvider: passthrough('NConfigProvider', 'div', 'n-config-provider', [
    'theme',
    'themeOverrides',
    'locale',
    'dateLocale'
  ]),
  NMessageProvider: passthrough('NMessageProvider', 'div', 'n-message-provider', []),
  NDialogProvider: passthrough('NDialogProvider', 'div', 'n-dialog-provider', []),
  NLayout: passthrough('NLayout', 'div', 'n-layout', ['hasSider', 'position']),
  NLayoutSider: passthrough('NLayoutSider', 'div', 'n-layout-sider', ['collapsed', 'width', 'bordered']),
  NLayoutHeader: passthrough('NLayoutHeader', 'div', 'n-layout-header', []),
  NLayoutContent: passthrough('NLayoutContent', 'div', 'n-layout-content', []),
  NIcon: passthrough('NIcon', 'span', 'n-icon', ['component', 'size', 'color']),
  NBackTop: passthrough('NBackTop', 'div', 'n-back-top', ['visibilityHeight']),
  NAffix: passthrough('NAffix', 'div', 'n-affix', ['bottom']),
  NCheckbox: {
    name: 'NCheckbox',
    props: ['checked', 'value', 'disabled', 'label'],
    emits: ['update:checked'],
    setup(p: StubProps, ctx: { slots: Slots; emit: (e: string, ...a: unknown[]) => void }) {
      return () =>
        h('label', { class: 'n-checkbox' }, [
          h('input', {
            type: 'checkbox',
            checked: Boolean(p.checked),
            onChange: (e: Event) => ctx.emit('update:checked', (e.target as HTMLInputElement).checked)
          }),
          ...allSlots(ctx.slots)
        ]);
    }
  },
  NCheckboxGroup: passthrough('NCheckboxGroup', 'div', 'n-checkbox-group', ['value']),
  NRadio: passthrough('NRadio', 'label', 'n-radio', ['value', 'checked']),
  NRadioGroup: passthrough('NRadioGroup', 'div', 'n-radio-group', ['value']),
  NTree: passthrough('NTree', 'div', 'n-tree', [
    'data',
    'selectedKeys',
    'defaultExpandAll',
    'blockLine',
    'selectable',
    'cascade',
    'checkable',
    'checkedKeys'
  ]),
  NTreeSelect: passthrough('NTreeSelect', 'div', 'n-tree-select', ['value', 'options']),
  NCascader: passthrough('NCascader', 'div', 'n-cascader', ['value', 'options']),
  NSlider: {
    name: 'NSlider',
    props: ['value', 'min', 'max', 'step', 'range'],
    emits: ['update:value'],
    setup: (p: StubProps, ctx: { emit: (e: string, ...a: unknown[]) => void }) => () =>
      h('input', {
        class: 'n-slider',
        type: 'range',
        value: p.value as number,
        onInput: (e: Event) => ctx.emit('update:value', Number((e.target as HTMLInputElement).value))
      })
  },
  NTimePicker: passthrough('NTimePicker', 'input', 'n-time-picker', ['value', 'format']),
  NPopover: passthrough('NPopover', 'span', 'n-popover', ['trigger', 'placement']),
  NPopselect: passthrough('NPopselect', 'div', 'n-popselect', ['options', 'value']),
  NMarquee: passthrough('NMarquee', 'div', 'n-marquee', []),
  NLog: passthrough('NLog', 'div', 'n-log', ['log']),
  NCollapseTransition: passthrough('NCollapseTransition', 'div', 'n-collapse-transition', ['show']),
  NFlex: passthrough('NFlex', 'div', 'n-flex', ['vertical', 'justify', 'align', 'size', 'wrap']),
  NButtonGroup: passthrough('NButtonGroup', 'div', 'n-button-group', []),
  NInputGroup: passthrough('NInputGroup', 'div', 'n-input-group', []),
  NSplit: passthrough('NSplit', 'div', 'n-split', []),
  NSelectable: passthrough('NSelectable', 'div', 'n-selectable', []),
  NHeatmap: passthrough('NHeatmap', 'div', 'n-heatmap', []),
  NEquation: passthrough('NEquation', 'div', 'n-equation', [])
};

// ===========================================================================
// 统一 mount
// ===========================================================================
/**
 * 只取组件型 stub（过滤掉 useMessage / useDialog 这类函数导出）。
 *
 * 为什么必须注册到 `global.components`：
 *   项目里 `<NDataTable>` 这类标签**没有 import**，是 `unplugin-vue-components`
 *   在构建期按需注入的；而 `vitest.config.ts` 只挂了 `vue()`，没有这个插件，
 *   于是模板里的 N 组件在测试里全部解析失败（渲染成原生标签 `<ndatatable>`），
 *   `findComponent({ name: 'NDataTable' })` 自然一个都找不到。
 *   注册成挂载级局部组件就能解析到，且**不污染**同进程内的其它测试文件
 *   （不用 `config.global.components` 那种全局写法）。
 */
export const naiveComponents: Record<string, unknown> = Object.fromEntries(
  Object.entries(naiveStubs).filter(([, v]) => {
    const name = (v as { name?: unknown } | null)?.name;
    return typeof v === 'object' && v !== null && typeof name === 'string' && name.startsWith('N');
  })
);

/** 统一 mount：自动带上 naive stub 组件表 */
export function mountRsv(component: unknown, options: Record<string, any> = {}) {
  const extra = (options.global?.components ?? {}) as Record<string, unknown>;
  return vtMount(component as never, {
    ...options,
    global: {
      ...(options.global ?? {}),
      components: { ...naiveComponents, ...extra }
    }
  });
}

// ===========================================================================
// 门户 store 的真实文案兜底（视图断言文案时用）
// ===========================================================================
/** 供测试构造一个最小可用的 PortalConfig */
export function portalConfig(overrides: Record<string, unknown> = {}) {
  return {
    portalKey: 'booking',
    siteName: '预约中心',
    bizForm: 'booking',
    brandColor: '#0EA5E9',
    accentColor: '#22D3EE',
    colorTokens: {},
    navLabels: {},
    actionLabels: {},
    statusLabels: {},
    ...overrides
  };
}

/** 一个可写 ref，方便在测试里改后触发重渲染 */
export function useRef<T>(initial: T) {
  return ref(initial);
}
