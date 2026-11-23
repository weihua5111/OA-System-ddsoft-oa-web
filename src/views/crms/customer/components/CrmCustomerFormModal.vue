<script setup lang="ts">
/**
 * 客户新增 / 编辑弹窗（结构级 1:1 对齐 Axure 原型《创建客户》）
 *
 * 20261028-chenweihua：原型《创建客户》分两段 ——
 * 20261123-chenweihua：去掉页签，基础信息/附加信息同页上下排布，表单改一行三列。
 *
 * <p><b>基础信息</b>：客户名称 / 助记名称 / 客户类型 / 首要联系人 / 所属行业 / 所在地区 /
 * 客户状态 / 客户星级 / 企业规模 / 备注信息 / 详细地址 / 归属人员 / 跟进时间 /
 * 客户来源 / 上级客户。
 *
 * <p><b>附加信息</b>：联系人姓名 / 部门职务 / 尊称 / 生日 / 手机号码 / 固定电话 /
 * 传真号码 / 电子邮箱 / 微信账号 / QQ号码 / 角色 / 跟进人员 / 任务提醒。
 *
 * <p>原型的「创建客户」是**建客户 + 建首联系人**两件事（附加信息那一段就是联系人），
 * 所以这里提交时先建客户拿到 id，再用这个 id 建联系人；
 * 客户列表的「首联系人 / 手机号码」两列取的就是最早创建的那个联系人。
 *
 * <p><b>原型的三条硬规则</b>（Axure 注释里写明的，这里都实现了）：
 * ① 客户名称即时判重，重复不允许提交；
 * ② 客户名称支持关键字下拉匹配检索；
 * ③ 客户名称长度 3~25 个汉字。
 *
 * <p><b>字段与后端的对应关系</b>：
 * - `fe_crm_customer` / `fe_crm_contact` 里没有的列（助记名称 / 上级客户 / 固定电话 /
 *   传真号码 / QQ号码）保留控件但标灰，说明写在 tooltip 里；
 * - 「客户状态」原型给的是七个「了解产品 / 正在跟进…」的认知阶段，
 *   后端状态枚举是四个（潜在客户 / 跟进中 / 成交客户 / 已流失），这里用后端真实枚举 ——
 *   状态是列表筛选项，填的值必须能被筛出来；
 * - 「客户来源」同理，原型十个来源、后端六个枚举，用后端的；
 * - 「企业规模」库里是 varchar，用原型原文的六项。
 */
