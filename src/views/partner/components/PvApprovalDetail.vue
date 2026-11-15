<script setup lang="ts">
// 20261115-chenweihua：审批详情弹窗（单据信息 / 审批轨迹 / 审批处理表单）。
// 依赖：demo/workflow（轨迹与时限文案）。被依赖：approvals.vue。
// 约束：只收集处理表单并上抛动作，不直接调用数据层动作函数；判定与校验在数据层。
import { computed, ref, watch } from 'vue';
import { type ApprovalTask, approvalSourceLabel, partnerName, slaTextOf } from '../demo/workflow';
import PvBadge from './PvBadge.vue';

const props = defineProps<{ task: ApprovalTask }>();

const emit = defineEmits<{
  close: [];
  approve: [payload: { actor: string; opinion: string }];
  reject: [payload: { actor: string; opinion: string }];
  delegate: [payload: { actor: string; opinion: string; delegateTo: string }];
  withdraw: [payload: { reason: string }];
}>();

/** 转办候选（演示层固定名单，数据层只校验目标非空） */
const delegateCandidates = ['采购经理·林川', '采购总监·陈伟华', '财务总监·王雅琴', '法务负责人·钱律'];

const actor = ref('');
const opinion = ref('');
const delegateTo = ref<string | null>(null);

const editable = computed(() => props.task.status === 'in_progress' || props.task.status === 'pending');

/** 切换单据时清空上一次的处理表单，避免意见串到下一单 */
watch(
  () => props.task.id,
  () => {
    actor.value = '';
    opinion.value = '';
    delegateTo.value = null;
  }
);

function submitApprove(): void {
  emit('approve', { actor: actor.value, opinion: opinion.value });
}
function submitReject(): void {
  emit('reject', { actor: actor.value, opinion: opinion.value });
}
function submitDelegate(): void {
  emit('delegate', { actor: actor.value, opinion: opinion.value, delegateTo: delegateTo.value ?? '' });
}
function submitWithdraw(): void {
  emit('withdraw', { reason: opinion.value });
}
</script>

<template>
  <div class="ap">
    <div class="ap-head">
      <div>
        <h4>{{ task.title }}</h4>
        <p class="ap-sub">
          {{ task.bizNo }} · {{ approvalSourceLabel[task.source] }} · {{ partnerName(task.partnerId) }}
        </p>
      </div>
      <PvBadge kind="admission" :value="task.status" />
    </div>

    <NDescriptions :column="2" size="small" bordered label-placement="left">
      <NDescriptionsItem label="提交人">{{ task.submitter }}</NDescriptionsItem>
      <NDescriptionsItem label="提交时间">{{ task.submittedAt }}</NDescriptionsItem>
      <NDescriptionsItem label="当前岗位">{{ task.currentNode }}</NDescriptionsItem>
      <NDescriptionsItem label="时限">{{ slaTextOf(task.source) }}</NDescriptionsItem>
      <NDescriptionsItem label="金额">
        {{ task.amount ? `${task.amount.toFixed(2)} 万元` : '无金额单据' }}
      </NDescriptionsItem>
      <NDescriptionsItem label="转办对象">{{ task.delegateTo ?? '—' }}</NDescriptionsItem>
    </NDescriptions>

    <div class="ap-block">
      <h4>审批轨迹</h4>
      <ul class="ap-trail">
        <li v-for="(tr, i) in task.trail" :key="i">
          <span class="tr-time">{{ tr.at }}</span>
          <span class="tr-node">{{ tr.node }}</span>
          <span class="tr-actor">{{ tr.actor }}</span>
          <span class="tr-action">{{ tr.action }}</span>
          <p class="tr-opinion">{{ tr.opinion }}</p>
        </li>
      </ul>
    </div>

    <template v-if="editable">
      <h4>审批处理</h4>
      <NForm label-placement="left" label-width="70" size="small">
        <NFormItem label="审批人">
          <NInput
            :value="actor"
            placeholder="填写审批人（不得与提交人相同）"
            @update:value="(v: string) => (actor = v)"
          />
        </NFormItem>
        <NFormItem label="审批意见">
          <NInput
            :value="opinion"
            type="textarea"
            :rows="3"
            placeholder="填写审批意见 / 驳回原因（必填，用于追溯）"
            @update:value="(v: string) => (opinion = v)"
          />
        </NFormItem>
        <NFormItem label="转办给">
          <NSelect
            :value="delegateTo"
            :options="delegateCandidates.map(d => ({ label: d, value: d }))"
            placeholder="选择转办对象"
            clearable
            @update:value="(v: string | null) => (delegateTo = v)"
          />
        </NFormItem>
      </NForm>
      <div class="ap-actions">
        <NButton @click="emit('close')">取消</NButton>
        <NButton @click="submitWithdraw">撤回</NButton>
        <NButton @click="submitDelegate">转办</NButton>
        <NButton type="error" @click="submitReject">驳回</NButton>
        <NButton type="primary" @click="submitApprove">通过</NButton>
      </div>
    </template>
  </div>
</template>

<style scoped>
.ap {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.ap-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
}
.ap-head h4 {
  margin: 0;
  font-size: 15px;
  color: var(--pv-text);
}
.ap-sub {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--pv-faint);
}
.ap h4 {
  margin: 0;
  font-size: 13px;
  color: var(--pv-primary);
}
.ap-trail {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 8px 0 0;
  padding: 10px;
  list-style: none;
  background: var(--pv-fill);
  border-radius: var(--pv-radius-sm);
}
.ap-trail li {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: baseline;
  font-size: 12px;
  color: var(--pv-text-2);
}
.tr-time {
  color: var(--pv-faint);
  font-variant-numeric: tabular-nums;
}
.tr-node {
  padding: 0 6px;
  border-radius: 3px;
  background: var(--pv-surface);
  color: var(--pv-text-2);
}
.tr-actor {
  color: var(--pv-text);
  font-weight: 500;
}
.tr-action {
  color: var(--pv-primary);
}
.tr-opinion {
  width: 100%;
  margin: 0;
  color: var(--pv-muted);
}
.ap-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
</style>
