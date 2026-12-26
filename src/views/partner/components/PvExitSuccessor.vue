<script setup lang="ts">
// 20261115-chenweihua：退出承接方案面板（按案件查看/登记/确认/生效/移除）。
// 依赖：demo/exit（承接方须 qualified 且≠退出方、比例合计≤1，口径在数据层）；被依赖：exit.vue 承接页签。
import { type ComponentPublicInstance, computed, h, ref } from 'vue';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  SHARE_FULL,
  type SuccessorCategory,
  type SuccessorPlan,
  activateSuccessor,
  addSuccessor,
  compareSuccessors,
  confirmSuccessor,
  exitOf,
  exitStatusLabel,
  partnerName,
  removeSuccessor,
  successorCategoryLabel,
  successorShareOf,
  successorStatusLabel,
  successorStatusTagType,
  successorsOf,
  xdb
} from '../demo/exit';
import { db } from '../demo/store';
// 20261226-chenweihua：口径说明收成问号悬停提示
import PvHelpTip from './PvHelpTip.vue';
import { useFitPageSize } from './useFitPageSize';

defineOptions({ name: 'PvExitSuccessor' });

// 案件选择（默认首个执行中案件）
const caseOptions = computed(() =>
  xdb.cases.map(c => ({
    label: `${c.exitNo} · ${partnerName(c.partnerId)}（${exitStatusLabel[c.status]}）`,
    value: c.id
  }))
);
const defaultCase =
  xdb.cases.find(c => c.status === 'executing') ?? xdb.cases.find(c => c.status === 'approved') ?? xdb.cases[0];
const caseId = ref<string>(defaultCase?.id ?? '');
const currentCase = computed(() => exitOf(caseId.value));
const plans = computed(() => successorsOf(caseId.value).slice().sort(compareSuccessors));
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 10 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 10, count: () => plans.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};
const totalShare = computed(() => successorShareOf(caseId.value));
const effShare = computed(() => successorShareOf(caseId.value, true));
const covered = computed(() => plans.value.length > 0 && effShare.value >= SHARE_FULL);
const canEdit = computed(() =>
  Boolean(currentCase.value && ['approved', 'executing'].includes(currentCase.value.status))
);

// 表格
function renderActions(s: SuccessorPlan) {
  const btns = [];
  if (s.status === 'proposed') {
    btns.push(
      h(
        NButton,
        { size: 'tiny', quaternary: true, type: 'primary', onClick: () => confirmSuccessor(s.id) },
        { default: () => '确认' }
      )
    );
    btns.push(
      h(
        NButton,
        { size: 'tiny', quaternary: true, type: 'warning', onClick: () => removeSuccessor(s.id) },
        { default: () => '移除' }
      )
    );
  }
  if (s.status === 'confirmed' && currentCase.value?.status === 'executing') {
    btns.push(
      h(
        NButton,
        { size: 'tiny', quaternary: true, type: 'success', onClick: () => activateSuccessor(s.id) },
        { default: () => '生效' }
      )
    );
  }
  if (!btns.length) return h('span', { class: 'muted' }, '—');
  return h('div', { class: 'row-actions' }, btns);
}
const columns: DataTableColumns<SuccessorPlan> = [
  {
    title: '承接方',
    key: 'successorId',
    minWidth: 160,
    render: s => h('div', [h('div', partnerName(s.successorId)), h('div', { class: 't-sub' }, s.successorId)])
  },
  { title: '承接类别', key: 'category', width: 100, render: s => successorCategoryLabel[s.category] },
  {
    title: '比例',
    key: 'share',
    width: 80,
    render: s => h('span', { class: 'num' }, `${(s.share * 100).toFixed(0)}%`)
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: s =>
      h(
        NTag,
        { size: 'small', type: successorStatusTagType[s.status], bordered: false },
        () => successorStatusLabel[s.status]
      )
  },
  { title: '承接说明', key: 'note', minWidth: 180 },
  {
    title: '登记 / 确认',
    key: 'dates',
    width: 120,
    render: s =>
      h('div', [h('div', { class: 'num' }, s.createdAt), h('div', { class: 't-sub num' }, s.confirmedAt ?? '—')])
  },
  { title: '操作', key: 'actions', width: 110, fixed: 'right', render: renderActions }
];

