<script setup lang="ts">
// 三道防线口径徽章：用四套不同的视觉结构区分互不等价的判定，避免共用 NTag type 造成语义混同。
import { computed } from 'vue';
import {
  type DefenseLineKind,
  defenseLineClass,
  defenseLineExplanation,
  defenseLineKindLabel,
  defenseLineLabel
} from '../constants/defense-lines';

const props = withDefaults(
  defineProps<{
    kind: DefenseLineKind;
    code: string;
    showKind?: boolean;
    // 仅在页面已有业务词需保持原文时覆盖显示文字，口径仍由 kind/code 决定
    text?: string;
  }>(),
  { showKind: false, text: '' }
);

const label = computed(() => props.text || defenseLineLabel(props.kind, props.code));
const tokenClass = computed(() => defenseLineClass(props.kind, props.code));
const title = computed(
  () => `${defenseLineKindLabel(props.kind)} · ${label.value}：${defenseLineExplanation(props.kind)}`
);
</script>

<template>
  <span class="dl-tag" :class="[`dl-kind-${kind}`, tokenClass]" :title="title">
    <span v-if="kind === 'IC_DEFECT' || kind === 'RISK_APPETITE'" class="dl-mark" aria-hidden="true" />
    <span v-if="showKind" class="dl-kind-label">{{ defenseLineKindLabel(kind) }}</span>
    <span class="dl-text">{{ label }}</span>
  </span>
</template>

<style scoped>
.dl-tag {
  --dl-mark: var(--pv-muted);
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 7px;
  border: 1px solid transparent;
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
  font-weight: 500;
  line-height: 18px;
  white-space: nowrap;
}
.dl-kind-label {
  padding-right: 4px;
  border-right: 1px solid var(--pv-border-soft);
  font-weight: 400;
  color: var(--pv-muted);
}
.dl-text {
  color: var(--pv-text-2);
}

/* 内控缺陷：无描边浅底＋深字，方点只承担分类，不叠彩底彩框 */
.dl-kind-IC_DEFECT {
  background: var(--pv-fill);
}
.dl-kind-IC_DEFECT .dl-text {
  color: var(--pv-text);
}
.dl-kind-IC_DEFECT .dl-mark {
  width: 6px;
  height: 6px;
  border-radius: 0;
  background: var(--dl-mark);
}

/* 合规义务判断：发丝线描边＋透底，不借底色表意 */
.dl-kind-COMPLIANCE_JUDGEMENT {
  border-color: var(--dl-mark);
  background: transparent;
  padding: 0 6px;
}

/* 风险偏好：中性发丝框＋点位标记，与缺陷方点区分 */
.dl-kind-RISK_APPETITE {
  border-color: var(--pv-border-soft);
  background: transparent;
}
.dl-kind-RISK_APPETITE .dl-mark {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--dl-mark);
}

/* 内审独立确认：双底划线，不填充、不描边 */
.dl-kind-IA_ASSURANCE {
  border: 0;
  border-bottom: 3px double var(--dl-mark);
  background: transparent;
  padding: 0 2px;
}

/* 色标类按口径隔离命名，颜色全部走 --pv-* 变量 */
.dl-ic-major {
  --dl-mark: var(--pv-error);
}
.dl-ic-important {
  --dl-mark: var(--pv-warning);
}
.dl-ic-general {
  --dl-mark: var(--pv-primary);
}
.dl-cj-compliant {
  --dl-mark: var(--pv-success);
}
.dl-cj-noncompliant {
  --dl-mark: var(--pv-error);
}
.dl-cj-na {
  --dl-mark: var(--pv-muted);
}
.dl-ra-within {
  --dl-mark: var(--pv-success);
}
.dl-ra-near {
  --dl-mark: var(--pv-warning);
}
.dl-ra-breach {
  --dl-mark: var(--pv-error);
}
.dl-ia-effective {
  --dl-mark: var(--pv-success);
}
.dl-ia-partial {
  --dl-mark: var(--pv-warning);
}
.dl-ia-ineffective {
  --dl-mark: var(--pv-error);
}
.dl-ia-pending {
  --dl-mark: var(--pv-info);
}
</style>
