<script setup lang="ts">
/**
 * OKR 中期干预面板（风险看板第二个 Tab）
 *
 * 20261106-chenweihua：干预决策从「本地 state」换成真实接口，性质随之变了三条：
 * 1. 🔴 旧版把决策写在前端 `decisions` ref 里，刷新即丢，且让「已决策」判定形同虚设。
 *    真实判据是后端 `change_log`（`field_name='intervention'`），清单由
 *    `GET /okr/intervention/scan` 给出：**只含健康检查判为 CRITICAL 且尚未决策的 KR**，
 *    所以「维持现状」在前端连承载字段都没有，旧版那条禁用选项的说辞保留（它解释的是「为什么只有三项」）。
 * 2. 🔴 决策不可覆盖：后端对已决策的 KR 直接抛「已完成干预决策，如需变更请走目标调整流程」。
 *    因此提交前必须显式二次确认，且界面上不提供「修改决策」。
 * 3. 阈值不在前端算：入列判定（预期进度 vs 实际进度、信心度、周次）全在后端
 *    `HealthChecker`，前端只展示它给的 `reasons`，不再自己抄一套 50% 规则。
 *
 * 🔴 组件只 emit，不发请求：写接口与成功后的刷新由页面编排（模块约定 #4）。
 */
import { computed, ref } from 'vue';
import EmptyState from '@/views/okr/components/EmptyState.vue';
import OkrTitleLink from '@/views/okr/components/OkrTitleLink.vue';
import RiskTag from '@/views/okr/components/RiskTag.vue';
import SectionCard from '@/views/okr/components/SectionCard.vue';
import { formatDateTime } from '@/views/okr/utils/format';
import { INTERVENTION_TYPE_LABEL } from '@/types/api/okr';
import type { InterventionType, OkrInterventionDecision, OkrInterventionItem } from '@/types/api/okr';

const props = defineProps<{
  /** 待强制干预项（后端已剔除已决策与健康检查非 CRITICAL 的 KR） */
  items: OkrInterventionItem[];
  /** 本周期已落库的全部决策 */
  decisions: OkrInterventionDecision[];
  /** 取数中 */
  loading?: boolean;
  /** 正在提交的 KR id，用于禁用重复点击 */
  pendingId?: string | null;
  /** KR id → 标题：决策记录本身只有 id，列表要显示人话 */
  titleOf: (keyResultId: string) => string;
}>();

const emit = defineEmits<{
  (e: 'decide', payload: { keyResultId: string; type: InterventionType; reason: string }): void;
}>();

/** 后端 `InterventionTypeEnum` 的封闭三档，取值与文案一一对应 */
const OPTIONS: Array<{ value: InterventionType; desc: string }> = [
  { value: 'adjust_target', desc: '修正或拆解目标，重新校准目标值' },
  { value: 'adjust_resource', desc: '调整资源投入，或请求跨团队协调' },
  { value: 'abandon', desc: '判定无法达成，停止投入（后端会把 KR 置为 abandoned）' }
];

const draftType = ref<Record<string, InterventionType | ''>>({});
const draftReason = ref<Record<string, string>>({});

const decidedIds = computed(() => new Set(props.decisions.map(item => item.keyResultId)));

function setType(keyResultId: string, type: InterventionType): void {
  draftType.value = { ...draftType.value, [keyResultId]: type };
}

function setReason(keyResultId: string, value: string): void {
  draftReason.value = { ...draftReason.value, [keyResultId]: value };
}

function canSubmit(item: OkrInterventionItem): boolean {
  if (props.pendingId) return false;
  if (decidedIds.value.has(item.keyResultId)) return false;
  const type = draftType.value[item.keyResultId];
  // 后端只校验 reason 非空，前端不自造「最少 N 字」的额外门槛
  return Boolean(type) && (draftReason.value[item.keyResultId] ?? '').trim() !== '';
}