// 新增弹窗
const addShow = ref(false);
const addForm = ref({
  successorId: null as string | null,
  category: 'region' as SuccessorCategory,
  sharePercent: 50 as number | null,
  note: ''
});
const successorOptions = computed(() => db.partners.map(p => ({ label: `${p.shortName}（${p.id}）`, value: p.id })));
const categoryOptions = Object.entries(successorCategoryLabel).map(([value, label]) => ({ label, value }));
const modalStyle = { width: '520px' };
function openAdd(): void {
  addForm.value = { successorId: null, category: 'region', sharePercent: 50, note: '' };
  addShow.value = true;
}
function submitAdd(): void {
  const f = addForm.value;
  const ok = addSuccessor({
    exitId: caseId.value,
    successorId: f.successorId ?? '',
    category: f.category,
    share: (f.sharePercent ?? 0) / 100,
    note: f.note
  });
  if (ok) addShow.value = false;
}
</script>

<template>
  <section class="panel">
    <!-- 20261226-chenweihua：承接口径由标题下的说明文字收成问号悬停提示，不再占版面 -->
    <div class="p-head">
      <div class="p-title-row">
        <h3 class="p-title">承接方案</h3>
        <PvHelpTip>
          承接方须为合格伙伴且非退出方自身；同案件承接比例合计不超过 100%，完成退出须有效比例全覆盖。
        </PvHelpTip>
      </div>
      <div class="p-tools">
        <NSelect
          :value="caseId"
          :options="caseOptions"
          class="case-select"
          @update:value="(v: string) => (caseId = v)"
        />
        <NButton type="primary" :disabled="!canEdit" @click="openAdd">＋ 新增承接</NButton>
      </div>
    </div>

    <div class="share-strip">
      <div class="share-text">
        登记合计
        <b class="num">{{ (totalShare * 100).toFixed(0) }}%</b>
        · 有效（已确认/生效）
        <b class="num">{{ (effShare * 100).toFixed(0) }}%</b>
        ·
        <span :class="covered ? 'ok' : 'warn'">
          {{ covered ? '已全覆盖' : plans.length ? '未全覆盖' : '暂无承接方案' }}
        </span>
      </div>
      <NProgress
        type="line"
        :percentage="Math.min(100, Math.round(effShare * 100))"
        :status="covered ? 'success' : 'warning'"
        :height="8"
        class="share-bar"
      />
    </div>

    <NDataTable
      :ref="setTable"
      :columns="columns"
      :data="plans"
      :row-key="(r: SuccessorPlan) => r.id"
      :pagination="pagination"
      :scroll-x="860"
      size="small"
    />

    <NModal
      :show="addShow"
      preset="card"
      title="新增承接方案"
      :style="modalStyle"
      @update:show="(v: boolean) => (addShow = v)"
    >
      <NForm label-placement="left" label-width="96">
        <NFormItem label="承接方">
          <NSelect
            :value="addForm.successorId"
            :options="successorOptions"
            placeholder="须为合格伙伴（非退出方自身）"
            filterable
            @update:value="(v: string | null) => (addForm.successorId = v)"
          />
        </NFormItem>
        <NFormItem label="承接类别">
          <NSelect
            :value="addForm.category"
            :options="categoryOptions"
            @update:value="(v: SuccessorCategory) => (addForm.category = v)"
          />
        </NFormItem>
        <NFormItem label="承接比例%">
          <NInputNumber
            :value="addForm.sharePercent"
            :min="1"
            :max="100"
            :precision="0"
            @update:value="(v: number | null) => (addForm.sharePercent = v)"
          />
        </NFormItem>
        <NFormItem label="承接说明">
          <NInput
            :value="addForm.note"
            type="textarea"
            :rows="2"
            placeholder="必填：承接范围 / 交接安排"
            @update:value="(v: string) => (addForm.note = v)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="addShow = false">取消</NButton>
          <NButton type="primary" @click="submitAdd">登记方案</NButton>
        </NSpace>
      </template>
    </NModal>
  </section>
</template>

<style scoped>
.panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-top: 12px;
}
.p-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}
.p-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--pv-text);
}
/* 20261226-chenweihua：标题与问号提示同一行，替代原整块说明文字 */
.p-title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.p-tools {
  display: flex;
  gap: 8px;
  align-items: center;
}
.case-select {
  width: 300px;
}
.share-strip {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-fill);
}
.share-text {
  font-size: 13px;
  color: var(--pv-text-2);
}
.share-bar {
  width: 320px;
}
.ok {
  color: var(--pv-success);
  font-weight: 600;
}
.warn {
  color: var(--pv-warning);
  font-weight: 600;
}
.row-actions {
  display: flex;
  gap: 2px;
}
.t-sub {
  font-size: 12px;
  color: var(--pv-faint);
}
.num {
  font-variant-numeric: tabular-nums;
}
.muted {
  color: var(--pv-faint);
}
</style>
