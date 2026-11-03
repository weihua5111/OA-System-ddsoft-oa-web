<script setup lang="ts">
/**
 * 群发详情弹窗（原型《短信群发》《邮件群发》《群发审核》里的「群发详情」面板）
 *
 * 20261030-chenweihua：原型这一块分两段 ——
 * 上段「群发信息」（内容 / 数量 / 发送人员 / 发送时间 / 群发状态 / 提交时间），
 * 下段「审核信息」（审核人员 / 审核结果 / 审核时间 / 审核备注）。
 * 邮件那张多一行「邮件模板 / 邮件正文」，正文用「点击查看」展开。
 *
 * <p>20261030-chenweihua：后端群发任务没有单独的邮件正文字段（content 存的是邮件标题），
 * 正文的列位保留并显示「—」，点「点击查看」如实说明只落了标题。
 */
import { computed, ref } from 'vue';
import { NAlert, NDescriptions, NDescriptionsItem, NModal, NTag } from 'naive-ui';
import { CRM_MASS_SEND_STATUS_LABEL } from '@/types/api/crms';
import { crmLabel } from '@/views/crms/utils/dict';
import { formatCrmDateTime, formatCrmNumber, formatCrmText } from '@/views/crms/utils/format';
import type { MassSendRow } from '@/views/crms/marketing/massSend';
import { MASS_SEND_AUDIT_STATUS_LABEL, massSendAuditStatusOf } from './massSendAudit';
import type { MassSendChannel } from './massSendCreate';

interface Props {
  /** 群发任务 */
  task: MassSendRow | null;
  /** 渠道：短信 / 邮件 */
  channel: MassSendChannel;
}

const props = defineProps<Props>();

const show = defineModel<boolean>('show', { required: true });

/** 邮件正文展开弹窗 */
const bodyShow = ref(false);

/** 内容列文案（短信内容： / 邮件模板：） */
const contentLabel = computed(() => (props.channel === 'sms' ? '短信内容：' : '邮件模板：'));

/** 数量列文案（短信条数： / 邮件数量：） */
const countLabel = computed(() => (props.channel === 'sms' ? '短信条数：' : '邮件数量：'));

/** 审核结果（由群发状态推导，后端把审核结论与发送进度揉在一个字段里） */
const auditResult = computed(() => {
  const status = props.task?.status;
  if (!status) return '—';
  const auditStatus = massSendAuditStatusOf(status);
  if (!auditStatus) return '—';
  return MASS_SEND_AUDIT_STATUS_LABEL[auditStatus];
});

/** 群发状态文案 */
const statusLabel = computed(() => {
  const status = props.task?.status;
  if (!status) return '—';
  return crmLabel(CRM_MASS_SEND_STATUS_LABEL, status);
});

/** 邮件正文说明（后端只落了标题） */
const BODY_TIP = '后端群发任务目前只保存了邮件标题，没有单独的邮件正文字段（进度总表 BP-07）。';
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="{ maxHeight: '85vh' }"
    class="mass-send-info"
    title="群发详情"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <div v-if="props.task" class="mass-send-info__body">
      <div class="mass-send-info__section-title">群发信息</div>
      <NDescriptions label-placement="left" :column="2" size="small" bordered>
        <NDescriptionsItem :label="contentLabel" :span="2">
          <template v-if="props.channel === 'sms'">
            {{ formatCrmText(props.task.content) }}
          </template>
          <template v-else>
            {{ formatCrmText(props.task.taskName) }}
          </template>
        </NDescriptionsItem>

        <NDescriptionsItem v-if="props.channel === 'email'" label="邮件正文：" :span="2">
          <NText depth="3">—</NText>
          <NButton text type="primary" size="small" @click="bodyShow = true">点击查看</NButton>
        </NDescriptionsItem>

        <NDescriptionsItem :label="countLabel">{{ formatCrmNumber(props.task.targetCount) }}</NDescriptionsItem>
        <NDescriptionsItem label="发送人员：">{{ formatCrmText(props.task.creatorName) }}</NDescriptionsItem>
        <NDescriptionsItem label="发送时间：">{{ formatCrmDateTime(props.task.sendTime) }}</NDescriptionsItem>
        <NDescriptionsItem label="群发状态：">
          <NTag size="small" :bordered="false">{{ statusLabel }}</NTag>
        </NDescriptionsItem>
        <NDescriptionsItem label="提交时间：" :span="2">
          {{ formatCrmDateTime(props.task.createTime) }}
        </NDescriptionsItem>
      </NDescriptions>

      <div class="mass-send-info__section-title">审核信息</div>
      <NDescriptions label-placement="left" :column="2" size="small" bordered>
        <NDescriptionsItem label="审核人员：">{{ formatCrmText(props.task.auditUserName) }}</NDescriptionsItem>
        <NDescriptionsItem label="审核结果：">{{ auditResult }}</NDescriptionsItem>
        <NDescriptionsItem label="审核时间：">{{ formatCrmDateTime(props.task.auditTime) }}</NDescriptionsItem>
        <NDescriptionsItem label="审核备注：">{{ formatCrmText(props.task.auditRemark) }}</NDescriptionsItem>
      </NDescriptions>
    </div>

    <NModal
      :show="bodyShow"
      preset="card"
      style="width: 560px; max-height: 85vh"
      title="邮件正文"
      @update:show="v => (bodyShow = v)"
    >
      <NAlert type="warning" :bordered="false" size="small">
        {{ BODY_TIP }}
      </NAlert>
      <div class="mass-send-info__body-text">{{ formatCrmText(props.task?.content) }}</div>
    </NModal>
  </NModal>
</template>

<style scoped>
.mass-send-info {
  width: 720px;
}

.mass-send-info__body {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.mass-send-info__section-title {
  font-weight: 600;
  margin-top: 4px;
}

.mass-send-info__body-text {
  margin-top: 12px;
  white-space: pre-wrap;
  line-height: 1.8;
}
</style>
