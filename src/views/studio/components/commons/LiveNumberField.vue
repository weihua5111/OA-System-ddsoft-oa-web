<script setup lang="ts">
/**
 * 20261215
 * 几何数值框（X/Y/W/H）：拖动 / 缩放手势中实时回显，其余时间回显 store 里的值。
 *
 * 为什么不直接让 StylePanel 的 `view` 读实时盒子：
 * `view` 是整个面板的回显源，它一变就是整块面板重渲染（含填充/描边等已展开分组）。
 * 拖拽帧里每帧写一次实时盒子，若由 `view` 读，面板每帧整块重算；
 * 改由这个小组件自己读 transient，只有它自己重渲染，父面板的依赖图完全不受影响。
 *
 * 取值规则：
 *   1. 没有进行中的手势 → 用父组件给的 modelValue（store 值）。
 *   2. 手势主对象就是本节点 → 用实时盒子（含吸附/取整后的最终值）。
 *   3. 批量拖动的其余成员 → 只有位移：起始坐标 + 累计位移；宽高不变，仍回显 store 值。
 *   4. 缩放手势只动主对象，其余成员一律回显 store 值。
 *
 * 依赖：stores/transient.ts、components/commons/NumberField.vue
 * 被依赖：components/panels/StylePanel.vue
 * 约束：只读 transient，不写任何 store；commit / adjust 原样转发给父组件。
 */

import { computed } from 'vue';
import { useTransientStore } from '../../stores';
import NumberField from './NumberField.vue';

const props = withDefaults(
  defineProps<{
    /** store 里的当前值（手势外回显它） */
    modelValue: number;
    label: string;
    /** 本字段对应的节点 id */
    nodeId: string;
    field: 'left' | 'top' | 'width' | 'height';
    mixed?: boolean;
    min?: number;
    max?: number;
    disabled?: boolean;
  }>(),
  {
    mixed: false,
    disabled: false,
    min: undefined,
    max: undefined
  }
);

const emit = defineEmits<{
  commit: [value: number];
  adjust: [delta: number];
}>();

defineOptions({ name: 'StudioLiveNumberField' });

const transient = useTransientStore();

/** 手势中的实时值；null = 回显 store 值 */
const live = computed<number | null>(() => {
  const preview = transient.dragPreview;
  if (!preview) return null;
  if (preview.id === props.nodeId) return preview[props.field];
  if (props.field !== 'left' && props.field !== 'top') return null;
  const start = transient.primaryStart;
  if (!start) return null;
  const member = transient.members.find(item => item.id === props.nodeId);
  if (!member) return null;
  return props.field === 'left'
    ? member.startLeft + (preview.left - start.left)
    : member.startTop + (preview.top - start.top);
});

const shown = computed(() => (live.value === null ? props.modelValue : live.value));
/** 有实时值就一定是具体数，不再显示「混合」 */
const shownMixed = computed(() => (live.value === null ? props.mixed : false));
</script>

<template>
  <NumberField
    :model-value="shown"
    :label="label"
    :mixed="shownMixed"
    :min="min"
    :max="max"
    :disabled="disabled"
    @commit="emit('commit', $event)"
    @adjust="emit('adjust', $event)"
  />
</template>
