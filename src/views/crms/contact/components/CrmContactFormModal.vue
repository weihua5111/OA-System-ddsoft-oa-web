<script setup lang="ts">
/**
 * 联系人新增 / 编辑弹窗（结构级 1:1 对齐 Axure 原型《添加联系人》）
 *
 * 20261028-chenweihua：原型《添加联系人》的字段逐项照抄，顺序不变 ——
 * 联系人姓名 / 关联客户 / 部门职务 / 尊称 / 手机号码 / 角色 / 固定电话 / 传真号码 /
 * 电子邮箱 / 微信账号 / QQ号码 / 所在地区 / 详细地址 / 备注信息 / 生日 /
 * 下次跟进 / 跟进人员 / 任务提醒（创建跟进任务 → 提醒方式 / 准时提醒 / 跟进内容）。
 *
 * <p><b>字段与后端的对应关系</b>：
 * - `fe_crm_contact` 里此前没有的列（固定电话 / 传真号码 / QQ号码 / 所在地区 / 详细地址）
 *   已由迁移 V20261102_01 补上（BP-12），这里改成可填的真实控件；
 * - 「尊称」落在库的 `gender` 列上（先生 = 男 / 女士 = 女 / 未知 = 空），
 *   原型没给性别字段，库里却有这一列 —— 映射过去比让用户填了存不进去强；
 * - 「角色」库里真有 `role` 列，直接用原型给的 7 个取值；
 * - 「下次跟进」既写联系人自己的 `next_followup_time`（联系人卡片上要显示），
 *   勾选「创建跟进任务」时再随任务一起存；「跟进人员 / 提醒方式 / 准时提醒 / 跟进内容」
 *   是**跟进任务**的字段，没勾选时这几项不写库，页面上已写明。
 */
