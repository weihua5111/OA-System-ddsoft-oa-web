<script setup lang="ts">
/**
 * 自动祝福功能设置 —— 生日档 / 节假日档共用骨架
 *
 * 20261029-chenweihua：原型《生日自动祝福功能设置》《节假日自动祝福功能设置》
 * 是两个页面，骨架一致（客户范围 → 客户属性 → 客户联系人 → 短信祝福 → 邮件祝福 →
 * 发送时间 → 变量说明 → 特别说明 → 保存），只有两处不同：
 * - 节假日档多一段「节假日设置」表格；
 * - 变量说明里生日档是 {年龄}，节假日档是 {节日名}。
 * 所以骨架收敛成这一个组件，两个页面只声明自己是哪一档。
 *
 * <p><b>20261102-chenweihua：已接后端（BP-07）</b>，
 * 配置从 /crm/blessing-config/{kind} 取、保存 POST 同一资源（按档位 upsert）；
 * 节日清单由 CrmBlessHolidaySection 自己取数（它是一张独立表，与配置表单无关）。
 *
 * <p>模板库选择面板自己取数，「使用」把模板内容带回本表单。
 */
import { computed, onMounted, ref } from 'vue';
import { useMessage } from 'naive-ui';
import { crmBlessingConfigApi } from '@/service/api/crms';
import type { CrmBlessingConfigCmd } from '@/types/api/crms';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmTemplateSelectModal from '@/views/crms/marketing/template/components/CrmTemplateSelectModal.vue';
import type { TemplateRow } from '@/views/crms/marketing/template/template';
import { BLESS_BIRTHDAY_VARIABLES, BLESS_HOLIDAY_VARIABLES, BLESS_SMS_MAX_LENGTH, createBlessForm } from '../blessing';
import type { BlessForm, BlessKind } from '../blessing';
import CrmBlessScopeSection from './CrmBlessScopeSection.vue';
import CrmBlessContactSection from './CrmBlessContactSection.vue';
import CrmBlessContentSection from './CrmBlessContentSection.vue';
import CrmBlessVariableSection from './CrmBlessVariableSection.vue';
import CrmBlessHolidaySection from './CrmBlessHolidaySection.vue';

interface Props {
  /** 祝福种类：生日 / 节假日 */
  kind: BlessKind;
}

const props = defineProps<Props>();

const message = useMessage();

/** 是否节假日档 */
const isHoliday = computed(() => props.kind === 'holiday');

/** 页面标题 */
const pageTitle = computed(() => (isHoliday.value ? '节假日自动祝福功能设置' : '生日自动祝福功能设置'));

/** 页面说明 */
const pageDescription = computed(() =>
  isHoliday.value ? '到设定的节日当天，按设置自动给客户送祝福' : '客户生日当天，按设置自动给客户送祝福'
);

/** 变量说明清单 */
const variables = computed(() => (isHoliday.value ? BLESS_HOLIDAY_VARIABLES : BLESS_BIRTHDAY_VARIABLES));

/** 表单 */
const form = ref<BlessForm>(createBlessForm(props.kind));

/** 加载中 */
const loading = ref(false);
/** 保存中 */
const saving = ref(false);

/** 短信模板库选择面板开关 */
const smsSelectShow = ref(false);
/** 邮件模板库选择面板开关 */
const emailSelectShow = ref(false);

/** 必填项说明 */
const REQUIRED_TIP = '* 为必填项';

/**
 * 后端配置 → 表单。
 *
 * 20261102-chenweihua：客户属性六个键在后端是一个对象（customerFilters），
 * 这里摊到表单的六个平铺字段上 —— 表单本身是平铺的，摊开只是为了改字段时直观。
 */
function fillForm(config: {
  enabled?: boolean | null;
  scopeType?: string | null;
  contactMode?: string | null;
  smsEnabled?: boolean | null;
  smsContent?: string | null;
  emailEnabled?: boolean | null;
  senderEmail?: string | null;
  emailTitle?: string | null;
  emailContent?: string | null;
  sendTime?: string | null;
  customerFilters?: {
    customerStatus?: string | null;
    customerType?: string | null;
    customerLevel?: string | null;
    customerSource?: string | null;
    customerScale?: string | null;
    customerFocus?: string | null;
  } | null;
}): void {
  const filters = config.customerFilters ?? {};
  form.value = {
    ...form.value,
    enabled: config.enabled ?? false,
    scopeType: config.scopeType === 'specified' ? 'specified' : 'all',
    contactMode: config.contactMode === 'all' ? 'all' : 'primary',
    smsEnabled: config.smsEnabled ?? false,
    smsContent: config.smsContent ?? '',
    emailEnabled: config.emailEnabled ?? false,
    senderEmail: config.senderEmail ?? '',
    emailTitle: config.emailTitle ?? '',
    emailBody: config.emailContent ?? '',
    sendTime: config.sendTime ?? null,
    customerStatus: filters.customerStatus ?? null,
    customerType: filters.customerType ?? null,
    customerLevel: filters.customerLevel ?? null,
    customerSource: filters.customerSource ?? null,
    customerScale: filters.customerScale ?? null,
    customerFocus: filters.customerFocus ?? null
  };
}

