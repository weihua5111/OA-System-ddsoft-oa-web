<script setup lang="ts">
/**
 * 渐变编辑器
 *
 * 把现有的"纯 CSS 手写 linear-gradient(...)"升级为可视化编辑：
 *   - 起始色 / 结束色：通过取色器选择
 *   - 方向：常用 8 方向下拉 + 精确角度滑杆
 * 最终把编辑结果序列化为标准的 linear-gradient 字符串回写到主题设置，
 * 因此后端存储的仍是原本的 gradient 字段，无需改动表结构。
 *
 * 兼容旧数据：父组件传入的历史渐变值（可能是带中间色阶的 3 色渐变）会被解析，
 * 取首/尾两色与角度回填，保证回显不丢。
 */
import { computed, ref, watch } from 'vue';
import { $t } from '@/locales';

const props = defineProps<{
  /** 当前渐变 CSS 值（如 linear-gradient(135deg, #667eea 0%, #764ba2 100%)） */
  value: string;
  /** 预设渐变数组，点击直接应用 */
  presets?: string[];
}>();

const emit = defineEmits<{
  (e: 'update:value', gradient: string): void;
}>();

defineOptions({ name: 'GradientEditor' });

/** 常用方向 -> 角度 映射（CSS 角度语义：0deg=向上，90deg=向右，顺时针） */
const DIRECTION_ANGLES: Record<string, number> = {
  bottom: 180,
  top: 0,
  right: 90,
  left: 270,
  bottomRight: 135,
  bottomLeft: 225,
  topRight: 45,
  topLeft: 315
};

/** 方向下拉选项（含自定义） */
const directionOptions = computed(() => [
  ...Object.keys(DIRECTION_ANGLES).map(key => ({
    label: $t(`theme.general.gradientEditor.dirOptions.${key}`),
    value: key
  })),
  { label: $t('theme.general.gradientEditor.custom'), value: 'custom' }
]);

/** 内部编辑状态 */
const startColor = ref('#667eea');
const endColor = ref('#764ba2');
const angle = ref(135);

let syncing = false; // 防止 props 回填与内部编辑互相触发形成循环
let lastEmitted = ''; // 记录最近一次对外输出的值，值未变化则不重复提交

/**
 * 从历史 gradient CSS 字符串中解析出起始色 / 结束色 / 角度
 */
function parseGradient(gradient: string) {
  const angleMatch = gradient.match(/linear-gradient\s*\(\s*([0-9.]+)\s*deg/i);
  const angleVal = angleMatch ? Math.round(Number(angleMatch[1])) : 135;
  // 匹配 hex / rgba / rgb / hsla / hsl 颜色，按出现顺序取前两个
  const colorRegex = /(?:#[0-9a-fA-F]{3,8}|rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*(?:,\s*[\d.]+)?\s*\)|hsla?\([^)]*\))/gi;
  const colors = gradient.match(colorRegex) || [];
  return {
    angle: Number.isNaN(angleVal) ? 135 : angleVal,
    color1: colors[0] || '#667eea',
    color2: colors[colors.length - 1] || '#764ba2'
  };
}

/**
 * 由内部状态生成 linear-gradient 字符串
 */
function buildGradient(): string {
  return `linear-gradient(${angle.value}deg, ${startColor.value} 0%, ${endColor.value} 100%)`;
}

/** 当前角度命中的预设方向（未命中则回退自定义，交给角度滑杆精确控制） */
const currentDirection = computed(() => {
  const key = Object.keys(DIRECTION_ANGLES).find(k => DIRECTION_ANGLES[k] === angle.value % 360);
  return key || 'custom';
});

/** 选择方向时写回对应角度 */
function handleDirectionChange(dir: string) {
  if (dir === 'custom') return;
  angle.value = DIRECTION_ANGLES[dir];
}

/** 点击预设：直接应用该渐变 */
function applyPreset(preset: string) {
  emit('update:value', preset);
}

// 内部色值 / 角度变化 -> 序列化并回写父组件 value
watch(
  [startColor, endColor, angle],
  () => {
    if (syncing) return;
    const next = buildGradient();
    if (next === lastEmitted) return;
    syncing = true;
    lastEmitted = next;
    emit('update:value', next);
    syncing = false;
  },
  { deep: true }
);

// 外部 value 变化（预设点击 / 后端同步回填）-> 解析进内部状态
watch(
  () => props.value,
  val => {
    if (!val || syncing) return;
    const parsed = parseGradient(val);
    lastEmitted = val;
    syncing = true;
    startColor.value = parsed.color1;
    endColor.value = parsed.color2;
    angle.value = parsed.angle;
    syncing = false;
  },
  { immediate: true }
);
</script>

<template>
  <div class="flex-col-stretch gap-8px">
    <!-- 预设色块 -->
    <div v-if="presets && presets.length" class="flex flex-wrap gap-6px">
      <div
        v-for="preset in presets"
        :key="preset"
        class="h-24px w-24px cursor-pointer border border-primary/10 rounded-4px transition-transform hover:scale-110"
        :style="{ background: preset }"
        :class="{ 'ring-2 ring-primary': value === preset }"
        role="button"
        tabindex="0"
        @click="applyPreset(preset)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      />
    </div>

    <!-- 起始色 / 结束色取色器 -->
    <div class="flex-y-center justify-between">
      <span class="text-12px text-base-text">{{ $t('theme.general.gradientEditor.startColor') }}</span>
      <NColorPicker v-model:value="startColor" size="small" style="width: 120px" :show-alpha="false" />
    </div>
    <div class="flex-y-center justify-between">
      <span class="text-12px text-base-text">{{ $t('theme.general.gradientEditor.endColor') }}</span>
      <NColorPicker v-model:value="endColor" size="small" style="width: 120px" :show-alpha="false" />
    </div>

    <!-- 渐变方向 -->
    <div class="flex-y-center justify-between">
      <span class="text-12px text-base-text">{{ $t('theme.general.gradientEditor.direction') }}</span>
      <NSelect
        :value="currentDirection"
        :options="directionOptions"
        size="small"
        class="w-120px"
        @update:value="handleDirectionChange"
      />
    </div>

    <!-- 精确角度 -->
    <div class="flex-y-center justify-between">
      <span class="text-12px text-base-text">{{ $t('theme.general.gradientEditor.angle') }}</span>
      <NSlider v-model:value="angle" :min="0" :max="360" :step="1" class="w-120px" />
    </div>
  </div>
</template>

<style scoped></style>
