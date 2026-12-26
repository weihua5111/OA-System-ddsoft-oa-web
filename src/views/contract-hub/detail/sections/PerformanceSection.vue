<script setup lang="ts">
/**
 * 详情分区：履约、里程碑与验收
 *
 * 依赖：ContractDetail（milestones/deliverables）
 * 被依赖：详情编排页
 * 约束：整体进度按权重加权 Σ(progress×weight)/Σweight，权重全 0 退化算术平均；
 *       交付物验收状态与里程碑联动，不写死进度。
 */
import { computed } from 'vue';
import { NTag } from 'naive-ui';
import type { ContractDetail } from '../../model/types';

const props = defineProps<{ detail: ContractDetail }>();

const milestoneMeta = {
  pending: { label: '未开始', type: 'default' as const },
  doing: { label: '进行中', type: 'info' as const },
  done: { label: '已完成', type: 'success' as const },
  delayed: { label: '已延期', type: 'error' as const }
};
const acceptMeta = {
  pending: { label: '待验收', type: 'warning' as const },
  accepted: { label: '已验收', type: 'success' as const },
  rejected: { label: '验收未过', type: 'error' as const }
};

/** 加权进度：权重全 0 时退化为算术平均，避免除零得到 NaN */
const weightedProgress = computed(() => {
  const list = props.detail.milestones;
  if (!list.length) return 0;
  const totalWeight = list.reduce((s, m) => s + m.weight, 0);
  if (totalWeight === 0) return Math.round(list.reduce((s, m) => s + m.progress, 0) / list.length);
  return Math.round(list.reduce((s, m) => s + m.progress * m.weight, 0) / totalWeight);
});

const doneCount = computed(() => props.detail.milestones.filter(m => m.status === 'done').length);
const delayCount = computed(() => props.detail.milestones.filter(m => m.status === 'delayed').length);
</script>

<template>
  <div class="detail-section">
    <div class="ch-panel">
      <div class="ch-panel-head">
        <h3 class="ch-panel-title">履约概览</h3>
        <span class="ch-panel-extra">
          里程碑 {{ detail.milestones.length }} 个 · 完成 {{ doneCount }} · 延期 {{ delayCount }} · 质保
          {{ detail.warrantyMonths }} 个月
        </span>
      </div>
      <div class="progress-head">
        <span>加权整体进度</span>
        <strong class="ch-num">{{ weightedProgress }}%</strong>
      </div>
      <div class="progress-track">
        <div class="progress-fill" :style="{ width: `${weightedProgress}%` }" />
      </div>
      <p class="formula">计算口径：Σ(里程碑进度 × 权重) / Σ权重；权重全为 0 时取算术平均。</p>
    </div>

    <div class="ch-panel">
      <div class="ch-panel-head">
        <h3 class="ch-panel-title">里程碑</h3>
        <span class="ch-panel-extra">计划与实际对照</span>
      </div>
      <table class="data-table">
        <thead>
          <tr>
            <th>里程碑</th>
            <th>权重</th>
            <th>进度</th>
            <th>计划开始</th>
            <th>计划完成</th>
            <th>实际完成</th>
            <th>状态</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="m in detail.milestones" :key="m.id">
            <td>{{ m.name }}</td>
            <td class="ch-num">{{ m.weight }}%</td>
            <td class="ch-num">{{ m.progress }}%</td>
            <td class="ch-num">{{ m.planStart }}</td>
            <td class="ch-num">{{ m.planEnd }}</td>
            <td class="ch-num">{{ m.actualEnd || '—' }}</td>
            <td>
              <NTag :type="milestoneMeta[m.status].type" size="small" :bordered="false">
                {{ milestoneMeta[m.status].label }}
              </NTag>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="ch-panel">
      <div class="ch-panel-head">
        <h3 class="ch-panel-title">交付物与验收</h3>
        <span class="ch-panel-extra">{{ detail.deliverables.length }} 项</span>
      </div>
      <table class="data-table">
        <thead>
          <tr>
            <th>交付物</th>
            <th>提交日期</th>
            <th>验收日期</th>
            <th>验收结论</th>
            <th>备注</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="d in detail.deliverables" :key="d.id">
            <td>{{ d.name }}</td>
            <td class="ch-num">{{ d.submitDate || '—' }}</td>
            <td class="ch-num">{{ d.acceptanceDate || '—' }}</td>
            <td>
              <NTag :type="acceptMeta[d.acceptance].type" size="small" :bordered="false">
                {{ acceptMeta[d.acceptance].label }}
              </NTag>
            </td>
            <td class="muted">{{ d.note || '—' }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.detail-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.progress-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 8px;
  color: var(--ch-muted);
  font-size: 12px;
}
.progress-head strong {
  color: var(--ch-text);
  font-size: 18px;
}
.progress-track {
  height: 6px;
  border-radius: 3px;
  background: var(--ch-fill);
  overflow: hidden;
}
.progress-fill {
  height: 100%;
  border-radius: 3px;
  background: var(--ch-primary);
}
.formula {
  margin: 10px 0 0;
  color: var(--ch-faint);
  font-size: 11px;
}
.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.data-table th,
.data-table td {
  padding: 9px 10px;
  border-bottom: 1px solid var(--ch-border-soft);
  text-align: left;
  white-space: nowrap;
}
.data-table th {
  color: var(--ch-muted);
  font-weight: 600;
}
.data-table td {
  color: var(--ch-text-2);
}
.muted {
  color: var(--ch-muted);
}
</style>
