<script setup lang="ts">
// DCIM 巡检巡航与演示推演控制条：播放/暂停/停止/速度 + 三类推演及其免责标注。
// 依赖：pro-types。被依赖：DcimRoom3D.vue。
// 约束：推演结果始终展示 SIM_DISCLAIMER 来源标注，不冒充真实下发或真实台账变更。
import { SIM_LABELS } from '../pro-types';
import type { PatrolStep, SimResult, SimType } from '../pro-types';

defineProps<{
  playing: boolean;
  speed: number;
  step: PatrolStep | null;
  simResult: SimResult | null;
}>();
const emit = defineEmits<{
  (e: 'toggle'): void;
  (e: 'stop'): void;
  (e: 'speed', value: number): void;
  (e: 'simulate', type: SimType): void;
  (e: 'clear'): void;
}>();
const simTypes: SimType[] = ['rack-add', 'expand', 'power-off'];
const speeds = [0.5, 1, 2];
</script>

<template>
  <div class="pro-patrol">
    <div class="pro-patrol-row">
      <button type="button" class="pro-play" :class="{ active: playing }" @click="emit('toggle')">
        {{ playing ? '暂停巡检' : '播放巡检' }}
      </button>
      <button type="button" @click="emit('stop')">停止</button>
      <span class="pro-speed">
        <button v-for="s in speeds" :key="s" type="button" :class="{ active: speed === s }" @click="emit('speed', s)">
          {{ s }}x
        </button>
      </span>
      <span class="pro-step">
        {{ step ? `${step.index + 1}/${step.total} · ${step.label}` : '演示路线 · 待播放' }}
      </span>
    </div>
    <div class="pro-sim-row">
      <span class="pro-head">演示推演</span>
      <button v-for="t in simTypes" :key="t" type="button" @click="emit('simulate', t)">
        {{ SIM_LABELS[t] }}
      </button>
      <button v-if="simResult" type="button" @click="emit('clear')">清除预览</button>
    </div>
    <div v-if="simResult" class="pro-sim-result">
      <b>{{ simResult.title }}</b>
      <div v-for="(line, i) in simResult.lines" :key="i">{{ line }}</div>
      <span class="pro-demo-tag">{{ simResult.sourceLabel }}</span>
    </div>
  </div>
</template>
