<script setup lang="ts">
/**
 * SQL执行器主页面（Navicat 17 风格完整版）
 * 功能：
 * - 数据库对象树（表/视图/函数/存储过程/触发器）
 * - 多标签查询窗口
 * - 代码补全 / 语法高亮 / 格式化 / 模板 / 大小写
 * - 查询收藏
 * - 数据导入/导出（Excel/CSV/SQL/JSON）
 * - 表设计（字段/索引/外键/字符集/存储引擎）
 * - 备份/转存/恢复
 * - 定时任务
 * - 数据报表
 * - EXPLAIN 分析
 * - 服务器监控（状态/变量/进程/数据库）
 * - 用户管理
 * - 数据库连接配置
 */
import { computed, h, nextTick, onMounted, provide, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NDivider,
  NEmpty,
  NIcon,
  NInput,
  NModal,
  NPopconfirm,
  NScrollbar,
  NSelect,
  NSpace,
  NSpin,
  NTag,
  NTooltip,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  assertSafeSqlIdentifier,
  fetchDropTable,
  fetchEnabledConnections,
  fetchExecuteSql,
  fetchExplainSql,
  fetchSaveConnection,
  fetchSaveSavedQuery,
  fetchTableList,
  fetchTruncateTable
} from '@/service/api/database';
import {
  DATABASE_TYPE_LABELS,
  type DatabaseConnection,
  type SqlHistory,
  type SqlResultData,
  type TableInfo
} from '../types';
import SqlEditor from '../components/SqlEditor.vue';
import ResultTable from '../components/ResultTable.vue';
import ConnectionForm from '../components/ConnectionForm.vue';
import ObjectTree from '../components/ObjectTree.vue';
import TableDesigner from '../components/TableDesigner.vue';
import ImportExportDialog from '../components/ImportExportDialog.vue';
import BackupDialog from '../components/BackupDialog.vue';
import ScheduledTaskDialog from '../components/ScheduledTaskDialog.vue';
import ReportDialog from '../components/ReportDialog.vue';
import QueryTabs from '../components/QueryTabs.vue';
import SavedQueryDialog from '../components/SavedQueryDialog.vue';
import ServerMonitorDialog from '../components/ServerMonitorDialog.vue';
import UserManagerDialog from '../components/UserManagerDialog.vue';

defineOptions({
  name: 'DatabaseSql'
});

