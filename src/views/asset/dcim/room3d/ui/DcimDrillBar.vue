<script setup lang="ts">
// DCIM 分层下钻导航：可点 breadcrumb 返回任意上级 + 八级快捷切换。
// 依赖：pro-types（层级标签与顺序）。被依赖：DcimRoom3D.vue。
import { LEVEL_LABELS, LEVEL_ORDER } from '../pro-types';
import type { DcimLevel, DrillChange } from '../pro-types';

defineProps<{ level: DcimLevel; trail: DrillChange[] }>();
const emit = defineEmits<{
  (e: 'drill', level: DcimLevel): void;
  (e: 'back', index: number): void;
}>();
</script>

<template>
  <div class="pro-drill">
    <div class="pro-drill-crumbs">
      <button
        v-for="(item, i) in trail"
        :key="`${item.level}-${i}`"
        type="button"
        :class="{ current: i === trail.length - 1 }"
        :title="`返回${LEVEL_LABELS[item.level]}`"
        @click="emit('back', i)"
      >
        {{ LEVEL_LABELS[item.level] }}
        <span v-if="item.id">· {{ item.id }}</span>
      </button>
    </div>
    <div class="pro-drill-levels">
      <button
        v-for="lv in LEVEL_ORDER"
        :key="lv"
        type="button"
        :class="{ active: lv === level }"
        @click="emit('drill', lv)"
      >
        {{ LEVEL_LABELS[lv] }}
      </button>
    </div>
  </div>
</template>
