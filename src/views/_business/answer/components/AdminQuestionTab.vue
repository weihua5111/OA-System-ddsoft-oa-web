<script setup lang="ts">
// 20261126-chenweihua：问题管理页签——服务端分页（keyword）+ 置顶切换/关闭/删除（级联软删）。
// 🔴 后端 /answer/admin/question/page 复用广场管线，无 status 入参（QuestionQuery 仅 tab/categoryId/tagId/keyword），
// 状态筛选只能对当前页做本地过滤，筛选时在工具栏明示口径；全量状态过滤需后端补参（已列入任务报告疑虑）。
import { computed, h, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NPopconfirm, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  fetchAdminQuestionClose,
  fetchAdminQuestionDelete,
  fetchAdminQuestionPage,
  fetchAdminQuestionTop
} from '@/service/api/answer';
import { useAuth } from '@/hooks/business/auth';
import type { QuestionStatus, QuestionVO } from '@/types/api/answer';
import { ANSWER_ADMIN_PERMS } from '../perms';

defineOptions({ name: 'AdminQuestionTab' });

const router = useRouter();
const { hasAuth } = useAuth();
const canEdit = computed(() => hasAuth(ANSWER_ADMIN_PERMS.edit.code));

/* ==================== 筛选与分页 ==================== */

const keyword = ref('');
// NSelect 回写是宽 string 口径，这里不窄化成联合类型（'' 表示不过滤）
const statusFilter = ref('');
const loading = ref(false);
const rows = ref<QuestionVO[]>([]);

const statusOptions = [
  { label: '全部状态', value: '' },
  { label: '待解决', value: 'open' },
  { label: '已解决', value: 'resolved' },
  { label: '已关闭', value: 'closed' }
];

const pagination = reactive({
  page: 1,
  pageSize: 10,
  itemCount: 0,
  showSizePicker: true,
  pageSizes: [10, 20, 50]
});

/** 状态筛选为当前页本地过滤（后端无 status 参数），分页条数仍按服务端口径 */
const displayRows = computed(() =>
  statusFilter.value ? rows.value.filter(row => row.status === statusFilter.value) : rows.value
);

/** 竞态守卫：快速翻页/搜索时只认最后一次请求的结果 */
let loadSeq = 0;

async function load() {
  loadSeq += 1;
  const seq = loadSeq;
  loading.value = true;
  const { data, error } = await fetchAdminQuestionPage({
    keyword: keyword.value.trim(),
    pageNum: pagination.page,
    pageSize: pagination.pageSize
  });
  if (seq !== loadSeq) return;
  // 失败提示由统一 request 全局弹出，这里只展示空态
  rows.value = error ? [] : data.rows;
  pagination.itemCount = error ? 0 : data.total;
  loading.value = false;
}

load();

function onSearch() {
  pagination.page = 1;
  load();
}

function onReset() {
  keyword.value = '';
  statusFilter.value = '';
  onSearch();
}

function onPageChange(page: number) {
  pagination.page = page;
  load();
}

function onPageSizeChange(pageSize: number) {
  pagination.pageSize = pageSize;
  pagination.page = 1;
  load();
}

/* ==================== 治理操作 ==================== */

const topUpdatingId = ref('');

/** 置顶切换：🔴 端点入参是真 boolean（出参 isTop 才是 '0'|'1'），成功后本地改行保持页码 */
async function onToggleTop(row: QuestionVO) {
  if (topUpdatingId.value) return;
  topUpdatingId.value = row.id;
  const nextTop = row.isTop !== '1';
  const { error } = await fetchAdminQuestionTop(row.id, nextTop);
  topUpdatingId.value = '';
  if (error) return;
  row.isTop = nextTop ? '1' : '0';
  window.$message?.success(nextTop ? '已置顶' : '已取消置顶');
}

/** 关闭：closed 终态；active 悬赏由后端幂等退还，重拉刷新悬赏列 */
async function onClose(id: string) {
  const { error } = await fetchAdminQuestionClose(id);
  if (error) return;
  window.$message?.success('问题已关闭');
  await load();
}

/** 删除：后端七表级联软删（回答/评论/点赞/收藏/邀请等），Popconfirm 已明示 */
async function onDelete(id: string) {
  const { error } = await fetchAdminQuestionDelete(id);
  if (error) return;
  window.$message?.success('删除成功');
  // 末页删空时回退一页，避免停在空页上
  if (displayRows.value.length === 1 && pagination.page > 1) pagination.page -= 1;
  await load();
}