function submit(item: OkrInterventionItem): void {
  const type = draftType.value[item.keyResultId];
  if (!type || !canSubmit(item)) return;
  emit('decide', { keyResultId: item.keyResultId, type, reason: (draftReason.value[item.keyResultId] ?? '').trim() });
}
</script>

<template>
  <div class="okr-intervention">
    <SectionCard title="强制干预规则" subtitle="判定与入列都在后端 HealthChecker，本页只呈现结果">
      <div class="okr-intervention__rule">
        <p class="okr-intervention__rule-text">
          清单只列健康检查判为「危险」且尚未决策的 KR；已决策的不再重复强制。 「维持现状」在本系统中被禁用 ——
          没有决策等于没有复盘。 决策一经提交不可修改、不可撤销（后端拒绝覆盖）。
        </p>
        <span class="okr-intervention__count">
          待决策 {{ items.length }} 条 · 本周期已决策 {{ decisions.length }} 条
        </span>
      </div>
    </SectionCard>

    <NSkeleton v-if="loading" :repeat="3" />

    <SectionCard
      v-for="item in items"
      :key="item.keyResultId"
      :title="item.keyResultTitle"
      :subtitle="`第 ${item.cycleWeek} 周 · 预期 ${item.expectedProgress}% / 实际 ${item.actualProgress}%`"
    >
      <template #extra>
        <OkrTitleLink :id="item.keyResultId" label="查看 KR 详情 →" type="kr" link-class="okr-intervention__link" />
      </template>

      <div class="okr-intervention__bars">
        <div class="okr-intervention__bar">
          <div class="okr-intervention__bar-head">
            <span>预期进度</span>
            <span>{{ item.expectedProgress }}%</span>
          </div>
          <div class="okr-intervention__bar-track">
            <div class="okr-intervention__bar-fill" :style="{ width: `${item.expectedProgress}%` }" />
          </div>
        </div>
        <div class="okr-intervention__bar">
          <div class="okr-intervention__bar-head">
            <span>实际进度</span>
            <span>{{ item.actualProgress }}%</span>
          </div>
          <div class="okr-intervention__bar-track okr-intervention__bar-track--actual">
            <div class="okr-intervention__bar-fill" :style="{ width: `${item.actualProgress}%` }" />
          </div>
        </div>
      </div>

      <p class="okr-intervention__health">
        <RiskTag :level="item.health" size="tiny" />
      </p>

      <ul v-if="item.reasons.length" class="okr-intervention__reasons">
        <li v-for="reason in item.reasons" :key="reason">{{ reason }}</li>
      </ul>

      <NDivider />

      <p class="okr-intervention__label">决策（必填，三选一，提交后不可修改）</p>
      <div class="okr-intervention__options">
        <label
          v-for="option in OPTIONS"
          :key="option.value"
          class="okr-intervention__option"
          :class="{ 'okr-intervention__option--active': draftType[item.keyResultId] === option.value }"
        >
          <input
            type="radio"
            :name="`intervention-${item.keyResultId}`"
            :value="option.value"
            :checked="draftType[item.keyResultId] === option.value"
            @change="setType(item.keyResultId, option.value)"
          />
          <span class="okr-intervention__option-label">{{ INTERVENTION_TYPE_LABEL[option.value] }}</span>
          <span class="okr-intervention__option-desc">{{ option.desc }}</span>
        </label>
      </div>

      <NInput
        :value="draftReason[item.keyResultId] ?? ''"
        type="textarea"
        :rows="2"
        placeholder="决策说明（必填，复盘时最关键的材料）"
        class="okr-intervention__reason"
        @update:value="(value: string) => setReason(item.keyResultId, value)"
      />

      <NPopconfirm positive-text="确认提交" negative-text="取消" @positive-click="submit(item)">
        <template #trigger>
          <NButton size="small" type="primary" :disabled="!canSubmit(item)" :loading="pendingId === item.keyResultId">
            提交决策
          </NButton>
        </template>
        决策不可覆盖，提交后这条 KR 将从待干预清单消失。
      </NPopconfirm>
    </SectionCard>

    <EmptyState v-if="!loading && !items.length" size="small" description="当前没有需要强制干预的 KR" />

    <SectionCard v-if="decisions.length" title="本周期已决策" subtitle="只读，后端不允许覆盖">
      <ul class="okr-intervention__decided">
        <li v-for="decision in decisions" :key="decision.keyResultId" class="okr-intervention__decided-row">
          <OkrTitleLink
            :id="decision.keyResultId"
            :label="titleOf(decision.keyResultId)"
            type="kr"
            link-class="okr-intervention__decided-title"
          />
          <span class="okr-intervention__decided-type">{{ INTERVENTION_TYPE_LABEL[decision.type] }}</span>
          <span class="okr-intervention__decided-reason">{{ decision.reason }}</span>
          <span class="okr-intervention__decided-by">
            {{ decision.operatorName || decision.operatorId }} · {{ formatDateTime(decision.decideTime) }}
          </span>
        </li>
      </ul>
    </SectionCard>
  </div>
