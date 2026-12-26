<script setup lang="ts">
// 20261115-mavis：评标专家随机抽取区块（选标段 + 人数 → 抽取 → 批次/名单/回避校验/留痕）。
// 依赖：demo/procurement.ts（drawExperts/COMMITTEE_MIN_SIZE 等常量）、demo/identity.ts（can）。
// 被依赖：procurement/experts/index.vue。
// 约束：① 抽取只能走数据层 drawExperts（自带前置校验与审计留痕），页面不改委员会；
//       ② 抽取按钮按 can(role,'drawExpert') 判定可见性；
//       ③ 人数下限与专家占比取常量，不在页面硬编码阈值。
import { computed, ref } from 'vue';
import { NTag } from 'naive-ui';
import { pushToast } from '@/views/partner/demo/store';
import {
  COMMITTEE_EXPERT_RATIO,
  COMMITTEE_MIN_SIZE,
  bidsOf,
  drawExperts,
  evaluationOf,
  lotOf,
  pdb,
  projectOf
} from '../../demo/procurement';
import { can, currentIdentity } from '../../demo/identity';
// 20261226-chenweihua：口径说明收成问号悬停提示
import PvHelpTip from '../../components/PvHelpTip.vue';

interface DrawMember {
  name: string;
  org: string;
  major: string;
  roleLabel: string;
}

interface DrawResult {
  batch: string;
  seed: number;
  at: string;
  members: DrawMember[];
}

/** 技术经济专家占比下限（百分比），取自数据层常量 */
const EXPERT_RATIO_PCT = Math.round(COMMITTEE_EXPERT_RATIO * 100);

const lotId = ref<string | null>(null);
const count = ref(COMMITTEE_MIN_SIZE);
const result = ref<DrawResult | null>(null);

/** 可选标段：已建评标记录的标段；已组建委员会的不再可选 */
const lotOptions = computed(() => {
  const options: { label: string; value: string; disabled: boolean }[] = [];
  pdb.lots.forEach(lot => {
    const evaluation = evaluationOf(lot.id);
    if (!evaluation) return;
    const project = projectOf(lot.projectId);
    const projectName = project ? project.name : lot.projectId;
    const formed = evaluation.committee.length > 0;
    const suffix = formed ? '（已组建委员会）' : '';
    options.push({ label: `${projectName} / ${lot.lotNo} ${lot.title}${suffix}`, value: lot.id, disabled: formed });
  });
  return options;
});

/** 抽取按钮可见性：仅采购方具备抽取专家动作 */
const canDraw = computed(() => can(currentIdentity.value, 'drawExpert'));

/** 回避命中：候选池中与本标段投标人存在关联而被剔除的专家数 */
const avoidedCount = computed(() => {
  const target = lotId.value;
  if (!target) return 0;
  const supplierIds = bidsOf(target).map(b => b.supplierId);
  return pdb.experts.filter(
    e => e.status !== 'disabled' && e.avoidHistory.some(h => supplierIds.includes(h.supplierId))
  ).length;
});

