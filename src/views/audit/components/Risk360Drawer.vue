<script setup lang="ts">
// 风险 360° 侧栏：把单条风险的责任、偏好、控制与评估历史聚合到一处，让热力图下钻能支撑判断而非只列明细。
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDrawer, NDrawerContent, NEmpty, NTag } from 'naive-ui';
import {
  DIMENSION_MAP,
  EFFECTIVENESS_MAP,
  RISK_LEVEL_MAP,
  RISK_STATUS_MAP,
  STRATEGY_MAP,
  calcLevel,
  levelTagType
} from '../constants';
import type { Control, RcmItem, Risk, RiskAssessment } from '../types';
import DefenseLineTag from './DefenseLineTag.vue';

const props = defineProps<{
  show: boolean;
  risk: Risk | null;
  assessments: RiskAssessment[];
  rcmItems: RcmItem[];
  controls: Control[];
}>();

const emit = defineEmits<{ (e: 'close'): void }>();
const router = useRouter();

const linkedItems = computed(() =>
  props.risk ? props.rcmItems.filter(i => i.riskId === props.risk!.id || i.riskCode === props.risk!.code) : []
);

const linkedControls = computed(() => {
  const ids = new Set(linkedItems.value.map(i => i.controlId));
  return props.controls.filter(c => ids.has(c.id));
});

const history = computed(() =>
  props.risk
    ? props.assessments
        .filter(a => a.riskId === props.risk!.id || a.riskCode === props.risk!.code)
        .sort((a, b) => String(b.assessedAt).localeCompare(String(a.assessedAt)))
        .slice(0, 5)
    : []
);

// 偏好判定与风险等级、控制测试结论分属不同口径，不能用同一套 NTag type 表意。
const tolerance = computed(() => {
  if (!props.risk) return '';
  const level = calcLevel(props.risk.residualScore);
  if (level === 'CRITICAL' || level === 'HIGH') return 'BREACH';
  if (level === 'MEDIUM') return 'NEAR';
  return 'WITHIN';
});

function assuranceCode(effectiveness: string): string {
  if (effectiveness === 'EFFECTIVE' || effectiveness === 'PARTIAL' || effectiveness === 'INEFFECTIVE') {
    return effectiveness;
  }
  return 'PENDING';
}

const reduction = computed(() => {
  if (!props.risk || !props.risk.inherentScore) return 0;
  return Math.round(((props.risk.inherentScore - props.risk.residualScore) / props.risk.inherentScore) * 100);
});

function goRisk(): void {
  if (!props.risk) return;
  router.push(`/audit/risk/list?keyword=${encodeURIComponent(props.risk.code)}`);
  emit('close');
}
</script>

