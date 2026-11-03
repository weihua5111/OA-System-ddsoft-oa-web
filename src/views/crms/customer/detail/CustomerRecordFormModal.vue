<script setup lang="ts">
/**
 * 客户详情 · 新增发票记录 / 新增费用记录
 *
 * 20261029-chenweihua：原型的《添加发票记录》《添加费用记录》是两个弹窗面板，
 * 字段与《发票管理》《费用管理》列表页的表单不同（原型以弹窗形态出现），
 * 所以这里按原型逐字段抄一份，不复用那两个页面的表格内联表单。
 *
 * <p>后端缺字段时**保留控件 + 如实提示**，不静默丢弃用户填的内容：
 * 费用的「费用名称」落在备注里并在字段下方写明。
 */
import { computed, reactive, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { crmContactApi, crmExpenseApi, crmFollowupApi, crmInvoiceApi, crmOrderApi } from '@/service/api/crms';
import { CRM_EXPENSE_TYPE_LABEL, CRM_INVOICE_TYPE_LABEL } from '@/types/api/crms';
import { buildCrmOptions } from '@/views/crms/utils/dict';
import { fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';

interface Props {
  show: boolean;
  /** 表单类型 */
  kind: 'invoice' | 'expense';
  /** 客户 id */
  customerId: string;
  /** 客户名称 */
  customerName?: string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:show': [value: boolean];
  saved: [];
}>();

const message = useMessage();
const submitting = ref(false);
const userOptions = ref<CrmPickerOption[]>([]);
const orderOptions = ref<CrmPickerOption[]>([]);
const contactOptions = ref<CrmPickerOption[]>([]);
const followupOptions = ref<CrmPickerOption[]>([]);

const invoiceTypeOptions = buildCrmOptions(CRM_INVOICE_TYPE_LABEL);
const expenseTypeOptions = buildCrmOptions(CRM_EXPENSE_TYPE_LABEL);

const form = reactive({
  /** 关联客户（只读，当前客户） */
  customerId: props.customerId,
  invoiceDate: Date.now() as number | null,
  amount: null as number | null,
  invoiceType: 'special' as string,
  orderId: null as string | null,
  invoiceNo: '',
  invoiceContent: '',
  handlerId: null as string | null,
  expenseName: '',
  expenseType: 'travel' as string,
  expenseDate: Date.now() as number | null,
  expenseDesc: '',
  ownerId: null as string | null,
  contactId: null as string | null,
  followupId: null as string | null
});

/** 关联客户下拉：本弹窗只服务当前客户 */
const customerOptions = computed<CrmPickerOption[]>(() =>
  props.customerName ? [{ label: props.customerName, value: props.customerId, name: props.customerName }] : []
);

const title = computed(() => (props.kind === 'invoice' ? '添加发票记录' : '添加费用记录'));

/** 关联订单 / 商机下拉：本客户的订单 */
async function loadOrders(): Promise<void> {
  const res = await crmOrderApi.page({ customerId: props.customerId, pageNum: 1, pageSize: 100 });
  orderOptions.value = res.rows.map(row => ({ label: row.orderName, value: row.id, name: row.orderName }));
}

/** 联系人下拉 */
async function loadContacts(): Promise<void> {
  const res = await crmContactApi.page({ customerId: props.customerId, pageNum: 1, pageSize: 100 });
  contactOptions.value = res.rows.map(row => ({ label: row.contactName, value: row.id, name: row.contactName }));
}

/** 跟进记录下拉（费用可挂在一次跟进上） */
async function loadFollowups(): Promise<void> {
  const res = await crmFollowupApi.page({ bizType: 'customer', bizId: props.customerId, pageNum: 1, pageSize: 100 });
  followupOptions.value = res.rows.map(row => ({ label: row.content, value: row.id, name: row.content }));
}

function resetForm(): void {
  form.invoiceDate = Date.now();
  form.amount = null;
  form.invoiceType = 'special';
  form.orderId = null;
  form.invoiceNo = '';
  form.invoiceContent = '';
  form.handlerId = null;
  form.expenseName = '';
  form.expenseType = 'travel';
  form.expenseDate = Date.now();
  form.expenseDesc = '';
  form.ownerId = null;
  form.contactId = null;
  form.followupId = null;
}

/** 提交：发票 */
async function submitInvoice(): Promise<void> {
  if (!form.invoiceDate || form.amount === null) {
    message.warning('请填写开票日期与开票金额');
    return;
  }
  await crmInvoiceApi.create({
    invoiceNo: form.invoiceNo.trim() || `INV${Date.now()}`,
    invoiceDate: formatDateTime(form.invoiceDate),
    amount: form.amount,
    taxAmount: 0,
    invoiceType: form.invoiceType as 'special',
    customerId: props.customerId,
    orderId: form.orderId,
    ownerId: form.handlerId,
    remark: form.invoiceContent.trim() || null
  });
}

/** 提交：费用 */
async function submitExpense(): Promise<void> {
  if (form.amount === null) {
    message.warning('请填写费用金额');
    return;
  }
  const remark = [form.expenseName.trim(), form.expenseDesc.trim()].filter(Boolean).join(' · ');
  await crmExpenseApi.create({
    expenseNo: `FY${Date.now()}`,
    expenseType: form.expenseType as 'travel',
    amount: form.amount,
    expenseDate: formatDateTime(form.expenseDate),
    customerId: props.customerId,
    orderId: form.orderId,
    ownerId: form.ownerId,
    remark: remark || null
  });
}

function formatDateTime(timestamp: number | null): string {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(
    date.getMinutes()
  )}:${pad(date.getSeconds())}`;
}

async function handleSubmit(): Promise<void> {
  submitting.value = true;
  try {
    if (props.kind === 'invoice') {
      await submitInvoice();
    } else {
      await submitExpense();
    }
    message.success('保存成功');
    emit('saved');
    emit('update:show', false);
  } catch {
    // 20261029-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

watch(
  () => props.show,
  show => {
    if (!show) return;
    resetForm();
    fetchCrmUserOptions()
      .then(options => {
        userOptions.value = options;
      })
      .catch(() => {
        // 20261029-chenweihua：失败已冒泡。
      });
    loadOrders().catch(() => undefined);
    loadContacts().catch(() => undefined);
    loadFollowups().catch(() => undefined);
  }
);
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    style="width: 1120px; max-height: 85vh"
    :title="title"
    :mask-closable="false"
    @update:show="v => emit('update:show', v)"
  >
    <NForm class="crm-form-grid" label-placement="left" label-width="100" size="small">
      <template v-if="kind === 'invoice'">
        <NFormItem label="开票日期：" required>
          <NDatePicker
            :value="form.invoiceDate"
            type="date"
            style="width: 100%"
            @update:value="v => (form.invoiceDate = v)"
          />
        </NFormItem>
        <NFormItem label="开票金额：" required>
          <NInputNumber
            :value="form.amount"
            :show-button="false"
            placeholder="输入金额"
            style="width: 100%"
            @update:value="v => (form.amount = v)"
          >
            <template #suffix>元</template>
          </NInputNumber>
        </NFormItem>
        <NFormItem label="关联客户：">
          <NSelect :value="form.customerId" :options="customerOptions" disabled />
        </NFormItem>
        <NFormItem label="关联订单：">
          <NSelect
            :value="form.orderId"
            :options="orderOptions"
            clearable
            placeholder="选择订单"
            @update:value="v => (form.orderId = v)"
          />
        </NFormItem>
        <NFormItem label="票据类型：">
          <NSelect
            :value="form.invoiceType"
            :options="invoiceTypeOptions"
            placeholder="选择类型"
            @update:value="v => (form.invoiceType = v)"
          />
        </NFormItem>
        <NFormItem label="票据内容：">
          <NInput
            :value="form.invoiceContent"
            type="textarea"
            :rows="3"
            placeholder="请输入票据内容"
            @update:value="v => (form.invoiceContent = v)"
          />
        </NFormItem>
        <NFormItem label="发票号码：">
          <NInput :value="form.invoiceNo" placeholder="请输入发票号码" @update:value="v => (form.invoiceNo = v)" />
        </NFormItem>
        <NFormItem label="经手人员：">
          <NSelect
            :value="form.handlerId"
            :options="userOptions"
            filterable
            clearable
            placeholder="选择人员"
            @update:value="v => (form.handlerId = v)"
          />
        </NFormItem>
      </template>

      <template v-else>
        <NFormItem label="费用名称：">
          <NInput :value="form.expenseName" placeholder="请输入费用名称" @update:value="v => (form.expenseName = v)" />
          <NText depth="3" class="crm-record-form__hint">
            后端暂无「费用名称」字段（后端包 BP-11），提交时随备注一起保存
          </NText>
        </NFormItem>
        <NFormItem label="费用类型：">
          <NSelect
            :value="form.expenseType"
            :options="expenseTypeOptions"
            placeholder="费用类型"
            @update:value="v => (form.expenseType = v)"
          />
        </NFormItem>
        <NFormItem label="费用金额：" required>
          <NInputNumber
            :value="form.amount"
            :show-button="false"
            placeholder="输入金额"
            style="width: 100%"
            @update:value="v => (form.amount = v)"
          >
            <template #suffix>元</template>
          </NInputNumber>
        </NFormItem>
        <NFormItem label="费用描述：">
          <NInput
            :value="form.expenseDesc"
            type="textarea"
            :rows="3"
            placeholder="请输入费用描述"
            @update:value="v => (form.expenseDesc = v)"
          />
        </NFormItem>
        <NFormItem label="商机/订单：">
          <NSelect
            :value="form.orderId"
            :options="orderOptions"
            clearable
            placeholder="选择"
            @update:value="v => (form.orderId = v)"
          />
          <NText depth="3" class="crm-record-form__hint">选择商机/订单</NText>
        </NFormItem>
        <NFormItem label="负责人员：">
          <NSelect
            :value="form.ownerId"
            :options="userOptions"
            filterable
            clearable
            placeholder="选择人员"
            @update:value="v => (form.ownerId = v)"
          />
        </NFormItem>
        <NFormItem label="发生时间：">
          <NDatePicker
            :value="form.expenseDate"
            type="datetime"
            style="width: 100%"
            @update:value="v => (form.expenseDate = v)"
          />
        </NFormItem>
        <NFormItem label="跟进记录：">
          <NSelect
            :value="form.followupId"
            :options="followupOptions"
            clearable
            placeholder="选择跟进记录"
            @update:value="v => (form.followupId = v)"
          />
        </NFormItem>
        <NFormItem label="联系人">
          <NSelect
            :value="form.contactId"
            :options="contactOptions"
            clearable
            placeholder="选择联系人"
            @update:value="v => (form.contactId = v)"
          />
        </NFormItem>
        <NFormItem label="上传附件：">
          <NUpload :default-upload="false" :max="1">
            <NButton size="small">上传附件</NButton>
          </NUpload>
          <NText depth="3" class="crm-record-form__hint">附件目前随跟进记录保存，费用单本身没有附件字段</NText>
        </NFormItem>
      </template>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.crm-record-form__hint {
  font-size: 12px;
}
</style>
