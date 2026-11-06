<script setup lang="ts">
/**
 * 信息平台 - 信息列表页（用户视角）
 * 设计：顶部状态 tab（全部/未阅/已阅/收藏/过期）+ 搜索 + 新闻表格
 */
import { computed, defineAsyncComponent, h, onActivated, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  NAvatar,
  NButton,
  NDataTable,
  NDropdown,
  NIcon,
  NInput,
  NModal,
  NRadio,
  NRadioGroup,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, DataTableRowKey } from 'naive-ui';
import {
  deleteInfoArticle,
  fetchInfoArticleLogs,
  fetchInfoArticlePage,
  fetchInfoArticleReads
} from '@/service/api/info/article';
import {
  deleteInfoBatch,
  saveInfoAudit,
  saveInfoBanner,
  saveInfoBatchAudit,
  saveInfoElite,
  saveInfoTop
} from '@/service/api/info/manage';
import type {
  InfoArticle,
  InfoArticleLog,
  InfoArticleQuery,
  InfoArticleRead,
  InfoBatchResult
} from '@/service/api/info/types';
import { useAuthStore } from '@/store/modules/auth';
import { useAuth } from '@/hooks/business/auth';
import { formatTime, requestErrorText, settleRequest } from '@/utils/info';

// 发布表单（含富文本编辑器 + 人员/附件选择器）是本页最重的一块，改成按需加载：
// 直接 import 会让「打开列表页」连带把编辑器整个依赖图拉下来，只有点新建/编辑时才需要
const InfoNewsPublish = defineAsyncComponent(() => import('./publish.vue'));

// 组件名与路由名保持一致：KeepAlive 的 include 按路由名收集，名字对不上就缓存不到，
// 每次切回这个标签页都要重新拉一遍接口（表现为「点开很慢」）
// eslint-disable-next-line vue/component-definition-name-casing -- 刻意用路由名（info_news_list），不能用 PascalCase
defineOptions({ name: 'info_news_list' });

const router = useRouter();
const message = useMessage();

/**
 * 操作列门控，口径与后端一一对应，避免出现「点了才弹 403/无权限」：
 * - 审核 / 置顶加精轮播 / 批量：InfoManageController 全部走 isAdminOperator()
 * - 编辑 / 单条删除：InfoArticleServiceImpl 只认作者本人
 * - 日志 / 阅读明细：assertTraceViewer 认作者本人或内容管理员
 */
const auth = useAuth();
const authStore = useAuthStore();
const isAdmin = computed(() => auth.hasRole(['admin', 'superadmin']));
const myUserId = computed(() => String(authStore.userInfo.user?.userId ?? ''));
/** 是否本文作者（后端 info_article.user_id 存的是字符串，这里同样按字符串比） */
function isMyArticle(row: InfoArticle) {
  return Boolean(myUserId.value) && String(row.userId ?? '') === myUserId.value;
}

/** 新建信息模态窗口 */
const showPublish = ref(false);
/** 发布表单是否已经实例化：首次点开才挂载，之后保持挂载以保留关闭动画 */
const publishMounted = ref(false);
/** 编辑的文章 ID（null 表示新建） */
const editArticleId = ref<string | number | null>(null);

/** 审核弹框 */
const showAuditModal = ref(false);
const auditRow = ref<InfoArticle | null>(null);
// 审核结果取值必须与后端一致：0待审 1通过 2拒绝。
// 后端把该值原样写进 audit_status，门户口径判的是 = '1'，传 'approved' 会出现「审核通过但首页不显示」
const auditResult = ref<'1' | '2'>('1');
const auditReason = ref('');

/** 删除确认弹框 */
const showDeleteModal = ref(false);
const deleteRow = ref<InfoArticle | null>(null);

/** 日志弹框（数据来自 /fe/info-c/article/logs/{id}，覆盖新建/编辑/审核/删除） */
const showLogModal = ref(false);
const logRow = ref<InfoArticle | null>(null);
const logLoading = ref(false);
const logList = ref<InfoArticleLog[]>([]);

/** 阅读明细弹框（数据来自 /fe/info-c/article/reads/{id}） */
const showReadModal = ref(false);
const readRow = ref<InfoArticle | null>(null);
const readLoading = ref(false);
const readList = ref<InfoArticleRead[]>([]);

