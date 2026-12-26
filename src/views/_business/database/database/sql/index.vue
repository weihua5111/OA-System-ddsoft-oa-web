<script setup lang="ts">
/**
 * SQL执行器主页面（Navicat 17 风格完整版）
 * 功能：
 * - 数据库对象树（表/视图/函数/存储过程/触发器）
 * - 多标签查询窗口（CodeMirror 6 编辑器）
 * - 结果分页 + 截断提示 + 虚拟滚动
 * - 「先预览 SQL 再执行」安全交互
 * - 结果导出（Excel/CSV，限 10000 行）
 * - 数据导入/导出
 * - 表设计（字段/索引/外键）
 * - 数据库连接配置
 *
 * 20261013-chenweihua（B4/B5）改动摘要：
 * 1. FE4.2 查询改走 `/database/sql/query/paged`，结果接分页器与截断提示
 * 2. FE4.4 执行前弹 SqlPreviewDialog 展示将要执行的语句，危险语句需勾选确认
 * 3. FE4.5 结果区加 ResultExportBar（限行导出）
 * 4. FE4.6 删除 5 个无后端支撑的死链弹框（收藏/报表/定时任务/服务器监控/用户管理），
 *    并移除 BackupDialog（该能力已由 flowengine-admin 的 SysDatabaseBackupScheduler 承担）
 */
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NAlert,
  NButton,
  NDivider,
  NEmpty,
  NIcon,
  NModal,
  NPopconfirm,
  NScrollbar,
  NSelect,
  NSpace,
  NTag,
  useMessage
} from 'naive-ui';
import {
  DB_PERM,
  assertSafeSqlIdentifier,
  fetchEnabledConnections,
  fetchExecuteQueryPaged,
  fetchExecuteSql,
  fetchExplainSql,
  fetchSaveConnection,
  fetchTableList,
  fetchUserSqlHistory
} from '@/service/api/database';
import type { PagedQueryResult } from '@/service/api/database';
import { pickList } from '@/service/api/database-normalize';
import { useAuth } from '@/hooks/business/auth';
import {
  DATABASE_TYPE_LABELS,
  type DatabaseConnection,
  type SaveConnectionParams,
  type SqlHistory,
  type SqlResultData,
  type TableInfo
} from '../types';
import SqlEditor from '../components/SqlEditor.vue';
import ResultTable from '../components/ResultTable.vue';
import ResultTruncatedAlert from '../components/ResultTruncatedAlert.vue';
import ResultExportBar from '../components/ResultExportBar.vue';
import SqlPreviewDialog from '../components/SqlPreviewDialog.vue';
import ConnectionForm from '../components/ConnectionForm.vue';
import ObjectTree from '../components/ObjectTree.vue';
import DdlViewerDialog from '../components/DdlViewerDialog.vue';
import TableDesigner from '../components/TableDesigner.vue';
import ImportExportDialog from '../components/ImportExportDialog.vue';
import QueryTabs from '../components/QueryTabs.vue';
import { analyzeSql } from '../utils/sqlAnalyzer';

defineOptions({
  name: 'DatabaseSql'
});

const route = useRoute();
const router = useRouter();
const message = useMessage();
const { hasAuth } = useAuth();

/**
 * 连接列表与当前连接
 *
 * <p>刻意放在多标签管理之前声明：{@link newTab} 要把「建标签时选中了哪条连接」
 * 写进标签，声明在后会让 lint 报 {@code no-use-before-define}，
 * 而这种「看起来能跑」的顺序依赖正是最容易在重构时踩空的地方。</p>
 */
const connectionList = ref<DatabaseConnection[]>([]);
const selectedConnectionId = ref<string | null>(null);

/** 多标签查询窗口 */
interface QueryTab {
  id: string;
  name: string;
  content: string;
  dirty: boolean;
  connectionId?: string | null;
}
const tabs = ref<QueryTab[]>([{ id: 'tab-1', name: '查询 1', content: '', dirty: false }]);
const activeTabId = ref('tab-1');
let tabCounter = 1;

function newTab() {
  tabCounter += 1;
  const t: QueryTab = {
    id: `tab-${tabCounter}-${Date.now()}`,
    name: `查询 ${tabCounter}`,
    content: '',
    dirty: false,
    connectionId: selectedConnectionId.value
  };
  tabs.value.push(t);
  activeTabId.value = t.id;
}

function closeTab(id: string) {
  if (tabs.value.length === 1) {
    message.warning('至少保留一个标签');
    return;
  }
  const idx = tabs.value.findIndex(t => t.id === id);
  if (idx === -1) return;
  tabs.value.splice(idx, 1);
  if (activeTabId.value === id) {
    const newActive = tabs.value[Math.max(0, idx - 1)];
    activeTabId.value = newActive.id;
  }
}

