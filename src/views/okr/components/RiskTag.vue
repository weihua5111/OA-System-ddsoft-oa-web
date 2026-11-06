<script setup lang="ts">
/**
 * OKR 风险状态标签（三档）
 *
 * 20261106-chenweihua：档位词表换成后端 `HealthCheckEnum`（`healthy | attention | critical`）。
 * 旧的 `RiskLevel`（ON_TRACK/AT_RISK/OFF_TRACK 大写同义词）后端不存在；
 * 干预扫描 `GET /okr/intervention/scan` 返回的就是每条 KR 的 `health`，前端只做展示。
 *
 * 与 ConfidenceTag 严格分开：信心度是 owner 打卡自报的 `confidence`，
 * 健康档是系统按达成率/阻塞/停滞聚合出的 `health`，两者语义不同不可互相替代（架构设计 §4 已裁定）。
 * stalled 副标做成灰色而非风险色：停滞本身不是新风险，它只是「信号陈旧」的证据。
 */
import { computed } from 'vue';
import { HEALTH_CHECK_COLOR, HEALTH_CHECK_LABEL } from '@/types/api/okr';
import { OKR_FALLBACK_COLOR } from '@/views/okr/tokens';
import type { HealthCheck } from '@/types/api/okr';

const props = withDefaults(
  defineProps<{
    /** 健康档位（后端 `health` 列） */
    level: HealthCheck | string;
    /** 标签尺寸 */
    size?: 'tiny' | 'small' | 'medium';
    /** 停滞天数；>0 时叠加灰色「停滞 N 天」副标 */
    stalled?: number;
  }>(),
  { size: 'small', stalled: 0 }
);

/** 未知档位回退中性色，避免新枚举上线时前端渲染成白底白字 */
const FALLBACK_COLOR = OKR_FALLBACK_COLOR;

const label = computed(() => HEALTH_CHECK_LABEL[props.level as HealthCheck] ?? props.level);
const color = computed(() => HEALTH_CHECK_COLOR[props.level as HealthCheck] ?? FALLBACK_COLOR);
</script>

<template>
  <span class="okr-risk-tag" :class="`okr-risk-tag--${size}`">
    <i class="okr-risk-tag__dot" :style="{ background: color }" />
    <span class="okr-risk-tag__text" :style="{ color }">{{ label }}</span>
    <span v-if="stalled > 0" class="okr-risk-tag__stalled">停滞 {{ stalled }} 天</span>
  </span>
</template>

<style scoped>
.okr-risk-tag {
  display: inline-flex;
  align-items: center;
  gap: var(--okr-space-inline);
  border-radius: var(--okr-radius-badge);
  font-weight: 500;
  white-space: nowrap;
}

.okr-risk-tag--tiny {
  padding: 1px 6px;
  font-size: var(--okr-font-micro-size);
  line-height: var(--okr-font-micro-line);
}

.okr-risk-tag--small {
  padding: 2px 8px;
  font-size: 12px;
  line-height: 18px;
}

.okr-risk-tag--medium {
  padding: 4px 10px;
  font-size: 13px;
  line-height: 20px;
}

.okr-risk-tag__dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex: none;
}

.okr-risk-tag__text {
  font-weight: 500;
}

.okr-risk-tag__stalled {
  padding-left: var(--okr-space-inline);
  border-left: 1px solid var(--okr-border-strong);
  color: var(--okr-text-tertiary);
}
</style>