import { computed, reactive, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import dayjs from 'dayjs';
import { crmContactApi, crmCustomerApi, crmTaskApi } from '@/service/api/crms';
import { getLoginUser } from '@/utils/sso';
import { useCrmUserOptions } from '@/views/crms/customer/components/useCrmUserOptions';
import CrmFollowupTaskSection from '@/views/crms/components/CrmFollowupTaskSection.vue';
import { buildCrmRemindSummary, createCrmFollowupTaskValue } from '@/views/crms/components/followupTask';
import type { CrmFollowupTaskValue } from '@/views/crms/components/followupTask';
import type { CrmContact, CrmContactCmd, CrmCustomer, CrmGender, CrmTaskCmd } from '@/types/api/crms';
import { CRM_CONTACT_ROLE_OPTIONS } from './contactColumns';

interface Props {
  show: boolean;
  /** 传 null 表示新增 */
  contact?: CrmContact | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:show': [boolean];
  saved: [];
}>();

const message = useMessage();
const { options: userOptions, loading: userLoading, failed: userFailed, load: loadUsers } = useCrmUserOptions();

const submitting = ref(false);
const customerLoading = ref(false);
const customerOptions = ref<{ label: string; value: string }[]>([]);
/** 客户 id → 客户名（提交时要写 customer_name） */
const customerNameById = ref<Record<string, string>>({});

/** 原型《添加联系人》的角色下拉：沿用列表页那一套 code，填进去才能被「角色」筛选命中 */
const ROLE_OPTIONS = CRM_CONTACT_ROLE_OPTIONS;

/** 原型《添加联系人》的尊称单选项（值落到库的 gender 列） */
const HONORIFIC_OPTIONS = [
  { label: '未知', value: 'unknown' },
  { label: '先生', value: 'male' },
  { label: '女士', value: 'female' }
];

/** 原型《添加联系人》的准时提醒取值在共享小节里（线索 / 联系人 / 商机 / 客户 同一套） */

/** 尊称 → 库里的 gender 值 */
const GENDER_BY_HONORIFIC: Record<string, CrmGender | null> = {
  unknown: 'unknown',
  male: 'male',
  female: 'female'
};

/** 库里的 gender → 表单上的尊称 */
const HONORIFIC_BY_GENDER: Record<string, string> = {
  male: 'male',
  female: 'female',
  unknown: 'unknown'
};

const form = reactive({
  contactName: '',
  customerId: null as string | null,
  position: '',
  honorific: 'unknown',
  phone: '',
  role: null as string | null,
  email: '',
  wechat: '',
  remark: '',
  birthday: null as string | null,
  /** 20261102-chenweihua（BP-12）：固定电话 / 传真 / QQ / 所在地区 / 详细地址 */
  tel: '',
  fax: '',
  qq: '',
  region: '',
  address: '',
  nextFollowupTime: null as string | null,
  followupOwnerId: null as string | null
});

/**
 * 生日选择器的值。
 *
 * 20261028-chenweihua：NDatePicker 的 value 只吃 timestamp，而库里存的是 yyyy-MM-dd ——
 * 两边各留一份，提交时用 birthday（字符串），显示时用 birthdayValue（时间戳）。
 */
const birthdayValue = ref<number | null>(null);

/** 任务提醒小节（与线索 / 商机 / 客户表单共用同一个组件） */
const followupTask = ref<CrmFollowupTaskValue>(createCrmFollowupTaskValue());

/** 弹窗标题 */
const title = computed(() => (props.contact?.id ? '编辑联系人' : '添加联系人'));

/** 客户下拉：按关键字远程检索（原型：带关键词搜索） */
async function searchCustomers(keyword: string): Promise<void> {
  customerLoading.value = true;
  try {
    const list = await crmCustomerApi.list(
      keyword.trim() ? { keyword: keyword.trim() } : { pageNum: 1, pageSize: 100 }
    );
    const options = (list ?? []).map((customer: CrmCustomer) => ({
      label: `${customer.customerName}（${customer.customerNo}）`,
      value: customer.id
    }));
    customerOptions.value = options;
    const names: Record<string, string> = {};
    options.forEach(item => {
      const hit = (list ?? []).find((customer: CrmCustomer) => customer.id === item.value);
      if (hit) names[item.value] = hit.customerName;
    });
    customerNameById.value = { ...customerNameById.value, ...names };
  } catch {
    // 20261028-chenweihua：请求层已把失败冒到全局提示；这里保留空列表不塞假数据。
  } finally {
    customerLoading.value = false;
  }
}

/** 联系人基础信息回填（姓名 / 职位 / 称呼 / 电话） */
function fillContactBasic(contact: CrmContact | null | undefined): void {
  form.contactName = contact?.contactName ?? '';
  form.position = contact?.position ?? '';
  form.honorific = contact?.gender ? (HONORIFIC_BY_GENDER[contact.gender] ?? 'unknown') : 'unknown';
  form.phone = contact?.phone ?? '';
}

/** 联系人扩展信息回填（角色 / 邮箱 / 微信 / 备注 / BP-12 新增的五项） */
function fillContactProfile(contact: CrmContact | null | undefined): void {
  form.role = contact?.role ?? null;
  form.email = contact?.email ?? '';
  form.wechat = contact?.wechat ?? '';
  form.remark = contact?.remark ?? '';
  form.tel = contact?.tel ?? '';
  form.fax = contact?.fax ?? '';
  form.qq = contact?.qq ?? '';
  form.region = contact?.region ?? '';
  form.address = contact?.address ?? '';
}

/** 生日回填：表单存日期字符串，选择器要时间戳，两边分开存 */
function fillContactBirthday(contact: CrmContact | null | undefined): void {
  form.birthday = contact?.birthday ?? null;
  birthdayValue.value = contact?.birthday ? new Date(`${contact.birthday}T00:00:00`).getTime() : null;
}

/** 联系人字段回填 */
function fillContact(contact: CrmContact | null | undefined): void {
  fillContactBasic(contact);
  fillContactProfile(contact);
  fillContactBirthday(contact);
}

/** 归属字段：新建时负责人默认当前登录人 */
function fillOwner(contact: CrmContact | null | undefined): void {
  const current = getLoginUser();
  form.customerId = contact?.customerId ?? null;
  form.followupOwnerId = contact?.ownerId ?? current?.userId ?? null;
}

function resetForm(): void {
  fillContact(props.contact);
  fillOwner(props.contact);
  // 20261102-chenweihua（BP-12）：下次跟进现在也写联系人自己那一列，不能每次进来都清空
  form.nextFollowupTime = props.contact?.nextFollowupTime ?? null;
  followupTask.value = createCrmFollowupTaskValue();
  const contactCustomerId = props.contact?.customerId;
  if (contactCustomerId && props.contact?.customerName) {
    customerNameById.value = { ...customerNameById.value, [contactCustomerId]: props.contact.customerName };
  }
}

/** 生日变更：时间戳回填到选择器，字符串回填到表单 */
function onBirthdayChange(value: number | [number, number] | null | undefined): void {
  if (typeof value !== 'number') {
    birthdayValue.value = null;
    form.birthday = null;
    return;
  }
  birthdayValue.value = value;
  form.birthday = dayjs(value).format('YYYY-MM-DD');
}

watch(
  () => props.show,
  show => {
    if (!show) return;
    resetForm();
    loadUsers().catch(() => undefined);
    searchCustomers('').catch(() => undefined);
  }
);

function onFollowupOwnerChange(value: string | null): void {
  form.followupOwnerId = value;
}

/** 提醒方式与准时提醒的说明文案（任务表没有独立提醒列，随备注保存） */
function remindSummary(): string {
  return buildCrmRemindSummary(followupTask.value);
}

/** 必填校验：返回第一条错误文案，空串表示通过 */
function validate(): string {
  if (!form.contactName.trim()) return '请填写联系人姓名';
  if (!form.customerId) return '请选择关联客户';
  if (!form.phone.trim()) return '请填写手机号码';
  if (followupTask.value.createTask && !form.nextFollowupTime) return '创建跟进任务需要选择下次跟进时间';
  if (followupTask.value.createTask && !form.followupOwnerId) return '创建跟进任务需要选择跟进人员';
  return '';
}

/**
 * 空串统一转成 null。
 *
 * 20261102-chenweihua：表单一共十来个可选文本字段，
 * 每个都写一次 `x.trim() || null` 会把 eslint 的 complexity 顶穿，
 * 而且「空串」和「没填」在业务上是同一件事 —— 收在一个函数里更清楚。
 */
function optionalText(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

/** 组装联系人入参 */
function buildPayload(): CrmContactCmd {
  return {
    id: props.contact?.id,
    contactName: form.contactName.trim(),
    gender: GENDER_BY_HONORIFIC[form.honorific] ?? null,
    birthday: form.birthday,
    position: optionalText(form.position),
    phone: form.phone.trim(),
    wechat: optionalText(form.wechat),
    email: optionalText(form.email),
    role: form.role,
    tel: optionalText(form.tel),
    fax: optionalText(form.fax),
    qq: optionalText(form.qq),
    region: optionalText(form.region),
    address: optionalText(form.address),
    nextFollowupTime: form.nextFollowupTime,
    customerId: form.customerId ?? undefined,
    customerName: form.customerId ? (customerNameById.value[form.customerId] ?? null) : null,
    ownerId: props.contact?.ownerId ?? getLoginUser()?.userId ?? undefined,
    ownerName: props.contact?.ownerName ?? getLoginUser()?.name ?? undefined,
    remark: optionalText(form.remark)
  };
}

/** 创建跟进任务（原型：勾选「创建跟进任务」时随联系人一起建） */
async function createFollowupTask(): Promise<void> {
  const owner = userOptions.value.find(item => item.value === form.followupOwnerId);
  const payload: CrmTaskCmd = {
    title: `跟进 ${form.contactName.trim()}`,
    taskType: 'followup',
    bizType: 'customer',
    bizId: form.customerId ?? undefined,
    bizName: form.customerId ? (customerNameById.value[form.customerId] ?? '') : undefined,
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
    if (props.contact?.id) {
      await crmContactApi.update(buildPayload());
      message.success('联系人已更新');
    } else {
      await crmContactApi.create(buildPayload());
      message.success('联系人已创建');
    }
    if (followupTask.value.createTask) {
      await createFollowupTask();
      message.success('跟进任务已创建');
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
    preset="card"
    :show="show"
    :mask-closable="false"
    style="width: 1120px; max-height: 85vh"
    :title="title"
    @update:show="emit('update:show', $event)"
  >
    <NForm class="crm-form-grid" label-placement="left" label-width="120" size="small" :show-feedback="false">
      <p class="crm-contact-form__tip">* 为必填项</p>

      <NFormItem label="联系人姓名" required>
        <NInput :value="form.contactName" placeholder="请输入联系人姓名" @update:value="v => (form.contactName = v)" />
      </NFormItem>

      <NFormItem label="关联客户" required>
        <NSelect
          :value="form.customerId"
          :options="customerOptions"
          :loading="customerLoading"
          filterable
          remote
          :remote-method="searchCustomers"
          placeholder="选择客户"
          @update:value="v => (form.customerId = v)"
        />
      </NFormItem>

      <NFormItem label="部门职务">
        <NInput :value="form.position" placeholder="如 采购总监" @update:value="v => (form.position = v)" />
      </NFormItem>

      <NFormItem label="尊称">
        <NTooltip>
          <template #trigger>
            <NRadioGroup :value="form.honorific" @update:value="v => (form.honorific = v)">
              <NRadio v-for="item in HONORIFIC_OPTIONS" :key="item.value" :value="item.value">
                {{ item.label }}
              </NRadio>
            </NRadioGroup>
          </template>
          尊称存在联系人表的 gender 列（先生 = 男 / 女士 = 女 / 未知 = 不填）
        </NTooltip>
      </NFormItem>

      <NFormItem label="手机号码" required>
        <NInput :value="form.phone" placeholder="请输入手机号码" @update:value="v => (form.phone = v)" />
      </NFormItem>

      <NFormItem label="角色">
        <NSelect
          :value="form.role"
          :options="ROLE_OPTIONS"
          clearable
          placeholder="选择角色"
          @update:value="v => (form.role = v)"
        />
      </NFormItem>

      <NFormItem label="固定电话">
        <NInput :value="form.tel" placeholder="请输入固定电话" @update:value="v => (form.tel = v)" />
      </NFormItem>

      <NFormItem label="传真号码">
        <NInput :value="form.fax" placeholder="请输入传真号码" @update:value="v => (form.fax = v)" />
      </NFormItem>

      <NFormItem label="电子邮箱">
        <NInput :value="form.email" placeholder="请输入电子邮箱" @update:value="v => (form.email = v)" />
      </NFormItem>

      <NFormItem label="微信账号">
        <NInput :value="form.wechat" placeholder="请输入微信号" @update:value="v => (form.wechat = v)" />
      </NFormItem>

      <NFormItem label="QQ号码">
        <NInput :value="form.qq" placeholder="请输入 QQ 号码" @update:value="v => (form.qq = v)" />
      </NFormItem>

      <NFormItem label="所在地区">
        <NInput :value="form.region" placeholder="如 江苏省苏州市工业园区" @update:value="v => (form.region = v)" />
      </NFormItem>

      <NFormItem label="详细地址">
        <NInput
          :value="form.address"
          type="textarea"
          :rows="2"
          placeholder="请输入详细地址"
          @update:value="v => (form.address = v)"
        />
      </NFormItem>

      <NFormItem label="备注信息">
        <NInput
          :value="form.remark"
          type="textarea"
          :rows="3"
          maxlength="300"
          show-count
          placeholder="请输入备注信息"
          @update:value="v => (form.remark = v)"
        />
      </NFormItem>

      <NFormItem label="生日">
        <NDatePicker
          :value="birthdayValue"
          type="date"
          class="crm-contact-form__field"
          placeholder="选择日期"
          @update:value="onBirthdayChange"
        />
      </NFormItem>

      <NDivider class="crm-contact-form__divider" />

      <NFormItem label="下次跟进" :required="followupTask.createTask">
        <NDatePicker
          :formatted-value="form.nextFollowupTime"
          type="datetime"
          value-format="yyyy-MM-dd HH:mm:ss"
          clearable
          class="crm-contact-form__field"
          placeholder="选择时间"
          @update:formatted-value="v => (form.nextFollowupTime = v)"
        />
      </NFormItem>

      <NFormItem label="跟进人员" :required="followupTask.createTask">
        <NSelect
          :value="form.followupOwnerId"
          :options="userOptions"
          :loading="userLoading"
          :disabled="!followupTask.createTask"
          filterable
          clearable
          placeholder="勾选「创建跟进任务」后可指定"
          @update:value="onFollowupOwnerChange"
        />
      </NFormItem>

      <CrmFollowupTaskSection :value="followupTask" @update:value="v => (followupTask = v)" />

      <NAlert v-if="userFailed" type="warning" :bordered="false" size="small">
        人员列表加载失败，跟进人员暂时无法选择，请稍后重试。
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
.crm-contact-form__tip {
  margin-bottom: 8px;
  font-size: 12px;
  opacity: 0.65;
}

.crm-contact-form__divider {
  margin: 4px 0 12px;
}

.crm-contact-form__field {
  width: 100%;
}
</style>
