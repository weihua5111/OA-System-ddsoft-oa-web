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
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useDialog, useMessage } from 'naive-ui';
import { crmWorkOrderApi, finishCrmWorkOrder, returnCrmWorkOrder, transferCrmWorkOrder } from '@/service/api/cmrs';
import { useAuthStore } from '@/store/modules/auth';
import { useAuth } from '@/hooks/business/auth';
import CrmPageShell from '@/views/cmrs/components/CrmPageShell.vue';
import CrmStatusTag from '@/views/cmrs/components/CrmStatusTag.vue';
import { CRM_WORK_ORDER_STATUS_LABEL, CRM_WORK_ORDER_TYPE_LABEL } from '@/types/api/cmrs';
import { crmLabel } from '@/views/cmrs/utils/dict';
import { formatCrmDateTime, formatCrmText } from '@/views/cmrs/utils/format';
import { fetchCrmUserOptions } from '@/views/cmrs/utils/crm-picker';
import type { CrmPickerOption } from '@/views/cmrs/utils/crm-picker';
import type { CrmWorkOrder } from '@/types/api/cmrs';
import { WORK_ORDER_PERMS } from '@/views/cmrs/work-order/perms';
import { workOrderPriorityLabel } from '@/views/cmrs/work-order/components/workOrderDict';
import WorkOrderActionModal from '@/views/cmrs/work-order/components/WorkOrderActionModal.vue';
import WorkOrderTransferModal from '@/views/cmrs/work-order/components/WorkOrderTransferModal.vue';
import CrmWorkOrderProgress from '@/views/cmrs/work-order/detail/components/CrmWorkOrderProgress.vue';
import CrmWorkOrderTimeline from '@/views/cmrs/work-order/detail/components/CrmWorkOrderTimeline.vue';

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
const isReturned = computed(() => workOrder.value?.status === 'returned');
const isFinished = computed(() => workOrder.value?.status === 'finished');

async function loadDetail(): Promise<void> {
  if (!id.value) return;
  loading.value = true;
  try {
    workOrder.value = await crmWorkOrderApi.detail(id.value);
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示；这里保留上一次的数据不置空。
  } finally {
    loading.value = false;
  }
}

function goBack(): void {
  router.push({ path: '/cmrs/work-order/list' });
}

/** 打开工单：在新标签页打开当前详情（原型右上角「打开工单」） */
function openInNewWindow(): void {
  const target = router.resolve({ path: '/cmrs/work-order/detail', query: { id: id.value } });
  window.open(target.href, '_blank', 'noopener,noreferrer');
}

/* ---------------- 完结 / 退回 ---------------- */

const actionShow = ref(false);
const actionMode = ref<'finish' | 'return'>('finish');

function openAction(mode: 'finish' | 'return'): void {
  actionMode.value = mode;
  actionShow.value = true;
}

async function submitAction(content: string): Promise<void> {
  if (!id.value) return;
  submitting.value = true;
  try {
    if (actionMode.value === 'finish') {
      await finishCrmWorkOrder(id.value, content);
      message.success('工单已完结');
    } else {
      await returnCrmWorkOrder(id.value, content);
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
  <CrmPageShell :title="workOrder?.title ?? '工单详情'" :description="workOrder ? `工单编号 ${workOrder.orderNo}` : ''">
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
            <CrmStatusTag :code="workOrder?.status" :label="crmLabel(CRM_WORK_ORDER_STATUS_LABEL, workOrder?.status)" />
          </div>
          <NSpace :size="8" align="center">
            <NButton
              v-if="isPending && hasAuth(WORK_ORDER_PERMS.edit.code)"
              size="small"
              type="primary"
              @click="openAction('finish')"
            >
              完结工单
            </NButton>
            <NButton
              v-if="isPending && hasAuth(WORK_ORDER_PERMS.edit.code)"
              size="small"
              type="error"
              @click="openAction('return')"
            >
              退回工单
            </NButton>
            <NButton v-if="isPending && hasAuth(WORK_ORDER_PERMS.edit.code)" size="small" @click="transferShow = true">
              转他人处理
            </NButton>
            <NButton v-if="!isFinished && hasAuth(WORK_ORDER_PERMS.edit.code)" size="small" @click="goBack">
              编辑工单
            </NButton>
            <NButton v-if="isCreator && isPending" size="small" @click="handleRevoke">撤销工单</NButton>
            <NButton size="small" @click="openInNewWindow">打开工单</NButton>
            <NButton
              v-if="isFinished && hasAuth(WORK_ORDER_PERMS.remove.code)"
              size="small"
              type="error"
              @click="handleRemove"
            >
              删除工单
            </NButton>
          </NSpace>
        </div>

        <!-- 基本信息 -->
        <section class="crm-wo-detail__section">
          <h3 class="crm-wo-detail__section-title">基本信息</h3>
          <NDescriptions :column="2" label-placement="left" bordered size="small">
            <NDescriptionsItem label="工单编号">{{ formatCrmText(workOrder?.orderNo) }}</NDescriptionsItem>
            <NDescriptionsItem label="紧急程度">
              {{ workOrderPriorityLabel(workOrder?.priority) }}
            </NDescriptionsItem>
            <NDescriptionsItem label="关联客户">{{ formatCrmText(workOrder?.customerName) }}</NDescriptionsItem>
            <NDescriptionsItem label="联系人">{{ formatCrmText(workOrder?.contactName) }}</NDescriptionsItem>
            <NDescriptionsItem label="发起人员">{{ formatCrmText(workOrder?.creatorName) }}</NDescriptionsItem>
            <NDescriptionsItem label="发起部门">{{ formatCrmText(workOrder?.deptId) }}</NDescriptionsItem>
            <NDescriptionsItem label="处理人员">{{ formatCrmText(workOrder?.handlerName) }}</NDescriptionsItem>
            <NDescriptionsItem label="工单类型">
              {{ crmLabel(CRM_WORK_ORDER_TYPE_LABEL, workOrder?.orderType) }}
            </NDescriptionsItem>
            <NDescriptionsItem label="当前状态">
              {{ isReturned ? '待处理' : crmLabel(CRM_WORK_ORDER_STATUS_LABEL, workOrder?.status) }}
            </NDescriptionsItem>
            <NDescriptionsItem label="提交时间">{{ formatCrmDateTime(workOrder?.createTime) }}</NDescriptionsItem>
          </NDescriptions>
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
          <CrmWorkOrderTimeline :work-order="workOrder" />
        </section>
      </div>
    </NSpin>

    <WorkOrderActionModal
      :show="actionShow"
      :mode="actionMode"
      :submitting="submitting"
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

.crm-wo-detail__comment {
  margin-top: 10px;
}
</style>
