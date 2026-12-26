<script setup lang="ts">
// 20261114-chenweihua：QBR 季度业务评审（评审列表 → 详情抽屉 → 改进项闭环，发布同步伙伴门户）。
// 依赖：demo/governance(gdb/addQbr/publishQbr/unclosedQbrItems)、demo/store(db)、components/Pv*。被依赖：路由 /partner/qbr。
// 约束：QBR 必须产改进项，改进项未闭环可被筛出、逾期未闭环标红；发布动作不可逆，需二次确认。
import { type ComponentPublicInstance, computed, h, reactive, ref } from 'vue';
import { type DataTableColumns, NButton, NPopconfirm, NSpace } from 'naive-ui';
import { addQbr, gdb, publishQbr, unclosedQbrItems } from './demo/governance';
import type { QbrReview } from './demo/governance';
import { db, pushToast } from './demo/store';
import PvPage from './components/PvPage.vue';
import PvStatCard from './components/PvStatCard.vue';
import PvSearchBar from './components/PvSearchBar.vue';
import PvQbrItems from './components/PvQbrItems.vue';
import { useFitPageSize } from './components/useFitPageSize';

defineOptions({ name: 'PvQbrReview' });

type QbrStatusFilter = 'all' | 'draft' | 'published' | 'archived';

const statusLabel: Record<QbrReview['status'], string> = {
  draft: '草稿',
  published: '已发布',
  archived: '已归档'
};

const keyword = ref('');
const statusFilter = ref<QbrStatusFilter>('all');
const filters = reactive<Record<string, string | null>>({ partner: null, period: null });
const onlyUnclosed = ref(false);

const drawerShow = ref(false);
const currentId = ref<string>('');
const modalShow = ref(false);
const form = reactive({
  partnerId: '',
  period: '2026-Q3',
  reviewDate: new Date().toISOString().slice(0, 10),
  attendees: '',
  score: 80,
  summary: ''
});

const partnerOptions = computed(() => db.partners.map(p => ({ label: p.name, value: p.id })));
const periodOptions = computed(() => [...new Set(gdb.qbrs.map(q => q.period))].map(v => ({ label: v, value: v })));
const searchFilters = computed(() => [
  { key: 'partner', label: '伙伴', options: partnerOptions.value },
  { key: 'period', label: '周期', options: periodOptions.value }
]);

function partnerName(id: string): string {
  return db.partners.find(p => p.id === id)?.name ?? id;
}
function today(): string {
  return new Date().toISOString().slice(0, 10);
}
/** 未闭环口径统一取数据层：open + doing 都算未闭环，页面与徽标、退出清单同一套定义 */
const unclosedIds = computed(() => new Set(unclosedQbrItems().map(i => i.id)));
/** 逾期 = 未闭环且到期日已过，同样只在数据层的未闭环集合上判定，避免两处各判一套 */
const overdueIds = computed(
  () =>
    new Set(
      unclosedQbrItems()
        .filter(i => i.due < today())
        .map(i => i.id)
    )
);
function unclosedOf(q: QbrReview): number {
  return q.items.filter(i => unclosedIds.value.has(i.id)).length;
}
function overdueOf(q: QbrReview): number {
  return q.items.filter(i => overdueIds.value.has(i.id)).length;
}

const rows = computed(() =>
  gdb.qbrs.filter(q => {
    if (statusFilter.value !== 'all' && q.status !== statusFilter.value) return false;
    if (filters.partner && q.partnerId !== filters.partner) return false;
    if (filters.period && q.period !== filters.period) return false;
    if (onlyUnclosed.value && !unclosedOf(q)) return false;
    if (keyword.value) {
      const hay = `${partnerName(q.partnerId)} ${q.attendees} ${q.summary}`.toLowerCase();
      if (!hay.includes(keyword.value.toLowerCase())) return false;
    }
    return true;
  })
);
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 10 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 10, count: () => rows.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

const totalItems = computed(() => gdb.qbrs.reduce((s, q) => s + q.items.length, 0));
const totalUnclosed = computed(() => unclosedQbrItems().length);
const totalOverdue = computed(() => overdueIds.value.size);

const statCards = computed(() => [
  {
    key: 'all',
    label: '评审总数',
    value: gdb.qbrs.length,
    icon: 'mdi:calendar-check-outline',
    tone: 'primary' as const,
    active: statusFilter.value === 'all'
  },
  {
    key: 'draft',
    label: '草稿',
    value: gdb.qbrs.filter(q => q.status === 'draft').length,
    icon: 'mdi:file-edit-outline',
    tone: 'warning' as const,
    active: statusFilter.value === 'draft'
  },
  {
    key: 'published',
    label: '已发布',
    value: gdb.qbrs.filter(q => q.status === 'published').length,
    icon: 'mdi:cloud-check-outline',
    tone: 'success' as const,
    active: statusFilter.value === 'published'
  },
  {
    key: 'items',
    label: '改进项总数',
    value: totalItems.value,
    icon: 'mdi:format-list-checks',
    tone: 'default' as const,
    active: false
  },
  {
    key: 'unclosed',
    label: '未闭环改进项',
    value: totalUnclosed.value,
    icon: 'mdi:alert-circle-outline',
    tone: totalOverdue.value ? ('danger' as const) : ('warning' as const),
    active: onlyUnclosed.value
  }
]);