function goDetail(id: string) {
  router.push({ name: 'answer_detail', params: { id } });
}

/* ==================== 表格列 ==================== */

function statusTag(status: QuestionStatus) {
  switch (status) {
    case 'resolved':
      return { type: 'success' as const, label: '已解决' };
    case 'closed':
      return { type: 'default' as const, label: '已关闭' };
    default:
      return { type: 'info' as const, label: '待解决' };
  }
}

const columns = computed<DataTableColumns<QuestionVO>>(() => [
  {
    title: '标题',
    key: 'title',
    minWidth: 220,
    ellipsis: { tooltip: true },
    render: row =>
      h(NButton, { text: true, type: 'primary', onClick: () => goDetail(row.id) }, () => row.title || '无标题问题')
  },
  {
    title: '作者',
    key: 'authorName',
    width: 120,
    ellipsis: { tooltip: true },
    render: row => row.authorName || '匿名用户'
  },
  {
    title: '分类',
    key: 'categoryName',
    width: 120,
    ellipsis: { tooltip: true },
    render: row => row.categoryName || '--'
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    align: 'center',
    render: row => {
      const tag = statusTag(row.status);
      return h(NTag, { size: 'small', type: tag.type, bordered: false }, () => tag.label);
    }
  },
  { title: '回答数', key: 'answerCount', width: 80, align: 'center' },
  {
    title: '悬赏',
    key: 'bountyPoints',
    width: 90,
    align: 'center',
    render: row => (row.bountyPoints > 0 ? `${row.bountyPoints} 积分` : '--')
  },
  {
    title: '置顶',
    key: 'isTop',
    width: 70,
    align: 'center',
    render: row =>
      row.isTop === '1' ? h(NTag, { size: 'small', type: 'warning', bordered: false }, () => '置顶') : '--'
  },
  { title: '创建时间', key: 'createTime', width: 170 },
  {
    title: '操作',
    key: 'actions',
    width: 200,
    align: 'center',
    fixed: 'right',
    render: row => {
      if (!canEdit.value) return '--';
      const buttons = [
        h(
          NButton,
          {
            text: true,
            type: 'warning',
            focusable: false,
            disabled: Boolean(topUpdatingId.value),
            onClick: () => onToggleTop(row)
          },
          () => (row.isTop === '1' ? '取消置顶' : '置顶')
        )
      ];
      if (row.status !== 'closed') {
        buttons.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => onClose(row.id) },
            {
              trigger: () => h(NButton, { text: true, type: 'primary', focusable: false }, () => '关闭'),
              default: () => '关闭后不可再回答，进行中的悬赏将自动退还。确认关闭？'
            }
          )
        );
      }
      buttons.push(
        h(
          NPopconfirm,
          { onPositiveClick: () => onDelete(row.id) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', focusable: false }, () => '删除'),
            default: () => '删除将级联删除该问题的回答、评论、点赞、收藏与邀请（软删），不可恢复。确认删除？'
          }
        )
      );
      return h(
        'div',
        { style: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px' } },
        buttons
      );
    }
  }
]);
</script>

<template>
  <div class="question-tab">
    <div class="toolbar">
      <NSelect v-model:value="statusFilter" size="small" :options="statusOptions" class="w-120px" />
      <NInput
        v-model:value="keyword"
        size="small"
        placeholder="搜索标题/正文关键词"
        clearable
        class="w-220px"
        @keyup.enter="onSearch"
        @clear="onSearch"
      />
      <NButton size="small" type="primary" @click="onSearch">搜索</NButton>
      <NButton size="small" @click="onReset">重置</NButton>
      <span v-if="statusFilter" class="filter-hint">状态筛选仅作用于当前页数据</span>
    </div>

    <NDataTable
      remote
      :columns="columns"
      :data="displayRows"
      :loading="loading"
      :pagination="pagination"
      :row-key="(row: QuestionVO) => row.id"
      size="small"
      class="tab-table"
      scroll-x="1240"
      @update:page="onPageChange"
      @update:page-size="onPageSizeChange"
    />
  </div>
</template>

<style scoped>
.toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.filter-hint {
  font-size: 12px;
  opacity: 0.6;
}
.tab-table {
  min-height: 240px;
}
</style>
