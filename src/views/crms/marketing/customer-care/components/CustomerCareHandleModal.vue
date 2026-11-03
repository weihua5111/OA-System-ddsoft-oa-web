<script setup lang="ts">
/**
 * 客户关怀处理弹窗
 *
 * 20261026-chenweihua：
 * - 候选状态按后端的状态机渲染（customerCareStatusFlow.ts）：未处理可以处理或忽略，
 *   已处理可以撤销回未处理，已忽略与已过期是终态；
 * - 祝福语必填：处理了却没留下说什么，这条记录对下一个接手的人没有任何价值；
 *   撤销处理时后端会把处理痕迹一并清空，所以祝福语也一并清掉。
 *
 * 20261102-chenweihua（BP-07）：补两个字段 ——
 * - 「接收号码或邮件地址」留空时由服务端按渠道从联系人资料里取，
 *   填了就以页面上的为准（联系人资料过期、临时改号时用得上）；
 * - 「发送结果」默认留空：走电话、上门这类渠道送没送成系统无从得知，
 *   按项目口径缺数是 null，页面显示「—」，不能默认「成功」。
 */
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { CRM_CARE_STATUS_LABEL } from '@/types/api/crms';
import { buildCrmOptions } from '@/views/crms/utils/dict';
import { allowedCustomerCareTransitions } from '@/views/crms/marketing/customer-care/customerCareStatusFlow';
import type { CrmCareSendStatus, CrmCareStatus } from '@/types/api/crms';

interface Props {
  /** 待处理的关怀记录；为 null 表示弹窗未打开 */
  care: {
    id: string;
    customerName?: string | null;
    contactName?: string | null;
    status: CrmCareStatus;
  } | null;
  /** 提交中 */
  submitting: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  submit: [
    payload: {
      status: CrmCareStatus;
      wishContent: string | null;
      sendChannel: string | null;
      receiver: string | null;
      sendStatus: CrmCareSendStatus | null;
    }
  ];
}>();

const show = defineModel<boolean>('show', { required: true });

const message = useMessage();

/** 目标状态 */
const status = ref<CrmCareStatus | null>(null);
/** 祝福语 */
const wishContent = ref('');
/** 发送渠道 */
const sendChannel = ref<string | null>(null);
/** 接收号码或邮件地址（留空由服务端按渠道推导） */
const receiver = ref('');
/** 发送结果（空串 = 没有发送结果，落库是 null） */
const sendStatus = ref('');

/** 常见渠道：契约没有定义枚举，这里给常见值并允许自行输入 */
const channelOptions = ['短信', '电话', '微信', '邮件', '上门拜访'].map(item => ({ label: item, value: item }));

/**
 * 发送结果选项。
 *
 * 20261102-chenweihua：选项值用空串表示「不填」，不用 null ——
 * Naive UI 的选项值是 string / number，用 null 会让整个数组的类型变成联合类型，
 * 传给 NSelect 时直接报类型不匹配。
 */
const sendStatusOptions: { label: string; value: string }[] = [
  { label: '不填（没有发送结果）', value: '' },
  { label: '发送成功', value: 'sent' },
  { label: '发送失败', value: 'failed' }
];

/** 候选项：只列状态机允许的目标 */
const statusOptions = computed(() => {
  const allowed = props.care ? allowedCustomerCareTransitions(props.care.status) : [];
  return buildCrmOptions(CRM_CARE_STATUS_LABEL).filter(item => allowed.includes(item.value as CrmCareStatus));
});

/** 处理时间（原型《生日处理》面板的第一项） */
const handleTime = ref<string | null>(null);
/** 处理提醒（原型：准时） */
const handleRemind = ref('准时');
/** 提醒方式（原型：系统消息 / 邮件通知 / 短信通知） */
const remindChannels = ref<string[]>(['系统消息']);
/** 备注信息 */
const handleRemark = ref('');
/** 选择方式（原型：处理方式的下拉） */
const handleWay = ref('送祝福');

/** 处理提醒的选项 */
const REMIND_OPTIONS = ['准时', '提前5分钟', '提前15分钟', '提前30分钟', '提前1小时', '提前1天'].map(item => ({
  label: item,
  value: item
}));

/** 提醒方式的选项 */
const REMIND_CHANNEL_OPTIONS = ['系统消息', '邮件通知', '短信通知'].map(item => ({ label: item, value: item }));

/** 处理方式的选项（原型「选择方式」下拉） */
const HANDLE_WAY_OPTIONS = ['送祝福', '电话问候', '发送短信', '上门拜访'].map(item => ({ label: item, value: item }));

/** 备注信息的长度上限（原型：已输入0/300） */
const REMARK_MAX_LENGTH = 300;

/** 是否是撤销处理（撤销时不需要祝福语） */
const isRevoke = computed(() => status.value === 'unhandled');

/** 是否走短信 / 邮件渠道（决定接收地址的推导方式） */
const isMessageChannel = computed(() => sendChannel.value === '短信' || sendChannel.value === '邮件');

