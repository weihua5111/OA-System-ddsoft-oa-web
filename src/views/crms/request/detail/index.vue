<script setup lang="ts">
/**
 * 申请单详情独立页
 *
 * 20261103-chenweihua（BP-03）：
 * 原型里五类申请单各有两张详情页（待审批 / 已通过），**十张都是整页版式** ——
 * 标题 + 状态 + 基本信息 + 申请动态 + 审批信息 + 审批操作，一屏铺开。
 * 之前 CRM 把它做成弹窗，从「申请单列表」点进去得在弹窗里看 —— 版式对不上原型。
 * 这里补一张独立页：列表点「详情」直接跳过来，弹窗版式继续保留（列表页就地看一眼更快）。
 *
 * <p><b>十张原型页 → 五条路由</b>：详情页的状态是**单据自己的属性**（待审批 / 已通过），
 * 不是路由属性 —— 同一类申请单的两张原型页差别只在标题里的状态后缀。
 * 所以每类申请单只要一条路由（`meta.applyKind` 定类型），标题与操作区按数据里的状态走。
 *
 * <p><b>操作区随状态变</b>：待审批给「审批否决 / 审批通过 / 编辑申请 / 转他人审批」，
 * 已通过给「驳回审批」，其余状态只读 —— 原型就是这么分的。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NResult, NSpace, NSpin, NTag, useMessage } from 'naive-ui';
import { approveCrmApproval, crmApprovalApi } from '@/service/api/crms';
import { useCrmStore } from '@/store/modules/crms';
import { useAuth } from '@/hooks/business/auth';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmApprovalActionDialog from '@/views/crms/components/CrmApprovalActionDialog.vue';
import RequestDetailContent from '@/views/crms/request/components/RequestDetailContent.vue';
import { getApplyDetailTitle } from '@/views/crms/request/components/apply-detail-titles';
import { CRM_APPLY_STATUS_LABEL, CRM_APPROVAL_STATUS_TAG_TYPE } from '@/views/crms/components/approval-labels';
import { CRM_APPLY_KIND_META } from '@/views/crms/components/approval-fields';
import { useCrmUserOptions } from '@/views/crms/customer/components/useCrmUserOptions';
import { APPROVAL_PERMS } from '@/views/crms/approval/perms';
import type { CrmApproval, CrmApprovalAction } from '@/types/api/crms';
import type { CrmApplyKind } from '@/views/crms/components/approval-fields';

defineOptions({ name: 'CrmRequestDetail' });

const route = useRoute();
const router = useRouter();
const message = useMessage();
const store = useCrmStore();
const { hasAuth } = useAuth();
const userOptions = useCrmUserOptions();

const approval = ref<CrmApproval | null>(null);
const loading = ref(false);
const submitting = ref(false);
const actionShow = ref(false);
const actionKind = ref<CrmApprovalAction | 'transfer'>('approved');

/** 申请类型：路由上的 meta.applyKind 定死这一页是哪种申请单 */
const kind = computed<CrmApplyKind>(() => resolveKind(route.meta.applyKind));

/** 单据 id：列表页点「详情」时用 query.id 带过来 */
const approvalId = computed(() => {
  const raw = route.query.id;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' ? value : '';
});

function resolveKind(raw: unknown): CrmApplyKind {
  const value = typeof raw === 'string' ? raw : '';
  const found = CRM_APPLY_KIND_META.find(item => item.kind === value);
  // 20261103-chenweihua：meta 缺失时兜底成请假 —— 页面要能继续渲染，不能白屏。
  return found ? found.kind : 'leave';
}

/** 标题随审批状态变（原型每种状态一张详情页，标题各不相同） */
const detailTitle = computed(() => getApplyDetailTitle(kind.value, approval.value?.status));

/** 申请类型的中文名（页面副标题用） */
const kindMetaLabel = computed(() => CRM_APPLY_KIND_META.find(item => item.kind === kind.value)?.label ?? '办工申请');

const statusLabel = computed(() => (approval.value ? CRM_APPLY_STATUS_LABEL[approval.value.status] : '—'));