function renameTab(payload: { id: string; name: string }) {
  const target = tabs.value.find(tab => tab.id === payload.id);
  if (target) {
    target.name = payload.name;
    target.dirty = false;
  }
}

function cloneTab(id: string) {
  const src = tabs.value.find(t => t.id === id);
  if (!src) return;
  tabCounter += 1;
  const t: QueryTab = {
    id: `tab-${tabCounter}-${Date.now()}`,
    name: `${src.name} - 副本`,
    content: src.content,
    dirty: false,
    connectionId: src.connectionId
  };
  tabs.value.push(t);
  activeTabId.value = t.id;
}

const activeTab = computed(() => tabs.value.find(t => t.id === activeTabId.value));
const activeSql = computed({
  get: () => activeTab.value?.content || '',
  set: (v: string) => {
    if (activeTab.value) {
      activeTab.value.content = v;
      activeTab.value.dirty = true;
    }
  }
});

/** 加载状态 */
/** 执行中 */
const executing = ref(false);

const selectedConnection = computed(() => connectionList.value.find(c => c.id === selectedConnectionId.value));

/** 选中的表 */
const selectedTable = ref<{ type: string; name: string; schema?: string } | null>(null);

// 20261013-chenweihua（F4.2）：DDL 弹层状态
const ddlViewerVisible = ref(false);
const ddlViewerTarget = ref<{ tableName: string; schema?: string }>({ tableName: '' });

/** 表列表 */
const tableList = ref<TableInfo[]>([]);

/** 查询结果 */
const queryResult = ref<SqlResultData | null>(null);
const queryMessage = ref('');
const executionTime = ref<number | null>(null);
const affectedRows = ref<number | null>(null);

/** FE4.2：结果是否被后端 50000 行硬上限截断 */
const resultTruncated = ref(false);
/** 被截断的行数；-1 表示未知 */
const truncatedRows = ref<number | null>(null);

/** EXPLAIN 结果 */
const explainResult = ref<SqlResultData | null>(null);
const showExplain = ref(false);

/** SQL历史 */
const historyList = ref<SqlHistory[]>([]);

/** 弹框状态 */
const configModalVisible = ref(false);
const configFormRef = ref();
const configFormData = ref<Partial<DatabaseConnection>>({});
const configSaving = ref(false);

const tableDesignerVisible = ref(false);
const tableDesignerMode = ref<'create' | 'edit'>('create');

const importExportVisible = ref(false);

/** FE4.4：SQL 预览对话框 */
const previewVisible = ref(false);
/** 通过预览确认后要执行的 SQL */
const pendingSql = ref('');

/** FE5.1/F6.3：表设计器需要 database:object:add / edit 权限 */
const canDesignTable = computed(() => hasAuth([DB_PERM.OBJECT_ADD, DB_PERM.OBJECT_EDIT]));

const objectTreeRef = ref();

/** 结果分页 */
const resultPagination = reactive({ page: 1, pageSize: 50 });

/**
 *  FE4.3：已确认的精确总行数；null = 尚未确认
 *
 * <p>后端 {@code total} 的语义是「读到本页为止的累计行数」而非真实总数，
 * 两个方向都不可信（实测见 docs/20261013-FE4.3-万行性能实测报告.md §5.4.2），
 * 因此这里只在前端<b>能自己证明</b>结果集已结束时才写值：</p>
 *
 * <p>证明方式：某一页返回的行数 &lt; pageSize，说明后端已经把结果集读完了，
 * 那么总数就是 {@code (page - 1) * pageSize + rows.length}。这是可证的，不依赖后端 total。</p>
 */
const confirmedTotal = ref<number | null>(null);

/**
 * 复位分页状态（新查询 / 改每页行数时调用）
 *
 * <p>不重置的后果：上一条 SQL 已确认的 total 会被套到下一条 SQL 上，
 * 分页器页数凭空对不上；页码停在旧位置也会直接落到越界页。</p>
 */
function resetPaging() {
  resultPagination.page = 1;
  confirmedTotal.value = null;
}

/** 连接选项 */
const connectionOptions = computed(() =>
  connectionList.value.map(conn => ({
    label: `${conn.name} (${DATABASE_TYPE_LABELS[conn.type!] || conn.type})`,
    value: conn.id
  }))
);

/**
 *  从各种形状里把列表取出来
 *
 * <p>实现见 {@link pickList}（{@code @/service/api/database-normalize}）——
 * 与 ObjectTree / 数据浏览页共用同一份，避免三处各抄一遍、各错一遍。</p>
 *
 * <p>调用前<b>必须</b>先剥掉 flat 包装（{@code const { data } = await fetchXxx()}）。</p>
 */

