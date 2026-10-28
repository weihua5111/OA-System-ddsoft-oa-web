<script setup lang="ts">
/**
 * 销售线索新增 / 编辑弹窗（结构级 1:1 对齐 Axure 原型《添加线索》）
 *
 * 20261028-chenweihua：原型《添加线索》的字段逐项照抄，顺序不变 ——
 * 客户名称 / 归属人员 / 线索来源 / 联系人姓名 / 部门职务 / 尊称 / 手机号码 / 角色 /
 * 固定电话 / 传真号码 / 电子邮箱 / 微信账号 / QQ号码 / 下次跟进 / 跟进人员 /
 * 任务提醒（创建跟进任务 → 提醒方式 / 准时提醒 / 跟进内容）/ 线索状态。
 *
 * <p><b>原型的三条硬规则</b>（Axure 注释里写明的，这里都实现了）：
 * ① 客户名称即时判重，重复不允许提交；
 * ② 客户名称支持关键字下拉匹配检索；
 * ③ 客户名称长度 3~25 个汉字。
 *
 * <p><b>字段与后端的对应关系</b>：
 * - `fe_crm_lead` 里没有的列（部门职务 / 尊称 / 角色 / 固定电话 / 传真号码 / 微信账号 / QQ号码）
 *   保留控件但标灰，说明写在 tooltip 里 —— 宁可标灰，也不给一个填了存不进去的框；
 * - 原型《添加线索》没有「线索名称」字段，而 `lead_name` 是 NOT NULL 列且后端判重，
 *   所以线索名称取**客户名称**（这与原型「客户名称重复则不允许提交」是一条口径）；
 * - 「提醒方式」「准时提醒」任务表没有独立列，随任务备注一起保存（文案可见，不是静默丢弃）。
 *
 * <p><b>线索来源</b>：原型给了 10 个来源（电话营销 / 主动来电 / 客户介绍…），
 * 后端枚举只有 6 个（拜访获取 / 电话获取 / 线上获取 / 转介绍 / 展会获取 / 其它），
 * 这里用后端的真实取值 —— 填进去的值必须能被筛选命中。
 */