const statusTagType = computed(() =>
  approval.value ? CRM_APPROVAL_STATUS_TAG_TYPE[approval.value.status] : 'default'
);

const canApprove = computed(() => approval.value?.status === 'approving');
const canReject = computed(() => approval.value?.status === 'approved');

const personOptions = computed(() => userOptions.options.value.map(item => ({ label: item.label, value: item.value })));

async function loadData(): Promise<void> {
  if (!approvalId.value) return;
  // 20261103-chenweihua：详情也是受权限控制的，权限点与审批列表页同一批。
  if (!hasAuth(APPROVAL_PERMS.query.code)) {
    message.warning('没有查看审批单的权限');
    return;
  }
  loading.value = true;
  try {
    approval.value = await crmApprovalApi.detail(approvalId.value);
  } catch {
    // 20261103-chenweihua：请求层已把失败冒到全局提示；这里保留空态，
    // 免得把「查询失败」显示成「这张单不存在」。
    approval.value = null;
  } finally {
    loading.value = false;
  }
}

function handleBack(): void {
  router.back().catch(() => undefined);
}

function openAction(action: CrmApprovalAction | 'transfer'): void {
  actionKind.value = action;
  actionShow.value = true;
}

/**
 * 编辑申请 / 转他人审批。
 *
 * 20261103-chenweihua：这两个动作后端还没有端点 —— 如实告知，
 * 不能伪造一次审批，那会让审批流里留下错误的审批人。
 */
function handleUnsupported(): void {
  message.warning('后端尚未提供该操作的接口，该动作暂不可提交');
}

/** 审批动作提交 */
async function submitAction(payload: { remark: string; notifyUsers: string[]; approverId: string }): Promise<void> {
  const target = approval.value;
  if (!target) return;
  if (actionKind.value === 'transfer') {
    message.warning('后端尚未提供「转他人审批」接口，该动作暂不可提交');
    actionShow.value = false;
    return;
  }
  submitting.value = true;
  try {
    await approveCrmApproval(target.id, {
      result: actionKind.value,
      remark: payload.remark || null
    });
    message.success('审批已提交');
    actionShow.value = false;
    store.bump();
    await loadData();
  } catch {
    // 20261103-chenweihua：请求层已冒泡，不重复弹一次。
  } finally {
    submitting.value = false;
  }
}

watch(approvalId, () => loadData().catch(() => undefined));

onMounted(() => {
  userOptions.load().catch(() => undefined);
  loadData().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell :title="detailTitle" :description="`${approval?.serialNo ?? ''} · ${kindMetaLabel}`">
    <template #extra>
      <NSpace align="center" :size="8">
        <NTag v-if="approval" :type="statusTagType" size="small" round>{{ statusLabel }}</NTag>
        <NButton @click="handleBack">返回</NButton>
      </NSpace>
    </template>

    <NSpin :show="loading">
      <RequestDetailContent v-if="approval" :approval="approval" :kind="kind" />
      <NResult
        v-else-if="!loading"
        status="404"
        title="未找到申请单"
        description="链接里没有带申请单 id，或者这张申请单已被删除。"
      />
    </NSpin>

    <template v-if="approval">
      <NSpace justify="end" class="crm-request-detail__actions">
        <NButton v-if="canApprove" @click="openAction('rejected')">审批否决</NButton>
        <NButton v-if="canApprove" type="primary" @click="openAction('approved')">审批通过</NButton>
        <NButton v-if="canApprove" @click="handleUnsupported">编辑申请</NButton>
        <NButton v-if="canApprove" @click="openAction('transfer')">转他人审批</NButton>
        <NButton v-if="canReject" @click="openAction('returned')">驳回审批</NButton>
      </NSpace>
    </template>

    <CrmApprovalActionDialog
      :show="actionShow"
      :action="actionKind"
      :submitting="submitting"
      :person-options="personOptions"
      @update:show="v => (actionShow = v)"
      @submit="payload => submitAction(payload)"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-request-detail__actions {
  margin-top: 16px;
}
</style>
