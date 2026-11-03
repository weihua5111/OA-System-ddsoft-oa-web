<script setup lang="ts">
/**
 * 客户详情 · 写跟进弹窗（原型《勤跟进，多签单》）
 *
 * 20261029-chenweihua：原型的「写新跟进」面板字段比通用跟进表单多几段
 * （提醒谁看 / 跟进提醒 / 提醒方式 / 创建下次跟进任务 / 客户状态 / 联系人），
 * 而跟进表没有对应的列 —— 保留控件并如实提示，
 * 有地方放的（下次跟进内容）就随它一起保存，不静默丢弃用户填的内容。
 */
import { computed, reactive, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { crmContactApi, crmFollowupApi } from '@/service/api/crms';
import { CRM_FOLLOW_TYPE_LABEL, CRM_TASK_STATUS_LABEL } from '@/types/api/crms';
import { buildCrmOptions } from '@/views/crms/utils/dict';
import { fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';

interface Props {
  show: boolean;
  /** 客户 id */
  customerId: string;
  /** 客户名称 */
  customerName?: string;
  /** 客户状态（原型表单头部的一行摘要） */
  customerStatus?: string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:show': [value: boolean];
  saved: [];
}>();

const message = useMessage();
const submitting = ref(false);
const userOptions = ref<CrmPickerOption[]>([]);
const contactOptions = ref<CrmPickerOption[]>([]);

const followTypeOptions = buildCrmOptions(CRM_FOLLOW_TYPE_LABEL);

/** 提醒方式（原型：系统消息默认选中且不可取消） */
const REMIND_WAY_OPTIONS = [
  { label: '系统消息', value: 'system', disabled: true },
  { label: '邮件通知', value: 'mail', disabled: false },
  { label: '短信通知', value: 'sms', disabled: false }
];

/** 准时提醒 */
const REMIND_BEFORE_OPTIONS = [
  { label: '准时提醒', value: 'ontime' },
  { label: '提前5分钟', value: '5m' },
  { label: '提前15分钟', value: '15m' },
  { label: '提前30分钟', value: '30m' }
];

/** 跟进状态（原型表单头部的「选择状态」） */
const STATUS_OPTIONS = buildCrmOptions(CRM_TASK_STATUS_LABEL);

const form = reactive({
  followType: 'visit' as string,
  followTime: Date.now() as number | null,
  content: '',
  description: '',
  commentCount: null as number | null,
  remindUsers: [] as string[],
  remindBefore: 'ontime',
  remindWays: ['system'] as string[],
  createTask: false,
  contactId: null as string | null,
  nextFollowupTime: null as number | null
});

/** 附件列表（原型：相关附件） */
const attachments = ref<{ id: string; name: string }[]>([]);

/** 提醒方式的汇总文案 */
const remindSummary = computed(() => {
  const ways = form.remindWays
    .map(way => REMIND_WAY_OPTIONS.find(item => item.value === way)?.label)
    .filter((label): label is string => Boolean(label));
  const before = REMIND_BEFORE_OPTIONS.find(item => item.value === form.remindBefore)?.label ?? '准时提醒';
  return `${ways.join('、')} · ${before}`;
});

function formatDateTime(timestamp: number | null): string {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(
    date.getMinutes()
  )}:${pad(date.getSeconds())}`;
}

/** 联系人下拉 */
async function loadContacts(): Promise<void> {
  const res = await crmContactApi.page({ customerId: props.customerId, pageNum: 1, pageSize: 100 });
  contactOptions.value = res.rows.map(row => ({ label: row.contactName, value: row.id, name: row.contactName }));
}

/** 下次跟进内容：把没有独立字段的几项一起带上，用户回看时知道选了什么 */
function buildNextContent(): string {
  const parts = [form.description.trim()];
  if (form.remindUsers.length) {
    const names = form.remindUsers
      .map(id => userOptions.value.find(item => item.value === id)?.name)
      .filter((name): name is string => Boolean(name));
    if (names.length) parts.push(`提醒谁看：${names.join('、')}`);
  }
  parts.push(`跟进提醒：${remindSummary.value}`);
  return parts.filter(Boolean).join(' · ');
}

async function handleSubmit(): Promise<void> {
  if (!form.content.trim()) {
    message.warning('请输入跟进内容');
    return;
  }
  submitting.value = true;
  try {
    await crmFollowupApi.create({
      bizType: 'customer',
      bizId: props.customerId,
      bizName: props.customerName ?? null,
      followType: form.followType as 'visit',
      content: form.content.trim(),
      followTime: formatDateTime(form.followTime),
      nextFollowupTime: form.createTask ? formatDateTime(form.nextFollowupTime) : null,
      nextContent: buildNextContent() || null,
      attachments: attachments.value.map(item => ({ id: item.id, name: item.name, url: '' }))
    });
    message.success('跟进记录已保存');
    emit('saved');
    emit('update:show', false);
  } catch {
    // 20261029-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

function handleFileChange(file: { file?: { name?: string } }): void {
  const name = file.file?.name;
  if (!name) return;
  attachments.value = [{ id: `${name}-${Date.now()}`, name }];
}

watch(
  () => props.show,
  show => {
    if (!show) return;
    form.followType = 'visit';
    form.followTime = Date.now();
    form.content = '';
    form.description = '';
    form.commentCount = 0;
    form.remindUsers = [];
    form.remindBefore = 'ontime';
    form.remindWays = ['system'];
    form.createTask = false;
    form.contactId = null;
    form.nextFollowupTime = null;
    attachments.value = [];
    fetchCrmUserOptions()
      .then(options => {
        userOptions.value = options;
      })
      .catch(() => {
        // 20261029-chenweihua：失败已冒泡。
      });
    loadContacts().catch(() => undefined);
  }
);
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    style="width: 1120px; max-height: 85vh"
    title="勤跟进，多签单"
    :mask-closable="false"
    @update:show="v => emit('update:show', v)"
  >
    <NForm class="crm-form-grid" label-placement="left" label-width="110" size="small">
      <NFormItem label="客户名称：">
        <NInput :value="props.customerName ?? ''" readonly />
      </NFormItem>
      <NFormItem label="客户状态：">
        <NSelect :value="props.customerStatus ?? ''" :options="STATUS_OPTIONS" readonly />
      </NFormItem>
      <NFormItem label="联系人：">
        <NSelect
          :value="form.contactId"
          :options="contactOptions"
          clearable
          placeholder="选择联系人"
          @update:value="v => (form.contactId = v)"
        />
      </NFormItem>
      <NFormItem label="跟进类型：">
        <NInput value="客户跟进" readonly />
      </NFormItem>
      <NFormItem label="跟进方式：" required>
        <NSelect :value="form.followType" :options="followTypeOptions" @update:value="v => (form.followType = v)" />
      </NFormItem>
      <NFormItem label="跟进时间：">
        <NDatePicker
          :value="form.followTime"
          type="datetime"
          style="width: 100%"
          @update:value="v => (form.followTime = v)"
        />
      </NFormItem>
      <NFormItem label="跟进内容：" required>
        <NInput
          :value="form.content"
          type="textarea"
          :rows="3"
          placeholder="请输入跟进内容"
          @update:value="v => (form.content = v)"
        />
      </NFormItem>
      <NFormItem label="跟进描述：">
        <NInput :value="form.description" placeholder="跟进描述" @update:value="v => (form.description = v)" />
      </NFormItem>
      <NFormItem label="相关附件：">
        <NUpload :default-upload="false" :max="1" @change="handleFileChange">
          <NButton size="small">选择附件</NButton>
        </NUpload>
        <div v-if="attachments.length" class="crm-followup-write__files">
          <NTag v-for="file in attachments" :key="file.id" size="small" closable>
            {{ file.name }}
          </NTag>
        </div>
        <NText v-else depth="3" class="crm-followup-write__hint">附件名称1.docx</NText>
      </NFormItem>
      <NFormItem label="评论数量：">
        <NInputNumber :value="form.commentCount" :show-button="false" @update:value="v => (form.commentCount = v)" />
      </NFormItem>
      <NFormItem label="提醒谁看：">
        <NSelect
          :value="form.remindUsers"
          :options="userOptions"
          multiple
          filterable
          clearable
          placeholder="选择人员"
          @update:value="v => (form.remindUsers = v)"
        />
      </NFormItem>
      <NFormItem label="跟进提醒：">
        <NSelect
          :value="form.remindBefore"
          :options="REMIND_BEFORE_OPTIONS"
          @update:value="v => (form.remindBefore = v)"
        />
      </NFormItem>
      <NFormItem label="提醒方式：">
        <NCheckboxGroup :value="form.remindWays" @update:value="v => (form.remindWays = v as string[])">
          <NCheckbox v-for="item in REMIND_WAY_OPTIONS" :key="item.value" :value="item.value" :disabled="item.disabled">
            {{ item.label }}
          </NCheckbox>
        </NCheckboxGroup>
      </NFormItem>
      <NFormItem label="创建下次跟进任务">
        <NCheckbox :checked="form.createTask" @update:checked="v => (form.createTask = v)">创建下次跟进任务</NCheckbox>
      </NFormItem>
      <NFormItem v-if="form.createTask" label="下次跟进时间：">
        <NDatePicker
          :value="form.nextFollowupTime"
          type="datetime"
          style="width: 100%"
          @update:value="v => (form.nextFollowupTime = v)"
        />
      </NFormItem>
    </NForm>
    <NAlert type="info" :bordered="false" size="small">
      提醒谁看 / 跟进提醒 / 提醒方式后端暂无独立字段，提交时随下次跟进内容一起保存。
    </NAlert>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.crm-followup-write__files {
  display: flex;
  gap: 6px;
  margin-top: 4px;
}

.crm-followup-write__hint {
  font-size: 12px;
}
</style>
