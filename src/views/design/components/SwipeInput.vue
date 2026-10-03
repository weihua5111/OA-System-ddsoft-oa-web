<script setup lang="ts">
import { computed, onMounted, ref, useSlots, watch } from 'vue';
import { isDefined, useMagicKeys, usePointerSwipe, useVModel } from '@vueuse/core';
import { toFixed } from '@/views/design/utils/common';
import useHandleActive from '@/views/design/hooks/useHandleActive';

const props = withDefaults(
  defineProps<{
    label?: string;
    modelValue?: number;
    modelEvent?: 'change' | 'input';
    step?: number;
    max?: number;
    min?: number;
  }>(),
  {
    modelEvent: 'change',
    step: 1
  }
);

const emit = defineEmits<{
  (e: 'update:modelValue', value: number | undefined): void;
  (e: 'change', value: number | undefined, ev: Event): void;
  (e: 'swipe', value: number | undefined, ev: Event): void;
}>();

// 20260328-开发-延迟到onMounted，避免Pinia 未就绪
let handleInput: (value: number) => number = v => v;

onMounted(() => {
  handleInput = useHandleActive().handleInput;
});

const slots = useSlots();

let lockWatch = false;

const numberValue = useVModel(props, 'modelValue', emit);

watch(
  numberValue,
  value => {
    if (lockWatch) return;
    if (value === undefined || value === null) return;
    const fixedValue = toFixed(value);
    if (Math.abs(numberValue.value - fixedValue) > 0.01) {
      lockWatch = true;
      numberValue.value = fixedValue;
      setTimeout(() => (lockWatch = false), 300);
    }
  },
  { immediate: true }
);

// 20260318-开发-处理 el-input-number 的 change 事件，将单位转换后触发 change 事件
// el-input-number 的 change 事件签名为：(cur: number | undefined, prev: number | undefined)
const change = (value: number | undefined, prev: number | undefined) => {
  if (value === undefined || value === null) return;
  const convertedValue = handleInput(value);
  emit('change', convertedValue, new Event('change'));
};

// 20260318-开发-处理滑动事件，确保用户输入数值后回车都能正确应用
// el-input-number 可能不直接支持 @keydown，使用 blur 事件作为回车方案
// Swipe
// const { shift, alt } = useMagicKeys()
// const labelRef = ref<HTMLElement>()
// const startValue = ref<number>()
// const { posStart, posEnd } = usePointerSwipe(labelRef, {
//   threshold: 0,
//   onSwipeStart: () => {
//     startValue.value = numberValue.value
//   },
//   onSwipe: (e) => {
//     // 检查startValue的值是否是数字，如果不是，返回函数
//     if (!isNumber(startValue.value)) return
//     // 根据props.step的值调整步长
//     let step = props.step
//     if (shift.value) step *= 10
//     if (alt.value) step /= 10
//     step = Math.max(step, 0.01)
//     // 根据鼠标拖动的距离计算新的值
//     let value = startValue.value + Math.round(posEnd.x - posStart.x) * step
//     // 如果props.min或props.max存在，则确保新值在指定范围内
//     if (isDefined(props.min) && value < props.min) value = props.min
//     if (isDefined(props.max) && value > props.max) value = props.max
//     // 四舍五入计算的值，并将十分位分配给numberValue
//     value = toFixed(value)
//     numberValue.value = value
//     // 调用swipe函数并传新值和事件对象
//     emit('swipe', value, e)
//   },
//   onSwipeEnd: (e) => {
//     emit('change', numberValue.value, e)
//     startValue.value = undefined
//   },
// })

// const hasLabel = computed(() => !!props.label || !!slots.label)
</script>

<template>
  <ElInputNumber
    v-model="numberValue"
    class="swipe-input"
    :step="step"
    :max="max"
    :min="min"
    :controls="false"
    :label="label"
    @change="change"
  ></ElInputNumber>
</template>

<style scoped lang="scss">
.swipe-input {
  :deep(.el-input__wrapper) {
    padding: 1px;
  }
  :deep(.el-input__prefix-inner) {
    margin: 0;
    width: 25px;
  }
  :deep(.label-ref) {
    margin: 0;
  }
}
</style>
