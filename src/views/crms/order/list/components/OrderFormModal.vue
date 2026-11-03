<script setup lang="ts">
/**
 * 订单新增 / 编辑弹窗（结构级 1:1 对齐 Axure 原型《添加订单》）
 *
 * 20261028-chenweihua：原型《添加订单》的字段逐项照抄，顺序不变 ——
 * 关联客户 / 归属人员 / 下次跟进 / 跟进人 / 任务提醒 / 订单标题 / 备注信息 / 订单类型 /
 * 关联产品 / 关联商机 / 订单总金额 / 签单日期 / 开始日期 / 到期日期 /
 * 客户签约人 / 我方签约人 / 付款方式 / 上传附件 / 通知人员。
 *
 * <p><b>两个按钮</b>：原型的底部是「提交审批」与「保存订单」两个动作 ——
 * 后者存成「未提交」，前者存完直接走提交审批。
 *
 * <p><b>字段与后端的对应关系</b>：
 * - `fe_crm_order` 里没有的列（订单类型 / 开始日期 / 到期日期 / 客户签约人 /
 *   我方签约人 / 付款方式 / 附件）保留控件但标灰，说明写在 tooltip 里；
 * - 「关联产品」落在 `products`（jsonb）上，「通知人员」落在 `team`（jsonb）上 ——
 *   这两列后端是有的，只是没有独立的主数据表；
 * - 「下次跟进 / 跟进人 / 提醒方式 / 准时提醒 / 跟进内容」是**跟进任务**的字段。
 */
