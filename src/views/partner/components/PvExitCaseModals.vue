<script setup lang="ts">
// 20261115-chenweihua：退出案件动作弹窗（发起 / 审批 / 取消 / 完成）。
// 依赖：demo/exit（门禁与口径全在数据层）；被依赖：exit.vue。
// 约束：写操作只调动作函数；校验失败点名原因且弹窗不关，成功才关；审批弹窗实时展示前置清单 7 项。
import { computed, ref } from 'vue';
import {
  type ExitCase,
  type ExitType,
  type RetainStrategy,
  SHARE_FULL,
  approveExit,
  cancelExit,
  completeExit,
  createExit,
  exitChecklist,
  exitTypeLabel,
  isRecoverySettled,
  partnerName,
  recoveryItemsOf,
  retainStrategyLabel,
  successorShareOf,
  successorsOf
} from '../demo/exit';
import { db } from '../demo/store';

defineOptions({ name: 'PvExitCaseModals' });

const modalStyle = { width: '560px' };
const wideStyle = { width: '640px' };

// ---------------------------------------------------------------- 发起
const createShow = ref(false);
const createForm = ref({
  partnerId: null as string | null,
  type: 'voluntary' as ExitType,
  retainStrategy: 'archive' as RetainStrategy,
  reason: '',
  initiator: '当前用户'
});
const partnerOptions = computed(() => db.partners.map(p => ({ label: `${p.shortName}（${p.id}）`, value: p.id })));
const typeOptions = Object.entries(exitTypeLabel).map(([value, label]) => ({ label, value }));
const retainOptions = Object.entries(retainStrategyLabel).map(([value, label]) => ({ label, value }));
function openCreate(): void {
  createForm.value = {
    partnerId: null,
    type: 'voluntary',
    retainStrategy: 'archive',
    reason: '',
    initiator: '当前用户'
  };
  createShow.value = true;
}
function submitCreate(): void {
  const f = createForm.value;
  const ok = createExit({
    partnerId: f.partnerId ?? '',
    type: f.type,
    reason: f.reason,
    initiator: f.initiator,
    retainStrategy: f.retainStrategy
  });
  if (ok) createShow.value = false;
}

// ---------------------------------------------------------------- 审批（清单可视化 + 三重门禁在数据层）
const approveTarget = ref<ExitCase | null>(null);
const approveForm = ref({ approver: '', opinion: '' });
const approveChecklist = computed(() => (approveTarget.value ? exitChecklist(approveTarget.value.partnerId) : []));
const approveBlocked = computed(() => approveChecklist.value.filter(i => i.blocked));
function openApprove(c: ExitCase): void {
  approveTarget.value = c;
  approveForm.value = { approver: '', opinion: '' };
}
function submitApprove(): void {
  if (!approveTarget.value) return;
  const ok = approveExit({
    id: approveTarget.value.id,
    approver: approveForm.value.approver,
    opinion: approveForm.value.opinion
  });
  if (ok) approveTarget.value = null;
}

// ---------------------------------------------------------------- 取消
const cancelTarget = ref<ExitCase | null>(null);
const cancelForm = ref({ operator: '', reason: '' });
function openCancel(c: ExitCase): void {
  cancelTarget.value = c;
  cancelForm.value = { operator: '', reason: '' };
}
function submitCancel(): void {
  if (!cancelTarget.value) return;
  const ok = cancelExit({
    id: cancelTarget.value.id,
    operator: cancelForm.value.operator,
    reason: cancelForm.value.reason
  });
  if (ok) cancelTarget.value = null;
}

