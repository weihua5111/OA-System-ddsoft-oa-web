<script setup lang="ts">
// 20261220-chenweihua：变更详情抽屉，展示风险与影响范围、实施 / 回滚方案、CAB 审批记录与状态推进操作。
// 依赖：naive-ui、demo/f1-types、demo/itsm-demo。被依赖：itsm.vue。
// 约束：抽屉只做展示与发起动作，状态流转由父页统一校验并写库。
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { Change } from '../demo/f1-types';
import { ciCatalog } from '../demo/itsm-demo';
import type { ChangeActionCode } from '../itsm-change-utils';

const props = defineProps<{
  show: boolean;
  change: Change | null;
  conflicts: string[];
  assetNames: Record<string, string>;
}>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'action', payload: { change: Change; code: ChangeActionCode; note?: string }): void;
  (e: 'locate', assetId: string): void;
}>();
defineOptions({ name: 'ChangeDrawer' });

const message = useMessage();
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});
const note = ref('');
watch(
  () => [props.change?.id, props.show] as const,
  () => {
    note.value = '';
  }
);

const STATUS_TONE: Record<Change['status'], 'default' | 'info' | 'warning' | 'success' | 'error' | 'primary'> = {
  已登记: 'default',
  已评估: 'info',
  待审批: 'warning',
  已批准: 'primary',
  实施中: 'warning',
  已完成: 'success',
  已回滚: 'error',
  已驳回: 'error'
};
const KIND_TONE: Record<string, 'default' | 'info' | 'error'> = {
  标准变更: 'default',
  普通变更: 'info',
  紧急变更: 'error'
};
const LEVEL_TONE: Record<string, 'error' | 'warning' | 'info'> = { 高: 'error', 中: 'warning', 低: 'info' };

const affectedIds = computed(() => {
  const ch = props.change;
  if (!ch) return [];
  return [
    ...new Set([
      ...ch.affectedAssetIds
        .split(',')
        .map(v => v.trim())
        .filter(Boolean)
    ])
  ];
});
const assetName = (id: string): string => props.assetNames[id] ?? ciCatalog[id]?.model ?? id;

function cabMetaOf(ch: Change): { desc: string; tone: TrailStep['tone'] } {
  if (ch.cabStatus === '已批准') {
    return {
      desc: `${ch.approver ?? 'CAB'} 批准 · ${ch.approvedAt ?? ''}${ch.approvalNote ? ` · ${ch.approvalNote}` : ''}`,
      tone: 'success'
    };
  }
  if (ch.cabStatus === '已驳回') {
    return {
      desc: `${ch.approver ?? 'CAB'} 驳回 · ${ch.approvedAt ?? ''}${ch.approvalNote ? ` · ${ch.approvalNote}` : ''}`,
      tone: 'error'
    };
  }
  if (ch.cabStatus === '待审批') return { desc: '已提交 CAB，等待评审结论', tone: 'warning' };
  return { desc: '尚未提交 CAB', tone: 'default' };
}

function implMetaOf(ch: Change): { desc: string; tone: TrailStep['tone'] } {
  if (ch.status === '已完成') {
    return { desc: `已按方案完成实施${ch.completedAt ? ` · ${ch.completedAt}` : ''}`, tone: 'success' };
  }
  if (ch.status === '已回滚') {
    return { desc: `实施失败，已执行回滚${ch.completedAt ? ` · ${ch.completedAt}` : ''}`, tone: 'error' };
  }
  if (ch.status === '实施中') return { desc: '窗口内实施中，按方案逐项验证', tone: 'warning' };
  if (ch.status === '已批准') return { desc: '已批准，等待变更窗口开始', tone: 'default' };
  return { desc: '未开始', tone: 'default' };
}

