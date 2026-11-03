<script setup lang="ts">
/**
 * 工单详情（结构级 1:1 对齐原型《工单详情》四张变体）
 *
 * 20261027-chenweihua：原型的四张详情图是同一套骨架、按状态换动作区：
 * - 待处理：完结工单 / 退回工单 / 转他人处理 / 编辑工单 / 打开工单；
 * - 被退回：编辑工单（+ 打开工单）；
 * - 已完结：打开工单 / 删除工单；
 * - 发起人（本人发起且仍在处理中）：撤销工单。
 *
 * <p>页面从上到下逐块对齐原型：
 * 进度条 → 标题 + 状态 + 动作区 → 基本信息 → 工单详情 → 相关附件 →
 * 查看记录 → 评论记录 → 工单动态。
 *
 * <p>20261027-chenweihua：**后端没有工单的附件 / 查看记录 / 评论 / 流水接口**，
 * 这四块渲染说明卡而不是画一张永远为空的表 ——
 * 画一张空表，联调时会被当成「接口通了但没数据」。
 *
 * <p>20261030-chenweihua：页面标题按状态变体动态渲染（工单详情(待处理) / (被退回) / (已完结) / (发起人)），
 * 基本信息的字段名按原型补上全角冒号，并补了「打印工单」与退回弹窗的「退回到人员」。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useDialog, useMessage } from 'naive-ui';
import {
  crmWorkOrderApi,
  finishCrmWorkOrder,
  getCrmWorkOrderDetail,
  returnCrmWorkOrder,
  transferCrmWorkOrder
} from '@/service/api/crms';
import { useAuthStore } from '@/store/modules/auth';
import { useAuth } from '@/hooks/business/auth';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmStatusTag from '@/views/crms/components/CrmStatusTag.vue';
import { CRM_WORK_ORDER_TYPE_LABEL } from '@/types/api/crms';
import { crmLabel } from '@/views/crms/utils/dict';
import { formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import { fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import type { CrmApprovalFlow, CrmDocAction, CrmWorkOrder } from '@/types/api/crms';
import { WORK_ORDER_PERMS } from '@/views/crms/work-order/perms';
import { workOrderPriorityLabel } from '@/views/crms/work-order/components/workOrderDict';
import WorkOrderActionModal from '@/views/crms/work-order/components/WorkOrderActionModal.vue';
import WorkOrderTransferModal from '@/views/crms/work-order/components/WorkOrderTransferModal.vue';
import CrmWorkOrderProgress from '@/views/crms/work-order/detail/components/CrmWorkOrderProgress.vue';
import CrmWorkOrderTimeline from '@/views/crms/work-order/detail/components/CrmWorkOrderTimeline.vue';
import { WORK_ORDER_VARIANT_META, resolveWorkOrderVariant } from './workOrderVariants';

defineOptions({ name: 'CrmWorkOrderDetail' });

const route = useRoute();
const router = useRouter();
const message = useMessage();
const dialog = useDialog();
const { hasAuth } = useAuth();
const authStore = useAuthStore();

const id = computed(() => {
  const raw = route.query.id;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' ? value : '';
});

const workOrder = ref<CrmWorkOrder | null>(null);
const loading = ref(false);
const submitting = ref(false);
const userOptions = ref<CrmPickerOption[]>([]);

/**
 * 20261104-chenweihua（BP-04）：服务端算出来的可执行动作。
 *
 * 此前按钮显隐是本页按 status 硬编码的（isPending / isFinished），
 * 服务端另有一套状态机判定 —— 两边走偏就出现「按钮能点、点了报状态不允许」。
 */
const actions = ref<CrmDocAction[]>([]);

/** 20261104-chenweihua（BP-04）：工单操作流水（动态区的数据源） */
const flow = ref<CrmApprovalFlow[]>([]);

const currentUserId = computed(() => {
  const userId = authStore.userInfo.user?.userId;
  return userId === undefined || userId === null ? '' : String(userId);
});

/** 我是发起人（原型「工单详情(发起人)」那一档） */
const isCreator = computed(() => {
  const order = workOrder.value;
  if (!order?.creatorId) return false;
  return String(order.creatorId) === currentUserId.value;
});

/** 是否待处理（待处理 / 被退回 都还没有结掉） */
const isPending = computed(() => workOrder.value?.status === 'pending');

/**
 * 状态变体：页面标题与状态标签都按变体取。
 *
 * 20261030-chenweihua：原型的四张《工单详情》各自带一个标题，
 * 标题跟着状态走，页面才不会在「被退回」的工单上还挂着「待处理」。
 */
