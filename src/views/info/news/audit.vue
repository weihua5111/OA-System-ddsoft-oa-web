<script setup lang="ts">
/**
 * 信息平台 - 信息审核页（管理员视角）
 * 设计：搜索（标题/发布人/栏目/类型）+ 表格（审核中/已通过）+ 操作（审核/驳回）+ 分页
 * 对接：GET /fe/info-c/article/page?queryType=manage&auditStatus=0/1
 *      POST /fe/info-c/manage/audit
 */
import { computed, h, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NAvatar,
  NButton,
  NDataTable,
  NIcon,
  NInput,
  NModal,
  NRadio,
  NRadioGroup,
  NSelect,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, SelectOption } from 'naive-ui';
import { fetchInfoArticlePage } from '@/service/api/info/article';
import { fetchInfoPendingCount, saveInfoAudit } from '@/service/api/info/manage';
import type { InfoArticle, InfoColumn } from '@/service/api/info/types';
import { flattenColumnClasses, loadPublishableColumns } from '@/service/api/info/publishColumns';
import { formatTime, requestErrorText, settleRequest } from '@/utils/info';

// 组件名与路由名保持一致：KeepAlive 的 include 按路由名收集，名字对不上就缓存不到
// eslint-disable-next-line vue/component-definition-name-casing -- 刻意用路由名（info_news_audit），不能用 PascalCase
defineOptions({ name: 'info_news_audit' });

const router = useRouter();
const message = useMessage();

/** 搜索条件（键名与后端 InfoArticleQueryDTO 一致，避免发送时再做一次映射） */
const query = ref({
  title: '',
  userName: '',
  columnId: null as string | null,
  classId: null as string | null
});

/** 栏目/类型下拉数据：口径同样是【新建文章栏目配置】，与发布页共用一棵树 */
const columnTree = ref<InfoColumn[]>([]);
const columnOptions = computed<SelectOption[]>(() =>
  columnTree.value.map(col => ({ label: col.name || String(col.id), value: String(col.id) }))
);
/** 类型随栏目联动：没选栏目时列出全部栏目下的类型，选了栏目只列它自己的 */
const classOptions = computed<SelectOption[]>(() =>
  flattenColumnClasses(columnTree.value)
    .filter(cls => !query.value.columnId || String(cls.columnId) === query.value.columnId)
    .map(cls => ({ label: cls.name || String(cls.id), value: String(cls.id) }))
);

/** 当前 tab */
const activeTab = ref('auditing');

/** 待审核总数（GET /fe/info-c/manage/pending-count），用于 tab 角标 */
const pendingCount = ref(0);

async function loadPendingCount() {
  const result = await settleRequest(() => fetchInfoPendingCount());
  if (!result.ok) return;
  // 后端全局 Jackson 以字符串下发数值，直接相加会变成字符串拼接
  pendingCount.value = Number(result.data?.pendingArticle ?? 0) || 0;
}

/** 审核状态：后端 audit_status 为 0待审 1通过 2拒绝，与门户口径一致 */
const AUDIT_STATUS_MAP: Record<string, { text: string; type: 'error' | 'success' | 'warning' }> = {
  '0': { text: '待审核', type: 'error' },
  '1': { text: '已通过', type: 'success' },
  '2': { text: '已拒绝', type: 'warning' }
};

/** 表格数据（后端返回） */
const tableData = ref<InfoArticle[]>([]);
const loading = ref(false);

/** 分页 */
const page = ref(1);
const pageSize = ref(20);
const total = ref(0);

/** 审核弹框 */
const showAuditModal = ref(false);
const auditRow = ref<InfoArticle | null>(null);
const auditResult = ref<'1' | '2'>('1');
const auditReason = ref('');

/**
 * 加载审核列表。
 * auditStatus 传后端的 0/1，传 'pending'/'approved' 会让 SQL 的 audit_status = ? 恒不成立，
 * 页面看着像「一条都没有」。
 */
async function loadTable() {
  loading.value = true;
  try {
    const { data, error } = await fetchInfoArticlePage({
      queryType: 'manage',
      keyword: query.value.title || undefined,
      userName: query.value.userName || undefined,
      columnId: query.value.columnId || undefined,
      classId: query.value.classId || undefined,
      auditStatus: activeTab.value === 'auditing' ? '0' : '1',
      pageNo: page.value,
      pageSize: pageSize.value
    });
    if (error) {
      message.error(error.message || '加载失败');
      return;
    }
    tableData.value = data?.list ?? [];
    total.value = Number(data?.total) || 0;
  } catch {
    message.error('加载失败');
  } finally {
    loading.value = false;
  }
}