async function loadConnections() {
  try {
    const { data } = await fetchEnabledConnections();
    connectionList.value = pickList(data) as DatabaseConnection[];

    const urlConnectionId = route.query.connectionId as string;
    if (urlConnectionId && connectionList.value.some(c => c.id === urlConnectionId)) {
      selectedConnectionId.value = urlConnectionId;
    } else if (connectionList.value.length > 0) {
      selectedConnectionId.value = connectionList.value[0].id || null;
    }
  } catch {
    message.error('加载连接列表失败');
  }
}

async function loadTables() {
  if (!selectedConnectionId.value) return;
  try {
    const { data } = await fetchTableList({ connectionId: selectedConnectionId.value });
    tableList.value = pickList(data) as TableInfo[];
  } catch (error) {
    // 失败保留空列表；全局错误提示由请求层统一弹出，这里只留痕
    console.warn('[database-sql] 加载表列表失败', error);
  }
}

function onObjectSelect(payload: { type: string; name: string; schema?: string }) {
  if (payload.type === 'table') {
    selectedTable.value = payload;
    if (selectedConnectionId.value) loadTableData(payload.name);
  } else {
    message.info(`点击了 ${payload.type}: ${payload.name}`);
  }
}

/**
 * 20261013-chenweihua（F4.2）：从对象树右键打开某表的建表语句。
 *
 * 不在这里直接调 fetchTableDDL：请求时机、空态文案、失败降级都在
 * DdlViewerDialog 里，这里只负责把「看哪张表」传下去。
 */
function onViewDdl(payload: { tableName: string; schema?: string }) {
  if (!selectedConnectionId.value) {
    message.warning('请先选择数据库连接');
    return;
  }
  ddlViewerVisible.value = true;
  ddlViewerTarget.value = { tableName: payload.tableName, schema: payload.schema };
}

/**
 * 把归一后的分页结果灌进结果区
 *
 * <p> 20261013-chenweihua（FE4.3 阻断缺陷修复）：这里<b>不</b>再把后端的 {@code total}
 * 写进分页状态 —— 它是「读到本页为止的累计」而非真实总数。
 * 改为只在前端能自证结果集已结束时，才写入 {@link confirmedTotal}：</p>
 *
 * <ul>
 *   <li>本页行数 &lt; pageSize → 后端已读完结果集 → 总数 = (page-1)*pageSize + rows.length</li>
 *   <li>本页行数 == pageSize → 结果集可能还有后续 → confirmedTotal 保持 null（未知）</li>
 * </ul>
 *
 * <p>另：翻到越界页（后端返回 0 行）时把页码收敛回最后一页。
 * 返回 {@code true} 表示发生了收敛、调用方需要<b>按新页码重新请求</b> ——
 * 否则表格里留着的是越界那一页的空行，而分页器已经指着修正后的页码，两者对不上。</p>
 *
 * @returns 是否需要按修正后的页码重新取数
 */
function applyPagedResult(r: PagedQueryResult): boolean {
  queryResult.value = {
    columns: r.columns,
    rows: r.rows,
    total: r.total ?? undefined
  };
  resultTruncated.value = r.truncated;
  truncatedRows.value = r.truncatedRows;

  const pageSize = resultPagination.pageSize;
  const rowCount = r.rows.length;

  if (r.truncated) {
    // 截断：后端根本没读完，total 为 -1（未知）。前端分页模式下用已加载行数。
    confirmedTotal.value = rowCount;
  } else if (rowCount < pageSize) {
    // 可证：后端已读完 → 精确总数 = 已翻过的完整页 + 本页实际行数
    confirmedTotal.value = (resultPagination.page - 1) * pageSize + rowCount;
  } else {
    // 本页读满：后面可能还有，保持「未知」
    confirmedTotal.value = null;
  }

  // 翻过头（越界页返回 0 行）→ 收敛到最后一页并要求重新取数
  if (rowCount === 0 && resultPagination.page > 1 && confirmedTotal.value !== null) {
    const lastPage = Math.max(1, Math.ceil(confirmedTotal.value / pageSize));
    if (lastPage < resultPagination.page) {
      resultPagination.page = lastPage;
      return true;
    }
  }

  return false;
}

/**
 *  FE4.2：查表数据也走分页端点
 *
 * <p>原来这里走的是 {@code /database/sql/execute} + 手写 LIMIT，
 * 那条路径绕开了 B0 的硬上限保护，且拿不到 {@code truncated} 标志。</p>
 */
