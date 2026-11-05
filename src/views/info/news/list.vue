<script setup lang="ts">
/**
 * 信息平台 - 信息列表页（用户视角）
 * 设计：顶部状态 tab（全部/未阅/已阅/收藏/过期）+ 搜索 + 新闻表格
 */
import { h, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NAvatar, NButton, NDataTable, NIcon, NInput, NModal, NRadio, NRadioGroup, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { fetchInfoArticlePage } from '@/service/api/info/article';
import type { InfoArticle } from '@/service/api/info/types';
import InfoNewsPublish from './publish.vue';
</script>

<script lang="ts">
defineOptions({ name: 'InfoNewsList' });

const router = useRouter();
const message = useMessage();

/** 新建信息模态窗口 */
const showPublish = ref(false);
/** 编辑的文章 ID（null 表示新建） */
const editArticleId = ref<string | number | null>(null);

/** 审核弹框 */
const showAuditModal = ref(false);
const auditRow = ref<InfoArticle | null>(null);
const auditResult = ref<'approved' | 'rejected'>('approved');
const auditReason = ref('');

/** 删除确认弹框 */
const showDeleteModal = ref(false);
const deleteRow = ref<InfoArticle | null>(null);

/** 日志弹框 */
const showLogModal = ref(false);
const logRow = ref<InfoArticle | null>(null);

/** 状态 tab */
const activeTab = ref('all');
const tabOptions = [
  { label: '全部', value: 'all' },
  { label: '未阅', value: 'unread' },
  { label: '已阅', value: 'read' },
  { label: '收藏', value: 'favorite' },
  { label: '过期', value: 'expired' }
];

/** 搜索关键字 */
const keyword = ref('');

/** 列表数据（20261104-chenweihua 接入真实分页接口 /fe/info-c/article/page） */
const loading = ref(false);
const tableData = ref<InfoArticle[]>([]);
const total = ref(0);
const pageNo = ref(1);
const pageSize = ref(10);

/** 后端 audit_status 存储值 → 标签展示（manage 视角可见全部状态） */
const AUDIT_STATUS_MAP: Record<string, { text: string; type: 'error' | 'success' | 'warning' }> = {
  '0': { text: '待审核', type: 'error' },
  '1': { text: '已通过', type: 'success' },
  '2': { text: '已拒绝', type: 'warning' }
};

/** 拉取当前页数据；后端 Long 统一序列化为字符串（防精度丢失），total 需显式转数值 */
async function loadList() {
  loading.value = true;
  try {
    const res = await fetchInfoArticlePage({
      queryType: 'manage',
      keyword: keyword.value || undefined,
      pageNo: pageNo.value,
      pageSize: pageSize.value
    });
    tableData.value = res?.data?.list ?? [];
    total.value = Number(res?.data?.total) || 0;
  } catch {
    tableData.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

onMounted(loadList);

/** 表格列（字段与后端 InfoArticleVO 对齐；栏目/类型名由后端 lookupColumnName/lookupClassName 回填） */
const columns: DataTableColumns<InfoArticle> = [
  { type: 'selection', width: 40 },
  {
    title: '新闻标题',
    key: 'articleTitle',
    minWidth: 260,
    ellipsis: { tooltip: true },
    render: row => [
      row.topFlag === '1'
        ? h(
            NTag,
            {
              key: 'top',
              size: 'tiny',
              type: 'error',
              bordered: false,
              style: 'margin-right:6px;vertical-align:middle'
            },
            () => '置顶'
          )
        : null,
      row.articleTitle ?? ''
    ]
  },
  { title: '栏目', key: 'columnName', width: 110, render: row => row.columnName ?? '-' },
  { title: '新闻类型', key: 'className', width: 110, render: row => row.className ?? '-' },
  {
    title: '发布时间',
    key: 'createTime',
    width: 150,
    render: row => [
      h(NIcon, { key: 'icon', size: 14, style: 'margin-right:6px;vertical-align:middle' }, () =>
        h('i', { class: 'i-ant-design-calendar-outlined' })
      ),
      row.createTime || row.publishTime || row.updateTime || '-'
    ]
  },
  {
    title: '状态',
    key: 'auditStatus',
    width: 90,
    render: row => {
      const s = AUDIT_STATUS_MAP[row.auditStatus ?? ''] ?? { text: '未知', type: 'warning' as const };
      return h(NTag, { size: 'small', bordered: false, type: s.type }, () => s.text);
    }
  },
  {
    title: '发布人',
    key: 'createByName',
    width: 160,
    render: row => {
      const name = row.createByName || row.userName || '-';
      return h('div', { style: 'display:flex;align-items:center;gap:8px;white-space:nowrap' }, [
        h(NAvatar, { size: 24, round: true, style: 'background:#007AFF;flex-shrink:0' }, () => name.charAt(0)),
        h('span', { style: 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100px' }, name)
      ]);
    }
  },
  { title: '阅读', key: 'readCount', width: 70, render: row => String(row.readCount ?? 0) },
  {
    title: '操作',
    key: 'action',
    width: 260,
    fixed: 'right',
    render: row => {
      const links = [];
      // 查看
      links.push(
        h('a', { style: 'color:#1890ff;cursor:pointer;margin-right:8px', onClick: () => goDetail(row.id) }, '查看')
      );
      // 编辑
      links.push(
        h('a', { style: 'color:#1890ff;cursor:pointer;margin-right:8px', onClick: () => handleEdit(row) }, '编辑')
      );
      // 审核（待审核状态才显示）
      if (row.auditStatus === 'pending' || row.auditStatus === '0') {
        links.push(
          h('a', { style: 'color:#faad14;cursor:pointer;margin-right:8px', onClick: () => handleAudit(row) }, '审核')
        );
      }
      // 删除
      links.push(
        h('a', { style: 'color:#ff4d4f;cursor:pointer;margin-right:8px', onClick: () => handleDelete(row) }, '删除')
      );
      // 日志
      links.push(h('a', { style: 'color:#1890ff;cursor:pointer', onClick: () => handleLog(row) }, '日志'));
      return h('span', { style: 'white-space:nowrap' }, links);
    }
  }
];

/** 跳转详情 */
function goDetail(id: string) {
  router.push(`/info/news/detail/${id}`);
}

/** 编辑（打开全屏模态窗口） */
function handleEdit(row: InfoArticle) {
  editArticleId.value = row.id;
  showPublish.value = true;
}

/** 审核（弹出 NModal 弹框） */
function handleAudit(row: InfoArticle) {
  auditRow.value = row;
  auditResult.value = 'approved';
  auditReason.value = '';
  showAuditModal.value = true;
}

/** 提交审核 */
function submitAudit() {
  if (!auditResult.value) {
    message.warning('请选择审核结果');
    return;
  }
  if (!auditReason.value.trim()) {
    message.warning('请输入审核理由');
    return;
  }
  // TODO: 调用后端审核接口
  console.log('提交审核：', auditRow.value?.id, auditResult.value, auditReason.value);
  showAuditModal.value = false;
  message.success('审核提交成功');
}

/** 删除（弹出确认框） */
function handleDelete(row: InfoArticle) {
  deleteRow.value = row;
  showDeleteModal.value = true;
}

/** 确认删除 */
function confirmDelete() {
  // TODO: 调用后端删除接口
  console.log('删除文章：', deleteRow.value?.id);
  showDeleteModal.value = false;
  window.alert('删除成功（待实现）');
}

/** 日志（弹出对话框） */
function handleLog(row: InfoArticle) {
  logRow.value = row;
  showLogModal.value = true;
}

/** 新建信息（打开全屏模态窗口） */
function goPublish() {
  editArticleId.value = null;
  showPublish.value = true;
}

/** 重置筛选并重新查询 */
function handleReset() {
  keyword.value = '';
  activeTab.value = 'all';
  handleSearch();
}

/** 查询：回到第一页调分页接口（新建成功回调同样走这里，保证新文章立即可见） */
function handleSearch() {
  pageNo.value = 1;
  loadList();
}

/** 翻页 */
function handlePageChange(page: number) {
  pageNo.value = page;
  loadList();
}

/** 切换每页条数 */
function handlePageSizeChange(size: number) {
  pageSize.value = size;
  pageNo.value = 1;
  loadList();
}
</script>

<template>
  <div class="info-news-list">
    <!-- 顶部筛选栏 -->
    <div class="filter-bar">
      <NRadioGroup v-model:value="activeTab" class="tab-group">
        <NRadio v-for="opt in tabOptions" :key="opt.value" :value="opt.value">
          {{ opt.label }}
        </NRadio>
      </NRadioGroup>

      <div class="search-area">
        <span class="search-label">新闻标题</span>
        <NInput v-model:value="keyword" placeholder="请输入" style="width: 220px" clearable />
        <NButton quaternary>展开</NButton>
        <NButton @click="handleReset">重置</NButton>
        <NButton type="primary" @click="handleSearch">查询</NButton>
        <NButton type="primary" @click="goPublish">
          <template #icon>
            <NIcon aria-hidden="true"><i class="i-ant-design-plus-outlined" /></NIcon>
          </template>
          新建信息
        </NButton>
      </div>
    </div>

    <!-- 新闻表格（remote：翻页由后端分页接口驱动，避免前端全量排序分页） -->
    <NDataTable
      :columns="columns"
      :data="tableData"
      :row-key="row => row.id"
      :loading="loading"
      :bordered="false"
      :single-line="false"
      striped
      size="large"
      remote
      class="news-table"
      :pagination="{
        page: pageNo,
        pageSize,
        itemCount: total,
        showSizePicker: true,
        pageSizes: [10, 20, 50]
      }"
      @update:page="handlePageChange"
      @update:page-size="handlePageSizeChange"
    />

    <!-- 新建/编辑信息全屏模态窗口 -->
    <InfoNewsPublish v-model:visible="showPublish" :article-id="editArticleId" @success="handleSearch" />

    <!-- 审核弹框 -->
    <NModal v-model:show="showAuditModal" title="审核文章" preset="card" style="width: 500px">
      <div style="margin-bottom: 16px">
        <strong>文章标题：</strong>
        {{ auditRow?.articleTitle }}
      </div>
      <div style="margin-bottom: 16px">
        <strong>
          审核结果：
          <span style="color: #ff4d4f">*</span>
        </strong>
        <NRadioGroup v-model:value="auditResult" style="margin-left: 8px">
          <NRadio value="approved">通过</NRadio>
          <NRadio value="rejected" style="margin-left: 16px">不通过</NRadio>
        </NRadioGroup>
      </div>
      <div style="margin-bottom: 16px">
        <strong>
          审核理由：
          <span style="color: #ff4d4f">*</span>
        </strong>
        <NInput
          v-model:value="auditReason"
          type="textarea"
          placeholder="请输入审核理由（必填）"
          :rows="3"
          style="margin-top: 8px"
        />
      </div>
      <template #footer>
        <div style="text-align: right">
          <NButton style="margin-right: 8px" @click="showAuditModal = false">取消</NButton>
          <NButton type="primary" @click="submitAudit">提交</NButton>
        </div>
      </template>
    </NModal>

    <!-- 删除确认弹框 -->
    <NModal v-model:show="showDeleteModal" title="确认删除" preset="dialog" style="width: 400px">
      <div>确定要删除文章「{{ deleteRow?.articleTitle }}」吗？</div>
      <template #action>
        <NButton style="margin-right: 8px" @click="showDeleteModal = false">取消</NButton>
        <NButton type="error" @click="confirmDelete">确认删除</NButton>
      </template>
    </NModal>

    <!-- 日志弹框 -->
    <NModal v-model:show="showLogModal" title="操作日志" preset="card" style="width: 600px">
      <div style="margin-bottom: 16px">
        <strong>文章：</strong>
        {{ logRow?.articleTitle }}
      </div>
      <div style="color: #999; text-align: center; padding: 40px">
        暂无日志数据（待实现：新建/编辑/查看/审计/删除记录）
      </div>
    </NModal>
  </div>
</template>

<style scoped>
.info-news-list {
  padding: 0;
  background: #fff;
  min-height: 100%;
}

.filter-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  border-bottom: 1px solid #f0f0f0;
  flex-wrap: wrap;
  gap: 12px;
}

.tab-group {
  display: flex;
  gap: 24px;
}

.search-area {
  display: flex;
  align-items: center;
  gap: 8px;
}

.search-label {
  font-size: 14px;
  color: #333;
  white-space: nowrap;
}

.news-table {
  padding: 0 12px;
}
</style>