/** 拉配置（没保存过时后端返回默认配置，不是 404） */
async function loadConfig(): Promise<void> {
  loading.value = true;
  try {
    const config = await crmBlessingConfigApi.get(props.kind);
    fillForm(config);
  } catch {
    // 20261102-chenweihua：请求层已把失败冒到全局提示；这里保留表单原值，不塞空数据。
  } finally {
    loading.value = false;
  }
}

/**
 * 提交前的校验。
 *
 * 20261102-chenweihua：与服务端同一套口径 —— 开着短信开关却没填内容，
 * 服务端会直接拒绝，这里先拦一道，让用户当场看到是哪一项没填。
 */
function validate(): string {
  const value = form.value;
  if (value.smsEnabled) {
    const content = value.smsContent.trim();
    if (!content) return '短信内容不能为空';
    if (content.length > BLESS_SMS_MAX_LENGTH) {
      return `短信内容不能多于 ${BLESS_SMS_MAX_LENGTH} 个字，当前已输入 ${content.length} 个字`;
    }
  }
  if (value.emailEnabled) {
    if (!value.senderEmail.trim()) return '发件人邮箱不能为空';
    if (!value.emailTitle.trim()) return '邮件标题不能为空';
    if (!value.emailBody.trim()) return '邮件正文不能为空';
  }
  return '';
}

/** 保存 */
async function handleSave(): Promise<void> {
  const reason = validate();
  if (reason) {
    message.warning(reason);
    return;
  }
  const value = form.value;
  const cmd: CrmBlessingConfigCmd = {
    configKind: props.kind,
    scopeType: value.scopeType,
    contactMode: value.contactMode,
    smsEnabled: value.smsEnabled,
    smsContent: value.smsContent,
    emailEnabled: value.emailEnabled,
    senderEmail: value.senderEmail,
    emailTitle: value.emailTitle,
    emailContent: value.emailBody,
    sendTime: value.sendTime,
    enabled: value.enabled,
    customerFilters: {
      customerStatus: value.customerStatus,
      customerType: value.customerType,
      customerLevel: value.customerLevel,
      customerSource: value.customerSource,
      customerScale: value.customerScale,
      customerFocus: value.customerFocus
    }
  };
  saving.value = true;
  try {
    await crmBlessingConfigApi.save(cmd);
    message.success('保存成功');
    await loadConfig();
  } catch {
    // 20261102-chenweihua：请求层已冒泡。
  } finally {
    saving.value = false;
  }
}

/** 使用选中的短信模板：填进表单 */
function useSmsTemplate(row: TemplateRow): void {
  form.value = { ...form.value, smsContent: row.content };
  smsSelectShow.value = false;
  message.info('模板内容已填入短信内容');
}

/** 使用选中的邮件模板：填进表单 */
function useEmailTemplate(row: TemplateRow): void {
  form.value = { ...form.value, emailTitle: row.content, emailBody: row.body };
  emailSelectShow.value = false;
  message.info('模板内容已填入邮件标题与正文');
}

onMounted(() => loadConfig().catch(() => undefined));
</script>

<template>
  <CrmPageShell :title="pageTitle" :description="pageDescription">
    <template #extra>
      <NText depth="3">{{ REQUIRED_TIP }}</NText>
    </template>

    <div class="crm-bless-setting" :class="{ 'crm-bless-setting--loading': loading }">
      <CrmBlessScopeSection :form="form" @update:form="v => (form = v)" />
      <CrmBlessHolidaySection v-if="isHoliday" />
      <CrmBlessContactSection :form="form" @update:form="v => (form = v)" />
      <CrmBlessContentSection
        :form="form"
        @update:form="v => (form = v)"
        @pickSms="smsSelectShow = true"
        @pickEmail="emailSelectShow = true"
      />
      <CrmBlessVariableSection :variables="variables" />

      <div class="crm-bless-setting__actions">
        <NButton type="primary" :loading="saving" :disabled="loading" @click="handleSave">保存</NButton>
      </div>
    </div>

    <CrmTemplateSelectModal :show="smsSelectShow" type="sms" @update:show="v => (smsSelectShow = v)" @use="useSmsTemplate" />

    <CrmTemplateSelectModal
      :show="emailSelectShow"
      type="email"
      @update:show="v => (emailSelectShow = v)"
      @use="useEmailTemplate"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-bless-setting {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.crm-bless-setting--loading {
  opacity: 0.6;
  pointer-events: none;
}

.crm-bless-setting__actions {
  display: flex;
  justify-content: center;
  padding-top: 8px;
}
</style>