async function loadTableData(tableName: string) {
  if (!selectedConnectionId.value) return;
  executing.value = true;
  // 恒定取第 1 页（SQL 里写死了 LIMIT），所以分页状态要同步复位
  resetPaging();
  try {
    // 表名来自对象树，但仍拼进 SQL 交给后端执行，先做标识符白名单校验挡住注入
    const sql = `SELECT * FROM ${assertSafeSqlIdentifier(tableName)} LIMIT ${Number(resultPagination.pageSize) || 100}`;
    const r = await fetchExecuteQueryPaged({
      connectionId: selectedConnectionId.value,
      sql,
      pageNum: 1,
      pageSize: resultPagination.pageSize
    });
    // 恒取第 1 页，收敛信号无需处理（pageNum 固定为 1，不会越界）
    applyPagedResult(r);
    activeSql.value = sql;
  } catch {
    message.error('加载表数据失败');
  } finally {
    executing.value = false;
  }
}

/** 插入 SQL 模板文本 */
function insertTemplate(sql: string) {
  activeSql.value = sql;
}

/**
 *  FE4.4：执行入口 —— 先预览再执行
 *
 * <p>只读语句（SELECT）直接执行，不必打断；任何会改数据/改结构的语句
 * 先弹 {@link SqlPreviewDialog}，让用户看清语句原文再确认。</p>
 */
function executeSql() {
  if (!selectedConnectionId.value) {
    message.warning('请先选择数据库连接');
    return;
  }
  const sql = activeSql.value;
  if (!sql.trim()) {
    message.warning('请输入SQL语句');
    return;
  }

  const analysis = analyzeSql(sql);
  // 20261112-chenweihua：执行入口原先无权限点（审计 M7），确认框只是 UX 不是安全边界。
  // SELECT 走查询权限，其余（DML/DDL/DCL）走执行权限，与后端 SqlEditorController 对齐
  const neededPerm = analysis.kind === 'select' ? DB_PERM.SQL_QUERY : DB_PERM.SQL_EXECUTE;
  if (!hasAuth(neededPerm)) {
    message.warning('无对应的 SQL 操作权限');
    return;
  }
  if (!analysis.requiresConfirm) {
    doExecute(sql);
    return;
  }

  pendingSql.value = sql;
  previewVisible.value = true;
}

/** 用户在预览框里点了「确认执行」 */
function onPreviewConfirm() {
  previewVisible.value = false;
  doExecute(pendingSql.value);
}

/**
 *  只读语句走分页端点执行
 *
 * <p>单独抽出来是为了让 {@link doExecute} 的圈复杂度回到门禁阈值内 ——
 * 里面既要处理分页收敛重取、又要处理 DML/DDL 的 execute 分支，揉在一起会超限。</p>
 */
async function executeSelectPaged(sql: string) {
  const r = await fetchExecuteQueryPaged({
    connectionId: selectedConnectionId.value!,
    sql,
    pageNum: resultPagination.page,
    pageSize: resultPagination.pageSize
  });
  if (!r.success) {
    queryMessage.value = r.message || r.errorMessage || '执行失败';
    return;
  }
  // 越界页被收敛成真实末页 → 按新页码再取一次，否则表格停留在越界页的空行上。
  //    不会无限递归：收敛后 lastPage 的请求要么读满（不收敛）要么就是末页（不收敛）。
  if (applyPagedResult(r)) {
    await executeSelectPaged(sql);
  }
}

/**
 * 真正发请求
 *
 * @param sql 要执行的 SQL
 * @param isPaging 是否只是翻页。翻页必须保留当前 {@code resultPagination.page}，
 *   否则每点一次「下一页」都会被重置回第 1 页，分页器等于摆设。
 */
async function doExecute(sql: string, isPaging = false) {
  if (!isPaging) {
    resetPaging();
  }
  executing.value = true;
  queryResult.value = null;
  queryMessage.value = '';
  executionTime.value = null;
  affectedRows.value = null;
  explainResult.value = null;
  showExplain.value = false;
  resultTruncated.value = false;
  truncatedRows.value = null;

  const startTime = Date.now();

  try {
    // 只读语句走分页端点（能被硬上限保护）；
    //    DML/DDL 必须走 execute，否则分页端点的 SqlValidator 会直接拒掉。
    const analysis = analyzeSql(sql);
    if (analysis.kind === 'select') {
      await executeSelectPaged(sql);
      executionTime.value = Date.now() - startTime;
    } else {
      // fetchExecuteSql 走 request()，返回的是 flat 包装 {data, error, response}，
      //    真正的 SqlExecuteResult 在 .data 里。不解构的话 result.success 恒为 undefined，
      //    表现为「DML/DDL 一执行就报失败」。
      const { data: result } = await fetchExecuteSqlRaw(sql);
      executionTime.value = Date.now() - startTime;
      if (result?.success) {
        if (result.data) {
          queryResult.value = result.data;
          // 非分页端点：后端一次性返回全部行，行数即总数
          confirmedTotal.value = result.data.total || result.data.rows?.length || 0;
        } else if (result.affectedRows !== undefined) {
          affectedRows.value = result.affectedRows;
          queryMessage.value = `执行成功，影响 ${result.affectedRows} 行`;
        }
      } else {
        queryMessage.value = result?.message || '执行失败';
      }
    }

    if (activeTab.value) activeTab.value.dirty = false;
    loadHistory();
    if (analysis.kind === 'select') {
      objectTreeRef.value?.refresh?.();
    }
  } catch {
    queryMessage.value = 'SQL执行失败';
    executionTime.value = Date.now() - startTime;
  } finally {
    executing.value = false;
  }
}

