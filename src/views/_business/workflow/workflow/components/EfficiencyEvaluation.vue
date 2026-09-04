<script setup lang="ts">
/**
 * 效率评价展示组件
 */
import { computed } from 'vue';
import { NSpace, NText, NRate, NTag } from 'naive-ui';

import { getLocale } from '@/utils/format';

interface EfficiencyData {
  score?: number;
  text?: string;
  color?: string;
  time?: string;
  evaluator?: string;
}

interface Props {
  data: EfficiencyData;
  readonly?: boolean;
  displayMode?: 'inline' | 'badge' | 'card';
  starSize?: number;
}

const props = withDefaults(defineProps<Props>(), {
  data: () => ({}),
  readonly: true,
  displayMode: 'inline',
  starSize: 16
});

const scoreTextMap: Record<number, { text: string; color: string }> = {
  1: { text: '极差', color: '#d03050' },
  2: { text: '较差', color: '#f0a020' },
  3: { text: '一般', color: '#2080f0' },
  4: { text: '满意', color: '#18a058' },
  5: { text: '非常满意', color: '#ff6b00' }
};

const scoreText = computed(() => {
  const score = props.data?.score || 0;
  return scoreTextMap[score]?.text || '-';
});

const scoreColor = computed(() => {
  if (props.data?.color) return props.data.color;
  const score = props.data?.score || 0;
  return scoreTextMap[score]?.color || '#999';
});

const displayText = computed(() => {
  return props.data?.text || scoreText.value;
});

function formatTime(time?: string): string {
  if (!time) return '';
  try {
    return new Date(time).toLocaleString(getLocale());
  } catch {
    return time;
  }
}
</script>

<template>
  <!-- badge 模式 -->
  <NTag
    v-if="displayMode === 'badge'"
    size="small"
    :style="{ backgroundColor: scoreColor, color: '#fff' }"
  >
    {{ displayText }}
  </NTag>

  <!-- card 模式 -->
  <div
    v-else-if="displayMode === 'card'"
    class="efficiency-card"
    :style="{ borderLeftColor: scoreColor }"
  >
    <NSpace vertical size="small">
      <NSpace align="center">
        <NRate :value="data?.score || 0" readonly :size="starSize" />
        <NText strong :style="{ color: scoreColor }">{{ displayText }}</NText>
      </NSpace>
      <NText v-if="data?.time" depth="3" style="font-size: 12px">
        评价时间：{{ formatTime(data.time) }}
      </NText>
      <NText v-if="data?.evaluator" depth="3" style="font-size: 12px">
        评价人：{{ data.evaluator }}
      </NText>
    </NSpace>
  </div>

  <!-- 默认 inline 模式 -->
  <NSpace v-else align="center" size="small">
    <NRate :value="data?.score || 0" readonly :size="starSize" />
    <NText strong :style="{ color: scoreColor }">{{ displayText }}</NText>
  </NSpace>
</template>
