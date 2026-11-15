<script setup lang="ts">
/**
 * 指标在线动态监测 — 工单详情抽屉（FR-TICKET-02~04）
 * 依赖：../../data/service、../../constants
 * 被依赖：ticket/TicketList.vue
 * 约束：可执行动作严格由 status + awaitConfirm 推导，不在前端另造一套状态机；
 *       动作成功后由父级重新取数回填，抽屉自身不缓存工单副本。
 */
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NTag, useDialog, useMessage } from 'naive-ui';
import type { Ticket, TicketAction } from '@/types/api/indicator';
import { DS } from '../../data/service';
import { STATUS_TAG_TYPE } from '../../constants';

const props = defineProps<{ show: boolean; ticket: Ticket | null }>();

const emit = defineEmits<{ 'update:show': [value: boolean]; changed: [] }>();

const router = useRouter();
const message = useMessage();
const dialog = useDialog();

const acting = ref(false);
const modalStyle = { width: '480px', maxHeight: '85vh' };
const showFeedback = ref(false);
const feedbackText = ref('已完成整改，指标回归正常区间。');

const currentIdx = computed(() => props.ticket?.flow.findIndex(f => !f.done) ?? -1);

const actions = computed<{ key: TicketAction; label: string; danger?: boolean }[]>(() => {
  const t = props.ticket;
  if (!t) return [];
  if (t.status === '待处理') {
    return [
      { key: 'approve', label: '审批通过' },
      { key: 'reject', label: '驳回', danger: true }
    ];
  }
  if (t.status === '处理中' && t.awaitConfirm) {
    return [
      { key: 'confirm', label: '确认办结' },
      { key: 'return', label: '退回重办' }
    ];
  }
  if (t.status === '处理中') return [{ key: 'feedback', label: '提交处理反馈' }];
  return [];
});

watch(
  () => props.show,
  open => {
    if (open) feedbackText.value = '已完成整改，指标回归正常区间。';
  }
);

async function run(action: TicketAction, remark: string) {
  if (!props.ticket) return;
  acting.value = true;
  try {
    const r = await DS.mutate('ticketAction', { id: props.ticket.id, action, remark });
    message.success(`工单 ${props.ticket.id} 已流转：${r.status}`);
    emit('changed');
  } catch (err) {
    message.error(err instanceof Error ? err.message : '流转失败');
  } finally {
    acting.value = false;
  }
}

function onAction(action: TicketAction, label: string) {
  if (action === 'feedback') {
    showFeedback.value = true;
    return;
  }
  dialog.warning({
    title: label,
    content: () => `确定对工单 ${props.ticket?.id ?? ''} 执行「${label}」？`,
    positiveText: label,
    negativeText: '取消',
    onPositiveClick: () => run(action, '')
  });
}

function submitFeedback() {
  showFeedback.value = false;
  run('feedback', feedbackText.value.trim());
}

function stepState(index: number) {
  if (props.ticket?.flow[index]?.done) return 'finish';
  return index === currentIdx.value ? 'process' : 'wait';
}
</script>

<template>
  <div>
    <NDrawer :show="show" :width="560" @update:show="emit('update:show', $event)">
      <NDrawerContent :title="`工单详情 · ${ticket?.id ?? ''}`" closable>
        <template v-if="ticket">
          <NDivider title-placement="left">基本信息</NDivider>
          <NDescriptions :column="2" bordered size="small" label-placement="left">
            <NDescriptionsItem label="工单编号">{{ ticket.id }}</NDescriptionsItem>
            <NDescriptionsItem label="工单类型">{{ ticket.type }}</NDescriptionsItem>
            <NDescriptionsItem label="标题" :span="2">{{ ticket.title }}</NDescriptionsItem>
            <NDescriptionsItem label="关联指标">
              <NButton text type="primary" size="small" @click="router.push(`/indicator/detail/${ticket.indicatorId}`)">
                {{ ticket.indicatorName }}
              </NButton>
            </NDescriptionsItem>
            <NDescriptionsItem label="责任单位">{{ ticket.unitName }}</NDescriptionsItem>
            <NDescriptionsItem label="发起人">{{ ticket.initiator }}</NDescriptionsItem>
            <NDescriptionsItem label="创建时间">{{ ticket.createdAt }}</NDescriptionsItem>
            <NDescriptionsItem label="当前状态" :span="2">
              <NTag size="small" :type="STATUS_TAG_TYPE[ticket.status] ?? 'default'" bordered>{{ ticket.status }}</NTag>
            </NDescriptionsItem>
          </NDescriptions>

          <NDivider title-placement="left">流转进度（发起 → 审批 → 处理反馈 → 确认）</NDivider>
          <NSteps vertical size="small">
            <NStep
              v-for="(f, i) in ticket.flow"
              :key="f.step"
              :title="f.step"
              :description="`${f.actor} · ${f.time || '待办理'}`"
              :status="stepState(i)"
            />
          </NSteps>

          <template v-if="ticket.feedback">
            <NDivider title-placement="left">处理反馈</NDivider>
            <NAlert type="info" :bordered="false">{{ ticket.feedback }}</NAlert>
          </template>

          <template v-if="actions.length">
            <NDivider title-placement="left">当前可执行动作</NDivider>
            <div class="im-tdrawer__actions">
              <NButton
                v-for="a in actions"
                :key="a.key"
                :type="a.danger ? 'error' : 'primary'"
                :loading="acting"
                @click="onAction(a.key, a.label)"
              >
                {{ a.label }}
              </NButton>
            </div>
            <p class="im-tdrawer__note">演示环境以当前用户「张明」模拟各环节办理人。</p>
          </template>
        </template>
        <NEmpty v-else description="工单不存在或已被移除" />
      </NDrawerContent>
    </NDrawer>

    <NModal
      :show="showFeedback"
      preset="card"
      :title="`提交处理反馈 · ${ticket?.id ?? ''}`"
      :style="modalStyle"
      @update:show="v => (showFeedback = v)"
    >
      <NForm label-placement="top" size="small">
        <NFormItem label="反馈说明">
          <NInput
            :value="feedbackText"
            type="textarea"
            :rows="4"
            placeholder="请说明整改措施与结果…"
            @update:value="v => (feedbackText = v)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <div class="im-tdrawer__footer">
          <NButton @click="showFeedback = false">取消</NButton>
          <NButton type="primary" :loading="acting" @click="submitFeedback">提交反馈</NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.im-tdrawer__actions {
  display: flex;
  flex-direction: row;
  gap: 8px;
}

.im-tdrawer__note {
  margin: 8px 0 0;
  font-size: 11px;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-tdrawer__footer {
  display: flex;
  flex-direction: row;
  justify-content: flex-end;
  gap: 8px;
}
</style>