function pickCard(key: string): void {
  if (key === 'unclosed') {
    onlyUnclosed.value = !onlyUnclosed.value;
    statusFilter.value = 'all';
    return;
  }
  if (key === 'items') return;
  onlyUnclosed.value = false;
  statusFilter.value = key as QbrStatusFilter;
}

function resetAll(): void {
  keyword.value = '';
  filters.partner = null;
  filters.period = null;
  statusFilter.value = 'all';
  onlyUnclosed.value = false;
}

const current = computed(() => gdb.qbrs.find(q => q.id === currentId.value) ?? null);

function openDetail(q: QbrReview): void {
  currentId.value = q.id;
  drawerShow.value = true;
}

function openAdd(): void {
  Object.assign(form, {
    partnerId: db.partners[0]?.id ?? '',
    period: '2026-Q3',
    reviewDate: new Date().toISOString().slice(0, 10),
    attendees: '',
    score: 80,
    summary: ''
  });
  modalShow.value = true;
}

async function submit(): Promise<void> {
  const missing: string[] = [];
  if (!form.partnerId) missing.push('伙伴');
  if (!form.attendees.trim()) missing.push('参会人');
  if (!form.summary.trim()) missing.push('评审摘要');
  if (missing.length) {
    pushToast('warning', `请先填写：${missing.join('、')}`);
    return;
  }
  await addQbr({
    partnerId: form.partnerId,
    period: form.period.trim(),
    reviewDate: form.reviewDate.trim(),
    attendees: form.attendees.trim(),
    score: form.score,
    summary: form.summary.trim()
  });
  modalShow.value = false;
}

function setText(field: 'period' | 'reviewDate' | 'attendees' | 'summary', v: string | null): void {
  form[field] = v ?? '';
}

const columns: DataTableColumns<QbrReview> = [
  {
    title: '伙伴',
    key: 'partnerId',
    width: 170,
    render: q => h('span', { class: 'q-partner' }, partnerName(q.partnerId))
  },
  { title: '周期', key: 'period', width: 90 },
  { title: '评审日期', key: 'reviewDate', width: 110 },
  {
    title: '参会人',
    key: 'attendees',
    minWidth: 200,
    render: q => h('span', { class: 'q-attendees' }, q.attendees)
  },
  {
    title: '综合得分',
    key: 'score',
    width: 100,
    render: q => h('span', { class: 'q-score' }, String(q.score))
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: q => h('span', { class: `q-status st-${q.status}` }, statusLabel[q.status])
  },
  {
    title: '改进项',
    key: 'items',
    width: 140,
    render: q => {
      const unclosed = unclosedOf(q);
      const overdue = overdueOf(q);
      return h('div', { class: 'q-items' }, [
        h('span', `共 ${q.items.length} 项`),
        h('em', { class: unclosed ? 'warn' : 'ok' }, `未闭环 ${unclosed}`),
        overdue ? h('em', { class: 'over' }, `逾期 ${overdue}`) : null
      ]);
    }
  },
  {
    title: '操作',
    key: 'act',
    width: 150,
    fixed: 'right',
    render: q =>
      h(NSpace, { size: 4 }, () => {
        const acts = [
          h(NButton, { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openDetail(q) }, () => '详情')
        ];
        if (q.status !== 'published') {
          acts.push(
            h(
              NPopconfirm,
              { onPositiveClick: () => publishQbr(q.id) },
              {
                trigger: () => h(NButton, { size: 'tiny', quaternary: true, type: 'success' }, () => '发布'),
                default: () => '发布后同步伙伴门户，伙伴可见评审结论与改进项，确认发布？'
              }
            )
          );
        }
        return acts;
      })
  }
];
</script>