function formatTime(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function draw(): void {
  const target = lotId.value;
  if (!target) {
    pushToast('warning', '请先选择要抽取专家的标段');
    return;
  }
  try {
    const evaluation = drawExperts(target, count.value, { actor: '采购员' });
    const members: DrawMember[] = evaluation.committee.map(m => ({
      name: m.name,
      org: m.org,
      major: m.major,
      roleLabel: m.role === 'chair' ? '组长' : '成员'
    }));
    result.value = {
      batch: evaluation.drawBatch ?? '—',
      seed: evaluation.drawSeed ?? 0,
      at: new Date().toISOString(),
      members
    };
  } catch {
    // 数据层已通过 pushToast 提示拦截原因并写入审计留痕，页面不再重复提示
  }
}

/** 当前标段信息：抽取后展示评标办法与标段编号 */
const lotInfo = computed(() => {
  const target = lotId.value;
  if (!target) return null;
  const lot = lotOf(target);
  if (!lot) return null;
  const project = projectOf(lot.projectId);
  return {
    lotNo: lot.lotNo,
    title: lot.title,
    projectName: project ? project.name : lot.projectId
  };
});
</script>

<template>
  <section class="draw-blk">
    <div class="draw-head">
      <!-- 20261226-chenweihua：抽取人数与专家占比规则由标题旁整块文字收进问号悬停提示，不再占版面 -->
      <h3 class="blk-title">评标委员会随机抽取</h3>
      <PvHelpTip>
        委员会不少于 {{ COMMITTEE_MIN_SIZE }} 人且为单数，技术经济专家占比不低于 {{ EXPERT_RATIO_PCT }}%
      </PvHelpTip>
    </div>

    <div class="draw-form">
      <NSelect
        :value="lotId"
        :options="lotOptions"
        placeholder="选择标段"
        filterable
        class="field-lot"
        @update:value="(v: string | number | null) => (lotId = v === null ? null : String(v))"
      />
      <NInputNumber
        :value="count"
        :min="COMMITTEE_MIN_SIZE"
        :step="2"
        class="field-count"
        @update:value="(v: number | null) => (count = v ?? COMMITTEE_MIN_SIZE)"
      />
      <NButton v-if="canDraw" type="primary" @click="draw">随机抽取</NButton>
      <NButton v-else disabled title="当前身份无抽取专家权限">随机抽取</NButton>
    </div>

    <NAlert v-if="!canDraw" type="info" :bordered="false" class="tip-alert">
      当前身份无「抽取专家」权限，抽取动作由采购方执行；本页仅展示专家库与已抽取记录。
    </NAlert>

    <p v-if="lotInfo" class="rule">
      选中标段：{{ lotInfo.projectName }} / {{ lotInfo.lotNo }} {{ lotInfo.title }} · 回避命中 {{ avoidedCount }} 人
    </p>

    <div v-if="result" class="draw-result">
      <NDescriptions label-placement="left" label-width="88" size="small" bordered>
        <NDescriptionsItem label="抽取批次号">{{ result.batch }}</NDescriptionsItem>
        <NDescriptionsItem label="抽取时间">{{ formatTime(result.at) }}</NDescriptionsItem>
        <NDescriptionsItem label="随机种子">{{ result.seed }}</NDescriptionsItem>
        <NDescriptionsItem label="回避校验">
          <NTag size="small" :bordered="false" :type="avoidedCount > 0 ? 'warning' : 'success'">
            候选池命中回避 {{ avoidedCount }} 人，已剔除
          </NTag>
        </NDescriptionsItem>
      </NDescriptions>

      <div class="list">
        <div v-for="(member, index) in result.members" :key="`${member.name}-${index}`" class="list-row">
          <div class="row-main">
            <span class="row-title">{{ member.name }}</span>
            <span class="row-sub">{{ member.org }} · {{ member.major }}</span>
          </div>
          <NTag size="small" :bordered="false" :type="member.roleLabel === '组长' ? 'primary' : 'default'">
            {{ member.roleLabel }}
          </NTag>
        </div>
      </div>

      <p class="rule">
        留痕说明：抽取动作已写入审计日志，批次号与随机种子一并记录，同批次可复现；回避校验在抽取前对候选池执行。
      </p>
    </div>
  </section>
</template>

<style scoped>
.draw-blk {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
/* 20261226-chenweihua：标题 + 问号悬停提示同行中线对齐（原规则整段文字已收进问号） */
.draw-head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.blk-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.rule {
  margin: 0;
  font-size: 12px;
  color: var(--pv-muted);
}
.draw-form {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.field-lot {
  width: 320px;
}
.field-count {
  width: 140px;
}
.tip-alert {
  border-radius: var(--pv-radius);
}
.draw-result {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.list {
  display: flex;
  flex-direction: column;
}
.list-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 4px;
  border-bottom: 1px solid var(--pv-border-soft);
  transition: background-color 0.15s ease;
}
.list-row:hover {
  background: var(--pv-fill);
}
.row-main {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.row-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--pv-text);
}
.row-sub {
  font-size: 12px;
  color: var(--pv-faint);
}
</style>