/** DML/DDL 执行（走 execute 端点 —— 分页端点的 SqlValidator 会拒掉非 SELECT） */
async function fetchExecuteSqlRaw(sql: string) {
  return fetchExecuteSql({
    connectionId: selectedConnectionId.value!,
    sql,
    returnResult: true,
    maxRows: resultPagination.pageSize
  });
}

/** 翻页 —— 重新查一次，而不是前端切片（否则分页只是假的） */
async function handlePageChange(page: number) {
  resultPagination.page = page;
  const sql = activeSql.value;
  if (sql.trim() && analyzeSql(sql).kind === 'select' && selectedConnectionId.value) {
    // isPaging=true：翻页不能把页码重置回第 1 页
    await doExecute(sql, true);
  }
}

/**
 *  FE4.3：改每页行数 —— 必须回到第 1 页并重查
 *
 * <p>原先只写了 {@code resultPagination.pageSize = size}，既不回第 1 页也不重新请求，
 * 结果页码与实际每页行数对不上（改成 10 行/页却仍停在「第 30 页」）。</p>
 */
async function handlePageSizeChange(size: number) {
  resultPagination.pageSize = size;
  resetPaging();
  const sql = activeSql.value;
  if (sql.trim() && analyzeSql(sql).kind === 'select' && selectedConnectionId.value) {
    await doExecute(sql, true);
  }
}

/** EXPLAIN 分析 */
async function explainSql() {
  if (!selectedConnectionId.value) {
    message.warning('请先选择数据库连接');
    return;
  }
  const sql = activeSql.value;
  if (!sql.trim()) {
    message.warning('请输入SQL语句');
    return;
  }
  executing.value = true;
  try {
    const { data } = await fetchExplainSql({
      connectionId: selectedConnectionId.value,
      sql: sql.trim().startsWith('EXPLAIN') ? sql : `EXPLAIN ${sql}`,
      format: 'TRADITIONAL'
    });
    // 两层壳：外层是 flat 包装（.data），内层是 fetchExplainSql 自己声明的
    //    `{ data: SqlResultData, raw }`。只取一层的话 explainResult 拿到的是
    //    {data, raw} 而不是结果集，EXPLAIN 面板永远空白。
    explainResult.value = data?.data ?? null;
    showExplain.value = true;
    message.success('EXPLAIN 分析完成');
  } catch {
    message.error('EXPLAIN 失败');
  } finally {
    executing.value = false;
  }
}

async function loadHistory() {
  if (!selectedConnectionId.value) return;
  try {
    const { data } = await fetchUserSqlHistory(20);
    historyList.value = pickList(data) as SqlHistory[];
  } catch (error) {
    // 失败保留空列表；全局错误提示由请求层统一弹出，这里只留痕
    console.warn('[database-sql] 加载 SQL 历史失败', error);
  }
}

function useHistorySql(history: SqlHistory) {
  activeSql.value = history.sql || '';
}

async function clearHistory() {
  try {
    await fetchUserSqlHistory(0);
    historyList.value = [];
    message.success('已清空');
  } catch {
    message.error('清空失败');
  }
}

function openConfigModal() {
  configFormData.value = { type: 'mysql' };
  configModalVisible.value = true;
  nextTick(() => configFormRef.value?.initDefaults());
}

async function handleConfigSave() {
  try {
    await configFormRef.value?.validate();
  } catch {
    return;
  }
  configSaving.value = true;
  try {
    // 表单校验通过后 name/type 必填项已存在；Partial 仅为弹窗初始态，这里按保存契约断言
    await fetchSaveConnection(configFormData.value as SaveConnectionParams);
    message.success('保存成功');
    configModalVisible.value = false;
    loadConnections();
  } catch {
    message.error('保存失败');
  } finally {
    configSaving.value = false;
  }
}