</template>

<style scoped>
.okr-intervention {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-gap);
}

.okr-intervention__rule {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--okr-space-gap);
}

.okr-intervention__rule-text {
  margin: 0;
  font-size: 13px;
  line-height: 20px;
  color: var(--okr-text-secondary);
}

.okr-intervention__count {
  flex: none;
  font-size: 12px;
  color: var(--okr-text-tertiary);
  font-variant-numeric: tabular-nums;
}

.okr-intervention__bars {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-field);
}

.okr-intervention__bar-head {
  display: flex;
  justify-content: space-between;
  margin-bottom: 4px;
  font-size: 12px;
  color: var(--okr-text-secondary);
  font-variant-numeric: tabular-nums;
}

.okr-intervention__bar-track {
  height: 8px;
  border-radius: var(--okr-radius-pill);
  background: var(--okr-surface-muted);
  overflow: hidden;
}

.okr-intervention__bar-fill {
  height: 100%;
  border-radius: var(--okr-radius-pill);
  background: var(--okr-border-strong);
}

.okr-intervention__bar-track--actual .okr-intervention__bar-fill {
  background: var(--okr-danger);
}

.okr-intervention__health {
  margin: var(--okr-space-field) 0 0;
}

.okr-intervention__reasons {
  margin: var(--okr-space-field) 0 0;
  padding-left: 18px;
  font-size: 12px;
  line-height: 20px;
  color: var(--okr-text-secondary);
}

.okr-intervention__label {
  margin: 0 0 var(--okr-space-field);
  font-size: 13px;
  font-weight: 600;
  color: var(--okr-text);
}

.okr-intervention__options {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--okr-space-field);
}

.okr-intervention__option {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: var(--okr-space-field) var(--okr-space-gap);
  border: 1px solid var(--okr-border);
  border-radius: var(--okr-radius-control);
  cursor: pointer;
}

.okr-intervention__option--active {
  border-color: var(--okr-primary);
  background: var(--okr-surface-muted);
}

.okr-intervention__option-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--okr-text);
}

.okr-intervention__option-desc {
  font-size: 12px;
  line-height: 18px;
  color: var(--okr-text-tertiary);
}

.okr-intervention__reason {
  margin: var(--okr-space-field) 0;
}

.okr-intervention__decided {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.okr-intervention__decided-row {
  display: grid;
  grid-template-columns: minmax(0, 2fr) 88px minmax(0, 2fr) 180px;
  align-items: center;
  gap: var(--okr-space-field);
  padding: 8px 10px;
  border: 1px solid var(--okr-border);
  border-radius: var(--okr-radius-control);
  font-size: 12px;
  color: var(--okr-text-secondary);
}

.okr-intervention__link {
  color: var(--okr-primary);
  font-size: 12px;
}

.okr-intervention__decided-title {
  overflow: hidden;
  color: var(--okr-primary);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.okr-intervention__decided-type {
  font-weight: 600;
  color: var(--okr-text);
}

.okr-intervention__decided-reason {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