onMounted(async () => {
  columnTree.value = await loadPublishableColumns();
  loadTable();
  loadPendingCount();
});

/** 表格列（字段与后端 InfoArticleVO 对齐） */
const columns: DataTableColumns<InfoArticle> = [
  { title: '新闻标题', key: 'articleTitle', minWidth: 280, ellipsis: { tooltip: true } },
  { title: '新闻类型', key: 'className', width: 120 },
  {
    title: '发布时间',
    key: 'createTime',
    width: 130,
    render: row => [
      h(NIcon, { key: 'icon', size: 14, style: 'margin-right:6px;vertical-align:middle' }, () =>
        h('i', { class: 'i-ant-design-calendar-outlined' })
      ),
      formatTime(row.createTime || row.updateTime)
    ]
  },
  {
    title: '状态',
    key: 'auditStatus',
    width: 90,
    render: row => {
      // 只认后端下发的 0/1/2；出现域外值时把原值显示出来，而不是用「未知」把异常吞掉
      const s = AUDIT_STATUS_MAP[row.auditStatus ?? ''];
      if (!s) return h(NTag, { size: 'small', bordered: false, type: 'default' }, () => String(row.auditStatus));
      return h(NTag, { size: 'small', bordered: false, type: s.type }, () => s.text);
    }
  },
  {
    title: '发布人',
    key: 'createByName',
    width: 120,
    render: row => {
      // createByName 是后端冗余的姓名列，缺省时退回 userName（同样是真实字段），两者都没有就留空
      const name = row.createByName || row.userName || '';
      if (!name) return '';
      return h('div', { style: 'display:flex;align-items:center;gap:8px' }, [
        h(NAvatar, { size: 24, round: true, style: 'background:#8a8f99' }, () => name.charAt(0)),
        h('span', { style: 'white-space:nowrap' }, name)
      ]);
    }
  },
  {
    title: '发布人部门',
    key: 'deptName',
    width: 140,
    // 部门取自后端 selectArticlePage 的 sys_user → sys_dept join（文章表本身不存部门），查不到就留空
    ellipsis: { tooltip: true },
    render: row => row.deptName || ''
  },
  {
    title: '操作',
    key: 'action',
    width: 130,
    render: row => {
      if (row.auditStatus === '0') {
        return h('div', { style: 'display:flex;gap:8px' }, [
          h('a', { style: 'color:#1890ff;cursor:pointer', onClick: () => openAudit(row, '1') }, '审核'),
          h('a', { style: 'color:#1890ff;cursor:pointer', onClick: () => openAudit(row, '2') }, '驳回')
        ]);
      }
      return h(
        'a',
        { style: 'color:#1890ff;cursor:pointer', onClick: () => router.push(`/info/news/detail/${row.id}`) },
        '查看'
      );
    }
  }
];

/** 打开审核弹框 */
function openAudit(row: InfoArticle, result: '1' | '2') {
  auditRow.value = row;
  auditResult.value = result;
  auditReason.value = '';
  showAuditModal.value = true;
}

/** 提交审核（审核通过后文章才会进入门户口径，首页/门户才能看到） */
async function submitAudit() {
  const row = auditRow.value;
  if (!row) return;
  if (!auditReason.value.trim()) {
    message.warning('请输入审核意见');
    return;
  }
  // 失败有两通道：业务失败（无权限/后端拒绝）从封装里 re-throw，传输失败才返回 error。
  // 只读一条的话，「后端答复了但答复是拒绝」会一路走到下面的 message.success，弹成「审核通过」。
  const result = await settleRequest(() =>
    saveInfoAudit({
      id: row.id,
      auditStatus: auditResult.value,
      auditRemark: auditReason.value.trim()
    })
  );
  if (!result.ok) {
    message.error(requestErrorText(result.error, '审核提交失败'));
    return;
  }
  message.success(auditResult.value === '1' ? '审核通过' : '已驳回');
  showAuditModal.value = false;
  await Promise.all([loadTable(), loadPendingCount()]);
}

/** 重置 */
function handleReset() {
  query.value = { title: '', userName: '', columnId: null, classId: null };
  page.value = 1;
  loadTable();
}