import { computed, reactive, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { crmCustomerApi, crmLeadApi, crmTaskApi } from '@/service/api/cmrs';
import { getLoginUser } from '@/utils/sso';
import { useCrmUserOptions } from '@/views/cmrs/customer/components/useCrmUserOptions';
import CrmFollowupTaskSection from '@/views/cmrs/components/CrmFollowupTaskSection.vue';
import { buildCrmRemindSummary, createCrmFollowupTaskValue } from '@/views/cmrs/components/followupTask';
import { CRM_CUSTOMER_SOURCE_LABEL, CRM_LEAD_STATUS_LABEL } from '@/types/api/cmrs';
import { buildCrmOptions } from '@/views/cmrs/utils/dict';
import type { CrmFollowupTaskValue } from '@/views/cmrs/components/followupTask';
import type { CrmCustomerSource, CrmLead, CrmLeadCmd, CrmLeadStatus, CrmTaskCmd } from '@/types/api/cmrs';

interface Props {
  show: boolean;
  /** 传 null 表示新增 */
  lead?: CrmLead | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:show': [boolean];
  saved: [];
}>();

const message = useMessage();
const { options: userOptions, loading: userLoading, failed: userFailed, load: loadUsers } = useCrmUserOptions();

const submitting = ref(false);

/** 客户名称检索选项（原型：支持客户名称关键字下拉匹配检索） */
const customerOptions = ref<string[]>([]);
/** 客户名称下拉加载中 */
const customerLoading = ref(false);
/** 判重结果：命中的已有客户名 */
const duplicatedCustomer = ref('');

const sourceOptions = buildCrmOptions(CRM_CUSTOMER_SOURCE_LABEL);
const statusOptions = buildCrmOptions(CRM_LEAD_STATUS_LABEL);

/** 原型《添加线索》的角色下拉取值 */
const ROLE_OPTIONS = [
  { label: '普通人', value: 'normal' },
  { label: '决策人', value: 'decider' },
  { label: '分项决策人', value: 'sub_decider' },
  { label: '商务决策', value: 'business_decider' },
  { label: '财务决策', value: 'finance_decider' },
  { label: '使用人', value: 'user' },
  { label: '意见影响人', value: 'influencer' }
];

/** 原型《添加线索》的尊称单选项 */
const HONORIFIC_OPTIONS = [
  { label: '未知', value: 'unknown' },
  { label: '先生', value: 'mr' },
  { label: '女士', value: 'ms' }
];

/** 原型《添加线索》的准时提醒取值在共享小节里（线索 / 联系人 / 商机 / 客户 同一套） */

/** 后端没有这些列 —— 控件保留但标灰，tooltip 说明原因 */
const NO_COLUMN_TIP = '线索表没有这一列，后端尚未支持（进度总表 BP-10）';

const form = reactive({
  customerName: '',
  ownerId: null as string | null,
  ownerName: '',
  source: null as CrmCustomerSource | null,
  contactName: '',
  honorific: 'unknown',
  contactPhone: '',
  role: null as string | null,
  contactEmail: '',
  nextFollowupTime: null as string | null,
  followupOwnerId: null as string | null,
  status: 'new' as CrmLeadStatus
});

/** 任务提醒小节（与联系人 / 商机 / 客户表单共用同一个组件） */
const followupTask = ref<CrmFollowupTaskValue>(createCrmFollowupTaskValue());

/** 弹窗标题 */
const title = computed(() => (props.lead?.id ? '编辑线索' : '添加线索'));

/** 线索字段回填 */
function fillLead(lead: CrmLead | null | undefined): void {
  form.customerName = lead?.customerName ?? '';
  form.source = lead?.source ?? null;
  form.contactName = lead?.contactName ?? '';
  form.contactPhone = lead?.contactPhone ?? '';
  form.contactEmail = lead?.contactEmail ?? '';
  form.nextFollowupTime = lead?.nextFollowupTime ?? null;
  form.status = lead?.status ?? 'new';
}

/** 归属人员：新建时默认当前登录人（原型：默认值为自己） */
function fillOwner(lead: CrmLead | null | undefined): void {
  const current = getLoginUser();
  form.ownerId = lead?.ownerId ?? current?.userId ?? null;
  form.ownerName = lead?.ownerName ?? current?.name ?? '';
}

function resetForm(): void {
  fillLead(props.lead);
  fillOwner(props.lead);
  form.followupOwnerId = form.ownerId;
  followupTask.value = createCrmFollowupTaskValue();
  customerOptions.value = [];
  duplicatedCustomer.value = '';
}

watch(
  () => props.show,
  show => {
    if (!show) return;
    resetForm();
    loadUsers().catch(() => undefined);
  }
);

function onSourceChange(value: string | null): void {
  form.source = value as CrmCustomerSource | null;
}

function onStatusChange(value: string | null): void {
  form.status = value as CrmLeadStatus;
}

function onOwnerChange(value: string | null): void {
  form.ownerId = value;
  const option = userOptions.value.find(item => item.value === value);
  form.ownerName = option?.name ?? '';
}

/** 客户名称关键字检索 */
async function searchCustomers(keyword: string): Promise<void> {
  const text = keyword.trim();
  if (!text) {
    customerOptions.value = [];
    return;
  }
  customerLoading.value = true;
  try {
    const list = await crmCustomerApi.list({ keyword: text });
    customerOptions.value = list.map(item => item.customerName);
  } catch {
    customerOptions.value = [];
  } finally {
    customerLoading.value = false;
  }
}

function onCustomerNameChange(value: string): void {
  form.customerName = value;
  duplicatedCustomer.value = '';
  searchCustomers(value).catch(() => undefined);
}

/**
 * 客户名称判重（原型：即时判断是否存在重复，重复则无法成功提交表单）。
 *
 * <p>20261028-chenweihua：判重走客户列表接口按名称精确匹配 ——
 * 后端没有「按名称查客户」的专用端点，用列表接口的 keyword 参数最省事。
 */
async function checkDuplicated(): Promise<boolean> {
  const name = form.customerName.trim();
  if (!name) return false;
  const list = await crmCustomerApi.list({ keyword: name });
  const hit = list.find(item => item.customerName === name);
  duplicatedCustomer.value = hit?.customerName ?? '';
  return Boolean(hit);
}

/** 必填校验：返回第一条错误文案，空串表示通过 */
function validate(): string {
  const name = form.customerName.trim();
  if (!name) return '请填写客户名称';
  if (name.length < 3 || name.length > 25) return '客户名称长度需在 3~25 个汉字之间';
  if (!form.contactName.trim()) return '请填写联系人姓名';
  if (!form.contactPhone.trim()) return '请填写手机号码';
  if (!form.nextFollowupTime) return '请选择下次跟进时间';
  if (!form.ownerId) return '请选择归属人员';
  return '';
}

/** 组装线索入参 */
function buildLeadPayload(leadId?: string): CrmLeadCmd {
  const payload: CrmLeadCmd = {
    id: leadId,
    // 20261028-chenweihua：线索名称取客户名称（原型没有线索名称字段，而 lead_name 是必填列）。
    // 编辑时保留原线索名称 —— 后端对线索名称判重，改名容易撞上别的线索。
    leadName: props.lead?.leadName ?? form.customerName.trim(),
    customerName: form.customerName.trim(),
    source: form.source,
    status: form.status,
    contactName: form.contactName.trim(),
    contactPhone: form.contactPhone.trim(),
    contactEmail: form.contactEmail.trim() || null,
    ownerId: form.ownerId ?? undefined,
    ownerName: form.ownerName || null,
    nextFollowupTime: form.nextFollowupTime
  };
  return payload;
}

/** 提醒方式与准时提醒的说明文案（任务表没有独立提醒列，随备注保存） */
function remindSummary(): string {
  return buildCrmRemindSummary(followupTask.value);
}

/** 创建跟进任务（原型：勾选「创建跟进任务」时随线索一起建） */
async function createFollowupTask(leadId: string): Promise<void> {
  const owner = userOptions.value.find(item => item.value === form.followupOwnerId);
  const payload: CrmTaskCmd = {
    title: `跟进 ${form.customerName.trim()}`,
    taskType: 'followup',
    bizType: 'lead',
    bizId: leadId,
    bizName: form.customerName.trim(),
    deadline: form.nextFollowupTime,
    content: followupTask.value.followupContent.trim() || undefined,
    ownerId: form.followupOwnerId ?? undefined,
    ownerName: owner?.name ?? undefined,
    remark: remindSummary()
  };
  await crmTaskApi.create(payload);
}

async function handleSubmit(): Promise<void> {
  const error = validate();
  if (error) {
    message.warning(error);
    return;
  }
  submitting.value = true;
  try {
    if (!props.lead?.id) {
      // 原型：客户名称重复不允许提交（先本地判重，别让用户等后端报「线索名称重复」）
      const duplicated = await checkDuplicated();
      if (duplicated) {
        message.warning(`客户名称「${duplicated}」已存在，不能重复添加线索`);
        submitting.value = false;
        return;
      }
      const createdId = await crmLeadApi.create(buildLeadPayload());
      message.success('线索已创建');
      if (followupTask.value.createTask && createdId) {
        await createFollowupTask(createdId);
        message.success('跟进任务已创建');
      }
    } else {
      await crmLeadApi.update(buildLeadPayload(props.lead.id));
      message.success('线索已更新');
    }
    emit('saved');
    emit('update:show', false);
  } catch {
    // 20261028-chenweihua：请求层已把失败冒到全局提示，这里不重复弹一次。
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <NModal
    :show="show"
    :mask-closable="false"
    style="width: 760px"
    :title="title"
    @update:show="emit('update:show', $event)"
  >
    <NForm label-placement="left" label-width="120" size="small" :show-feedback="false">
      <p class="crm-lead-form__tip">* 为必填项</p>

      <NFormItem label="客户名称" required>
        <NAutoComplete
          :value="form.customerName"
          :options="customerOptions"
          :loading="customerLoading"
          clearable
          placeholder="输入客户名称，支持关键字检索"
          @update:value="onCustomerNameChange"
        />
      </NFormItem>
      <NFormItem v-if="duplicatedCustomer" :show-feedback="false">
        <NAlert type="warning" :bordered="false" size="small">
          客户名称「{{ duplicatedCustomer }}」已存在，不能重复添加线索
        </NAlert>
      </NFormItem>

      <NFormItem label="归属人员" required>
        <NSelect
          :value="form.ownerId"
          :options="userOptions"
          :loading="userLoading"
          filterable
          placeholder="默认是自己"
          @update:value="onOwnerChange"
        />
      </NFormItem>

      <NFormItem label="线索来源">
        <NSelect
          :value="form.source"
          :options="sourceOptions"
          clearable
          placeholder="选择来源"
          @update:value="onSourceChange"
        />
      </NFormItem>

      <NDivider class="crm-lead-form__divider" />

      <NFormItem label="联系人姓名" required>
        <NInput :value="form.contactName" placeholder="请输入联系人姓名" @update:value="v => (form.contactName = v)" />
      </NFormItem>

      <NFormItem label="部门职务">
        <NTooltip>
          <template #trigger>
            <NInput disabled placeholder="后端暂未支持" />
          </template>
          {{ NO_COLUMN_TIP }}
        </NTooltip>
      </NFormItem>

      <NFormItem label="尊称">
        <NTooltip>
          <template #trigger>
            <NRadioGroup :value="form.honorific" disabled>
              <NRadio v-for="item in HONORIFIC_OPTIONS" :key="item.value" :value="item.value">
                {{ item.label }}
              </NRadio>
            </NRadioGroup>
          </template>
          {{ NO_COLUMN_TIP }}
        </NTooltip>
      </NFormItem>

      <NFormItem label="手机号码" required>
        <NInput :value="form.contactPhone" placeholder="请输入手机号码" @update:value="v => (form.contactPhone = v)" />
      </NFormItem>

      <NFormItem label="角色">
        <NTooltip>
          <template #trigger>
            <NSelect disabled placeholder="后端暂未支持" :options="ROLE_OPTIONS" />
          </template>
          {{ NO_COLUMN_TIP }}
        </NTooltip>
      </NFormItem>

      <NFormItem label="固定电话">
        <NTooltip>
          <template #trigger>
            <NInput disabled placeholder="后端暂未支持" />
          </template>
          {{ NO_COLUMN_TIP }}
        </NTooltip>
      </NFormItem>

      <NFormItem label="传真号码">
        <NTooltip>
          <template #trigger>
            <NInput disabled placeholder="后端暂未支持" />
          </template>
          {{ NO_COLUMN_TIP }}
        </NTooltip>
      </NFormItem>

      <NFormItem label="电子邮箱">
        <NInput :value="form.contactEmail" placeholder="请输入电子邮箱" @update:value="v => (form.contactEmail = v)" />
      </NFormItem>

      <NFormItem label="微信账号">
        <NTooltip>
          <template #trigger>
            <NInput disabled placeholder="后端暂未支持" />
          </template>
          {{ NO_COLUMN_TIP }}
        </NTooltip>
      </NFormItem>

      <NFormItem label="QQ号码">
        <NTooltip>
          <template #trigger>
            <NInput disabled placeholder="后端暂未支持" />
          </template>
          {{ NO_COLUMN_TIP }}
        </NTooltip>
      </NFormItem>

      <NDivider class="crm-lead-form__divider" />

      <NFormItem label="下次跟进" required>
        <NDatePicker
          :formatted-value="form.nextFollowupTime"
          type="datetime"
          value-format="yyyy-MM-dd HH:mm:ss"
          clearable
          class="crm-lead-form__field"
          placeholder="选择时间"
          @update:formatted-value="v => (form.nextFollowupTime = v)"
        />
      </NFormItem>

      <NFormItem label="跟进人员">
        <NSelect
          :value="form.followupOwnerId"
          :options="userOptions"
          :loading="userLoading"
          :disabled="!followupTask.createTask"
          filterable
          clearable
          placeholder="勾选「创建跟进任务」后可指定"
          @update:value="v => (form.followupOwnerId = v)"
        />
      </NFormItem>

      <CrmFollowupTaskSection :value="followupTask" @update:value="v => (followupTask = v)" />

      <NFormItem label="线索状态" required>
        <NSelect :value="form.status" :options="statusOptions" placeholder="选择状态" @update:value="onStatusChange" />
      </NFormItem>

      <NAlert v-if="userFailed" type="warning" :bordered="false" size="small">
        人员列表加载失败，归属人员暂时无法选择，请稍后重试。
      </NAlert>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">提交</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.crm-lead-form__tip {
  margin-bottom: 8px;
  font-size: 12px;
  opacity: 0.65;
}

.crm-lead-form__divider {
  margin: 4px 0 12px;
}

.crm-lead-form__field {
  width: 100%;
}
</style>