interface TrailStep {
  title: string;
  time: string;
  desc: string;
  done: boolean;
  tone: 'success' | 'error' | 'warning' | 'info' | 'default';
}
const trail = computed<TrailStep[]>(() => {
  const ch = props.change;
  if (!ch) return [];
  const steps: TrailStep[] = [
    {
      title: '变更登记',
      time: '—',
      desc: `${ch.changeType ?? '普通变更'} · 影响等级 ${ch.impactLevel}`,
      done: true,
      tone: 'success'
    }
  ];
  const assessed = ch.status !== '已登记';
  steps.push({
    title: '影响评估',
    time: assessed ? '已完成' : '—',
    desc: assessed
      ? `沿依赖边影响 ${affectedIds.value.length} 个资产，风险等级 ${ch.riskLevel ?? ch.impactLevel}`
      : '待执行影响面分析',
    done: assessed,
    tone: assessed ? 'success' : 'default'
  });
  const cabDone = ch.cabStatus === '已批准' || ch.cabStatus === '已驳回';
  const cab = cabMetaOf(ch);
  steps.push({
    title: 'CAB 审批',
    time: ch.approvedAt ?? (ch.cabStatus === '待审批' ? '待审批' : '—'),
    desc: cab.desc,
    done: cabDone,
    tone: cabDoneTone(ch)
  });
  const implDone = ch.status === '已完成' || ch.status === '已回滚';
  const impl = implMetaOf(ch);
  let implTime = '—';
  if (implDone) implTime = ch.completedAt ?? '已结束';
  else if (ch.status === '实施中') implTime = '进行中';
  steps.push({
    title: '实施与验证',
    time: implTime,
    desc: impl.desc,
    done: implDone,
    tone: impl.tone
  });
  return steps;
});

function cabDoneTone(ch: Change): TrailStep['tone'] {
  if (ch.cabStatus === '已批准') return 'success';
  if (ch.cabStatus === '已驳回') return 'error';
  if (ch.cabStatus === '待审批') return 'warning';
  return 'default';
}

const primaryAction = computed<{ code: ChangeActionCode; label: string } | null>(() => {
  const s = props.change?.status;
  if (s === '已登记') return { code: 'assess', label: '执行影响评估' };
  if (s === '已评估') return { code: 'submit', label: '提交 CAB 审批' };
  if (s === '已批准') return { code: 'start', label: '开始实施' };
  if (s === '实施中') return { code: 'complete', label: '完成实施' };
  return null;
});

function send(code: ChangeActionCode, text?: string): void {
  if (!props.change) return;
  if (code === 'reject' && !text) {
    message.warning('驳回需填写审批意见');
    return;
  }
  emit('action', { change: props.change, code, note: text });
}
</script>