const variant = computed(() =>
  resolveWorkOrderVariant({ status: workOrder.value?.status, isCreator: isCreator.value })
);

const meta = computed(() => WORK_ORDER_VARIANT_META[variant.value]);

/**
 * 处理部门：后端没有这一列（工单表只存 deptId 编码）。
 *
 * 20261104-chenweihua（BP-04）：此前这里写死「技术部门」（原型的示例值）——
 * 拿示例值当真实数据展示，等于对用户撒谎。工单表只有 deptId 编码，
 * 没有部门名可查，所以这一格显示「—」。
 */
const handleDeptName = '—';

/** 各状态下的耗时措辞（原型：已等待12小时30分钟 / 共耗时… / 共间隔…） */
const STATUS_TIME_PREFIX: Record<string, string> = {
  finished: '共耗时',
  returned: '共间隔'
};

/** 当前状态文案（原型：待处理(已等待12小时30分钟)） */
const statusText = computed(() => {
  const order = workOrder.value;
  if (!order) return '—';
  const label = meta.value.statusLabel;
  const start = order.createTime ? new Date(order.createTime).getTime() : 0;
  if (!start || Number.isNaN(start)) return label;
  const end = order.status === 'finished' && order.finishTime ? new Date(order.finishTime).getTime() : Date.now();
  if (Number.isNaN(end)) return label;
  const minutes = Math.floor((end - start) / 60000);
  const hours = Math.floor(minutes / 60);
  const prefix = STATUS_TIME_PREFIX[order.status] ?? '已等待';
  return `${label}(${prefix}${hours} 小时 ${minutes % 60} 分钟)`;
});

async function loadDetail(): Promise<void> {
  if (!id.value) return;
  loading.value = true;
  try {
    // 20261104-chenweihua（BP-04）：改走统一详情端点 ——
    // 一次给全「工单 + 可执行动作 + 操作流水」。
    const detail = await getCrmWorkOrderDetail(id.value);
    workOrder.value = detail.doc as CrmWorkOrder;
    actions.value = detail.actions ?? [];
    flow.value = detail.flow ?? [];
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示；这里保留上一次的数据不置空。
  } finally {
    loading.value = false;
  }
}

/** 服务端是否放行这个动作 */
function allowed(action: CrmDocAction): boolean {
  return actions.value.includes(action);
}

function goBack(): void {
  router.push({ path: '/crms/work-order/list' });
}

/** 打开工单：在新标签页打开当前详情（原型右上角「打开工单」） */
function openInNewWindow(): void {
  const target = router.resolve({ path: '/crms/work-order/detail', query: { id: id.value } });
  window.open(target.href, '_blank', 'noopener,noreferrer');
}

/* ---------------- 完结 / 退回 ---------------- */

const actionShow = ref(false);
const actionMode = ref<'finish' | 'return'>('finish');

function openAction(mode: 'finish' | 'return'): void {
  actionMode.value = mode;
  actionShow.value = true;
}