<template>
  <!-- 20261226-chenweihua：口径说明由整块 NAlert 收进页头疑问号（PvPage desc），不再占用首屏版面 -->
  <PvPage
    title="QBR 季度业务评审"
    desc='季度业务评审必须产改进项：标题/类别/责任人/到期日/状态/结论齐备，未闭环可筛出、逾期标红，发布同步伙伴门户。 只复盘不产改进项的 QBR 是状态会：QBR 的产出物是改进项，不是纪要。每条改进项都要有责任人、到期日与闭环结论；未闭环项在列表里突出显示、逾期项标红，并可一键筛出，避免"开完会就散"。'
  >
    <template #nav>
      <PvSearchBar
        :keyword="keyword"
        placeholder="搜索伙伴 / 参会人 / 评审摘要"
        :filters="searchFilters"
        :values="filters"
        @update:keyword="(v: string) => (keyword = v)"
        @filter="(k: string, v: string | null) => (filters[k] = v)"
        @reset="resetAll"
      >
        <template #actions>
          <NButton
            quaternary
            size="small"
            :type="onlyUnclosed ? 'primary' : 'default'"
            @click="onlyUnclosed = !onlyUnclosed"
          >
            只看有未闭环改进项
          </NButton>
        </template>
      </PvSearchBar>
    </template>
    <template #actions>
      <NButton type="primary" @click="openAdd">＋ 新建评审</NButton>
    </template>

    <NGrid cols="1 s:2 m:3 l:5" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi v-for="c in statCards" :key="c.key">
        <PvStatCard
          :label="c.label"
          :value="c.value"
          :icon="c.icon"
          :tone="c.tone"
          clickable
          :active="c.active"
          @click="pickCard(c.key)"
        />
      </NGi>
    </NGrid>

    <NDataTable
      :ref="setTable"
      size="small"
      :bordered="false"
      :columns="columns"
      :data="rows"
      :row-key="(r: QbrReview) => r.id"
      :pagination="pagination"
      :max-height="480"
    />

    <NDrawer :show="drawerShow" :width="880" placement="right" @update:show="(v: boolean) => (drawerShow = v)">
      <NDrawerContent v-if="current" :title="`QBR 详情 · ${partnerName(current.partnerId)} · ${current.period}`">
        <NDescriptions :column="3" label-placement="left" size="small" bordered>
          <NDescriptionsItem label="评审日期">{{ current.reviewDate }}</NDescriptionsItem>
          <NDescriptionsItem label="综合得分">{{ current.score }}</NDescriptionsItem>
          <NDescriptionsItem label="状态">{{ statusLabel[current.status] }}</NDescriptionsItem>
          <NDescriptionsItem label="参会人" :span="3">{{ current.attendees }}</NDescriptionsItem>
          <NDescriptionsItem label="评审摘要" :span="3">{{ current.summary }}</NDescriptionsItem>
        </NDescriptions>
        <h4 class="d-title">改进项（{{ current.items.length }} 项 / 未闭环 {{ unclosedOf(current) }} 项）</h4>
        <PvQbrItems :qbr-id="current.id" :items="current.items" />
      </NDrawerContent>
    </NDrawer>

    <NModal
      :show="modalShow"
      preset="card"
      class="pv-modal-mid"
      title="新建 QBR 评审"
      @update:show="(v: boolean) => (modalShow = v)"
    >
      <NForm label-placement="left" label-width="88" size="small">
        <NGrid :cols="2" :x-gap="12">
          <NGi>
            <NFormItem label="伙伴">
              <NSelect
                :value="form.partnerId"
                :options="partnerOptions"
                filterable
                @update:value="(v: string | number | null) => (form.partnerId = String(v))"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="周期">
              <NInput
                :value="form.period"
                placeholder="2026-Q3"
                @update:value="(v: string | null) => setText('period', v)"
              />
            </NFormItem>
          </NGi>
        </NGrid>
        <NGrid :cols="2" :x-gap="12">
          <NGi>
            <NFormItem label="评审日期">
              <NInput
                :value="form.reviewDate"
                placeholder="YYYY-MM-DD"
                @update:value="(v: string | null) => setText('reviewDate', v)"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="综合得分">
              <NInputNumber
                :value="form.score"
                :min="0"
                :max="100"
                @update:value="(v: number | null) => (form.score = v ?? 0)"
              />
            </NFormItem>
          </NGi>
        </NGrid>
        <NFormItem label="参会人">
          <NInput
            :value="form.attendees"
            placeholder="渠道经理·郑伟、总监·何静、对方负责人"
            @update:value="(v: string | null) => setText('attendees', v)"
          />
        </NFormItem>
        <NFormItem label="评审摘要">
          <NInput
            :value="form.summary"
            type="textarea"
            :rows="3"
            placeholder="本期表现、差距与共识；评审后需落改进项"
            @update:value="(v: string | null) => setText('summary', v)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="modalShow = false">取消</NButton>
          <NButton type="primary" @click="submit">创建</NButton>
        </NSpace>
      </template>
    </NModal>
  </PvPage>
</template>

<style scoped>
.d-title {
  margin: 16px 0 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
/* 弹窗宽度走类而不是内联 style：本域禁静态内联样式 */
.pv-modal-mid {
  width: 620px;
}
:deep(.q-partner) {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
:deep(.q-attendees) {
  font-size: 12px;
  color: var(--pv-text-2);
}
:deep(.q-score) {
  font-size: 14px;
  font-weight: 700;
  color: var(--pv-primary);
}
:deep(.q-status) {
  font-size: 12px;
  color: var(--pv-muted);
}
:deep(.q-status.st-published) {
  color: var(--pv-success);
}
:deep(.q-status.st-draft) {
  color: var(--pv-warning);
}
:deep(.q-items) {
  display: flex;
  flex-direction: column;
}
:deep(.q-items span) {
  font-size: 12px;
  color: var(--pv-text-2);
}
:deep(.q-items em) {
  font-size: 12px;
  font-style: normal;
  color: var(--pv-muted);
}
:deep(.q-items em.warn) {
  font-weight: 700;
  color: var(--pv-warning);
}
:deep(.q-items em.over) {
  font-weight: 700;
  color: var(--pv-error);
}
</style>
