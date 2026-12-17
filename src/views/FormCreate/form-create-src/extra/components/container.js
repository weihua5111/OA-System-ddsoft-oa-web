/**
 * 20261215-chenweihua：自研高阶组件 —— 容器类。
 *
 * 容器只负责「把子规则渲染进自己的结构」，子项怎么拖由设计器规则决定：
 *   - 父容器：children: '<子规则名>' + childrenLen，工具栏「添加子项」按钮自动可用；
 *   - 子项：drag: true + inside: true（与 elTabPane / col 同一套机制）。
 *
 * 分步表单的步骤标题由子面板自己向父级注册（provide/inject），
 * 这样设计器画布与运行时都不用去读规则树，两边口径一致。
 */
import { defineComponent, h, inject, onBeforeUnmount, provide, reactive, ref, watch } from 'vue';
import { ElButton, ElFormItem, ElStep, ElSteps } from 'element-plus';

const STEP_KEY = 'fc-step-form';

/* ------------------------------------------------------------------ 分步表单 */

export const FcStepForm = defineComponent({
  name: 'FcStepForm',
  props: {
    active: { type: Number, default: 0 },
    alignCenter: { type: Boolean, default: false },
    simple: { type: Boolean, default: false },
    showButtons: { type: Boolean, default: true },
    prevText: { type: String, default: '上一步' },
    nextText: { type: String, default: '下一步' },
    finishText: { type: String, default: '完成' }
  },
  // change：当前步骤变化（宿主可用于联动）；finish：最后一步点「完成」（宿主自行决定提交/校验）
  emits: ['change', 'finish'],
  setup(props, { slots, emit }) {
    const panes = ref([]);
    const current = ref(0);
    watch(
      () => props.active,
      v => {
        current.value = v;
      },
      { immediate: true }
    );
    provide(STEP_KEY, {
      panes,
      current,
      register(pane) {
        panes.value = [...panes.value, pane];
      },
      unregister(pane) {
        panes.value = panes.value.filter(item => item !== pane);
      }
    });

    const go = step => {
      const last = Math.max(0, panes.value.length - 1);
      const next = Math.min(Math.max(0, step), last);
      if (next === current.value) return;
      current.value = next;
      emit('change', next);
    };

    // 最后一步的按钮是「完成」：不能只是原地不动，要给出事件让宿主接管
    const onNext = () => {
      if (current.value >= panes.value.length - 1) {
        emit('finish');
        return;
      }
      go(current.value + 1);
    };

    return () =>
      h('div', { class: 'fc-step-form', style: 'width:100%' }, [
        h(
          ElSteps,
          { active: current.value, alignCenter: props.alignCenter, simple: props.simple, finishStatus: 'success' },
          () => panes.value.map(pane => h(ElStep, { key: pane.id, title: pane.title, description: pane.description }))
        ),
        h('div', { class: 'fc-step-body', style: 'margin-top:12px' }, slots.default ? slots.default() : []),
        props.showButtons
          ? h('div', { class: 'fc-step-actions', style: 'margin-top:12px;display:flex;gap:8px' }, [
              h(
                ElButton,
                { disabled: current.value === 0, onClick: () => go(current.value - 1) },
                () => props.prevText
              ),
              h(ElButton, { type: 'primary', onClick: onNext }, () =>
                current.value >= panes.value.length - 1 ? props.finishText : props.nextText
              )
            ])
          : null
      ]);
  }
});

export const FcStepPane = defineComponent({
  name: 'FcStepPane',
  props: {
    title: { type: String, default: '步骤' },
    description: { type: String, default: '' }
  },
  setup(props, { slots }) {
    const ctx = inject(STEP_KEY, null);
    const pane = reactive({
      id: `pane_${Math.random().toString(36).slice(2, 10)}`,
      title: '',
      description: ''
    });
    watch(
      () => [props.title, props.description],
      ([title, description]) => {
        pane.title = title;
        pane.description = description;
      },
      { immediate: true }
    );
    if (ctx) {
      ctx.register(pane);
      onBeforeUnmount(() => ctx.unregister(pane));
    }

    return () => {
      const index = ctx ? ctx.panes.value.indexOf(pane) : 0;
      const visible = !ctx || index === ctx.current.value;
      return h(
        'div',
        { class: 'fc-step-pane', style: visible ? '' : 'display:none' },
        slots.default ? slots.default() : []
      );
    };
  }
});

/* ------------------------------------------------------------------ 表单项容器 */

export const FcFormItem = defineComponent({
  name: 'FcFormItem',
  props: {
    label: { type: String, default: '' },
    labelWidth: { type: String, default: '' },
    required: { type: Boolean, default: false },
    tip: { type: String, default: '' }
  },
  setup(props, { slots }) {
    return () =>
      h(
        ElFormItem,
        { label: props.label, labelWidth: props.labelWidth || undefined, required: props.required },
        {
          default: () => [
            slots.default ? slots.default() : [],
            props.tip ? h('div', { style: 'color:#909399;font-size:12px;margin-top:4px' }, props.tip) : null
          ]
        }
      );
  }
});

/* ------------------------------------------------------------------ 插槽区域 */

export const FcSlotArea = defineComponent({
  name: 'FcSlotArea',
  props: {
    title: { type: String, default: '' },
    description: { type: String, default: '' },
    bordered: { type: Boolean, default: true },
    // 宿主表单可用同名插槽覆盖这块区域（rule.slot）
    slotName: { type: String, default: '' }
  },
  setup(props, { slots }) {
    // 宿主给了同名插槽就优先用宿主的（面板里的「宿主插槽名」这才真正生效）
    const body = () => {
      if (props.slotName && slots[props.slotName]) return slots[props.slotName]();
      return slots.default ? slots.default() : [];
    };
    return () =>
      h(
        'div',
        {
          class: 'fc-slot-area',
          style: props.bordered
            ? 'width:100%;border:1px dashed var(--el-border-color);border-radius:4px;padding:12px'
            : 'width:100%;padding:4px 0'
        },
        [
          props.title
            ? h('div', { class: 'fc-slot-area-title', style: 'font-weight:600;margin-bottom:8px' }, props.title)
            : null,
          props.description
            ? h('div', { style: 'color:#909399;font-size:12px;margin-bottom:8px' }, props.description)
            : null,
          h('div', { class: 'fc-slot-area-body' }, body())
        ]
      );
  }
});
