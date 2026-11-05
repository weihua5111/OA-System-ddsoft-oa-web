<script setup lang="ts">
/**
 * 信息平台 - 信息审核页（管理员视角）
 * 设计：搜索（新闻标题/发布人/新闻类型）+ 表格（审核中/已发布状态）+ 操作（审核/驳回/撤回）+ 分页
 * 对接：GET /fe/info-c/article/page?auditStatus=pending/approved
 */
import { h, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NAvatar, NButton, NIcon, NInput, NPagination, NSelect, NTable, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { fetchInfoArticlePage } from '@/service/api/info/article';
import type { InfoArticle } from '@/service/api/info/types';

defineOptions({ name: 'InfoNewsAudit' });

const router = useRouter();
const message = useMessage();

/** 搜索条件 */
const query = ref({
  title: '',
  publisher: '',
  newsType: null as string | null
});

/** 当前 tab */
const activeTab = ref('auditing');

/** 新闻类型选项 */
const typeOptions = [
  { label: '营销新闻', value: 'marketing' },
  { label: '战略新闻', value: 'strategy' },
  { label: '研发新闻', value: 'rd' },
  { label: '人事新闻', value: 'hr' }
];

/** 表格数据（后端返回） */
const tableData = ref<InfoArticle[]>([]);

/** 分页 */
const page = ref(1);
const pageSize = ref(20);
const total = ref(0);

/** 加载审核列表 */
async function loadTable() {
  try {
    const auditStatus = activeTab.value === 'auditing' ? 'pending' : 'approved';
    const res = await fetchInfoArticlePage({
      keyword: query.value.title || undefined,
      auditStatus,
      pageNo: page.value,
      pageSize: pageSize.value
    });
    if (res) {
      tableData.value = res.list || [];
      total.value = res.total || 0;
    }
  } catch {
    message.error('加载失败');
  }
}

onMounted(() => {
  loadTable();
});

/** 表格列 */
const columns: DataTableColumns<AuditRow> = [
  { type: 'selection', width: 40 },
  { title: '新闻标题', key: 'title', minWidth: 280, ellipsis: { tooltip: true } },
  { title: '新闻类型', key: 'type', width: 120 },
  {
    title: '发布时间',
    key: 'publishTime',
    width: 130,
    render: row => [
      h(NIcon, { key: 'icon', size: 14, style: 'margin-right:6px;vertical-align:middle' }, () =>
        h('i', { class: 'i-ant-design-calendar-outlined' })
      ),
      row.publishTime
    ]
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: row =>
      h(
        NTag,
        {
          size: 'small',
          bordered: false,
          type: row.status === 'auditing' ? 'info' : 'success'
        },
        () => (row.status === 'auditing' ? '审核中' : '已发布')
      )
  },
  {
    title: '发布人',
    key: 'publisher',
    width: 120,
    render: row =>
      h('div', { style: 'display:flex;align-items:center;gap:8px' }, [
        h(NAvatar, { size: 24, round: true, style: 'background:#8a8f99' }, () => row.publisherAvatar),
        row.publisher
      ])
  },
  { title: '所属组织', key: 'org', width: 120 },
  {
    title: '操作',
    key: 'action',
    width: 130,
    render: row => {
      if (row.status === 'auditing') {
        return h('div', { style: 'display:flex;gap:8px' }, [
          h('a', { style: 'color:#1890ff;cursor:pointer', onClick: () => handleAudit(row.id) }, '审核'),
          h('a', { style: 'color:#1890ff;cursor:pointer', onClick: () => handleReject(row.id) }, '驳回')
        ]);
      }
      return h('a', { style: 'color:#1890ff;cursor:pointer', onClick: () => handleRevoke(row.id) }, '撤回');
    }
  }
];

/** 审核通过 */
function handleAudit(id: number) {
  console.log('审核通过', id);
}

/** 驳回 */
function handleReject(id: number) {
  console.log('驳回', id);
}

/** 撤回 */
function handleRevoke(id: number) {
  console.log('撤回', id);
}

/** 重置 */
function handleReset() {
  query.value = { title: '', publisher: '', newsType: null };
}

/** 查询 */
function handleSearch() {
  console.log('查询', query.value);
}
</script>

<template>
  <div class="info-news-audit">
    <!-- 顶部搜索栏 -->
    <div class="filter-bar">
      <div class="filter-item">
        <span class="filter-label">新闻标题</span>
        <NInput v-model:value="query.title" placeholder="请输入" style="width: 200px" clearable />
      </div>
      <div class="filter-item">
        <span class="filter-label">发布人</span>
        <NInput v-model:value="query.publisher" placeholder="请输入" style="width: 200px" clearable />
      </div>
      <div class="filter-item">
        <span class="filter-label">新闻类型</span>
        <NSelect
          v-model:value="query.newsType"
          :options="typeOptions"
          placeholder="请选择"
          style="width: 180px"
          clearable
        />
      </div>
      <div class="filter-actions">
        <NButton quaternary>展开</NButton>
        <NButton @click="handleReset">重置</NButton>
        <NButton type="primary" @click="handleSearch">查询</NButton>
      </div>
    </div>

    <!-- 表格 -->
    <NTable :columns="columns" :data="tableData" :bordered="false" striped size="large" class="audit-table" />

    <!-- 分页 -->
    <div class="pagination-wrap">
      <NPagination
        v-model:page="page"
        v-model:page-size="pageSize"
        :item-count="total"
        show-size-picker
        show-quick-jumper
      />
    </div>
  </div>
</template>

<style scoped>
.info-news-audit {
  padding: 0;
  background: #fff;
  min-height: 100%;
}

.filter-bar {
  display: flex;
  align-items: center;
  padding: 16px 20px;
  border-bottom: 1px solid #f0f0f0;
  flex-wrap: wrap;
  gap: 16px;
}

.filter-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.filter-label {
  font-size: 14px;
  color: #333;
  white-space: nowrap;
}

.filter-actions {
  margin-left: auto;
  display: flex;
  gap: 8px;
}

.audit-table {
  padding: 0 12px;
}

.pagination-wrap {
  display: flex;
  justify-content: flex-end;
  padding: 16px 20px;
}
</style>