const route = useRoute();
const router = useRouter();
const message = useMessage();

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
  const t = tabs.value.find(t => t.id === payload.id);
  if (t) {
    t.name = payload.name;
    t.dirty = false;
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
const executing = ref(false);

/** 连接列表 */
const connectionList = ref<DatabaseConnection[]>([]);
const selectedConnectionId = ref<string | null>(null);

const selectedConnection = computed(() => connectionList.value.find(c => c.id === selectedConnectionId.value));

/** 选中的表 */
const selectedTable = ref<{ type: string; name: string; schema?: string } | null>(null);

/** 表列表 */
const tableList = ref<TableInfo[]>([]);

/** 查询结果 */
const queryResult = ref<SqlResultData | null>(null);
const queryMessage = ref('');
const executionTime = ref<number | null>(null);
const affectedRows = ref<number | null>(null);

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
const backupVisible = ref(false);
const scheduleVisible = ref(false);
const reportVisible = ref(false);
const savedQueryVisible = ref(false);
const monitorVisible = ref(false);
const userManagerVisible = ref(false);

const objectTreeRef = ref();

/** 结果分页 */
const resultPagination = reactive({ page: 1, pageSize: 50, total: 0 });

/** 连接选项 */
const connectionOptions = computed(() =>
  connectionList.value.map(conn => ({
    label: `${conn.name} (${DATABASE_TYPE_LABELS[conn.type!] || conn.type})`,
    value: conn.id
  }))
);

async function loadConnections() {
  try {
    const result = await fetchEnabledConnections();
    const arr = Array.isArray(result)
      ? result
      : Array.isArray((result as any)?.list)
        ? (result as any).list
        : Array.isArray((result as any)?.rows)
          ? (result as any).rows
          : Array.isArray((result as any)?.data)
            ? (result as any).data
            : [];

    connectionList.value = arr;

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
    const result = await fetchTableList({ connectionId: selectedConnectionId.value });
    tableList.value = result;
  } catch {}
}

function onObjectSelect(payload: { type: string; name: string; schema?: string }) {
  if (payload.type === 'table') {
    selectedTable.value = payload;
    if (selectedConnectionId.value) loadTableData(payload.name);
  } else {
    message.info(`点击了 ${payload.type}: ${payload.name}`);
  }
}

async function loadTableData(tableName: string) {
  if (!selectedConnectionId.value) return;
  executing.value = true;
  try {
    // 表名来自对象树，但仍拼进 SQL 交给后端执行，先做标识符白名单校验挡住注入
    const sql = `SELECT * FROM ${assertSafeSqlIdentifier(tableName)} LIMIT ${Number(resultPagination.pageSize) || 100}`;
    const result = await fetchExecuteSql({
      connectionId: selectedConnectionId.value,
      sql,
      returnResult: true,
      maxRows: resultPagination.pageSize
    });
    if (result.success && result.data) {
      queryResult.value = result.data;
      resultPagination.total = result.data.total || result.data.rows?.length || 0;
      activeSql.value = sql;
    } else {
      message.warning(result.message || '加载表数据失败');
    }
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

async function executeSql() {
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
  queryResult.value = null;
  queryMessage.value = '';
  executionTime.value = null;
  affectedRows.value = null;
  explainResult.value = null;
  showExplain.value = false;

  const startTime = Date.now();

  try {
    const result = await fetchExecuteSql({
      connectionId: selectedConnectionId.value,
      sql,
      returnResult: true,
      maxRows: resultPagination.pageSize
    });

    executionTime.value = Date.now() - startTime;

    if (result.success) {
      if (result.data) {
        queryResult.value = result.data;
        resultPagination.total = result.data.total || result.data.rows?.length || 0;
      } else if (result.affectedRows !== undefined) {
        affectedRows.value = result.affectedRows;
        queryMessage.value = `执行成功，影响 ${result.affectedRows} 行`;
      }
    } else {
      queryMessage.value = result.message || '执行失败';
    }

    if (activeTab.value) activeTab.value.dirty = false;
    loadHistory();
    if (result.data && sql.toLowerCase().includes('from')) {
      objectTreeRef.value?.refresh?.();
    }
  } catch {
    queryMessage.value = 'SQL执行失败';
    executionTime.value = Date.now() - startTime;
  } finally {
    executing.value = false;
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
    const result = await fetchExplainSql({
      connectionId: selectedConnectionId.value,
      sql: sql.trim().startsWith('EXPLAIN') ? sql : `EXPLAIN ${sql}`,
      format: 'TRADITIONAL'
    });
    explainResult.value = result.data;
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
    const result = await fetchUserSqlHistory(20);
    historyList.value = result || [];
  } catch {}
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
    await fetchSaveConnection(configFormData.value as DatabaseConnection);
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
async function handleDropTable() {
  if (!selectedTable.value || !selectedConnectionId.value) {
    message.warning('请先在左侧选择表');
    return;
  }
  try {
    await fetchDropTable({ connectionId: selectedConnectionId.value, tableName: selectedTable.value.name });
    message.success('删除成功');
    objectTreeRef.value?.refresh?.();
  } catch {
    message.error('删除失败');
  }
}
async function handleTruncateTable() {
  if (!selectedTable.value || !selectedConnectionId.value) {
    message.warning('请先在左侧选择表');
    return;
  }
  try {
    await fetchTruncateTable({ connectionId: selectedConnectionId.value, tableName: selectedTable.value.name });
    message.success('清空成功');
  } catch {
    message.error('清空失败');
  }
}

/** 收藏 SQL */
async function handleSaveAsQuery() {
  if (!activeSql.value.trim()) {
    message.warning('SQL 为空');
    return;
  }
  const name = window.prompt('请输入保存名称', activeTab.value?.name || '新建查询');
  if (!name) return;
  const folder = window.prompt('分组（可选）', '');
  try {
    await fetchSaveSavedQuery({
      name,
      sql: activeSql.value,
      folder: folder || undefined,
      tags: []
    });
    message.success('收藏成功');
  } catch {
    message.error('保存失败');
  }
}

/** 使用已保存的查询 */
function useSavedQuery(payload: { sql: string; name: string }) {
  activeSql.value = payload.sql;
  message.success(`已加载：${payload.name}`);
}

function openImportExport() {
  importExportVisible.value = true;
}
function openBackup() {
  backupVisible.value = true;
}
function openSchedule() {
  scheduleVisible.value = true;
}
function openReport() {
  reportVisible.value = true;
}
function openSavedQuery() {
  savedQueryVisible.value = true;
}
function openMonitor() {
  monitorVisible.value = true;
}
function openUserManager() {
  userManagerVisible.value = true;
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

async function fetchUserSqlHistory(_limit: number) {
  // 兼容旧引用，避免未使用告警
  return historyList.value;
}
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
              <NIcon aria-hidden="true"><i class="i-material-symbols-import-export" /></NIcon>
            </template>
            导入/导出
          </NButton>
          <NButton size="small" :disabled="!selectedConnectionId" @click="openBackup">
            <template #icon>
              <NIcon aria-hidden="true"><i class="i-material-symbols-backup" /></NIcon>
            </template>
            备份/转存
          </NButton>
          <NButton size="small" @click="openSchedule">
            <template #icon>
              <NIcon aria-hidden="true"><i class="i-material-symbols-schedule" /></NIcon>
            </template>
            定时任务
          </NButton>
          <NButton size="small" :disabled="!selectedConnectionId" @click="openReport">
            <template #icon>
              <NIcon aria-hidden="true"><i class="i-material-symbols-bar-chart" /></NIcon>
            </template>
            数据报表
          </NButton>
          <NButton size="small" @click="openSavedQuery">
            <template #icon>
              <NIcon aria-hidden="true"><i class="i-material-symbols-bookmark" /></NIcon>
            </template>
            收藏的查询
          </NButton>
          <NButton size="small" :disabled="!selectedConnectionId" @click="openMonitor">
            <template #icon>
              <NIcon aria-hidden="true"><i class="i-material-symbols-monitor-heart" /></NIcon>
            </template>
            服务器监控
          </NButton>
          <NButton size="small" :disabled="!selectedConnectionId" @click="openUserManager">
            <template #icon>
              <NIcon aria-hidden="true"><i class="i-material-symbols-manage-accounts" /></NIcon>
            </template>
            用户管理
          </NButton>
        </NSpace>
      </div>
    </div>

    <div class="main-content">
      <!-- 左侧对象树 -->
      <div class="side-panel left-panel card">
        <div class="panel-header">
          <span class="panel-title">对象</span>
          <NSpace :size="4">
            <NButton text size="small" :disabled="!selectedConnectionId" @click="handleNewTable">
              <NIcon aria-hidden="true"><i class="i-material-symbols-add" /></NIcon>
            </NButton>
          </NSpace>
        </div>
        <ObjectTree
          ref="objectTreeRef"
          :connection-id="selectedConnectionId"
          @select="onObjectSelect"
          @refresh="loadTables"
        />
      </div>

      <!-- 中间区域 -->
      <div class="center-panel">
        <!-- SQL 编辑器（带多标签） -->
        <div class="editor-section card">
          <!-- 标签页和工具栏在同一行 -->
          <div class="editor-tab-toolbar-row">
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
          <!-- 编辑器内容（不含工具栏） -->
          <SqlEditor v-model="activeSql" :toolbar-visible="false" @execute="executeSql" />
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
            <NButton size="tiny" :disabled="!activeSql" @click="handleSaveAsQuery">
              <template #icon>
                <NIcon aria-hidden="true"><i class="i-material-symbols-bookmark-add" /></NIcon>
              </template>
              收藏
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
            <ResultTable
              :data="queryResult"
              :loading="executing"
              :total="resultPagination.total"
              :page="resultPagination.page"
              :page-size="resultPagination.pageSize"
              @page-change="resultPagination.page = $event"
              @page-size-change="resultPagination.pageSize = $event"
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
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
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
          <NButton size="small" block :disabled="!selectedTable" @click="handleEditCurrentTable">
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
          <NPopconfirm :disabled="!selectedTable" @positive-click="handleTruncateTable">
            <template #trigger>
              <NButton size="small" block :disabled="!selectedTable">
                <template #icon>
                  <NIcon aria-hidden="true"><i class="i-material-symbols-cleaning-services" /></NIcon>
                </template>
                清空表
              </NButton>
            </template>
            <template #default>
              <span>确定清空表 {{ selectedTable?.name }} 的所有数据？此操作不可恢复！</span>
            </template>
          </NPopconfirm>
          <NPopconfirm :disabled="!selectedTable" @positive-click="handleDropTable">
            <template #trigger>
              <NButton size="small" block type="error" :disabled="!selectedTable">
                <template #icon>
                  <NIcon aria-hidden="true"><i class="i-material-symbols-delete" /></NIcon>
                </template>
                删除表
              </NButton>
            </template>
            <template #default>
              <span>确定删除表 {{ selectedTable?.name }}？此操作不可恢复！</span>
            </template>
          </NPopconfirm>
          <NButton size="small" block :disabled="!selectedConnectionId" @click="handleNewTable">
            <template #icon>
              <NIcon aria-hidden="true"><i class="i-material-symbols-add-circle" /></NIcon>
            </template>
            新建表
          </NButton>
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

    <!-- 导入/导出弹框 -->
    <ImportExportDialog
      v-model:visible="importExportVisible"
      :connection-id="selectedConnectionId"
      :database-name="selectedConnection?.database"
      :tables="tableList.map(t => t.name || '').filter(Boolean)"
    />

    <!-- 备份/转存弹框 -->
    <BackupDialog
      v-model:visible="backupVisible"
      :connection-id="selectedConnectionId"
      :database-name="selectedConnection?.database"
    />

    <!-- 定时任务弹框 -->
    <ScheduledTaskDialog v-model:visible="scheduleVisible" :connection-id="selectedConnectionId" />

    <!-- 数据报表弹框 -->
    <ReportDialog v-model:visible="reportVisible" :connection-id="selectedConnectionId" />

    <!-- 收藏的查询 -->
    <SavedQueryDialog v-model:visible="savedQueryVisible" @use="useSavedQuery" />

    <!-- 服务器监控 -->
    <ServerMonitorDialog v-model:visible="monitorVisible" :connection-id="selectedConnectionId" />

    <!-- 用户管理 -->
    <UserManagerDialog v-model:visible="userManagerVisible" :connection-id="selectedConnectionId" />
  </div>
</template>

<style scoped>
.sql-execute {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
  background: var(--body-color);
}

/** 通用卡片样式 */
.card {
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  box-shadow:
    0 1px 3px rgba(0, 0, 0, 0.04),
    0 1px 2px rgba(0, 0, 0, 0.06);
  border: 1px solid var(--border-color);
}

.toolbar {
  margin: 12px 12px 0 12px;
  padding: 12px 16px;
  flex-shrink: 0;
}
.toolbar.card {
  /* 顶部也用卡片样式 */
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
  width: 260px;
  flex-shrink: 0;
  padding: 8px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.side-panel.card {
  /* 白底卡片 */
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--border-color);
}

.panel-title {
  font-weight: 500;
  font-size: 13px;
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
.editor-section.card {
  /* 白底卡片 */
}

.editor-tab-toolbar-row {
  display: flex;
  align-items: stretch;
  flex-shrink: 0;
  overflow: hidden;
  border-bottom: 1px solid var(--border-color);
}

/* 工具栏行中的 SqlEditor 只显示工具栏，不显示 textarea 和状态栏 */
.editor-tab-toolbar-row :deep(.editor-content),
.editor-tab-toolbar-row :deep(.editor-status) {
  display: none !important;
}

/* 工具栏行中的 SqlEditor 高度与 QueryTabs 对齐 */
.editor-tab-toolbar-row > :deep(.sql-editor) {
  height: 36px;
}

/* 工具栏行中工具栏去掉底部边框 */
.editor-tab-toolbar-row :deep(.editor-toolbar) {
  height: 36px;
  border-bottom: none;
}

.result-section {
  flex: 1;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  padding: 12px;
  min-height: 0;
}
.result-section.card {
  /* 白底卡片 */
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
  padding: 6px 8px;
  background: var(--hover-color);
  border-radius: 4px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.history-item:hover {
  background: var(--active-color);
}

.history-sql {
  font-family: 'Monaco', 'Menlo', 'Courier New', monospace;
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
  font-family: 'Monaco', 'Menlo', 'Courier New', monospace;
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
  color: #6b7280;
}
.text-gray-400 {
  color: #9ca3af;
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