import { computed, reactive, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import dayjs from 'dayjs';
import { crmContactApi, crmCustomerApi, crmTaskApi } from '@/service/api/crms';
import { getLoginUser } from '@/utils/sso';
import { CRM_CONTACT_ROLE_OPTIONS } from '@/views/crms/contact/components/contactColumns';
import CrmFollowupTaskSection from '@/views/crms/components/CrmFollowupTaskSection.vue';
import { buildCrmRemindSummary, createCrmFollowupTaskValue } from '@/views/crms/components/followupTask';
import type { CrmFollowupTaskDraft, CrmFollowupTaskValue } from '@/views/crms/components/followupTask';
import type {
  CrmCustomer,
  CrmCustomerCmd,
  CrmCustomerSource,
  CrmCustomerStatus,
  CrmCustomerType,
  CrmGender
} from '@/types/api/crms';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import {
  CRM_CUSTOMER_LEVEL_OPTIONS,
  CRM_CUSTOMER_SOURCE_OPTIONS,
  CRM_CUSTOMER_STATUS_OPTIONS
} from './customerFilters';

interface Props {
  show: boolean;
  /** 传 null 表示新增 */
  customer?: CrmCustomer | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:show': [boolean];
  saved: [];
}>();

const message = useMessage();
// 20261123-chenweihua：归属/跟进人员改用统一用户选择器 UserSelector，两个单选实例
const ownerSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const followupSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

const submitting = ref(false);

/** 客户名称检索选项（原型：支持客户名称关键字下拉匹配检索） */
const customerOptions = ref<string[]>([]);
/** 判重命中的客户名 */
const duplicatedCustomer = ref('');

/** 原型《创建客户》的企业规模取值 */
const SCALE_OPTIONS = [
  { label: '10人以内', value: '10人以内' },
  { label: '10-20人', value: '10-20人' },
  { label: '21人-50人', value: '21人-50人' },
  { label: '51人-200人', value: '51人-200人' },
  { label: '201人-500人', value: '201人-500人' },
  { label: '500人以上', value: '500人以上' }
];

/** 20261123-chenweihua：所属行业改下拉，常见行业分类（库里是 varchar，label=value 直接落库） */
const INDUSTRY_OPTIONS = [
  { label: 'IT/互联网', value: 'IT/互联网' },
  { label: '制造业', value: '制造业' },
  { label: '金融', value: '金融' },
  { label: '教育培训', value: '教育培训' },
  { label: '医疗健康', value: '医疗健康' },
  { label: '房地产/建筑', value: '房地产/建筑' },
  { label: '零售/批发', value: '零售/批发' },
  { label: '物流运输', value: '物流运输' },
  { label: '餐饮/酒店', value: '餐饮/酒店' },
  { label: '能源/化工', value: '能源/化工' },
  { label: '政府/事业单位', value: '政府/事业单位' },
  { label: '其他', value: '其他' }
];

/** 原型《创建客户》的尊称单选项（值落到联系人表的 gender 列） */
const HONORIFIC_OPTIONS = [
  { label: '未知', value: 'unknown' },
  { label: '先生', value: 'male' },
  { label: '女士', value: 'female' }
];

/** 尊称 → 联系人表 gender */
const GENDER_BY_HONORIFIC: Record<string, CrmGender | null> = {
  unknown: 'unknown',
  male: 'male',
  female: 'female'
};

/** 后端没有这些列 —— 控件保留但标灰，tooltip 说明原因 */
const NO_COLUMN_TIP = '后端暂未支持这一项（进度总表 BP-10）';

const form = reactive({
  customerName: '',
  memoName: '',
  customerType: 'enterprise' as CrmCustomerType,
  industry: '',
  province: '',
  city: '',
  district: '',
  status: 'potential' as CrmCustomerStatus,
  level: '3',
  scale: null as string | null,
  remark: '',
  address: '',
  ownerId: null as string | null,
  ownerName: '',
  nextFollowupTime: null as string | null,
  source: null as CrmCustomerSource | null,
  parentCustomerId: null as string | null,
  // 附加信息（首个联系人）
  contactName: '',
  position: '',
  honorific: 'unknown',
  birthday: null as number | null,
  phone: '',
  fixedPhone: '',
  fax: '',
  email: '',
  wechat: '',
  qq: '',
  role: null as string | null,
  followupOwnerId: null as string | null,
  // 20261123-chenweihua：跟进人员姓名（UserSelector 回填，供只读输入回显与任务草稿）
  followupOwnerName: ''
});

/** 任务提醒小节（与线索 / 联系人 / 商机 / 订单表单共用同一个组件） */
const followupTask = ref<CrmFollowupTaskValue>(createCrmFollowupTaskValue());

/** 是否新增（新增才有「附加信息」这一段） */
const isCreate = computed(() => !props.customer?.id);

/** 首要联系人：附加信息段里的那位（同页联动回显） */
const firstContactText = computed(() => {
  if (!form.contactName.trim()) return '在下方填写联系人';
  return form.phone.trim() ? `${form.contactName.trim()} / ${form.phone.trim()}` : form.contactName.trim();
});

/**
 * 客户字段回填（基础信息）。
 *
 * 20261028-chenweihua：拆成几个小函数 —— 每个 `??` 都算一个分支，
 * 十几个字段塞在一个函数里会撞上 ESLint 的 complexity 上限（20）。
 */
function fillCustomerBase(customer: CrmCustomer | null | undefined): void {
  form.customerName = customer?.customerName ?? '';
  form.customerType = customer?.customerType ?? 'enterprise';
  form.industry = customer?.industry ?? '';
  form.status = customer?.status ?? 'potential';
  form.level = String(customer?.level ?? 3);
}

/** 地区与规模字段 */
function fillCustomerRegion(customer: CrmCustomer | null | undefined): void {
  form.province = customer?.province ?? '';
  form.city = customer?.city ?? '';
  form.district = customer?.district ?? '';
  form.scale = customer?.scale ?? null;
  form.address = customer?.address ?? '';
  form.remark = customer?.remark ?? '';
}

/** 归属与时间字段：新建时负责人默认当前登录人 */
function fillCustomerOwner(customer: CrmCustomer | null | undefined): void {
  const current = getLoginUser();
  form.ownerId = customer?.ownerId ?? current?.userId ?? null;
  form.ownerName = customer?.ownerName ?? current?.name ?? '';
  form.nextFollowupTime = customer?.nextFollowupTime ?? null;
  form.source = customer?.source ?? null;
}

function resetForm(): void {
  fillCustomerBase(props.customer);
  fillCustomerRegion(props.customer);
  fillCustomerOwner(props.customer);
  form.memoName = '';
  form.parentCustomerId = null;
  form.contactName = '';
  form.position = '';
  form.honorific = 'unknown';
  form.birthday = null;
  form.phone = '';
  form.fixedPhone = '';
  form.fax = '';
  form.email = '';
  form.wechat = '';
  form.qq = '';
  form.role = null;
  form.followupOwnerId = form.ownerId;
  // 20261123-chenweihua：跟进人员默认跟随归属人，姓名同步回显
  form.followupOwnerName = form.ownerName;
  followupTask.value = createCrmFollowupTaskValue();
  customerOptions.value = [];
  duplicatedCustomer.value = '';
}

watch(
  () => props.show,
  show => {
    if (!show) return;
    resetForm();
  }
);

/** 客户名称关键字检索 */
async function searchCustomers(keyword: string): Promise<void> {
  const text = keyword.trim();
  if (!text) {
    customerOptions.value = [];
    return;
  }
  try {
    const list = await crmCustomerApi.list({ keyword: text });
    customerOptions.value = list.map(item => item.customerName);
  } catch {
    customerOptions.value = [];
  }
}

function onCustomerNameChange(value: string): void {
  form.customerName = value;
  duplicatedCustomer.value = '';
  searchCustomers(value).catch(() => undefined);
}

/** 客户名称判重（原型：即时判断是否存在重复，重复则无法成功提交表单） */
async function checkDuplicated(): Promise<boolean> {
  const name = form.customerName.trim();
  if (!name) return false;
  const list = await crmCustomerApi.list({ keyword: name });
  const hit = list.find(item => item.customerName === name);
  duplicatedCustomer.value = hit?.customerName ?? '';
  return Boolean(hit);
}

/**
 * 20261123-chenweihua：归属/跟进人员改用统一用户选择器 UserSelector（单选），
 * 点只读输入打开选择器，show() 带入当前已选人员回显。
 */
function openOwnerSelector(): void {
  ownerSelectorRef.value?.show(form.ownerId ? [{ id: form.ownerId, name: form.ownerName }] : []);
}

/** 归属人员选择确认（limit=1 单选，取第一个） */
function onOwnerConfirm(users: Array<{ id: string | number; name: string }>): void {
  const user = users[0];
  if (!user) return;
  form.ownerId = String(user.id);
  form.ownerName = user.name;
}

/** 打开跟进人员选择器（仅勾选「创建下次跟进任务」后可用） */
function openFollowupSelector(): void {
  if (!followupTask.value.createTask) return;
  followupSelectorRef.value?.show(
    form.followupOwnerId ? [{ id: form.followupOwnerId, name: form.followupOwnerName }] : []
  );
}

/** 跟进人员选择确认 */
function onFollowupConfirm(users: Array<{ id: string | number; name: string }>): void {
  const user = users[0];
  if (!user) return;
  form.followupOwnerId = String(user.id);
  form.followupOwnerName = user.name;
}

/** 必填校验：返回第一条错误文案，空串表示通过 */
function validate(): string {
  const name = form.customerName.trim();
  if (!name) return '请填写客户名称';
  if (name.length < 3 || name.length > 25) return '客户名称长度需在 3~25 个汉字之间';
  if (!form.ownerId) return '请选择归属人员';
  if (!form.nextFollowupTime) return '请选择跟进时间';
  if (isCreate.value) {
    if (!form.contactName.trim()) return '请填写联系人姓名';
    if (!form.phone.trim()) return '请填写手机号码';
  }
  if (followupTask.value.createTask && !form.followupOwnerId) return '创建跟进任务需要选择跟进人员';
  return '';
}

/** 组装客户入参 */
function buildCustomerPayload(customerId?: string): CrmCustomerCmd {
  return {
    id: customerId,
    customerName: form.customerName.trim(),
    customerType: form.customerType,
    status: form.status,
    level: Number(form.level),
    source: form.source,
    industry: form.industry.trim() || null,
    scale: form.scale,
    province: form.province.trim() || null,
    city: form.city.trim() || null,
    district: form.district.trim() || null,
    address: form.address.trim() || null,
    ownerId: form.ownerId ?? undefined,
    ownerName: form.ownerName || null,
    nextFollowupTime: form.nextFollowupTime,
    remark: form.remark.trim() || null
  };
}

/** 组装联系人入参（附加信息 → 客户下的第一个联系人） */
function buildContactPayload(customerId: string) {
  return {
    contactName: form.contactName.trim(),
    gender: GENDER_BY_HONORIFIC[form.honorific] ?? null,
    birthday: form.birthday ? dayjs(form.birthday).format('YYYY-MM-DD') : null,
    position: form.position.trim() || null,
    phone: form.phone.trim() || null,
    wechat: form.wechat.trim() || null,
    email: form.email.trim() || null,
    role: form.role,
    customerId,
    customerName: form.customerName.trim(),
    ownerId: form.ownerId ?? undefined,
    ownerName: form.ownerName || null
  };
}

/** 组装跟进任务草稿 */
function buildFollowupDraft(): CrmFollowupTaskDraft | null {
  if (!followupTask.value.createTask) return null;
  return {
    ownerId: form.followupOwnerId,
    ownerName: form.followupOwnerName,
    deadline: form.nextFollowupTime,
    content: followupTask.value.followupContent.trim(),
    remark: buildCrmRemindSummary(followupTask.value)
  };
}

/**
 * 提交。
 *
 * @param keepCreating true = 原型的「保存后继续创建」：存完不关弹窗，清空表单接着建下一个
 */
async function handleSubmit(keepCreating: boolean): Promise<void> {
  const error = validate();
  if (error) {
    message.warning(error);
    return;
  }
  submitting.value = true;
  try {
    let customerId = props.customer?.id;
    if (!customerId) {
      const duplicated = await checkDuplicated();
      if (duplicated) {
        message.warning(`客户名称「${duplicated}」已存在，不能重复添加客户`);
        submitting.value = false;
        return;
      }
      customerId = await crmCustomerApi.create(buildCustomerPayload());
      message.success('客户已创建');
      // 20261123-chenweihua：客户已落库就必须通知列表刷新 —— 原先 saved 放在联系人/任务
      // 全部成功之后，任一失败就走 catch，客户建出来了列表却不刷新。
      emit('saved');
      try {
        await crmContactApi.create(buildContactPayload(customerId));
        message.success('首个联系人已创建');
      } catch {
        // 20261123-chenweihua：联系人失败不回滚客户也不阻断关闭；请求层已把失败冒到全局提示。
      }
    } else {
      await crmCustomerApi.update(buildCustomerPayload(customerId));
      message.success('客户已更新');
      emit('saved');
    }
    const draft = buildFollowupDraft();
    if (draft && customerId) {
      try {
        await crmTaskApi.create({
          title: `跟进 ${form.customerName.trim()}`,
          taskType: 'followup',
          bizType: 'customer',
          bizId: customerId,
          bizName: form.customerName.trim(),
          deadline: draft.deadline,
          content: draft.content || undefined,
          ownerId: draft.ownerId ?? undefined,
          ownerName: draft.ownerName || undefined,
          remark: draft.remark
        });
        message.success('跟进任务已创建');
      } catch {
        // 20261123-chenweihua：任务失败同样不阻断主流程；请求层已把失败冒到全局提示。
      }
    }
    if (keepCreating) {
      resetForm();
      return;
    }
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
    :title="props.customer?.id ? '编辑客户' : '创建客户'"
    @update:show="emit('update:show', $event)"
  >
    <template #header-extra>
      <p class="crm-customer-form__tip">* 为必填项</p>
    </template>
    <NForm class="crm-form-grid" label-placement="left" label-width="120" size="small" :show-feedback="false">
      <h4 class="crm-section-title">基础信息</h4>
      <NFormItem label="客户名称：" required>
        <NAutoComplete
          :value="form.customerName"
          :options="customerOptions"
          clearable
          placeholder="输入客户名称，支持关键字检索"
          @update:value="onCustomerNameChange"
        />
      </NFormItem>
      <NFormItem v-if="duplicatedCustomer" :show-feedback="false" class="crm-form-item--full">
        <NAlert type="warning" :bordered="false" size="small">
          客户名称「{{ duplicatedCustomer }}」已存在，不能重复添加客户
        </NAlert>
      </NFormItem>

      <NFormItem label="助记名称：">
        <NTooltip>
          <template #trigger>
            <NInput disabled placeholder="后端暂未支持" :value="form.memoName" />
          </template>
          {{ NO_COLUMN_TIP }}
        </NTooltip>
      </NFormItem>

      <NFormItem label="客户类型：" required>
        <NRadioGroup :value="form.customerType" @update:value="v => (form.customerType = v as CrmCustomerType)">
          <NRadio value="enterprise">企业客户</NRadio>
          <NRadio value="individual">个人客户</NRadio>
        </NRadioGroup>
      </NFormItem>

      <NFormItem label="首要联系人">
        <NInput :value="firstContactText" readonly />
      </NFormItem>

      <NFormItem label="所属行业：" required>
        <NSelect
          :value="form.industry || null"
          :options="INDUSTRY_OPTIONS"
          clearable
          placeholder="选择行业"
          @update:value="v => (form.industry = v ?? '')"
        />
      </NFormItem>

      <NFormItem label="所在地区：">
        <NSpace :size="8" :wrap="false" class="crm-customer-form__field">
          <NInput :value="form.province" placeholder="省份" @update:value="v => (form.province = v)" />
          <NInput :value="form.city" placeholder="城市" @update:value="v => (form.city = v)" />
          <NInput :value="form.district" placeholder="区县" @update:value="v => (form.district = v)" />
        </NSpace>
      </NFormItem>

      <NFormItem label="客户状态：" required>
        <NSelect
          :value="form.status"
          :options="CRM_CUSTOMER_STATUS_OPTIONS"
          placeholder="选择状态"
          @update:value="v => (form.status = v as CrmCustomerStatus)"
        />
      </NFormItem>

      <NFormItem label="客户星级：" required>
        <NSelect
          :value="form.level"
          :options="CRM_CUSTOMER_LEVEL_OPTIONS"
          placeholder="选择星级"
          @update:value="v => (form.level = v ?? '3')"
        />
      </NFormItem>

      <NFormItem label="企业规模：">
        <NSelect
          :value="form.scale"
          :options="SCALE_OPTIONS"
          clearable
          placeholder="选择规模"
          @update:value="v => (form.scale = v)"
        />
      </NFormItem>

      <NFormItem label="备注信息：">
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

      <NFormItem label="详细地址：">
        <NInput :value="form.address" placeholder="请输入详细地址" @update:value="v => (form.address = v)" />
      </NFormItem>

      <NFormItem label="归属人员：" required>
        <NInput
          :value="form.ownerName"
          readonly
          placeholder="默认是自己"
          class="crm-customer-form__picker"
          @click="openOwnerSelector"
        />
      </NFormItem>

      <NFormItem label="跟进时间：" required>
        <NDatePicker
          :formatted-value="form.nextFollowupTime"
          type="datetime"
          value-format="yyyy-MM-dd HH:mm:ss"
          clearable
          class="crm-customer-form__field"
          placeholder="选择时间"
          @update:formatted-value="v => (form.nextFollowupTime = v)"
        />
      </NFormItem>

      <NFormItem label="客户来源：">
        <NSelect
          :value="form.source"
          :options="CRM_CUSTOMER_SOURCE_OPTIONS"
          clearable
          placeholder="选择来源"
          @update:value="v => (form.source = v as CrmCustomerSource | null)"
        />
      </NFormItem>

      <NFormItem label="上级客户：">
        <NTooltip>
          <template #trigger>
            <NInput disabled placeholder="后端暂未支持" :value="form.parentCustomerId ?? ''" />
          </template>
          {{ NO_COLUMN_TIP }}
        </NTooltip>
      </NFormItem>
      <template v-if="isCreate">
        <h4 class="crm-section-title">附加信息</h4>
        <NFormItem label="联系人姓名：" required>
          <NInput
            :value="form.contactName"
            placeholder="请输入联系人姓名"
            @update:value="v => (form.contactName = v)"
          />
        </NFormItem>

        <NFormItem label="部门职务：">
          <NInput :value="form.position" placeholder="如 采购总监" @update:value="v => (form.position = v)" />
        </NFormItem>

        <NFormItem label="尊称：">
          <NRadioGroup :value="form.honorific" @update:value="v => (form.honorific = v)">
            <NRadio v-for="item in HONORIFIC_OPTIONS" :key="item.value" :value="item.value">
              {{ item.label }}
            </NRadio>
          </NRadioGroup>
        </NFormItem>

        <NFormItem label="生日：">
          <NDatePicker
            :value="form.birthday"
            type="date"
            class="crm-customer-form__field"
            placeholder="选择日期"
            @update:value="v => (form.birthday = v)"
          />
        </NFormItem>

        <NFormItem label="手机号码：" required>
          <NInput :value="form.phone" placeholder="请输入手机号码" @update:value="v => (form.phone = v)" />
        </NFormItem>

        <NFormItem label="固定电话：">
          <NTooltip>
            <template #trigger>
              <NInput disabled placeholder="后端暂未支持" :value="form.fixedPhone" />
            </template>
            {{ NO_COLUMN_TIP }}
          </NTooltip>
        </NFormItem>

        <NFormItem label="传真号码：">
          <NTooltip>
            <template #trigger>
              <NInput disabled placeholder="后端暂未支持" :value="form.fax" />
            </template>
            {{ NO_COLUMN_TIP }}
          </NTooltip>
        </NFormItem>

        <NFormItem label="电子邮箱：">
          <NInput :value="form.email" placeholder="请输入电子邮箱" @update:value="v => (form.email = v)" />
        </NFormItem>

        <NFormItem label="微信账号：">
          <NInput :value="form.wechat" placeholder="请输入微信号" @update:value="v => (form.wechat = v)" />
        </NFormItem>

        <NFormItem label="QQ号码：">
          <NTooltip>
            <template #trigger>
              <NInput disabled placeholder="后端暂未支持" :value="form.qq" />
            </template>
            {{ NO_COLUMN_TIP }}
          </NTooltip>
        </NFormItem>

        <NFormItem label="角色：">
          <NSelect
            :value="form.role"
            :options="CRM_CONTACT_ROLE_OPTIONS"
            clearable
            placeholder="选择角色"
            @update:value="v => (form.role = v)"
          />
        </NFormItem>

        <NFormItem label="跟进人员：" :required="followupTask.createTask">
          <NInput
            :value="form.followupOwnerName"
            readonly
            :disabled="!followupTask.createTask"
            placeholder="勾选「创建下次跟进任务」后可指定"
            class="crm-customer-form__picker"
            @click="openFollowupSelector"
          />
        </NFormItem>

        <CrmFollowupTaskSection :value="followupTask" @update:value="v => (followupTask = v)" />
      </template>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton @click="resetForm">重置</NButton>
        <NButton v-if="isCreate" :loading="submitting" @click="handleSubmit(true)">保存后继续创建</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit(false)">
          {{ props.customer?.id ? '保存' : '创建客户' }}
        </NButton>
      </NSpace>
    </template>
  </NModal>
  <!-- 20261123-chenweihua：人员选择器放 NModal 外，避免 el-dialog 嵌套 naive 弹窗的层级问题 -->
  <UserSelector ref="ownerSelectorRef" :limit="1" @confirm="onOwnerConfirm" />
  <UserSelector v-if="isCreate" ref="followupSelectorRef" :limit="1" @confirm="onFollowupConfirm" />
</template>

<style scoped>
/* 20261123-chenweihua：提示挪到卡片标题同行（#header-extra），不再占表单行 */
.crm-customer-form__tip {
  margin: 0;
  font-size: 12px;
  opacity: 0.65;
}

/* 20261123-chenweihua：只覆盖本弹窗 —— 一行三列 + 行距加大，不动全局 crm-form-grid */
.crm-form-grid {
  grid-template-columns: repeat(3, minmax(0, 1fr));
  --crm-form-row-gap: 18px;
}

/* 20261123-chenweihua：与全局窄屏断点一致，窄屏降单列（scoped 权重更高须同写） */
@media (max-width: 780px) {
  .crm-form-grid {
    grid-template-columns: 1fr;
  }
}

.crm-customer-form__field {
  width: 100%;
}

/* 20261123-chenweihua：只读人员输入手型提示可点 */
.crm-customer-form__picker :deep(.n-input__input-el) {
  cursor: pointer;
}
</style>