/** 换栏目时清掉不属于新栏目的类型，避免留下一条「栏目=A 类型=B」的空条件 */
function handleColumnChange(value: string | null) {
  query.value.columnId = value;
  if (value && query.value.classId) {
    const stillValid = flattenColumnClasses(columnTree.value).some(
      cls => String(cls.id) === query.value.classId && String(cls.columnId) === value
    );
    if (!stillValid) query.value.classId = null;
  }
}

/** 查询 */
function handleSearch() {
  page.value = 1;
  loadTable();
}

/** 翻页 */
function handlePageChange(p: number) {
  page.value = p;
  loadTable();
}

/** 切换每页条数 */
function handlePageSizeChange(size: number) {
  pageSize.value = size;
  page.value = 1;
  loadTable();
}

/** 切换 tab（待审核 / 已通过） */
function handleTabChange(value: string | number | null) {
  activeTab.value = String(value);
  page.value = 1;
  loadTable();
}
</script>

<template>
  <div class="info-news-audit">
    <!-- 顶部搜索栏 -->
    <div class="filter-bar">
      <NRadioGroup :value="activeTab" class="tab-group" @update:value="handleTabChange">
        <NRadio value="auditing">待审核（{{ pendingCount }}）</NRadio>
        <NRadio value="published">已通过</NRadio>
      </NRadioGroup>
      <div class="filter-item">
        <span class="filter-label">新闻标题</span>
        <NInput v-model:value="query.title" placeholder="请输入" class="filter-input" clearable />
      </div>
      <div class="filter-item">
        <span class="filter-label">发布人</span>
        <NInput v-model:value="query.userName" placeholder="请输入" class="filter-select" clearable />
      </div>
      <div class="filter-item">
        <span class="filter-label">栏目</span>
        <NSelect
          :value="query.columnId"
          :options="columnOptions"
          placeholder="全部栏目"
          clearable
          class="filter-select"
          @update:value="handleColumnChange"
        />
      </div>
      <div class="filter-item">
        <span class="filter-label">新闻类型</span>
        <NSelect
          :value="query.classId"
          :options="classOptions"
          placeholder="全部类型"
          clearable
          class="filter-select"
          @update:value="(v: string | null) => (query.classId = v)"
        />
      </div>
      <div class="filter-actions">
        <NButton @click="handleReset">重置</NButton>
        <NButton type="primary" @click="handleSearch">查询</NButton>
      </div>
    </div>

    <!-- 表格 -->
    <NDataTable
      :columns="columns"
      :data="tableData"
      :row-key="row => row.id"
      :loading="loading"
      :bordered="false"
      striped
      size="large"
      remote
      class="audit-table"
      :pagination="{
        page,
        pageSize,
        itemCount: total,
        showSizePicker: true,
        pageSizes: [10, 20, 50]
      }"
      @update:page="handlePageChange"
      @update:page-size="handlePageSizeChange"
    />

    <!-- 审核弹框 -->
    <NModal v-model:show="showAuditModal" title="审核文章" preset="card" style="width: 500px">
      <div style="margin-bottom: 16px">
        <strong>文章标题：</strong>
        {{ auditRow?.articleTitle }}
      </div>
      <div style="margin-bottom: 16px">
        <strong>审核结果：</strong>
        <span style="color: #ff4d4f">*</span>
        <span style="margin-left: 8px">{{ auditResult === '1' ? '通过' : '驳回' }}</span>
      </div>
      <div style="margin-bottom: 16px">
        <strong>
          审核意见：
          <span style="color: #ff4d4f">*</span>
        </strong>
        <NInput
          v-model:value="auditReason"
          type="textarea"
          placeholder="请输入审核意见（必填）"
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
  </div>
</template>

<style scoped>
.info-news-audit {
  padding: 0;
  background: var(--surface-bg-color);
  min-height: 100%;
}

.filter-bar {
  display: flex;
  align-items: center;
  padding: 16px 20px;
  border-bottom: 1px solid var(--line-color);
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
  color: var(--text-1);
  white-space: nowrap;
}

.filter-actions {
  margin-left: auto;
  display: flex;
  gap: 8px;
}

.filter-input {
  width: 200px;
}

.filter-select {
  width: 160px;
}

.tab-group {
  display: flex;
  gap: 16px;
  padding-right: 12px;
  border-right: 1px solid var(--line-color);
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