/** 状态 tab */
const activeTab = ref('all');
const tabOptions = [
  { label: '全部', value: 'all' },
  { label: '未阅', value: 'unread' },
  { label: '已阅', value: 'read' },
  { label: '收藏', value: 'favorite' },
  { label: '过期', value: 'expired' }
];

/**
 * 状态 tab 对应的后端查询参数。
 * tab 必须真的下推到查询条件里，否则点了「未阅」列表一动不动，是个哑功能。
 */
const TAB_QUERY: Record<string, Partial<InfoArticleQuery>> = {
  all: {},
  unread: { readFlag: '0' },
  read: { readFlag: '1' },
  favorite: { collectFlag: '1' },
  expired: { expiredFlag: '1' }
};

/** 表格勾选行（批量审核/批量删除的作用范围） */
const checkedRowKeys = ref<DataTableRowKey[]>([]);

/** 批量审核弹框 */
const showBatchAuditModal = ref(false);
const batchAuditResult = ref<'1' | '2'>('1');
const batchAuditReason = ref('');

/** 批量删除确认弹框 */
const showBatchDeleteModal = ref(false);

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

/** 操作日志类型 → 标签展示（取值与后端 info_article_log.operation 一一对应） */
const OPERATION_MAP: Record<string, { text: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }> = {
  publish: { text: '新建', type: 'info' },
  update: { text: '编辑', type: 'warning' },
  audit: { text: '审核', type: 'success' },
  delete: { text: '删除', type: 'error' }
};

/**
 * 拉取当前页数据；后端 Long 统一序列化为字符串（防精度丢失），total 需显式转数值
 * @param silent 静默刷新（KeepAlive 重新激活时用），不翻转 loading，避免表格闪一下
 */
async function loadList(silent = false) {
  if (!silent) {
    loading.value = true;
  }
  try {
    const { data, error } = await fetchInfoArticlePage({
      queryType: 'manage',
      keyword: keyword.value || undefined,
      ...TAB_QUERY[activeTab.value],
      pageNo: pageNo.value,
      pageSize: pageSize.value
    });
    if (error) {
      message.error(error.message || '加载失败');
      return;
    }
    tableData.value = data?.list ?? [];
    total.value = Number(data?.total) || 0;
    // 换页/换筛选后上一批勾选已经不在当前可视数据里了，清掉避免误操作到没显示的行
    checkedRowKeys.value = [];
  } catch {
    tableData.value = [];
    total.value = 0;
    checkedRowKeys.value = [];
  } finally {
    if (!silent) {
      loading.value = false;
    }
  }
}

onMounted(loadList);