// ---------------------------------------------------------------- 完成（门禁摘要实时展示）
const completeTarget = ref<ExitCase | null>(null);
const completeForm = ref({ operator: '', note: '' });
const completeGate = computed(() => {
  const c = completeTarget.value;
  if (!c) return null;
  const items = recoveryItemsOf(c.id);
  const unsettled = items.filter(r => !isRecoverySettled(r));
  const plans = successorsOf(c.id);
  const eff = successorShareOf(c.id, true);
  return {
    total: items.length,
    unsettled: unsettled.length,
    openAmount: unsettled.reduce((s, r) => s + r.amount, 0),
    plans: plans.length,
    eff,
    covered: plans.length === 0 || eff >= SHARE_FULL
  };
});
function openComplete(c: ExitCase): void {
  completeTarget.value = c;
  completeForm.value = { operator: '', note: '' };
}
async function submitComplete(): Promise<void> {
  if (!completeTarget.value) return;
  const ok = await completeExit({
    id: completeTarget.value.id,
    operator: completeForm.value.operator,
    note: completeForm.value.note
  });
  if (ok) completeTarget.value = null;
}

defineExpose({ openCreate, openApprove, openCancel, openComplete });
</script>

<template>
  <div>
    <NModal
      :show="createShow"
      preset="card"
      title="发起退出案件"
      :style="modalStyle"
      @update:show="(v: boolean) => (createShow = v)"
    >
      <NForm label-placement="left" label-width="96">
        <NFormItem label="退出伙伴">
          <NSelect
            :value="createForm.partnerId"
            :options="partnerOptions"
            placeholder="选择伙伴（已有进行中案件的不可重复发起）"
            filterable
            @update:value="(v: string | null) => (createForm.partnerId = v)"
          />
        </NFormItem>
        <NFormItem label="退出类型">
          <NRadioGroup :value="createForm.type" @update:value="(v: ExitType) => (createForm.type = v)">
            <NRadio v-for="o in typeOptions" :key="o.value" :value="o.value">{{ o.label }}</NRadio>
          </NRadioGroup>
        </NFormItem>
        <NFormItem label="关系保留">
          <NSelect
            :value="createForm.retainStrategy"
            :options="retainOptions"
            @update:value="(v: RetainStrategy) => (createForm.retainStrategy = v)"
          />
        </NFormItem>
        <NFormItem label="退出原因">
          <NInput
            :value="createForm.reason"
            type="textarea"
            :rows="3"
            placeholder="如：战略调整 / 绩效不达标 / 合规问题（必填）"
            @update:value="(v: string) => (createForm.reason = v)"
          />
        </NFormItem>
        <NFormItem label="发起人">
          <NInput
            :value="createForm.initiator"
            placeholder="必填"
            @update:value="(v: string) => (createForm.initiator = v)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="createShow = false">取消</NButton>
          <NButton type="primary" @click="submitCreate">创建案件</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal
      :show="Boolean(approveTarget)"
      preset="card"
      :title="`退出审批 · ${approveTarget?.exitNo ?? ''}`"
      :style="wideStyle"
      @update:show="(v: boolean) => !v && (approveTarget = null)"
    >
      <template v-if="approveTarget">
        <NAlert :type="approveBlocked.length ? 'error' : 'success'" class="gate-alert">
          {{ partnerName(approveTarget.partnerId) }} · {{ exitTypeLabel[approveTarget.type] }} ·
          {{ retainStrategyLabel[approveTarget.retainStrategy] }}。
          {{
            approveBlocked.length
              ? `前置清单 ${approveBlocked.length} 项阻塞未清零，禁止批准。`
              : '前置清单全部通过，可批准。'
          }}
        </NAlert>
        <div class="check-list">
          <div v-for="i in approveChecklist" :key="i.code" class="check-row">
            <NTag size="small" :type="i.blocked ? 'error' : 'success'" :bordered="false">
              {{ i.blocked ? '阻塞' : '通过' }}
            </NTag>
            <span class="check-label">{{ i.label }}</span>
            <span class="check-detail">{{ i.detail }}</span>
          </div>
        </div>
        <NForm label-placement="left" label-width="96">
          <NFormItem label="审批人">
            <NInput
              :value="approveForm.approver"
              placeholder="不得与发起人相同（不相容职务分离）"
              @update:value="(v: string) => (approveForm.approver = v)"
            />
          </NFormItem>
          <NFormItem label="审批意见">
            <NInput
              :value="approveForm.opinion"
              type="textarea"
              :rows="2"
              placeholder="必填"
              @update:value="(v: string) => (approveForm.opinion = v)"
            />
          </NFormItem>
        </NForm>
      </template>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="approveTarget = null">取消</NButton>
          <NButton type="primary" @click="submitApprove">批准退出</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal
      :show="Boolean(cancelTarget)"
      preset="card"
      :title="`取消案件 · ${cancelTarget?.exitNo ?? ''}`"
      :style="modalStyle"
      @update:show="(v: boolean) => !v && (cancelTarget = null)"
    >
      <NForm label-placement="left" label-width="96">
        <NFormItem label="操作人">
          <NInput
            :value="cancelForm.operator"
            placeholder="必填"
            @update:value="(v: string) => (cancelForm.operator = v)"
          />
        </NFormItem>
        <NFormItem label="取消原因">
          <NInput
            :value="cancelForm.reason"
            type="textarea"
            :rows="3"
            placeholder="必填，留痕可追溯"
            @update:value="(v: string) => (cancelForm.reason = v)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="cancelTarget = null">返回</NButton>
          <NButton type="warning" @click="submitCancel">确认取消</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal
      :show="Boolean(completeTarget)"
      preset="card"
      :title="`完成退出 · ${completeTarget?.exitNo ?? ''}`"
      :style="modalStyle"
      @update:show="(v: boolean) => !v && (completeTarget = null)"
    >
      <template v-if="completeTarget && completeGate">
        <div class="gate-box">
          <div :class="completeGate.unsettled === 0 ? 'gate-ok' : 'gate-bad'">
            回收结清：{{ completeGate.total - completeGate.unsettled }}/{{ completeGate.total }} 项
            <template v-if="completeGate.unsettled > 0">
              （未结清 {{ completeGate.unsettled }} 项 / {{ completeGate.openAmount }} 万，须全部回收或核销）
            </template>
          </div>
          <div :class="completeGate.covered ? 'gate-ok' : 'gate-bad'">
            承接覆盖：{{
              completeGate.plans === 0
                ? '无承接方案（视为无承接需求）'
                : `有效比例 ${(completeGate.eff * 100).toFixed(0)}%（须合计 100% 且全部确认）`
            }}
          </div>
          <div class="gate-note">
            完成后按「{{ retainStrategyLabel[completeTarget.retainStrategy] }}」处理伙伴关系，合作历史完整保留。
          </div>
        </div>
        <NForm label-placement="left" label-width="96">
          <NFormItem label="经办人">
            <NInput
              :value="completeForm.operator"
              placeholder="必填"
              @update:value="(v: string) => (completeForm.operator = v)"
            />
          </NFormItem>
          <NFormItem label="完成说明">
            <NInput
              :value="completeForm.note"
              type="textarea"
              :rows="3"
              placeholder="必填：交接结论 / 遗留事项说明"
              @update:value="(v: string) => (completeForm.note = v)"
            />
          </NFormItem>
        </NForm>
      </template>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="completeTarget = null">取消</NButton>
          <NButton type="primary" @click="submitComplete">完成退出</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.gate-alert {
  margin-bottom: 12px;
}
.check-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 12px;
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-fill);
}
.check-row {
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-size: 13px;
}
.check-label {
  min-width: 110px;
  font-weight: 600;
  color: var(--pv-text);
}
.check-detail {
  color: var(--pv-muted);
}
.gate-box {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 12px;
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-fill);
  font-size: 13px;
}
.gate-ok {
  color: var(--pv-success);
}
.gate-bad {
  color: var(--pv-error);
}
.gate-note {
  color: var(--pv-muted);
}
</style>
