<script setup lang="ts">
/**
 * OKR · 打卡页的待打卡 KR 卡片
 *
 * 20261106-chenweihua：从 checkin/index.vue 拆出，为的是让打卡页守住「新增 .vue ≤500 行」。
 * 卡片只吃现成的达成度、趋势点与「距上次打卡天数」，不自己算周次 ——
 * 周次口径必须由页面按 KR 所属周期统一给，两处各算就会出现「卡片显示第 8 周、提交按第 9 周」。
 */
import { computed } from 'vue';
import OkrTitleLink from '@/views/okr/components/OkrTitleLink.vue';
import KrWeightBar from '@/views/okr/components/KrWeightBar.vue';
import { PLACEHOLDER, enumLabel, formatMetricValue, formatWeight } from '@/views/okr/utils/format';
import { krProgressPercent } from '@/views/okr/utils/score';
import { KR_TYPE_LABEL } from '@/types/api/okr';
import type { OkrKeyResult } from '@/types/api/okr';

const props = withDefaults(
  defineProps<{
    /** 卡片对应的 KR */
    kr: OkrKeyResult;
    /** 近三次打卡的达成度折线（页面算好传入，SVG viewBox 固定 64x20） */
    points: string;
    /** 距上次打卡天数；null = 本周首次打卡，显示「首次」而不是 0 天 */
    days: number | null;
    /** 是否为右侧表单当前选中的 KR */
    active?: boolean;
  }>(),
  { active: false }
);

const emit = defineEmits<{ (e: 'select'): void }>();

const achievement = computed(() => krProgressPercent(props.kr));
</script>

<template>
  <li class="okr-card" :class="{ 'okr-card--active': active }" @click="emit('select')">
    <div class="okr-card__head">
      <OkrTitleLink :id="kr.id" :label="kr.title" type="kr" link-class="okr-card__title" />
      <span class="okr-card__badge">{{ enumLabel(KR_TYPE_LABEL, kr.krType) }}</span>
    </div>

    <p class="okr-card__meta">
      {{ kr.ownerName || PLACEHOLDER }} · 目标 {{ formatMetricValue(kr.targetValue, kr.unit) }}
      <span class="okr-card__dot">·</span>
      当前 {{ formatMetricValue(kr.currentValue, kr.unit) }}
    </p>

    <KrWeightBar
      :weight="kr.weight"
      :achievement="achievement"
      :start-value="kr.startValue"
      :target-value="kr.targetValue"
      :current-value="kr.currentValue"
      :direction="kr.direction"
      compact
    />

    <!-- 卡片底栏：权重 / 达成率 / 距上次打卡天数 + 近三次趋势 -->
    <div class="okr-card__foot">
      <span class="okr-card__stat">
        <span class="okr-card__stat-label">权重</span>
        <span class="okr-card__stat-value">{{ formatWeight(kr.weight) }}</span>
      </span>
      <span class="okr-card__stat">
        <span class="okr-card__stat-label">达成率</span>
        <span class="okr-card__stat-value">{{ achievement }}%</span>
      </span>
      <span class="okr-card__stat">
        <span class="okr-card__stat-label">距上次打卡</span>
        <span class="okr-card__stat-value">{{ days === null ? '首次' : `${days} 天` }}</span>
      </span>
      <svg class="okr-card__spark" viewBox="0 0 64 20" preserveAspectRatio="none">
        <polyline :points="points" fill="none" stroke="var(--okr-primary)" stroke-width="1.5" />
      </svg>
    </div>
  </li>
</template>