<template>
  <NDrawer :show="show" :width="460" @update:show="(v: boolean) => !v && emit('close')">
    <NDrawerContent title="风险 360° 视图" closable>
      <div v-if="risk" class="r360">
        <div class="block">
          <div class="ident">
            <span class="code">{{ risk.code }}</span>
            <NTag size="small" :bordered="false" :type="levelTagType(risk.riskLevel)">
              {{ RISK_LEVEL_MAP[risk.riskLevel] || risk.riskLevel }}
            </NTag>
            <DefenseLineTag v-if="tolerance" kind="RISK_APPETITE" :code="tolerance" />
          </div>
          <div class="name">{{ risk.name }}</div>
          <div class="meta">
            {{ DIMENSION_MAP[risk.dimension] || risk.dimension }} · {{ RISK_STATUS_MAP[risk.status] || risk.status }} ·
            {{ risk.isKey ? '关键风险' : '一般风险' }}
          </div>
        </div>

        <div class="block">
          <div class="label">分值移动（固有 → 剩余）</div>
          <div class="move">
            <div>
              <span class="move-k">固有</span>
              <span class="move-v">
                {{ risk.inherentLikelihood }}×{{ risk.inherentImpact }} = {{ risk.inherentScore }}
              </span>
            </div>
            <span class="arrow">→</span>
            <div>
              <span class="move-k">剩余</span>
              <span class="move-v strong">
                {{ risk.residualLikelihood }}×{{ risk.residualImpact }} = {{ risk.residualScore }}
              </span>
            </div>
          </div>
          <div class="note">
            控制降幅 {{ reduction }}%；偏好口径：剩余分 ≥20 重大、≥12 较大判超容忍，6–11 需关注，其余在偏好内。
          </div>
        </div>

        <div class="block">
          <div class="label">责任与应对</div>
          <div class="kv">
            <span>责任人</span>
            <b>{{ risk.ownerName || '未指派' }}</b>
          </div>
          <div class="kv">
            <span>应对策略</span>
            <b>{{ STRATEGY_MAP[risk.strategy || ''] || '未登记' }}</b>
          </div>
          <div class="kv">
            <span>下次复核</span>
            <b>{{ risk.nextReviewAt || '未登记' }}</b>
          </div>
          <div class="kv">
            <span>最近评估</span>
            <b>{{ risk.lastAssessAt || '未登记' }}</b>
          </div>
        </div>

        <div class="block">
          <div class="label">关联控制（RCM 矩阵）</div>
          <ul v-if="linkedControls.length" class="list">
            <li v-for="c in linkedControls" :key="c.id">
              <div class="list-title">
                <span class="code">{{ c.code }}</span>
                {{ c.name }}
                <NTag v-if="c.isKey" size="tiny" :bordered="false" type="warning">关键</NTag>
              </div>
              <div class="list-meta">
                设计：
                <DefenseLineTag
                  kind="IA_ASSURANCE"
                  :code="assuranceCode(c.designEffectiveness)"
                  :text="EFFECTIVENESS_MAP[c.designEffectiveness] || c.designEffectiveness"
                />
                · 运行：
                <DefenseLineTag
                  kind="IA_ASSURANCE"
                  :code="assuranceCode(c.operatingEffectiveness)"
                  :text="EFFECTIVENESS_MAP[c.operatingEffectiveness] || c.operatingEffectiveness"
                />
                · 责任：{{ c.ownerName || '未指派' }}
              </div>
            </li>
          </ul>
          <NEmpty v-else description="当前 RCM 未关联控制" size="small" />
        </div>

        <div class="block">
          <div class="label">近 5 次评估趋势</div>
          <ul v-if="history.length" class="list">
            <li v-for="a in history" :key="a.id">
              <div class="list-title">
                <span class="num">{{ a.assessedAt }}</span>
                <span class="num">{{ a.residualScore }} 分</span>
                <NTag size="tiny" :bordered="false" :type="levelTagType(a.riskLevel)">
                  {{ RISK_LEVEL_MAP[a.riskLevel] || a.riskLevel }}
                </NTag>
              </div>
              <div class="list-meta">{{ a.assessorName || a.assessor || '未记录评估人' }} · {{ a.assessPeriod }}</div>
              <div v-if="a.conclusion" class="list-note">{{ a.conclusion }}</div>
            </li>
          </ul>
          <NEmpty v-else description="暂无历史评估记录" size="small" />
        </div>

        <div class="footer">
          <NButton size="small" @click="goRisk">在风险库中查看</NButton>
        </div>
      </div>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.r360 {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.block {
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 14px;
}
.ident {
  display: flex;
  align-items: center;
  gap: 8px;
}
.code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.name {
  margin-top: 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.meta,
.note,
.list-meta,
.list-note {
  font-size: 11px;
  line-height: 1.6;
  color: var(--pv-muted);
}
.meta,
.note {
  margin-top: 4px;
}
.label {
  margin-bottom: 10px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text-2);
}
.move {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.move-k {
  margin-right: 6px;
  color: var(--pv-muted);
}
.move-v {
  font-variant-numeric: tabular-nums;
}
.move-v.strong {
  font-weight: 600;
  color: var(--pv-text);
}
.arrow {
  color: var(--pv-muted);
}
.kv {
  display: flex;
  justify-content: space-between;
  padding: 4px 0;
  font-size: 12px;
  color: var(--pv-muted);
}
.kv b {
  font-weight: 500;
  color: var(--pv-text-2);
}
.list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.list li {
  padding: 8px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.list li:last-child {
  border-bottom: 0;
  padding-bottom: 0;
}
.list-title {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 12px;
  color: var(--pv-text);
}
.list-meta,
.list-note {
  margin-top: 3px;
}
.num {
  font-variant-numeric: tabular-nums;
}
.footer {
  display: flex;
  justify-content: flex-end;
}
</style>