// KeepAlive 缓存实例被切回时静默刷新一次：审核/发布/删除都会改列表数据，
// 只在首次挂载加载的话，切回这个标签页会看到旧数据。
// 用激活计数跳过首次（首次由 onMounted 负责），避免同一轮挂载发两次请求。
let activateCount = 0;
onActivated(() => {
  activateCount += 1;
  if (activateCount > 1) {
    loadList(true);
  }
});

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
  {
    title: '阅读状态',
    key: 'readFlag',
    width: 90,
    render: row =>
      h(NTag, { size: 'small', bordered: false, type: row.readFlag ? 'success' : 'default' }, () =>
        row.readFlag ? '已读' : '未读'
      )
  },
  { title: '栏目', key: 'columnName', width: 110 },
  { title: '新闻类型', key: 'className', width: 110 },
  {
    title: '发布时间',
    key: 'createTime',
    // 与审核页同一口径：formatTime 到分钟，图标 + 16 位日期时间在 160px 内不折行
    width: 160,
    render: row =>
      h('div', { style: 'display:flex;align-items:center;gap:6px;white-space:nowrap' }, [
        h(NIcon, { size: 14 }, () => h('i', { class: 'i-ant-design-calendar-outlined' })),
        formatTime(row.createTime || row.updateTime)
      ])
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
    width: 160,
    render: row => {
      // createByName 是后端冗余的姓名列，缺省时退回 userName（同样是真实字段），两者都没有就留空
      const name = row.createByName || row.userName || '';
      if (!name) return '';
      return h('div', { style: 'display:flex;align-items:center;gap:8px;white-space:nowrap' }, [
        h(NAvatar, { size: 24, round: true, style: 'background:#007AFF;flex-shrink:0' }, () => name.charAt(0)),
        h('span', { style: 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100px' }, name)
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
    title: '阅读',
    key: 'readCount',
    width: 70,
    // 点击打开阅读明细（谁在什么时间读过），阅读数由详情页上报 interact/read 真实累计；
    // 明细本身受后端 assertTraceViewer 保护，无权限时只留数字、不给可点的入口
    render: row =>
      isAdmin.value || isMyArticle(row)
        ? h(
            'a',
            { style: 'color:#1890ff;cursor:pointer', onClick: () => handleReaders(row) },
            String(row.readCount ?? 0)
          )
        : String(row.readCount ?? 0)
  },
  {
    title: '操作',
    key: 'action',
    width: 320,
    fixed: 'right',
    render: row => {
      const links = [];
      // 查看
      links.push(
        h('a', { style: 'color:#1890ff;cursor:pointer;margin-right:8px', onClick: () => goDetail(row.id) }, '查看')
      );
      // 编辑（后端只认作者本人，非作者显示出来也只会得到一句「仅作者本人可编辑」）
      if (isMyArticle(row)) {
        links.push(
          h('a', { style: 'color:#1890ff;cursor:pointer;margin-right:8px', onClick: () => handleEdit(row) }, '编辑')
        );
      }
      // 审核（管理员 + 待审核状态才显示）
      if (isAdmin.value && (row.auditStatus === 'pending' || row.auditStatus === '0')) {
        links.push(
          h('a', { style: 'color:#faad14;cursor:pointer;margin-right:8px', onClick: () => handleAudit(row) }, '审核')
        );
      }
      // 删除（同样只认作者本人；管理员的批量删除走顶部按钮）
      if (isMyArticle(row)) {
        links.push(
          h('a', { style: 'color:#ff4d4f;cursor:pointer;margin-right:8px', onClick: () => handleDelete(row) }, '删除')
        );
      }
      // 日志（作者本人或管理员，与后端 assertTraceViewer 同口径）
      if (isAdmin.value || isMyArticle(row)) {
        links.push(h('a', { style: 'color:#1890ff;cursor:pointer', onClick: () => handleLog(row) }, '日志'));
      }
      // 更多：置顶/加精/轮播开关（管理员专属）
      if (isAdmin.value) {
        links.push(
          h(
            NDropdown,
            {
              key: 'more',
              trigger: 'click',
              options: moreOptions(row),
              onSelect: (key: string) => handleMoreSelect(key, row)
            },
            {
              default: () => h('a', { style: 'color:#1890ff;cursor:pointer;margin-left:8px' }, '更多')
            }
          )
        );
      }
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
  publishMounted.value = true;
  showPublish.value = true;
}

/** 审核（弹出 NModal 弹框） */
function handleAudit(row: InfoArticle) {
  auditRow.value = row;
  auditResult.value = '1';
  auditReason.value = '';
  showAuditModal.value = true;
}

/** 提交审核（审核通过后文章才会进入门户口径，首页/门户才能看到） */
async function submitAudit() {
  const row = auditRow.value;
  if (!row) return;
  if (!auditResult.value) {
    message.warning('请选择审核结果');
    return;
  }
  if (!auditReason.value.trim()) {
    message.warning('请输入审核理由');
    return;
  }
  // 失败有两通道：业务失败（无权限/后端拒绝）从请求封装里 re-throw，传输失败才落到返回值的 error。
  // 只读一条的话，「后端答复了但答复是拒绝」会一路走到下面的 message.success，凭空骗用户一次。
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
  message.success('审核提交成功');
  showAuditModal.value = false;
  handleSearch();
}

/** 删除（弹出确认框） */
function handleDelete(row: InfoArticle) {
  deleteRow.value = row;
  showDeleteModal.value = true;
}

/** 确认删除 */
async function confirmDelete() {
  const row = deleteRow.value;
  if (!row) return;
  const result = await settleRequest(() => deleteInfoArticle(row.id));
  if (!result.ok) {
    message.error(requestErrorText(result.error, '删除失败'));
    return;
  }
  message.success('删除成功');
  showDeleteModal.value = false;
  handleSearch();
}

/** 日志：打开弹框并按文章ID拉取真实操作记录 */
async function handleLog(row: InfoArticle) {
  logRow.value = row;
  logList.value = [];
  showLogModal.value = true;
  logLoading.value = true;
  try {
    const { data, error } = await fetchInfoArticleLogs(row.id);
    if (error) {
      message.error(error.message || '日志加载失败');
      return;
    }
    logList.value = data ?? [];
  } catch {
    message.error('日志加载失败');
  } finally {
    logLoading.value = false;
  }
}

/** 阅读明细：点击「阅读」数列打开弹框，展示逐人阅读记录 */
async function handleReaders(row: InfoArticle) {
  readRow.value = row;
  readList.value = [];
  showReadModal.value = true;
  readLoading.value = true;
  try {
    const { data, error } = await fetchInfoArticleReads(row.id);
    if (error) {
      message.error(error.message || '阅读明细加载失败');
      return;
    }
    readList.value = data ?? [];
  } catch {
    message.error('阅读明细加载失败');
  } finally {
    readLoading.value = false;
  }
}

/** 新建信息（打开全屏模态窗口） */
function goPublish() {
  editArticleId.value = null;
  publishMounted.value = true;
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

/** 切换状态 tab：条件变了，回到第一页重查 */
watch(activeTab, () => handleSearch());

/** 勾选变化 */
function handleCheckedRowKeys(keys: DataTableRowKey[]) {
  checkedRowKeys.value = keys;
}

/** 当前勾选的文章ID（后端 ids 是 List<Long>，字符串提交即可） */
function checkedIds() {
  return checkedRowKeys.value.map(String);
}

/** 打开批量审核弹框 */
function openBatchAudit() {
  if (!checkedRowKeys.value.length) {
    message.warning('请先勾选要审核的信息');
    return;
  }
  batchAuditResult.value = '1';
  batchAuditReason.value = '';
  showBatchAuditModal.value = true;
}

/**
 * 批量审核结果提示：后端把单条业务冲突（文章已被删除等）汇总在 failed 里而不整批回滚，
 * 只报「操作成功」会掩盖真实差异，所以有失败时必须把条数和首条原因讲出来。
 * 全局 Jackson 开了 write-numbers-as-strings，success 下发的是字符串，需先转数值。
 */
function reportBatch(result: InfoBatchResult | null | undefined, action: string) {
  const success = Number(result?.success ?? 0);
  const failed = result?.failed ?? [];
  if (!failed.length) {
    message.success(`${action}成功 ${success} 条`);
    return;
  }
  message.warning(`${action}成功 ${success} 条，失败 ${failed.length} 条：${failed[0].reason}`);
}

/** 提交批量审核 */
async function submitBatchAudit() {
  if (!batchAuditReason.value.trim()) {
    message.warning('请输入审核理由');
    return;
  }
  const result = await settleRequest(() =>
    saveInfoBatchAudit({
      ids: checkedIds(),
      auditStatus: batchAuditResult.value,
      auditRemark: batchAuditReason.value.trim()
    })
  );
  if (!result.ok) {
    message.error(requestErrorText(result.error, '批量审核失败'));
    return;
  }
  reportBatch(result.data, '审核');
  showBatchAuditModal.value = false;
  loadList(true);
}

/** 打开批量删除确认框 */
function openBatchDelete() {
  if (!checkedRowKeys.value.length) {
    message.warning('请先勾选要删除的信息');
    return;
  }
  showBatchDeleteModal.value = true;
}

/** 确认批量删除 */
async function confirmBatchDelete() {
  const result = await settleRequest(() => deleteInfoBatch(checkedIds()));
  if (!result.ok) {
    message.error(requestErrorText(result.error, '批量删除失败'));
    return;
  }
  reportBatch(result.data, '删除');
  showBatchDeleteModal.value = false;
  loadList(true);
}

/** 操作列「更多」菜单：置顶/加精/轮播都是开关，菜单文案按当前状态取反 */
const FLAG_ACTIONS = {
  top: { name: '置顶', field: 'topFlag', api: saveInfoTop },
  elite: { name: '加精', field: 'eliteFlag', api: saveInfoElite },
  banner: { name: '轮播', field: 'bannerFlag', api: saveInfoBanner }
} as const;

function moreOptions(row: InfoArticle) {
  return Object.entries(FLAG_ACTIONS).map(([key, item]) => ({
    label: row[item.field] === '1' ? `取消${item.name}` : item.name,
    key
  }));
}

/** 执行「更多」里的开关操作（后端按 flag=1/0 覆盖，成功后只静默刷新当前页） */
async function handleMoreSelect(actionKey: string, row: InfoArticle) {
  const action = FLAG_ACTIONS[actionKey as keyof typeof FLAG_ACTIONS];
  if (!action) return;
  const enable = row[action.field] !== '1';
  const result = await settleRequest(() => action.api(row.id, enable ? '1' : '0'));
  if (!result.ok) {
    message.error(requestErrorText(result.error, '操作失败'));
    return;
  }
  message.success(enable ? `${action.name}已生效` : `已取消${action.name}`);
  loadList(true);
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

    <!--
      批量操作栏：勾选后才出现，避免空勾选时点出「请选择数据」；
      批量审核/批量删除后端都要求管理员，非管理员只留「取消选择」
    -->
    <div v-if="checkedRowKeys.length" class="batch-bar">
      <span class="batch-tip">已选 {{ checkedRowKeys.length }} 条</span>
      <template v-if="isAdmin">
        <NButton size="small" type="primary" @click="openBatchAudit">批量审核</NButton>
        <NButton size="small" type="error" @click="openBatchDelete">批量删除</NButton>
      </template>
      <NButton size="small" quaternary @click="checkedRowKeys = []">取消选择</NButton>
    </div>

    <!-- 新闻表格（remote：翻页由后端分页接口驱动，避免前端全量排序分页） -->
    <NDataTable
      :columns="columns"
      :data="tableData"
      :row-key="row => row.id"
      :checked-row-keys="checkedRowKeys"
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
      @update:checked-row-keys="handleCheckedRowKeys"
    />

    <!--
      新建/编辑信息全屏模态窗口：publishMounted 让它首次点开才实例化（异步 chunk 也是那时才拉），
      之后一直挂着，关闭动画交给 NModal 自己演
    -->
    <InfoNewsPublish
      v-if="publishMounted"
      v-model:visible="showPublish"
      :article-id="editArticleId"
      @success="handleSearch"
    />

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
          <NRadio value="1">通过</NRadio>
          <NRadio value="2" style="margin-left: 16px">不通过</NRadio>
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

    <!-- 批量审核弹框（整批共用一个结论与意见） -->
    <NModal v-model:show="showBatchAuditModal" title="批量审核" preset="card" style="width: 500px">
      <div class="modal-subtitle">共 {{ checkedRowKeys.length }} 条，审核结论对整批生效</div>
      <div style="margin-bottom: 16px">
        <strong>
          审核结果：
          <span style="color: #ff4d4f">*</span>
        </strong>
        <NRadioGroup v-model:value="batchAuditResult" style="margin-left: 8px">
          <NRadio value="1">通过</NRadio>
          <NRadio value="2" style="margin-left: 16px">不通过</NRadio>
        </NRadioGroup>
      </div>
      <div style="margin-bottom: 16px">
        <strong>
          审核理由：
          <span style="color: #ff4d4f">*</span>
        </strong>
        <NInput
          v-model:value="batchAuditReason"
          type="textarea"
          placeholder="请输入审核理由（必填）"
          :rows="3"
          style="margin-top: 8px"
        />
      </div>
      <template #footer>
        <div style="text-align: right">
          <NButton style="margin-right: 8px" @click="showBatchAuditModal = false">取消</NButton>
          <NButton type="primary" @click="submitBatchAudit">提交</NButton>
        </div>
      </template>
    </NModal>

    <!-- 批量删除确认 -->
    <NModal v-model:show="showBatchDeleteModal" title="确认批量删除" preset="dialog" style="width: 420px">
      <div>确定要删除勾选的 {{ checkedRowKeys.length }} 条信息吗？其下回复会一并软删除。</div>
      <template #action>
        <NButton style="margin-right: 8px" @click="showBatchDeleteModal = false">取消</NButton>
        <NButton type="error" @click="confirmBatchDelete">确认删除</NButton>
      </template>
    </NModal>

    <!-- 日志弹框：逐条展示新建/编辑/审核/删除留痕（含审核人、时间、结论与意见原文） -->
    <NModal v-model:show="showLogModal" title="操作日志" preset="card" style="width: 640px">
      <div class="modal-subtitle">{{ logRow?.articleTitle }}</div>
      <div v-if="logLoading" class="modal-empty">加载中…</div>
      <div v-else-if="!logList.length" class="modal-empty">暂无日志数据</div>
      <ul v-else class="log-list">
        <li v-for="item in logList" :key="item.id" class="log-item">
          <div class="log-item-head">
            <NTag size="small" :bordered="false" :type="OPERATION_MAP[item.operation]?.type ?? 'default'">
              {{ OPERATION_MAP[item.operation]?.text ?? item.operation }}
            </NTag>
            <span class="log-operator">{{ item.operatorName || item.operatorId || '系统' }}</span>
            <span class="log-time">{{ item.operateTime }}</span>
          </div>
          <div v-if="item.detail" class="log-text">{{ item.detail }}</div>
          <div v-if="item.operation === 'audit'" class="log-text">审核意见：{{ item.auditRemark || '（未填写）' }}</div>
        </li>
      </ul>
    </NModal>

    <!-- 阅读明细弹框（点表格「阅读」列打开） -->
    <NModal v-model:show="showReadModal" title="阅读明细" preset="card" style="width: 560px">
      <div class="modal-subtitle">{{ readRow?.articleTitle }}</div>
      <div v-if="readLoading" class="modal-empty">加载中…</div>
      <div v-else-if="!readList.length" class="modal-empty">暂无阅读记录</div>
      <ul v-else class="read-list">
        <li v-for="(item, idx) in readList" :key="item.userId" class="read-item">
          <span class="read-index">{{ idx + 1 }}</span>
          <NAvatar :size="24" round class="read-avatar">{{ (item.userName || '?').charAt(0) }}</NAvatar>
          <span class="read-name">{{ item.userName || item.userId }}</span>
          <span class="read-time">{{ item.readTime }}</span>
        </li>
      </ul>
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

.batch-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 20px;
  border-bottom: 1px solid #f0f0f0;
  background: #f5f9ff;
}

.batch-tip {
  font-size: 13px;
  color: #1890ff;
}

.news-table {
  padding: 0 12px;
}

.modal-subtitle {
  margin-bottom: 12px;
  font-size: 14px;
  color: #333;
  font-weight: 600;
  word-break: break-all;
}

.modal-empty {
  padding: 40px 0;
  text-align: center;
  color: #999;
}

.log-list,
.read-list {
  margin: 0;
  padding: 0;
  list-style: none;
  max-height: 420px;
  overflow-y: auto;
}

.log-item {
  padding: 10px 0;
  border-bottom: 1px solid #f0f0f0;
}

.log-item:last-child {
  border-bottom: none;
}

.log-item-head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.log-operator {
  font-weight: 600;
  color: #333;
}

.log-time {
  margin-left: auto;
  color: #999;
  font-size: 12px;
  white-space: nowrap;
}

.log-text {
  margin-top: 6px;
  font-size: 13px;
  color: #666;
  line-height: 1.6;
  word-break: break-all;
}

.read-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 0;
  border-bottom: 1px solid #f0f0f0;
  white-space: nowrap;
}

.read-item:last-child {
  border-bottom: none;
}

.read-index {
  width: 20px;
  color: #999;
  font-size: 12px;
  text-align: right;
}

.read-avatar {
  background: #007aff;
  flex-shrink: 0;
}

.read-name {
  overflow: hidden;
  text-overflow: ellipsis;
  color: #333;
}

.read-time {
  margin-left: auto;
  color: #999;
  font-size: 12px;
}
</style>
