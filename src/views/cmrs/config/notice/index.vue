<script setup lang="ts">
/**
 * 系统公告
 *
 * 20261027-chenweihua：原型《系统公告》版面是「筛选行 → 发布公告 → 公告表 → 底栏」，
 * 列七项：公告标题 / 发布人员 / 发布时间 / 所属栏目 / 接收人员 / 已读状态 / 操作（详情 · 删除）。
 *
 * <p>数据复用平台既有的通知公告表（`/system/notice/list`），不新建 CRM 专表 ——
 * 公告是平台级能力，CRM 再建一张表只会让同一个公告在两处不一致。
 *
 * <p><b>已知差距（后端缺字段 / 缺入参）</b>：
 * - 「接收人员」「已读状态」两列：平台公告表没有这两列（公告是全员可见的，没有逐人已读状态），
 *   列位保留并显示「—」；
 * - 「已读状态」筛选：同上，后端没有对应入参，筛选位保留但禁用并写明；
 * - 「发布时间」筛选：后端公告查询没有时间区间入参，这一项当前只对已加载的这一页生效；
 * - 「所属栏目」对应后端的公告类型（通知 / 公告 / 公示）。
 */
import { computed, h, onMounted, ref } from 'vue';
import { NButton, NSpace, useDialog, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { fetchBatchDeleteNotice, fetchCreateNotice, fetchGetNoticeList } from '@/service/api/system/notice';
import { useAuth } from '@/hooks/business/auth';
import CrmPageShell from '@/views/cmrs/components/CrmPageShell.vue';
import CrmListFooter from '@/views/cmrs/components/CrmListFooter.vue';
import CrmDetailModal from '@/views/cmrs/components/CrmDetailModal.vue';
import type { CrmDetailField } from '@/views/cmrs/components/CrmDetailModal.vue';
import { formatCrmDateTime, formatCrmText } from '@/views/cmrs/utils/format';
import { CRM_NOTICE_PERMS } from '@/views/cmrs/config/perms';

/** 公告行（平台通知公告表的返回形状） */
interface NoticeRow {
  noticeId: string;
  noticeTitle: string;
  noticeType: string;
  noticeContent: string;
  status: string;
  createByName?: string | null;
  createTime?: string | null;
  remark?: string | null;
}

/** 公告类型选项（平台字典：1 通知 / 2 公告 / 3 公示） */
const NOTICE_TYPE_OPTIONS = [
  { label: '通知', value: '1' },
  { label: '公告', value: '2' },
  { label: '公示', value: '3' }
];

/** 公告类型 → 中文名 */
function noticeTypeLabel(value: string): string {
  return NOTICE_TYPE_OPTIONS.find(item => item.value === value)?.label ?? value;
}

defineOptions({ name: 'CrmConfigNotice' });

const message = useMessage();
const dialog = useDialog();
const { hasAuth } = useAuth();

/** 列表数据 */
const rows = ref<NoticeRow[]>([]);
/** 总条数 */
const total = ref(0);
/** 加载中 */
const loading = ref(false);
/** 当前页 */
const page = ref(1);
/** 每页条数 */
const pageSize = ref(10);
/** 勾选行 */
const checkedRowKeys = ref<string[]>([]);

/** 筛选态 */
const keyword = ref('');
const noticeType = ref<string | null>(null);
const publishRange = ref<[number, number] | null>(null);

/** 发布公告弹窗 */
const publishShow = ref(false);
const publishTitle = ref('');
const publishType = ref('1');
const publishContent = ref('');
const publishing = ref(false);

/** 详情弹窗 */
const detailShow = ref(false);
const detailRow = ref<NoticeRow | null>(null);

/** 有查看权限 */
const canView = computed(() => hasAuth(CRM_NOTICE_PERMS.list.code));

/** 发布时间区间（后端没有时间入参，只对当前页生效） */
function inPublishRange(row: NoticeRow): boolean {
  if (!publishRange.value || !row.createTime) return true;
  const at = new Date(row.createTime.replace(' ', 'T')).getTime();
  if (Number.isNaN(at)) return true;
  return at >= publishRange.value[0] && at <= publishRange.value[1];
}

/** 取数 */
async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const res = await fetchGetNoticeList({
      pageNum: page.value,
      pageSize: pageSize.value,
      noticeTitle: keyword.value.trim() || null,
      noticeType: noticeType.value
    } as Api.System.NoticeSearchParams);
    if (res.error) throw res.error;
    const list = (res.data?.rows ?? []) as NoticeRow[];
    rows.value = list.filter(inPublishRange);
    total.value = Number(res.data?.total ?? list.length);
  } catch {
    // 20261027-chenweihua：失败已由请求层冒泡；这里保留原数据不塞空数组。
  } finally {
    loading.value = false;
  }
}

/** 查询 */
function handleSearch(): void {
  page.value = 1;
  loadData().catch(() => undefined);
}