import { computed, reactive, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import OpportunityProductModal from '@/views/crms/opportunity/list/components/OpportunityProductModal.vue';
import CrmFollowupTaskSection from '@/views/crms/components/CrmFollowupTaskSection.vue';
import { buildCrmRemindSummary, createCrmFollowupTaskValue } from '@/views/crms/components/followupTask';
import type { CrmFollowupTaskDraft, CrmFollowupTaskValue } from '@/views/crms/components/followupTask';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import type { CrmOrder, CrmOrderCmd, CrmProductItem, CrmTeamMember } from '@/types/api/crms';
import type { OrderOpportunityOption } from '../filters';
import type { OrderFormSubmit } from './orderForm';

interface Props {
  /** 编辑时的原始订单；为 null 表示新增 */
  order: CrmOrder | null;
  /** 客户下拉选项 */
  customerOptions: CrmPickerOption[];
  /** 人员下拉选项 */
  userOptions: CrmPickerOption[];
  /** 商机下拉选项（订单可挂在商机下） */
  opportunityOptions: OrderOpportunityOption[];
  /** 提交中 */
  submitting: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  /** 提交表单 */
  submit: [payload: OrderFormSubmit];
}>();

const show = defineModel<boolean>('show', { required: true });

const message = useMessage();

/** 后端没有这些列 —— 控件保留但标灰，tooltip 说明原因 */
const NO_COLUMN_TIP = '订单表没有这一列，后端尚未支持（进度总表 BP-09）';

const form = reactive({
  customerId: null as string | null,
  ownerId: null as string | null,
  nextFollowupTime: null as string | null,
  followupOwnerId: null as string | null,
  orderName: '',
  remark: '',
  orderType: null as string | null,
  products: [] as CrmProductItem[],
  opportunityId: null as string | null,
  // NInputNumber 清空时回传 null，字段按可空声明，提交时再兜底成 0
  amount: null as number | null,
  orderDate: null as string | null,
  startDate: null as string | null,
  dueDate: null as string | null,
  customerSigner: '',
  ourSigner: '',
  payMethod: null as string | null,
  attachment: '',
  notifyUserIds: [] as string[]
});

/** 任务提醒小节（与线索 / 联系人 / 商机 / 客户表单共用同一个组件） */
const followupTask = ref<CrmFollowupTaskValue>(createCrmFollowupTaskValue());
/** 产品选择弹窗开关 */
const productShow = ref(false);

const isEdit = computed(() => props.order !== null);

/** 商机选项只保留当前客户名下的，避免选到别的客户的商机 */
const visibleOpportunityOptions = computed(() => {
  if (!form.customerId) return props.opportunityOptions;
  return props.opportunityOptions.filter(item => item.customerId === form.customerId);
});

/** 产品总金额：原型在「关联产品」下面显示合计金额 */
const productTotal = computed(() => form.products.reduce((sum, item) => sum + (item.amount ?? 0), 0));

/** 订单字段回填 */
function fillOrder(source: CrmOrder | null): void {
  form.customerId = source?.customerId ?? null;
  form.ownerId = source?.ownerId ?? null;
  form.orderName = source?.orderName ?? '';
  form.remark = source?.remark ?? '';
  form.products = source?.products ?? [];
  form.opportunityId = source?.opportunityId ?? null;
  form.amount = source?.amount ?? null;
  form.orderDate = source?.orderDate ?? null;
  form.notifyUserIds = (source?.team ?? []).map(item => item.userId);
}

watch(
  () => [show.value, props.order] as const,
  () => {
    if (!show.value) return;
    fillOrder(props.order);
    followupTask.value = createCrmFollowupTaskValue();
  },
  { immediate: true }
);

function customerNameOf(customerId: string | null): string | undefined {
  if (!customerId) return undefined;
  const hit = props.customerOptions.find(item => item.value === customerId);
  if (hit) return hit.name ?? hit.label;
  return props.order?.customerId === customerId ? (props.order.customerName ?? undefined) : undefined;
}

function ownerNameOf(ownerId: string | null): string | undefined {
  if (!ownerId) return undefined;
  const hit = props.userOptions.find(item => item.value === ownerId);
  if (hit) return hit.name ?? hit.label;
  return props.order?.ownerId === ownerId ? (props.order.ownerName ?? undefined) : undefined;
}

function opportunityNameOf(opportunityId: string | null): string | undefined {
  if (!opportunityId) return undefined;
  const hit = props.opportunityOptions.find(item => item.value === opportunityId);
  return hit?.name ?? hit?.label;
}

/** 通知人员 → 协作人（team） */
function teamOf(userIds: string[]): CrmTeamMember[] {
  return userIds
    .map(userId => {
      const hit = props.userOptions.find(item => item.value === userId);
      return hit ? { userId, name: hit.name ?? hit.label } : null;
    })
    .filter((item): item is CrmTeamMember => item !== null);
}

/** 产品选择结果回填 */
function applyProducts(products: CrmProductItem[]): void {
  form.products = products;
  // 20261028-chenweihua：订单总金额跟着产品合计走 —— 原型里金额是产品合计出来的，
  // 让用户再手填一遍必然对不上。
  form.amount = products.length ? productTotal.value : form.amount;
}

/** 必填校验：返回第一条错误文案，空串表示通过 */
function validate(): string {
  if (!form.customerId) return '请选择关联客户';
  if (!form.orderName.trim()) return '请填写订单标题';
  if (!form.products.length) return '请至少添加一条关联产品';
  if (form.amount === null) return '请填写订单总金额';
  if (!form.orderDate) return '请选择签单日期';
  if (followupTask.value.createTask && !form.nextFollowupTime) return '创建跟进任务需要选择下次跟进时间';
  if (followupTask.value.createTask && !form.followupOwnerId) return '创建跟进任务需要选择跟进人';
  return '';
}

/** 组装跟进任务草稿 */
function buildFollowupDraft(): CrmFollowupTaskDraft | null {
  if (!followupTask.value.createTask) return null;
  return {
    ownerId: form.followupOwnerId,
    ownerName: ownerNameOf(form.followupOwnerId) ?? '',
    deadline: form.nextFollowupTime,
    content: followupTask.value.followupContent.trim(),
    remark: buildCrmRemindSummary(followupTask.value)
  };
}

/** 组装订单入参 */
function buildPayload(): CrmOrderCmd {
  return {
    orderName: form.orderName.trim(),
    customerId: form.customerId ?? '',
    customerName: customerNameOf(form.customerId),
    opportunityId: form.opportunityId,
    opportunityName: opportunityNameOf(form.opportunityId),
    amount: form.amount ?? 0,
    products: form.products,
    orderDate: form.orderDate ?? '',
    ownerId: form.ownerId ?? undefined,
    ownerName: ownerNameOf(form.ownerId),
    team: teamOf(form.notifyUserIds),
    remark: form.remark.trim() || undefined
  };
}

/** 提交：submitApproval = true 时建完单直接提交审批 */
function handleSubmit(submitApproval: boolean): void {
  const error = validate();
  if (error) {
    message.warning(error);
    return;
  }
  const payload: CrmOrderCmd = buildPayload();
  if (props.order) payload.id = props.order.id;
  emit('submit', { order: payload, followup: buildFollowupDraft(), submitApproval });
}
</script>

<template>
  <!--
    20261028-chenweihua：表单弹窗与产品选择弹窗是两个根节点，
    本仓的模板解析器不接受片段根节点（vue/no-multiple-template-root），
    用一层 div 收口；两个 NModal 都会 teleport 到 body，包裹层不影响弹窗位置。
  -->
  <div class="order-form-root">
    <NModal
      :show="show"
      preset="card"
      :style="{ width: '1120px', maxHeight: '85vh' }"
      class="order-form"
      :title="isEdit ? '编辑订单' : '添加订单'"
      :bordered="false"
      :segmented="{ content: true }"
      @update:show="v => (show = v)"
    >
      <NForm class="crm-form-grid" label-placement="left" label-width="120" size="small">
        <p class="order-form__tip">* 为必填项</p>

        <NFormItem label="关联客户" required>
          <NSelect
            :value="form.customerId"
            :options="customerOptions"
            filterable
            clearable
            placeholder="选择客户"
            @update:value="v => (form.customerId = v)"
          />
        </NFormItem>

        <NFormItem label="归属人员">
          <NSelect
            :value="form.ownerId"
            :options="userOptions"
            filterable
            clearable
            placeholder="默认是自己"
            @update:value="v => (form.ownerId = v)"
          />
        </NFormItem>

        <NFormItem label="下次跟进" :required="followupTask.createTask">
          <NDatePicker
            :formatted-value="form.nextFollowupTime"
            type="datetime"
            value-format="yyyy-MM-dd HH:mm:ss"
            clearable
            class="order-form__field"
            placeholder="选择时间"
            @update:formatted-value="v => (form.nextFollowupTime = v)"
          />
        </NFormItem>

        <NFormItem label="跟进人" :required="followupTask.createTask">
          <NSelect
            :value="form.followupOwnerId"
            :options="userOptions"
            filterable
            clearable
            :disabled="!followupTask.createTask"
            placeholder="勾选「创建跟进任务」后可指定"
            @update:value="v => (form.followupOwnerId = v)"
          />
        </NFormItem>

        <CrmFollowupTaskSection :value="followupTask" @update:value="v => (followupTask = v)" />

        <NFormItem label="订单标题" required>
          <NInput :value="form.orderName" placeholder="一句话说清订单内容" @update:value="v => (form.orderName = v)" />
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

        <NFormItem label="订单类型">
          <NTooltip>
            <template #trigger>
              <NSelect disabled placeholder="后端暂未支持" :value="form.orderType" />
            </template>
            {{ NO_COLUMN_TIP }}
          </NTooltip>
        </NFormItem>

        <NFormItem label="关联产品：" required>
          <NSpace vertical :size="4" class="order-form__field">
            <NSpace :size="8" align="center">
              <NButton size="small" @click="productShow = true">添加产品</NButton>
              <NText depth="3">已添加产品记录 {{ form.products.length }} 条</NText>
            </NSpace>
            <NText depth="3">
              {{ form.products.length ? `产品总金额：¥ ${productTotal.toFixed(2)}` : '请先选择关联产品' }}
            </NText>
          </NSpace>
        </NFormItem>

        <NFormItem label="关联商机">
          <NSelect
            :value="form.opportunityId"
            :options="visibleOpportunityOptions"
            filterable
            clearable
            placeholder="选择商机"
            @update:value="v => (form.opportunityId = v)"
          />
        </NFormItem>

        <NFormItem label="订单总金额" required>
          <NInputNumber
            :value="form.amount"
            :min="0"
            :precision="2"
            class="order-form__field"
            placeholder="输入金额"
            @update:value="v => (form.amount = v)"
          >
            <template #suffix>元</template>
          </NInputNumber>
        </NFormItem>

        <NFormItem label="签单日期" required>
          <NDatePicker
            :formatted-value="form.orderDate"
            type="date"
            value-format="yyyy-MM-dd"
            clearable
            class="order-form__field"
            placeholder="选择日期"
            @update:formatted-value="v => (form.orderDate = v)"
          />
        </NFormItem>

        <NFormItem label="开始日期">
          <NTooltip>
            <template #trigger>
              <NDatePicker disabled placeholder="后端暂未支持" />
            </template>
            {{ NO_COLUMN_TIP }}
          </NTooltip>
        </NFormItem>

        <NFormItem label="到期日期">
          <NTooltip>
            <template #trigger>
              <NDatePicker disabled placeholder="后端暂未支持" />
            </template>
            {{ NO_COLUMN_TIP }}
          </NTooltip>
        </NFormItem>

        <NFormItem label="客户签约人">
          <NTooltip>
            <template #trigger>
              <NInput disabled placeholder="后端暂未支持" />
            </template>
            {{ NO_COLUMN_TIP }}
          </NTooltip>
        </NFormItem>

        <NFormItem label="我方签约人">
          <NTooltip>
            <template #trigger>
              <NInput disabled placeholder="后端暂未支持" />
            </template>
            {{ NO_COLUMN_TIP }}
          </NTooltip>
        </NFormItem>

        <NFormItem label="付款方式">
          <NTooltip>
            <template #trigger>
              <NSelect disabled placeholder="后端暂未支持" :value="form.payMethod" />
            </template>
            {{ NO_COLUMN_TIP }}
          </NTooltip>
        </NFormItem>

        <NFormItem label="上传附件">
          <NTooltip>
            <template #trigger>
              <NButton disabled>选择附件</NButton>
            </template>
            {{ NO_COLUMN_TIP }}
          </NTooltip>
        </NFormItem>

        <NFormItem label="通知人员">
          <NSpace vertical :size="4" class="order-form__field">
            <NSelect
              :value="form.notifyUserIds"
              :options="userOptions"
              multiple
              filterable
              clearable
              placeholder="选择需要通知的人员"
              @update:value="v => (form.notifyUserIds = v as string[])"
            />
            <NText depth="3">注：审批完成后，将自动通知到所选人员。</NText>
          </NSpace>
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="show = false">取消</NButton>
          <NButton :loading="submitting" @click="handleSubmit(false)">保存订单</NButton>
          <NButton type="primary" :loading="submitting" @click="handleSubmit(true)">提交审批</NButton>
        </NSpace>
      </template>
    </NModal>

    <OpportunityProductModal
      :show="productShow"
      :products="form.products"
      :submitting="submitting"
      title="添加产品"
      @update:show="v => (productShow = v)"
      @submit="applyProducts"
    />
  </div>
</template>

<style scoped>
.order-form__tip {
  margin-bottom: 8px;
  font-size: 12px;
  opacity: 0.65;
}

.order-form__field {
  width: 100%;
}
</style>
