<script setup lang="ts">
// 20261115-mavis：采购公告发布与管理作业台（列表 / 发布 / 详情查看）。
// 依赖：demo/procurement（数据与动作）、demo/identity（权限）。被依赖：/partner/procurement/notices。
// 约束：状态推进只走 publishNotice；状态必须映射中文；颜色只用 --pv-*；单文件 ≤ 500 行；
//       动作失败提示由数据层 fail() 统一推送，页面 catch 只兜异常不重复提示。
import { type ComponentPublicInstance, computed, h, reactive, ref, watch } from 'vue';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { noticeTypeLabel, pdb, projectOf, publishNotice } from '../../demo/procurement';
import type { TenderNotice } from '../../demo/procurement';
import { can, currentIdentity } from '../../demo/identity';
import PvPage from '../../components/PvPage.vue';
import PvSearchBar from '../../components/PvSearchBar.vue';
// 20261226-chenweihua：每页条数按表格可用高度自适应，行填满一屏再翻页
import { useFitPageSize } from '../../components/useFitPageSize';

defineOptions({ name: 'PqNotices' });

interface FilterOption {
  label: string;
  value: string;
}

interface FilterDef {
  key: string;
  label: string;
  options: FilterOption[];
}

/** 公告状态字典（数据层未提供公告状态字典，此处只做中文映射，不改状态） */
const NOTICE_STATUS_LABEL: Record<TenderNotice['status'], string> = {
  draft: '草稿',
  published: '已发布',
  archived: '已归档'
};

const keyword = ref('');
const filterValues = ref<Record<string, string | null>>({ type: null, status: null });

const filters: FilterDef[] = [
  {
    key: 'type',
    label: '公告类型',
    options: Object.entries(noticeTypeLabel).map(([value, label]) => ({ label, value }))
  },
  {
    key: 'status',
    label: '状态',
    options: Object.entries(NOTICE_STATUS_LABEL).map(([value, label]) => ({ label, value }))
  }
];

const canPublish = computed(() => can(currentIdentity.value, 'publish'));

/** 详情弹窗宽度（与伙伴模块弹窗一致走脚本常量，模板内不写静态 style） */
const detailModalStyle = { width: '660px' };

const rows = computed<TenderNotice[]>(() => {
  const kw = keyword.value.trim();
  const type = filterValues.value.type;
  const status = filterValues.value.status;
  return pdb.notices.filter(n => {
    if (type && n.type !== type) return false;
    if (status && n.status !== status) return false;
    if (!kw) return true;
    const project = projectOf(n.projectId);
    const haystack = `${n.title}${n.body}${n.id}${project ? project.name : ''}`;
    return haystack.includes(kw);
  });
});

/** 20261226-chenweihua：表格分页（每页 10 条）；筛选条件变化回到第 1 页，避免停在空页 */
const pagination = reactive({ page: 1, pageSize: 10 });
watch(
  [keyword, filterValues],
  () => {
    pagination.page = 1;
  },
  { deep: true }
);
// 20261226-chenweihua：每页条数按表格可用高度现算（兜底 10 条），写回 pagination.pageSize
const { setTable: setTableRaw } = useFitPageSize({ fallback: 10, count: () => rows.value.length, pagination });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

function fmtTime(value?: string): string {
  if (!value) return '—';
  return value.slice(0, 16).replace('T', ' ');
}

function fmtDate(value?: string): string {
  if (!value) return '—';
  return value.slice(0, 10);
}

function projectName(notice: TenderNotice): string {
  const project = projectOf(notice.projectId);
  return project ? project.name : notice.projectId;
}

function projectCode(notice: TenderNotice): string {
  const project = projectOf(notice.projectId);
  return project ? project.code : '';
}

function scopeLabel(notice: TenderNotice): string {
  return notice.scope === 'public' ? '公开' : '邀请';
}

function statusTagType(status: TenderNotice['status']): 'default' | 'success' | 'warning' {
  if (status === 'published') return 'success';
  if (status === 'archived') return 'default';
  return 'warning';
}

const detailOpen = ref(false);
const detailNotice = ref<TenderNotice | null>(null);

function openDetail(notice: TenderNotice): void {
  detailNotice.value = notice;
  detailOpen.value = true;
}

function onDetailShow(show: boolean): void {
  detailOpen.value = show;
}

const milestones = computed(() => {
  const notice = detailNotice.value;
  if (!notice) return [];
  const project = projectOf(notice.projectId);
  return project ? project.milestones : [];
});

function doPublish(notice: TenderNotice): void {
  try {
    publishNotice(notice.id, { actor: '采购员' });
  } catch {
    // 数据层已通过 pushToast 提示拦截原因并写入审计留痕，页面不再重复提示
  }
}

function rowKey(notice: TenderNotice): string {
  return notice.id;
}

function onFilter(key: string, value: string | null): void {
  filterValues.value[key] = value;
}

function onReset(): void {
  keyword.value = '';
  filterValues.value = { type: null, status: null };
}