function handleNewTable() {
  openTableDesigner('create');
}
function openTableDesigner(mode: 'create' | 'edit') {
  tableDesignerMode.value = mode;
  tableDesignerVisible.value = true;
}
function handleEditCurrentTable() {
  if (!selectedTable.value) {
    message.warning('请先在左侧选择表');
    return;
  }
  openTableDesigner('edit');
}

function openImportExport() {
  importExportVisible.value = true;
}

watch(selectedConnectionId, () => {
  if (selectedConnectionId.value) {
    loadTables();
    loadHistory();
    tabs.value.forEach(t => {
      t.connectionId = selectedConnectionId.value;
    });
  }
});

onMounted(() => {
  loadConnections();
});
</script>

<template>
  <div class="sql-execute">
    <!-- 顶部工具栏 -->
    <div class="toolbar card">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-12px">
          <NButton size="small" @click="router.push('/database')">
            <template #icon>
              <NIcon aria-hidden="true"><i class="i-material-symbols-arrow-back" /></NIcon>
            </template>
            返回
          </NButton>
          <span class="text-16px font-medium">SQL执行器</span>
          <NSelect
            v-model:value="selectedConnectionId"
            :options="connectionOptions"
            placeholder="选择数据库连接"
            style="width: 240px"
            clearable
          />
          <NTag v-if="selectedConnection" :bordered="false" type="info">
            {{ DATABASE_TYPE_LABELS[selectedConnection.type!] }}
          </NTag>
          <NTag v-if="selectedTable" :bordered="false" type="success">
            <NIcon aria-hidden="true"><i class="i-material-symbols-table" /></NIcon>
            {{ selectedTable.name }}
          </NTag>
        </div>

        <NSpace>
          <NButton size="small" @click="openConfigModal">
            <template #icon>
              <NIcon aria-hidden="true"><i class="i-material-symbols-settings" /></NIcon>
            </template>
            连接配置
          </NButton>
          <NButton size="small" :disabled="!selectedConnectionId" @click="openImportExport">
            <template #icon>
              <NIcon aria-hidden="true"><i class="i-material-symbols-swap-vert" /></NIcon>
            </template>
            导入/导出
          </NButton>
          <!--
             FE4.6 已移除：备份/转存、定时任务、数据报表、收藏的查询、服务器监控、用户管理
            这 6 个入口对应的弹框与后端接口全部不存在（后端只有 conn/export/log/sql 四个 Controller）。
            备份能力改由 flowengine-admin 的 SysDatabaseBackupScheduler 承担，走系统菜单进入。
            原则：宁可没有，不要有假按钮。
          -->
        </NSpace>
      </div>
    </div>

    <div class="main-content">
      <!-- 左侧对象树：标题与刷新由 ObjectTree 自己出，页面只放页面级动作 -->
      <div class="side-panel left-panel card">
        <ObjectTree
          ref="objectTreeRef"
          :connection-id="selectedConnectionId"
          @select="onObjectSelect"
          @refresh="loadTables"
          @view-ddl="onViewDdl"
        >
          <template #action>
            <NButton
              v-if="canDesignTable"
              size="tiny"
              quaternary
              :disabled="!selectedConnectionId"
              aria-label="新建表"
              title="新建表"
              @click="handleNewTable"
            >
              <template #icon>
                <NIcon aria-hidden="true"><i class="i-material-symbols-add" /></NIcon>
              </template>
            </NButton>
          </template>
        </ObjectTree>
      </div>

      <!-- 中间区域 -->
      <div class="center-panel">
        <!-- SQL 编辑器（带多标签） -->
        <div class="editor-section card">
          <!--
             20261014：原本这里塞了两个 SqlEditor —— 第一个只为借用它的工具栏，
            再用 display: none !important 把 .editor-content / .editor-status 抹掉、
            强行把高度压到 36px，跟标签栏拼在一行。代价是同一个 activeSql 上挂了两个
            CodeMirror 实例，靠 v-model 互相回写，且工具栏与编辑器分属两个组件，
            样式只能靠 !important 互相盖。现在只保留一个完整实例，标签栏独占一行。
          -->
          <QueryTabs
            v-model="activeTabId"
            :tabs="tabs"
            @new-tab="newTab"
            @close-tab="closeTab"
            @rename-tab="renameTab"
            @clone-tab="cloneTab"
          />
          <SqlEditor v-model="activeSql" :toolbar-visible="true" @execute="executeSql" @insert="insertTemplate" />
        </div>

        <!-- 结果区域 -->
        <div class="result-section card">
          <div v-if="executionTime !== null" class="execution-info mb-12px">
            <NTag v-if="queryMessage" :type="affectedRows !== null ? 'success' : 'info'">
              {{ queryMessage }}
            </NTag>
            <NTag v-else-if="queryResult" type="success">查询成功</NTag>
            <NTag v-else type="error">执行失败</NTag>
            <span class="ml-12px text-12px text-gray-500">耗时: {{ executionTime }}ms</span>
            <span v-if="affectedRows !== null" class="ml-12px text-12px text-gray-500">
              影响行数: {{ affectedRows }}
            </span>
            <NButton
              v-if="explainResult"
              size="tiny"
              :type="showExplain ? 'primary' : 'default'"
              @click="showExplain = !showExplain"
            >
              {{ showExplain ? '显示结果' : '显示 EXPLAIN' }}
            </NButton>
            <NButton size="tiny" :disabled="!activeSql" :loading="executing" @click="explainSql">
              <template #icon>
                <NIcon aria-hidden="true"><i class="i-material-symbols-query-stats" /></NIcon>
              </template>
              EXPLAIN
            </NButton>
          </div>

          <NAlert
            v-if="queryMessage && !queryResult && affectedRows === null && !showExplain"
            type="error"
            class="mb-12px"
          >
            {{ queryMessage }}
          </NAlert>

          <div v-if="!showExplain">
            <!-- FE4.2：截断提示必须置于表格之上，用户先看到警告再看数据 -->
            <ResultTruncatedAlert
              :truncated="resultTruncated"
              :shown-rows="queryResult?.rows?.length || 0"
              :truncated-rows="truncatedRows"
              :loading="executing"
              @refine="doExecute(activeSql)"
            />

            <!-- FE4.5：限行导出 -->
            <ResultExportBar :connection-id="selectedConnectionId" :sql="activeSql" class="mb-12px" />

            <ResultTable
              :data="queryResult"
              :loading="executing"
              :total="confirmedTotal ?? 0"
              :page="resultPagination.page"
              :page-size="resultPagination.pageSize"
              :truncated="resultTruncated"
              @page-change="handlePageChange"
              @page-size-change="handlePageSizeChange"
            />
          </div>
          <div v-else>
            <NAlert type="info" :show-icon="true" class="mb-12px">EXPLAIN 分析（执行计划）</NAlert>
            <ResultTable :data="explainResult" :loading="false" />
          </div>
        </div>
      </div>

      <!-- 右侧历史 + 表操作 -->
      <div class="side-panel right-panel card">
        <div class="panel-header">
          <span class="panel-title">执行历史</span>
          <NSpace :size="4">
            <NPopconfirm @positive-click="clearHistory">
              <template #trigger>
                <NButton text size="small">
                  <NIcon aria-hidden="true"><i class="i-material-symbols-delete-outline" /></NIcon>
                </NButton>
              </template>
              <template #default><span>确定清空历史记录？</span></template>
            </NPopconfirm>
          </NSpace>
        </div>

        <NScrollbar style="max-height: calc(100vh - 360px)">
          <div class="history-list">
            <div
              v-for="(history, index) in historyList"
              :key="index"
              class="history-item"
              role="button"
              tabindex="0"
              @click="useHistorySql(history)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="history-sql">{{ history.sql }}</div>
              <div class="history-info">
                <NTag :type="history.status === 'success' ? 'success' : 'error'" size="tiny">
                  {{ history.status === 'success' ? '成功' : '失败' }}
                </NTag>
                <span class="text-10px text-gray-400">{{ history.executionTime }}ms</span>
              </div>
            </div>
            <NEmpty v-if="!historyList.length" description="暂无历史记录" size="small" />
          </div>
        </NScrollbar>

        <NDivider />
        <div class="panel-header">
          <span class="panel-title">表操作</span>
        </div>
        <NSpace vertical size="small">
          <NButton v-if="canDesignTable" size="small" block :disabled="!selectedTable" @click="handleEditCurrentTable">
            <template #icon>
              <NIcon aria-hidden="true"><i class="i-material-symbols-edit" /></NIcon>
            </template>
            设计表
          </NButton>
          <NButton size="small" block :disabled="!selectedTable" @click="loadTableData(selectedTable!.name)">
            <template #icon>
              <NIcon aria-hidden="true"><i class="i-material-symbols-table-view" /></NIcon>
            </template>
            预览数据
          </NButton>
          <!--
             FE4.6 已移除：清空表、删除表、新建表
            三者都调 /database/object/table/{truncate,drop,create}，后端无该 Controller（属 B1 待上线）。
            表设计器入口已按 database:object:* 权限串加了 v-if，无权限时整体隐藏。
            另：数据浏览页（FE5.2）提供了行级删除/新增入口，等 B2 上线后从那边走。
          -->
        </NSpace>
      </div>
    </div>

    <!-- 连接配置弹框 -->
    <NModal
      v-model:show="configModalVisible"
      preset="card"
      title="数据库连接配置"
      style="width: 700px"
      :segmented="{ content: true, footer: true }"
    >
      <ConnectionForm ref="configFormRef" v-model="configFormData" />
      <template #footer>
        <NSpace justify="end">
          <NButton @click="configModalVisible = false">取消</NButton>
          <NButton type="primary" :loading="configSaving" @click="handleConfigSave">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 表设计器弹框 -->
    <TableDesigner
      v-model:visible="tableDesignerVisible"
      :connection-id="selectedConnectionId"
      :table-name="selectedTable?.name"
      :mode="tableDesignerMode"
      @success="() => objectTreeRef?.refresh?.()"
    />

    <!-- 20261013-chenweihua（F4.2）：建表语句查看 -->
    <DdlViewerDialog
      v-model:show="ddlViewerVisible"
      :connection-id="selectedConnectionId ?? ''"
      :table-name="ddlViewerTarget.tableName"
      :schema="ddlViewerTarget.schema"
    />

    <!-- 导入/导出弹框 -->
    <ImportExportDialog
      v-model:visible="importExportVisible"
      :connection-id="selectedConnectionId"
      :database-name="selectedConnection?.database"
      :tables="tableList.map(t => t.name || '').filter(Boolean)"
    />

    <!-- FE4.4：先预览 SQL 再执行 -->
    <SqlPreviewDialog
      v-model:visible="previewVisible"
      :sql="pendingSql"
      title="请确认将要执行的 SQL"
      :loading="executing"
      @confirm="onPreviewConfirm"
    />
  </div>