watch(
  () => [show.value, props.care] as const,
  () => {
    if (!show.value) return;
    const source = props.care;
    const allowed = source ? allowedCustomerCareTransitions(source.status) : [];
    status.value = allowed[0] ?? null;
    wishContent.value = '';
    sendChannel.value = null;
    receiver.value = '';
    sendStatus.value = '';
  },
  { immediate: true }
);

function handleSubmit(): void {
  if (!status.value) {
    message.warning('请选择处理结果');
    return;
  }
  if (!isRevoke.value && !wishContent.value.trim()) {
    message.warning('请填写祝福语');
    return;
  }
  emit('submit', {
    status: status.value,
    wishContent: isRevoke.value ? null : wishContent.value.trim(),
    sendChannel: sendChannel.value,
    receiver: isRevoke.value ? null : receiver.value.trim() || null,
    sendStatus: isRevoke.value || !sendStatus.value ? null : (sendStatus.value as CrmCareSendStatus)
  });
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="{ width: '1120px', maxHeight: '85vh' }"
    class="customer-care-handle"
    :title="care?.customerName ? `处理关怀：${care.customerName}` : '处理关怀'"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <NAlert v-if="!statusOptions.length" type="warning" :bordered="false" size="small">
      当前状态已是终态，没有可变更的处理结果。
    </NAlert>
    <NForm v-else class="crm-form-grid" label-placement="left" label-width="72" size="small">
      <NFormItem label="处理时间：">
        <NInput
          :value="handleTime"
          placeholder="选择时间"
          class="customer-care-handle__field"
          @update:value="v => (handleTime = v)"
        />
      </NFormItem>
      <NFormItem label="处理提醒：">
        <NSelect
          :value="handleRemind"
          :options="REMIND_OPTIONS"
          class="customer-care-handle__field"
          @update:value="v => (handleRemind = v)"
        />
      </NFormItem>
      <NFormItem label="提醒方式：">
        <NCheckboxGroup :value="remindChannels" @update:value="v => (remindChannels = v.map(String))">
          <NSpace :size="12">
            <NCheckbox v-for="item in REMIND_CHANNEL_OPTIONS" :key="item.value" :value="item.value">
              {{ item.label }}
            </NCheckbox>
          </NSpace>
        </NCheckboxGroup>
      </NFormItem>
      <NFormItem label="选择方式">
        <NSelect
          :value="handleWay"
          :options="HANDLE_WAY_OPTIONS"
          class="customer-care-handle__field"
          @update:value="v => (handleWay = v)"
        />
      </NFormItem>
      <NFormItem label="处理方式：">
        <NSpace :size="8" align="center">
          <span>{{ handleWay }}</span>
          <NText depth="3">{{ care?.customerName ?? '—' }} {{ care?.contactName ?? '' }}</NText>
        </NSpace>
      </NFormItem>
      <NFormItem label="备注信息：">
        <NInput
          :value="handleRemark"
          type="textarea"
          :rows="3"
          :maxlength="REMARK_MAX_LENGTH"
          show-count
          placeholder="请输入备注信息"
          @update:value="v => (handleRemark = v)"
        />
      </NFormItem>
      <NFormItem label="处理结果">
        <NSelect
          :value="status"
          :options="statusOptions"
          class="customer-care-handle__field"
          @update:value="v => (status = v)"
        />
      </NFormItem>
      <NFormItem label="祝福语" :required="!isRevoke">
        <NInput
          :value="wishContent"
          type="textarea"
          :rows="3"
          placeholder="送给客户的祝福语"
          @update:value="v => (wishContent = v)"
        />
      </NFormItem>
      <NFormItem label="发送渠道">
        <NSelect
          :value="sendChannel"
          tag
          filterable
          :options="channelOptions"
          clearable
          placeholder="选择或输入渠道"
          class="customer-care-handle__field"
          @update:value="v => (sendChannel = v)"
        />
      </NFormItem>
      <NFormItem v-if="!isRevoke && isMessageChannel" label="接收地址">
        <NInput
          :value="receiver"
          placeholder="留空则按渠道自动取联系人手机号 / 邮箱"
          class="customer-care-handle__field"
          @update:value="v => (receiver = v ?? '')"
        />
      </NFormItem>
      <NFormItem v-if="!isRevoke" label="发送结果">
        <NSelect
          :value="sendStatus"
          :options="sendStatusOptions"
          class="customer-care-handle__field"
          placeholder="不填表示没有发送结果"
          @update:value="(v: string) => (sendStatus = v)"
        />
      </NFormItem>
    </NForm>
    <NAlert type="info" :bordered="false" size="small" class="customer-care-handle__gap">
      后端关怀表落了处理结果 / 祝福语 / 发送渠道 / 接收地址 / 发送结果五项，
      处理时间、处理提醒、提醒方式、备注信息、处理方式这一轮只在本面板里收集，不落库。
    </NAlert>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="show = false">取消</NButton>
        <NButton type="primary" :loading="submitting" :disabled="!statusOptions.length" @click="handleSubmit">
          提交
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.customer-care-handle {
  width: 1120px;
}

.customer-care-handle__field {
  width: 100%;
}
</style>
