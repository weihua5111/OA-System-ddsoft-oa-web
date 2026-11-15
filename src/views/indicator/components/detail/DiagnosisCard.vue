<script setup lang="ts">
/**
 * 指标在线动态监测 — 一句话诊断卡（规划文档 FE-P0-10 / C7）
 *
 * 依赖：@/types/api/indicator 的 DiagnosisCard
 * 被依赖：detail.vue
 * 约束：诊断结论由可解释规则拼装（见 data/analytics.ts 的 diagnose），不是黑盒模型；
 *       界面必须同时给出「证据」与「建议动作」，否则用户无法判断结论是否可信。
 */
import { computed } from 'vue';
import type { DiagnosisCard as Diagnosis } from '@/types/api/indicator';
import ImNoteTip from '@/views/indicator/components/ImNoteTip.vue';
import ImState from '@/views/indicator/components/ImState.vue';
import { LAMP_META } from '@/views/indicator/constants';

const props = defineProps<{ card: Diagnosis | null; loading?: boolean }>();

const severity = computed(() => {
  const key = props.card?.severity ?? 'normal';
  return { label: LAMP_META[key].label, color: LAMP_META[key].color };
});
</script>

<template>
  <NCard size="small" :bordered="false" class="im-diag">
    <template #header>
      <!-- 20261116-chenweihua：规则说明改为感叹号提示，鼠标悬浮才展示，避免长文案挤占标题行 -->
      <div class="im-diag__head">
        <span class="im-diag__title">智能诊断</span>
        <NTag size="small" :bordered="false" :style="{ color: severity.color, borderColor: severity.color }">
          {{ severity.label }}
        </NTag>
        <ImNoteTip text="规则透明：结论由偏离幅度、同比、连续期数与贡献分解拼装，可逐条核对" />
      </div>
    </template>

    <NSpin :show="loading">
      <template v-if="card">
        <p class="im-diag__summary">{{ card.summary }}</p>
        <div class="im-diag__cols">
          <div class="im-diag__col">
            <p class="im-diag__col-title">判断依据</p>
            <ul class="im-diag__list">
              <li v-for="(e, i) in card.evidences" :key="i">{{ e }}</li>
            </ul>
          </div>
          <div class="im-diag__col">
            <p class="im-diag__col-title">建议动作</p>
            <ul class="im-diag__list">
              <li v-for="(a, i) in card.actions" :key="i">{{ a }}</li>
            </ul>
          </div>
        </div>
      </template>
      <ImState v-else status="empty" text="当前数据不足以生成诊断结论" hint="需要至少一期实际值与计划值才能下结论" />
    </NSpin>
  </NCard>
</template>

<style scoped>
.im-diag__head {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  width: 100%;
}

.im-diag__title {
  font-size: 14px;
  font-weight: 600;
}

.im-diag__summary {
  margin: 0 0 12px;
  font-size: 14px;
  line-height: 1.7;
  color: rgb(var(--base-text-color));
}

.im-diag__cols {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.im-diag__col-title {
  margin: 0 0 6px;
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-diag__list {
  margin: 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  line-height: 1.6;
  color: rgb(var(--base-text-color) / 0.78);
}

@media (width <= 860px) {
  .im-diag__cols {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