<template>
  <NDrawer v-model:show="showProxy" :width="660" placement="right">
    <NDrawerContent v-if="change" closable :native-scrollbar="false">
      <template #header>
        <div class="ch-head">
          <span class="ch-id">{{ change.id }}</span>
          <NTag size="small" :bordered="false" :type="KIND_TONE[change.changeType ?? '普通变更'] ?? 'info'">
            {{ change.changeType ?? '普通变更' }}
          </NTag>
          <NTag size="small" :bordered="false" :type="STATUS_TONE[change.status]">{{ change.status }}</NTag>
        </div>
      </template>

      <div class="ch-title">{{ change.changeDesc }}</div>

      <NDescriptions :column="2" label-placement="top" size="small" bordered>
        <NDescriptionsItem label="变更资产">
          <span class="ch-asset">
            {{ change.assetName || change.assetId }}（{{ change.assetId }}）
            <NButton size="tiny" text type="primary" @click="emit('locate', change.assetId)">CMDB 查看</NButton>
          </span>
        </NDescriptionsItem>
        <NDescriptionsItem label="变更窗口">{{ change.changeWindow || '未排期' }}</NDescriptionsItem>
        <NDescriptionsItem label="影响等级">
          <NTag size="small" :bordered="false" :type="LEVEL_TONE[change.impactLevel]">{{ change.impactLevel }}</NTag>
        </NDescriptionsItem>
        <NDescriptionsItem label="风险等级">
          <NTag size="small" :bordered="false" :type="LEVEL_TONE[change.riskLevel ?? change.impactLevel]">
            {{ change.riskLevel ?? change.impactLevel }}
          </NTag>
        </NDescriptionsItem>
        <NDescriptionsItem label="CAB 审批人" :span="2">
          {{ change.approver || '—' }}
        </NDescriptionsItem>
      </NDescriptions>

      <div class="ch-block">
        <div class="ch-block-title">受影响资产（{{ affectedIds.length }} 个）</div>
        <div v-if="affectedIds.length" class="ch-chips">
          <button v-for="id in affectedIds" :key="id" type="button" class="ch-chip" @click="emit('locate', id)">
            <span class="ch-chip-name">{{ assetName(id) }}</span>
            <em>{{ id }}</em>
          </button>
        </div>
        <div v-else class="ch-empty">无下游受影响资产</div>
      </div>

      <div v-if="conflicts.length" class="ch-conflict">
        <div class="ch-conflict-title">窗口冲突提示</div>
        <div v-for="(line, idx) in conflicts" :key="idx" class="ch-conflict-row">{{ line }}</div>
      </div>

      <div class="ch-block">
        <div class="ch-block-title">实施计划</div>
        <p class="ch-text">{{ change.implementPlan || '未填写实施计划' }}</p>
      </div>
      <div class="ch-block">
        <div class="ch-block-title">回滚方案</div>
        <p class="ch-text">{{ change.rollbackPlan || '未填写回滚方案' }}</p>
      </div>

      <div class="ch-block">
        <div class="ch-block-title">审批与实施轨迹</div>
        <ol class="ch-trail">
          <li v-for="(step, idx) in trail" :key="idx" :class="{ 'is-idle': !step.done }">
            <i class="ch-dot" :class="`dot-${step.tone}`" />
            <div class="ch-step-head">
              <span class="ch-step-title">{{ step.title }}</span>
              <span class="ch-step-time">{{ step.time }}</span>
            </div>
            <div class="ch-step-desc">{{ step.desc }}</div>
          </li>
        </ol>
      </div>

      <template #footer>
        <div class="ch-foot">
          <div v-if="change.status === '待审批'" class="ch-approve">
            <NInput v-model:value="note" size="small" placeholder="审批意见：批准可留空，驳回必须说明原因" />
            <NSpace>
              <NButton size="small" type="error" secondary @click="send('reject', note.trim())">驳回</NButton>
              <NButton size="small" type="primary" @click="send('approve', note.trim() || '同意按窗口实施')">
                批准
              </NButton>
            </NSpace>
          </div>
          <NSpace justify="end" :wrap="true">
            <NButton v-if="change.status === '实施中'" size="small" type="error" secondary @click="send('rollback')">
              执行回滚
            </NButton>
            <NButton v-if="primaryAction" size="small" type="primary" @click="send(primaryAction.code)">
              {{ primaryAction.label }}
            </NButton>
            <NButton size="small" @click="showProxy = false">关闭</NButton>
          </NSpace>
        </div>
      </template>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.ch-head {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.ch-id {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  font-variant-numeric: tabular-nums;
}
.ch-title {
  margin-bottom: 12px;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--text-1);
}
.ch-asset {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}
.ch-block {
  margin-top: 16px;
}
.ch-block-title {
  margin-bottom: 6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-2);
}
.ch-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.ch-chip {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  padding: 4px 8px;
  font-size: 12px;
  cursor: pointer;
  background: var(--hover-bg-color);
  border: 1px solid transparent;
  border-radius: 4px;
}
.ch-chip:hover {
  border-color: rgb(var(--primary-color));
}
.ch-chip-name {
  color: var(--text-1);
}
.ch-chip em {
  font-size: 11px;
  font-style: normal;
  color: var(--text-3);
}
.ch-empty {
  font-size: 12px;
  color: var(--text-3);
}
.ch-conflict {
  padding: 8px 10px;
  margin-top: 14px;
  font-size: 12px;
  color: rgb(var(--warning-color));
  background: var(--hover-bg-color);
  border-left: 3px solid rgb(var(--warning-color));
  border-radius: 4px;
}
.ch-conflict-title {
  margin-bottom: 3px;
  font-weight: 600;
}
.ch-conflict-row {
  line-height: 1.55;
}
.ch-text {
  margin: 0;
  font-size: 13px;
  line-height: 1.65;
  color: var(--text-1);
  white-space: pre-wrap;
}
.ch-trail {
  padding: 0;
  margin: 0;
  list-style: none;
}
.ch-trail li {
  position: relative;
  padding: 0 0 14px 18px;
  border-left: 1px solid var(--line-color);
}
.ch-trail li:last-child {
  padding-bottom: 0;
  border-left-color: transparent;
}
.ch-dot {
  position: absolute;
  top: 4px;
  left: -4.5px;
  width: 8px;
  height: 8px;
  background: rgb(var(--primary-color));
  border-radius: 50%;
}
.ch-dot.dot-success {
  background: rgb(var(--success-color));
}
.ch-dot.dot-error {
  background: rgb(var(--error-color));
}
.ch-dot.dot-warning {
  background: rgb(var(--warning-color));
}
.ch-dot.dot-default {
  background: var(--text-3);
}
.ch-step-head {
  display: flex;
  gap: 8px;
  align-items: baseline;
  justify-content: space-between;
}
.ch-step-title {
  font-size: 13px;
  color: var(--text-1);
}
.ch-trail li.is-idle .ch-step-title {
  color: var(--text-3);
}
.ch-step-time {
  font-size: 11px;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}
.ch-step-desc {
  margin-top: 3px;
  font-size: 12px;
  line-height: 1.55;
  color: var(--text-2);
}
.ch-foot {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.ch-approve {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ch-approve :deep(.n-space) {
  justify-content: flex-end;
}
</style>