async function submitAction(payload: { content: string; targetUserId?: string }): Promise<void> {
  if (!id.value) return;
  if (actionMode.value === 'return') warnReturnTarget(payload);
  submitting.value = true;
  try {
    if (actionMode.value === 'finish') {
      await finishCrmWorkOrder(id.value, payload.content);
      message.success('工单已完结');
    } else {
      await returnCrmWorkOrder(id.value, payload.content);
      message.success('工单已退回');
    }
    actionShow.value = false;
    await loadDetail();
  } catch {
    // 20261026-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

/**
 * 退回目标与实际落库不一致时如实说明。
 *
 * 20261030-chenweihua：后端退回接口只收退回原因，没有「退回到人员」这一列，
 * 退回一律回到发起人 —— 选了别人却不提示，用户会以为工单真的退给了他。
 */
function warnReturnTarget(payload: { targetUserId?: string }): void {
  const order = workOrder.value;
  if (!order?.creatorId || !payload.targetUserId) return;
  if (String(payload.targetUserId) === String(order.creatorId)) return;
  message.warning('后端退回接口没有「退回到人员」字段，本次仍按接口规则退回到发起人');
}

/**
 * 打印工单。
 *
 * 20261030-chenweihua：后端没有提供工单打印模板，
 * 这里用浏览器打印当前工单详情 —— 按钮是真的能点的，不给一个点了没反应的死按钮。
 */
function handlePrint(): void {
  message.info('后端暂未提供工单打印模板，当前按页面样式打印');
  window.print();
}

/* ---------------- 转他人处理 ---------------- */

const transferShow = ref(false);

async function submitTransfer(payload: { handlerId: string; remark: string }): Promise<void> {
  if (!id.value) return;
  submitting.value = true;
  try {
    const option = userOptions.value.find(item => item.value === payload.handlerId);
    await transferCrmWorkOrder(id.value, {
      handlerId: payload.handlerId,
      handlerName: option?.name ?? option?.label,
      remark: payload.remark
    });
    message.success('工单已转交');
    transferShow.value = false;
    await loadDetail();
  } catch {
    // 20261026-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

/* ---------------- 删除 / 撤销 ---------------- */

function handleRemove(): void {
  const order = workOrder.value;
  if (!order) return;
  dialog.warning({
    title: '删除工单',
    content: '是否确定删除对应的记录？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmWorkOrderApi.remove(order.id);
        message.success('工单已删除');
        goBack();
      } catch {
        // 20261026-chenweihua：请求层已冒泡。
      }
    }
  });
}

/** 撤销工单：后端没有撤销接口，这里按「退回给发起人」处理并写明 */
function handleRevoke(): void {
  message.info('后端暂未提供「撤销工单」接口，撤销在工单状态机里等同于「退回给发起人」');
  openAction('return');
}

watch(id, () => {
  loadDetail().catch(() => undefined);
});

onMounted(() => {
  loadDetail().catch(() => undefined);
  fetchCrmUserOptions()
    .then(options => {
      userOptions.value = options;
    })
    .catch(() => {
      // 20261026-chenweihua：失败已冒泡，转办下拉暂时没有选项。
    });
});
</script>

<template>
  <CrmPageShell :title="workOrder?.title ?? '工单详情'" :description="meta.pageTitle">
    <template #extra>
      <NButton size="small" @click="goBack">返回列表</NButton>
    </template>

    <NSpin :show="loading">
      <div class="crm-wo-detail">
        <CrmWorkOrderProgress :work-order="workOrder" />

        <!-- 标题行 + 动作区 -->
        <div class="crm-wo-detail__head">
          <div class="crm-wo-detail__title">
            <span class="crm-wo-detail__name">{{ workOrder?.title ?? '工单标题' }}</span>
            <CrmStatusTag :code="workOrder?.status" :label="meta.statusLabel" />
          </div>
          <NSpace :size="8" align="center">
            <NButton
              v-if="allowed('finish') && hasAuth(WORK_ORDER_PERMS.edit.code)"
              size="small"
              type="primary"
              @click="openAction('finish')"
            >
              完结工单
            </NButton>
            <NButton
              v-if="allowed('work_order_return') && hasAuth(WORK_ORDER_PERMS.edit.code)"
              size="small"
              type="error"
              @click="openAction('return')"
            >
              退回工单
            </NButton>
            <NButton
              v-if="allowed('work_order_transfer') && hasAuth(WORK_ORDER_PERMS.edit.code)"
              size="small"
              @click="transferShow = true"
            >
              转他人处理
            </NButton>
            <NButton v-if="allowed('edit') && hasAuth(WORK_ORDER_PERMS.edit.code)" size="small" @click="goBack">
              编辑工单
            </NButton>
            <NButton v-if="isCreator && isPending" size="small" @click="handleRevoke">撤销工单</NButton>
            <NButton size="small" @click="openInNewWindow">打开工单</NButton>
            <NButton
              v-if="allowed('remove') && hasAuth(WORK_ORDER_PERMS.remove.code)"
              size="small"
              type="error"
              @click="handleRemove"
            >
              删除工单
            </NButton>
            <NButton size="small" @click="handlePrint">打印工单</NButton>
          </NSpace>
        </div>

        <!-- 基本信息 -->
        <section class="crm-wo-detail__section">
          <h3 class="crm-wo-detail__section-title">基本信息</h3>
          <NDescriptions :column="2" label-placement="left" bordered size="small">
            <NDescriptionsItem label="工单编号：">{{ formatCrmText(workOrder?.orderNo) }}</NDescriptionsItem>
            <NDescriptionsItem label="紧急程度：">
              {{ workOrderPriorityLabel(workOrder?.priority) }}
            </NDescriptionsItem>
            <NDescriptionsItem label="关联客户：">{{ formatCrmText(workOrder?.customerName) }}</NDescriptionsItem>
            <NDescriptionsItem label="联系人：">{{ formatCrmText(workOrder?.contactName) }}</NDescriptionsItem>
            <NDescriptionsItem label="发起人员：">{{ formatCrmText(workOrder?.creatorName) }}</NDescriptionsItem>
            <NDescriptionsItem label="发起部门：">{{ formatCrmText(workOrder?.deptId) }}</NDescriptionsItem>
            <!--
              20261030-chenweihua：原型的第四行两个格子都写「处理部门：」，
              左格放的是人名（赵小刚）、右格放的是部门（技术部门），属原型自己的复制笔误。
              这里左格按语义写成「处理人员：」，右格保留原文「处理部门：」。
            -->
            <NDescriptionsItem label="处理人员：">{{ formatCrmText(workOrder?.handlerName) }}</NDescriptionsItem>
            <NDescriptionsItem label="处理部门：">{{ handleDeptName }}</NDescriptionsItem>
            <NDescriptionsItem label="工单类型：">
              {{ crmLabel(CRM_WORK_ORDER_TYPE_LABEL, workOrder?.orderType) }}
            </NDescriptionsItem>
            <NDescriptionsItem label="当前状态：">{{ statusText }}</NDescriptionsItem>
            <NDescriptionsItem label="提交时间：">{{ formatCrmDateTime(workOrder?.createTime) }}</NDescriptionsItem>
          </NDescriptions>
          <NAlert type="info" :bordered="false" size="small" class="crm-wo-detail__tip">
            处理部门后端没有对应列（工单表只存 deptId 编码），没有可靠来源的字段显示「—」；
            联系人的原型示例值是「赵小红」，后端回填联系人后展示真实姓名。
          </NAlert>
        </section>

        <!-- 工单详情（内容） -->
        <section class="crm-wo-detail__section">
          <h3 class="crm-wo-detail__section-title">工单详情</h3>
          <div class="crm-wo-detail__content">{{ formatCrmText(workOrder?.content) }}</div>
        </section>

        <!-- 相关附件 -->
        <section class="crm-wo-detail__section">
          <h3 class="crm-wo-detail__section-title">相关附件</h3>
          <NAlert type="info" :bordered="false" title="附件暂未接入">
            后端暂未提供「按工单查询附件」的接口，附件随工单发起时上传（见新增工单弹窗），接入后在此展示附件表格。
          </NAlert>
        </section>

        <!-- 查看记录 -->
        <section class="crm-wo-detail__section">
          <h3 class="crm-wo-detail__section-title">查看记录</h3>
          <NAlert type="info" :bordered="false" title="查看记录暂未接入">
            后端暂未记录工单的查看流水，接入后这里展示看过这张工单的人（查看人员 / 查看时间 / 查看次数 / 所属部门）。
          </NAlert>
        </section>

        <!-- 评论记录 -->
        <section class="crm-wo-detail__section">
          <h3 class="crm-wo-detail__section-title">评论记录</h3>
          <NAlert type="info" :bordered="false" title="评论暂未接入">
            后端暂未提供工单评论接口，接入后这里展示评论列表与评论输入框。
          </NAlert>
          <NSpace :size="8" class="crm-wo-detail__comment">
            <NInput placeholder="请输入评论内容" disabled />
            <NButton type="primary" disabled>评论</NButton>
          </NSpace>
        </section>

        <!-- 工单动态 -->
        <section class="crm-wo-detail__section">
          <h3 class="crm-wo-detail__section-title">工单动态</h3>
          <CrmWorkOrderTimeline :work-order="workOrder" :flow="flow" />
        </section>
      </div>
    </NSpin>

    <WorkOrderActionModal
      :show="actionShow"
      :mode="actionMode"
      :submitting="submitting"
      :user-options="userOptions"
      :default-target-user-id="workOrder?.creatorId ?? ''"
      @update:show="v => (actionShow = v)"
      @submit="submitAction"
    />

    <WorkOrderTransferModal
      :show="transferShow"
      :user-options="userOptions"
      :submitting="submitting"
      @update:show="v => (transferShow = v)"
      @submit="submitTransfer"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-wo-detail__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 20px;
  flex-wrap: wrap;
}

.crm-wo-detail__title {
  display: flex;
  align-items: center;
  gap: 8px;
}

.crm-wo-detail__name {
  font-size: 15px;
  font-weight: 600;
}

.crm-wo-detail__section {
  padding: 0 20px 20px;
}

.crm-wo-detail__section-title {
  margin: 0 0 10px;
  font-size: 14px;
  font-weight: 600;
}

.crm-wo-detail__content {
  padding: 12px 14px;
  border: 1px solid rgb(var(--n-border-color));
  border-radius: 4px;
  font-size: 13px;
  white-space: pre-wrap;
}

.crm-wo-detail__tip {
  margin-top: 8px;
}

.crm-wo-detail__comment {
  margin-top: 10px;
}
</style>