const columns = computed<DataTableColumns<TenderNotice>>(() => [
  { title: '公告编号', key: 'id', minWidth: 132, ellipsis: { tooltip: true } },
  { title: '公告类型', key: 'type', minWidth: 132, render: row => noticeTypeLabel[row.type] },
  {
    title: '关联项目',
    key: 'project',
    minWidth: 132,
    ellipsis: { tooltip: true },
    render: row =>
      h('div', { class: 'pq-cell' }, [
        h('div', { class: 'pq-cell-main' }, projectName(row)),
        h('div', { class: 'pq-cell-sub' }, projectCode(row))
      ])
  },
  { title: '发布时间', key: 'publishAt', minWidth: 132, render: row => fmtTime(row.publishAt) },
  {
    title: '状态',
    key: 'status',
    minWidth: 132,
    render: row =>
      h(
        NTag,
        { size: 'small', type: statusTagType(row.status), bordered: false },
        () => NOTICE_STATUS_LABEL[row.status]
      )
  },
  { title: '公示截止', key: 'publicityUntil', minWidth: 132, render: row => fmtDate(row.publicityUntil) },
  {
    title: '操作',
    key: 'actions',
    minWidth: 132,
    fixed: 'right',
    render: row => {
      const buttons = [h(NButton, { size: 'small', tertiary: true, onClick: () => openDetail(row) }, () => '查看')];
      if (row.status === 'draft' && canPublish.value) {
        buttons.push(
          h(NButton, { size: 'small', type: 'primary', tertiary: true, onClick: () => doPublish(row) }, () => '发布')
        );
      }
      return h('div', { class: 'pq-row-actions' }, buttons);
    }
  }
]);
</script>

<template>
  <PvPage title="公告发布与管理" desc="招标公告、变更澄清与中标公示的发布、查阅与归档">
    <template #nav>
      <PvSearchBar
        :keyword="keyword"
        :filters="filters"
        :values="filterValues"
        placeholder="搜索公告标题 / 编号 / 项目"
        @update:keyword="keyword = $event"
        @filter="onFilter"
        @reset="onReset"
      />
    </template>

    <NDataTable
      :ref="setTable"
      :columns="columns"
      :data="rows"
      :row-key="rowKey"
      :bordered="false"
      size="small"
      :max-height="560"
      :pagination="pagination"
    >
      <template #empty>
        <NEmpty description="没有符合条件的公告" />
      </template>
    </NDataTable>

    <NModal :show="detailOpen" preset="card" title="公告详情" :style="detailModalStyle" @update:show="onDetailShow">
      <div v-if="detailNotice" class="pq-detail">
        <div class="pq-detail-title">{{ detailNotice.title }}</div>
        <NDescriptions :column="2" size="small" label-placement="left">
          <NDescriptionsItem label="公告编号">{{ detailNotice.id }}</NDescriptionsItem>
          <NDescriptionsItem label="公告类型">{{ noticeTypeLabel[detailNotice.type] }}</NDescriptionsItem>
          <NDescriptionsItem label="关联项目">{{ projectName(detailNotice) }}</NDescriptionsItem>
          <NDescriptionsItem label="项目编号">{{ projectCode(detailNotice) }}</NDescriptionsItem>
          <NDescriptionsItem label="发布时间">{{ fmtTime(detailNotice.publishAt) }}</NDescriptionsItem>
          <NDescriptionsItem label="公示截止">{{ fmtDate(detailNotice.publicityUntil) }}</NDescriptionsItem>
          <NDescriptionsItem label="发布范围">{{ scopeLabel(detailNotice) }}</NDescriptionsItem>
          <NDescriptionsItem label="附件数量">{{ detailNotice.attachments.length }} 个</NDescriptionsItem>
        </NDescriptions>

        <div class="pq-section-title">公告正文</div>
        <p class="pq-body-text">{{ detailNotice.body }}</p>

        <div class="pq-section-title">时间节点</div>
        <NTimeline>
          <NTimelineItem
            v-for="m in milestones"
            :key="m.key"
            :type="m.done ? 'success' : 'default'"
            :title="m.label"
            :content="fmtTime(m.at)"
          />
        </NTimeline>

        <div class="pq-section-title">附件</div>
        <div v-if="detailNotice.attachments.length" class="pq-att-list">
          <div v-for="a in detailNotice.attachments" :key="a.name" class="pq-att">
            <SvgIcon icon="mdi:paperclip" />
            <span class="pq-att-name">{{ a.name }}</span>
            <span class="pq-att-size">{{ a.size }}</span>
          </div>
        </div>
        <NEmpty v-else description="该公告暂无附件" size="small" />
      </div>
    </NModal>
  </PvPage>
</template>

<style scoped>
.pq-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  overflow: hidden;
}

.pq-cell-main,
.pq-cell-sub {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pq-cell-main {
  font-size: 13px;
  font-weight: 500;
  color: var(--pv-text);
}

.pq-cell-sub {
  font-size: 12px;
  color: var(--pv-faint);
}

.pq-row-actions {
  display: flex;
  gap: 8px;
  align-items: center;
}

.pq-detail {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.pq-detail-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}

.pq-section-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text-2);
}

.pq-body-text {
  margin: 0;
  font-size: 13px;
  line-height: 1.6;
  color: var(--pv-text-2);
}

.pq-att-list {
  display: flex;
  flex-direction: column;
}

.pq-att {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 10px 4px;
  font-size: 13px;
  color: var(--pv-text-2);
  border-bottom: 1px solid var(--pv-border-soft);
}

.pq-att-name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pq-att-size {
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--pv-faint);
}
</style>