</template>

<style scoped>
.sql-execute {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
  background: var(--fill-2);
}

/** 通用卡片样式 */
.card {
  background: var(--surface-bg-color);
  border-radius: 8px;
  box-shadow: var(--shadow-1);
  border: 1px solid color-mix(in srgb, var(--line-color) 75%, transparent);
}

.toolbar {
  margin: 12px 12px 0 12px;
  padding: 10px 14px;
  flex-shrink: 0;
}

.main-content {
  display: flex;
  flex: 1;
  gap: 12px;
  padding: 12px;
  overflow: hidden;
  min-height: 0;
}

.side-panel {
  /* 与数据浏览页的左侧栏同宽：两个页面来回切时树不左右跳 */
  width: 280px;
  flex-shrink: 0;
  /* 与数据浏览页同一组内边距，两个页面切换时树的位置不动 */
  padding: 10px 12px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
  padding-bottom: 8px;
  border-bottom: 1px solid color-mix(in srgb, var(--line-color) 60%, transparent);
}

/* 与 ObjectTree 的 .tree-title 同一套语言：小竖条 + 600 字重 */
.panel-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  font-size: 13px;
  color: var(--text-1);
}

.panel-title::before {
  content: '';
  width: 3px;
  height: 12px;
  border-radius: 2px;
  background: var(--n-primary-color);
}