/** 重置 */
function handleReset(): void {
  keyword.value = '';
  noticeType.value = null;
  publishRange.value = null;
  page.value = 1;
  loadData().catch(() => undefined);
}

/** 发布公告 */
async function handlePublish(): Promise<void> {
  if (!publishTitle.value.trim()) {
    message.warning('请填写公告标题');
    return;
  }
  publishing.value = true;
  try {
    const res = await fetchCreateNotice({
      noticeTitle: publishTitle.value.trim(),
      noticeType: publishType.value,
      noticeContent: publishContent.value,
      status: '0'
    } as Api.System.NoticeOperateParams);
    if (res.error) throw res.error;
    message.success('公告已发布');
    publishShow.value = false;
    publishTitle.value = '';
    publishContent.value = '';
    loadData().catch(() => undefined);
  } catch {
    // 20261027-chenweihua：失败已由请求层冒泡。
  } finally {
    publishing.value = false;
  }
}

/** 打开详情 */
function openDetail(row: NoticeRow): void {
  detailRow.value = row;
  detailShow.value = true;
}

/** 详情字段 */
const detailFields = computed<CrmDetailField[]>(() => {
  const row = detailRow.value;
  if (!row) return [];
  return [
    { label: '公告标题', value: row.noticeTitle },
    { label: '公告类型', value: noticeTypeLabel(row.noticeType) },
    { label: '发布人员', value: formatCrmText(row.createByName) },
    { label: '发布时间', value: formatCrmDateTime(row.createTime) },
    { label: '公告内容', value: row.noticeContent }
  ];
});

/** 删除单条 */
function handleRemove(row: NoticeRow): void {
  dialog.warning({
    title: '删除公告',
    content: `确认删除公告「${row.noticeTitle}」？`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        const res = await fetchBatchDeleteNotice([row.noticeId]);
        if (res.error) throw res.error;
        message.success('公告已删除');
        checkedRowKeys.value = [];
        loadData().catch(() => undefined);
      } catch {
        // 20261027-chenweihua：失败已由请求层冒泡。
      }
    }
  });
}

/** 底栏「更多操作」：删除勾选行 */
const moreOptions = computed(() => {
  const options: { label: string; key: string }[] = [];
  if (hasAuth(CRM_NOTICE_PERMS.remove.code)) options.push({ label: '删除记录', key: 'remove' });
  return options;
});

function handleMoreSelect(key: string): void {
  if (key !== 'remove') return;
  const targets = rows.value.filter(row => checkedRowKeys.value.includes(row.noticeId));
  if (!targets.length) {
    message.warning('至少需选择1条数据');
    return;
  }
  dialog.warning({
    title: '删除公告',
    content: `确认删除勾选的 ${targets.length} 条公告？`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        const res = await fetchBatchDeleteNotice(targets.map(row => row.noticeId));
        if (res.error) throw res.error;
        message.success(`已删除 ${targets.length} 条公告`);
        checkedRowKeys.value = [];
        loadData().catch(() => undefined);
      } catch {
        // 20261027-chenweihua：失败已由请求层冒泡。
      }
    }
  });
}

/** 全选 / 反选 */
function handleSelectAll(): void {
  checkedRowKeys.value = rows.value.map(row => row.noticeId);
}

function handleInvert(): void {
  const selected = new Set(checkedRowKeys.value);
  checkedRowKeys.value = rows.value.filter(row => !selected.has(row.noticeId)).map(row => row.noticeId);
}

/** 表格列 */
const columns: DataTableColumns<NoticeRow> = [
  { title: '公告标题', key: 'noticeTitle', minWidth: 240, ellipsis: { tooltip: true } },
  { title: '发布人员', key: 'createByName', width: 120, render: row => formatCrmText(row.createByName) },
  { title: '发布时间', key: 'createTime', width: 170, render: row => formatCrmDateTime(row.createTime) },
  { title: '所属栏目', key: 'noticeType', width: 120, render: row => noticeTypeLabel(row.noticeType) },
  { title: '接收人员', key: 'receiver', width: 120, render: () => '—' },
  { title: '已读状态', key: 'readStatus', width: 110, render: () => '—' },
  {
    title: '操作',
    key: 'action',
    width: 140,
    fixed: 'right',
    render: row => {
      const buttons = [
        h(
          NButton,
          { size: 'small', text: true, type: 'primary', onClick: () => openDetail(row) },
          { default: () => '详情' }
        )
      ];
      if (hasAuth(CRM_NOTICE_PERMS.remove.code)) {
        buttons.push(
          h(
            NButton,
            { size: 'small', text: true, type: 'error', onClick: () => handleRemove(row) },
            { default: () => '删除' }
          )
        );
      }
      return h(NSpace, { size: 4, wrap: false }, { default: () => buttons });
    }
  }
];

