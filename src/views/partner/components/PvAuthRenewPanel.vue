<script setup lang="ts">
// 20261114-chenweihua：授权续期审批面板——续期台账 + 审批弹窗（意见必填，通过才回写有效期并升版本）。
// 依赖：demo/authorization（adb / authOf / partnerName / reviewRenewal / 字典）。被依赖：authorization.vue。
// 约束：审批动作只走数据层 reviewRenewal；本组件不直接改授权对象，驳回不回写；复核人固定渠道总监，不得自批自续。
import { type ComponentPublicInstance, computed, h, ref } from 'vue';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { type AuthRenewal, adb, authOf, partnerName, renewalStatusLabel, reviewRenewal } from '../demo/authorization';
// 20261226-chenweihua：口径说明收成问号悬停提示
import PvHelpTip from './PvHelpTip.vue';
import { useFitPageSize } from './useFitPageSize';

const statusTagType: Record<AuthRenewal['status'], 'warning' | 'success' | 'error'> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'error'
};

function authLine(authId: string): string {
  const a = authOf(authId);
  return a ? `${a.authNo} ${partnerName(a.partnerId)}` : authId;
}

function periodLine(r: AuthRenewal): string {
  return `${r.oldValidTo} → ${r.newValidTo}`;
}

const reviewShow = ref(false);
const reviewing = ref<AuthRenewal | null>(null);
const opinion = ref('');
const approveMode = ref(true);

function openReview(r: AuthRenewal, approved: boolean): void {
  reviewing.value = r;
  approveMode.value = approved;
  opinion.value = '';
  reviewShow.value = true;
}

async function submitReview(): Promise<void> {
  if (!reviewing.value) return;
  const ok = await reviewRenewal(reviewing.value.id, {
    approved: approveMode.value,
    reviewer: '渠道总监·何静',
    opinion: opinion.value
  });
  if (ok) reviewShow.value = false;
}

const columns: DataTableColumns<AuthRenewal> = [
  { title: '授权', key: 'authId', minWidth: 190, render: r => authLine(r.authId) },
  {
    title: '失效日 旧 → 新',
    key: 'period',
    width: 200,
    render: r => h('span', { class: 'num' }, periodLine(r))
  },
  { title: '续期原因', key: 'reason', minWidth: 200, ellipsis: { tooltip: true } },
  { title: '申请人 / 日期', key: 'applicant', width: 150, render: r => `${r.applicant} ${r.appliedAt}` },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: r =>
      h(NTag, { size: 'small', type: statusTagType[r.status], bordered: false }, () => renewalStatusLabel[r.status])
  },
  {
    title: '审批留痕',
    key: 'trail',
    minWidth: 180,
    ellipsis: { tooltip: true },
    render: r => (r.reviewer ? `${r.reviewer} ${r.reviewedAt}：${r.opinion}` : '—')
  },
  {
    title: '操作',
    key: 'op',
    width: 130,
    render: r =>
      r.status === 'pending'
        ? h('div', { class: 'ops' }, [
            h(
              NButton,
              { size: 'tiny', quaternary: true, type: 'success', onClick: () => openReview(r, true) },
              () => '通过'
            ),
            h(
              NButton,
              { size: 'tiny', quaternary: true, type: 'error', onClick: () => openReview(r, false) },
              () => '驳回'
            )
          ])
        : h('span', { class: 'muted' }, '已完结')
  }
];

const sorted = computed(() =>
  [...adb.renewals].sort((a, b) => {
    if (a.status === 'pending' && b.status !== 'pending') return -1;
    if (b.status === 'pending' && a.status !== 'pending') return 1;
    return b.appliedAt.localeCompare(a.appliedAt);
  })
);
const modalStyle = { width: '560px' };

// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 6 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 6, count: () => sorted.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};
</script>

<template>
  <section class="panel">
    <!-- 20261226-chenweihua：续期审批口径由标题下的说明文字收成问号悬停提示，不再占版面 -->
    <div class="p-head">
      <h3 class="p-title">授权续期审批（待审批 {{ sorted.filter(r => r.status === 'pending').length }} 单）</h3>
      <PvHelpTip>
        为什么续期必须审批：有效期是渠道下单资格的总开关，绕过审批延期等于让失效授权继续卖货；
        通过才回写有效期并升版本，驳回保持原状，复核人不得与申请人相同，每一步留人、留时间、留意见。
      </PvHelpTip>
    </div>
    <NDataTable
      :ref="setTable"
      size="small"
      :bordered="false"
      striped
      :columns="columns"
      :data="sorted"
      :row-key="(r: AuthRenewal) => r.id"
      :pagination="pagination"
      :scroll-x="1140"
    />

    <NModal
      :show="reviewShow"
      preset="card"
      :title="approveMode ? '通过续期申请' : '驳回续期申请'"
      :style="modalStyle"
      @update:show="(v: boolean) => (reviewShow = v)"
    >
      <template v-if="reviewing">
        <p class="review-line">{{ authLine(reviewing.authId) }} ｜ 失效日 {{ periodLine(reviewing) }}</p>
        <p class="review-line muted">申请原因：{{ reviewing.reason }}</p>
        <NInput
          :value="opinion"
          type="textarea"
          :rows="3"
          placeholder="审批意见（必填，留痕用）"
          @update:value="(v: string) => (opinion = v)"
        />
      </template>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="reviewShow = false">取消</NButton>
          <NButton :type="approveMode ? 'success' : 'error'" @click="submitReview">
            {{ approveMode ? '确认通过并回写' : '确认驳回' }}
          </NButton>
        </NSpace>
      </template>
    </NModal>
  </section>
</template>

<style scoped>
.panel {
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
/* 20261226-chenweihua：标题与问号提示同一行，替代原整块说明文字 */
.p-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.p-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.review-line {
  margin: 0 0 8px;
  font-size: 13px;
  color: var(--pv-text);
}
.muted {
  color: var(--pv-muted);
}
:deep(.num) {
  font-variant-numeric: tabular-nums;
}
:deep(.ops) {
  display: flex;
  gap: 2px;
}
</style>