.center-panel {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  gap: 12px;
  min-width: 0;
}

.editor-section {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  overflow: hidden;
}

/* 编辑器区与结果区之间留呼吸；卡片内部不再各画一遍边框 */
.editor-section :deep(.editor-toolbar) {
  border-bottom: 1px solid var(--line-color);
}

.result-section {
  flex: 1;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  padding: 12px;
  min-height: 0;
}
.execution-info {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.history-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.history-item {
  padding: 7px 9px;
  background: var(--hover-bg-color);
  border: 1px solid transparent;
  border-radius: 6px;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease;
}

.history-item:hover {
  background: var(--active-bg-color);
  border-color: var(--line-color);
}

.history-sql {
  font-family: var(--font-mono);
  font-size: 12px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-bottom: 2px;
}

.history-info {
  display: flex;
  align-items: center;
  gap: 6px;
}

.font-mono {
  font-family: var(--font-mono);
}

.text-12px {
  font-size: 12px;
}
.text-10px {
  font-size: 10px;
}
.text-16px {
  font-size: 16px;
}
.font-medium {
  font-weight: 500;
}
.mb-12px {
  margin-bottom: 12px;
}
.ml-12px {
  margin-left: 12px;
}
.text-gray-500 {
  color: var(--text-2);
}
.text-gray-400 {
  color: var(--text-3);
}
.flex {
  display: flex;
}
.items-center {
  align-items: center;
}
.justify-between {
  justify-content: space-between;
}
.gap-12px {
  gap: 12px;
}
.cursor-pointer {
  cursor: pointer;
}
.truncate {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.w-full {
  width: 100%;
}
</style>