const rowKey = (row: NoticeRow): string => row.noticeId;

function handlePageChange(next: number): void {
  page.value = next;
  loadData().catch(() => undefined);
}

function handlePageSizeChange(next: number): void {
  pageSize.value = next;
  page.value = 1;
  loadData().catch(() => undefined);
}

onMounted(() => {
  loadData().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell title="系统公告" description="发布面向全体员工的公告，并跟踪查看状态">
    <NAlert v-if="!canView" type="warning" :bordered="false">
      当前账号没有查看公告的权限（{{ CRM_NOTICE_PERMS.list.code }}）。
    </NAlert>

    <template v-else>
      <div class="crm-notice__filter">
        <NInput
          :value="keyword"
          clearable
          placeholder="搜索关键词"
          class="crm-notice__keyword"
          @update:value="(v: string) => (keyword = v)"
          @keyup.enter="handleSearch"
        />
        <NTooltip>
          <template #trigger>
            <NSelect :value="null" clearable disabled placeholder="已读状态" class="crm-notice__item" />
          </template>
          平台公告表没有逐人已读状态，后端没有对应入参
        </NTooltip>
        <NDatePicker
          type="daterange"
          clearable
          :value="publishRange"
          placeholder="发布时间"
          class="crm-notice__range"
          @update:value="(v: [number, number] | null) => (publishRange = v)"
        />
        <NSelect
          :value="noticeType"
          :options="NOTICE_TYPE_OPTIONS"
          clearable
          placeholder="选择栏目"
          class="crm-notice__item"
          @update:value="(v: string | null) => (noticeType = v)"
        />
        <NButton type="primary" :loading="loading" @click="handleSearch">查询</NButton>
        <NButton @click="handleReset">重置</NButton>
      </div>

      <NAlert type="warning" :bordered="false" size="small" class="crm-notice__tip">
        「发布时间」后端公告查询没有时间区间入参，这一项当前只对已加载的这一页生效；「接收人员 /
        已读状态」两列平台公告表没有对应字段，显示为「—」。
      </NAlert>

      <div class="crm-notice__toolbar">
        <NButton v-if="hasAuth(CRM_NOTICE_PERMS.add.code)" type="primary" @click="publishShow = true">发布公告</NButton>
      </div>

      <NDataTable
        size="small"
        :bordered="false"
        :checked-row-keys="checkedRowKeys"
        :columns="columns"
        :data="rows"
        :loading="loading"
        :row-key="rowKey"
        remote
        :pagination="false"
        @update:checked-row-keys="v => (checkedRowKeys = v as string[])"
      >
        <template #empty>
          <NEmpty description="暂无公告" size="small" />
        </template>
      </NDataTable>

      <CrmListFooter
        :page="page"
        :page-size="pageSize"
        :item-count="total"
        :selected-count="checkedRowKeys.length"
        @update:page="handlePageChange"
        @update:page-size="handlePageSizeChange"
        @select-all="handleSelectAll"
        @invert="handleInvert"
      >
        <template #actions>
          <NDropdown :options="moreOptions" trigger="click" @select="handleMoreSelect">
            <NButton size="small">
              更多操作
              <template #icon>
                <span>▾</span>
              </template>
            </NButton>
          </NDropdown>
        </template>
      </CrmListFooter>

      <NModal
        :show="publishShow"
        preset="card"
        title="发布公告"
        class="crm-notice__modal"
        :mask-closable="false"
        @update:show="v => (publishShow = v)"
      >
        <NSpace vertical :size="12">
          <NInput :value="publishTitle" placeholder="公告标题" @update:value="(v: string) => (publishTitle = v)" />
          <NSelect
            :value="publishType"
            :options="NOTICE_TYPE_OPTIONS"
            placeholder="公告类型"
            @update:value="(v: string) => (publishType = v)"
          />
          <NInput
            :value="publishContent"
            type="textarea"
            :rows="6"
            placeholder="公告内容"
            @update:value="(v: string) => (publishContent = v)"
          />
        </NSpace>
        <NSpace justify="end" class="crm-notice__modal-footer">
          <NButton @click="publishShow = false">取消</NButton>
          <NButton type="primary" :loading="publishing" @click="handlePublish">发布</NButton>
        </NSpace>
      </NModal>

      <CrmDetailModal :show="detailShow" title="公告详情" :fields="detailFields" @update:show="v => (detailShow = v)" />
    </template>
  </CrmPageShell>
</template>

<style scoped>
.crm-notice__filter {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.crm-notice__keyword {
  width: 200px;
}

.crm-notice__item {
  width: 170px;
}

.crm-notice__range {
  width: 240px;
}

.crm-notice__tip {
  margin-bottom: 8px;
}

.crm-notice__toolbar {
  margin-bottom: 12px;
}

.crm-notice__modal-footer {
  margin-top: 16px;
}
</style>
