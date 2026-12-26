<script setup lang="ts">
/**
 * 20261013-chenweihua: 数据浏览页（FE5.2，行级）
 *
 * <p>交互链路：左侧选表 → 右侧分页看数据 → 改单元格 → <b>预览将要执行的 SQL</b>
 * → 在对话框里确认 → 应用 → 数据生效。</p>
 *
 * <p> 页面本身<b>不发任何写请求</b>：所有改动先堆进批次，
 * 用户点「应用」时把预览框里<b>展示过的那些 SQL 原样</b>发出去。
 * 这样「预览过什么」与「执行了什么」必然一致 ——
 * 不存在「预览的是 A、执行的是 B」这种最难查的 bug。</p>
 *
 * <p>行编辑的状态接线在 {@link ../utils/useRowEditor}，
 * 判定规则与 SQL 生成在 {@link ../utils/rowEditor}（均有单测）。</p>
 */
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { NAlert, NButton, NEmpty, NIcon, NSelect, NSpace, NSpin, NTag, useMessage } from 'naive-ui';
import {
  DB_PERM,
  assertSafeSqlIdentifier,
  fetchEnabledConnections,
  fetchExecuteQueryPaged,
  fetchExecuteSql
} from '@/service/api/database';
import { useAuth } from '@/hooks/business/auth';
import { DATABASE_TYPE_LABELS, type DatabaseConnection, type SqlResultData } from '../types';
import ObjectTree from '../components/ObjectTree.vue';
import EditableDataTable from '../components/EditableDataTable.vue';
import SqlPreviewDialog from '../components/SqlPreviewDialog.vue';
import ResultTruncatedAlert from '../components/ResultTruncatedAlert.vue';
import { type EditBatch, emptyBatch } from '../utils/rowEditor';
import { useRowEditor } from '../utils/useRowEditor';

defineOptions({
  name: 'DatabaseData'
});

const message = useMessage();
const { hasAuth } = useAuth();

/** 连接列表 */
const connectionList = ref<DatabaseConnection[]>([]);
const selectedConnectionId = ref<string | null>(null);

const connectionOptions = computed(() =>
  connectionList.value.map(c => ({
    label: `${c.name} (${DATABASE_TYPE_LABELS[c.type!] || c.type})`,
    value: c.id
  }))
);

/** 当前选中的表 */
const selectedTable = ref<{ name: string; schema?: string } | null>(null);
const selectedTableName = computed(() => selectedTable.value?.name ?? null);

/** 查询结果 */
const rows = ref<SqlResultData | null>(null);
const loading = ref(false);
const applying = ref(false);
const truncated = ref(false);
const truncatedRowsCount = ref<number | null>(null);

/** 分页 */
const pagination = reactive({ page: 1, pageSize: 50 });

/** 编辑批次 —— 所有改动先落这里，不直接发请求 */
const batch = ref<EditBatch>(emptyBatch());

/** 预览对话框 */
const previewVisible = ref(false);

/**
 *  F6.3 权限：改数据需要 {@code database:data:edit}
 *
 * <p>后端 B2 尚未上线，注解侧由 Agent C 负责；前端先按同一套串做按钮级鉴权，
 * 两边字符串必须一致（见报告里的权限串清单）。</p>
 */
const canEdit = computed(() => hasAuth(DB_PERM.DATA_EDIT));

const editor = useRowEditor({ batch, rows, tableName: selectedTableName });

const pkColumns = editor.pkColumns;
const hasPk = editor.hasPk;
const editedCells = editor.editedCells;
const deletedRows = editor.deletedRows;
const pendingCount = editor.pendingCount;

/** 当前表的查询 SQL */
const currentSql = computed(() => {
  if (!selectedTable.value || !selectedConnectionId.value) return '';
  const table = assertSafeSqlIdentifier(selectedTable.value.name);
  const limit = Number(pagination.pageSize) || 50;
  const offset = (Number(pagination.page) - 1) * limit;
  return `SELECT * FROM ${table} LIMIT ${limit} OFFSET ${offset}`;
});

/**
 *  从各种形状里把列表取出来
 *
 * <p>{@code request()} 的 transform 已经解包了一层 {@code R.data}，
 * 但后端不同接口的 R 载荷形状不统一（有的是裸数组，有的是
 * {@code {rows}}、{@code {list}}、{@code {data}}），所以挨个试。
 * <b>不要再写 {@code res.data.rows}</b> —— 那是本项目踩过的最隐蔽的坑：
 * 接口 200、后端数据正确、页面空白且零报错。</p>
 */
function pickList(result: unknown): unknown[] {
  if (Array.isArray(result)) return result;
  const obj = result as Record<string, unknown> | null | undefined;
  for (const key of ['list', 'rows', 'data', 'records']) {
    const v = obj?.[key];
    if (Array.isArray(v)) return v;
  }
  return [];
}

/** 加载连接列表 */
async function loadConnections() {
  try {
    const arr = pickList(await fetchEnabledConnections()) as DatabaseConnection[];
    connectionList.value = arr;
    if (arr.length) selectedConnectionId.value = arr[0].id || null;
  } catch {
    message.error('加载连接列表失败');
  }
}

/** 加载当前页数据 */
async function loadData() {
  if (!selectedTable.value || !selectedConnectionId.value || !currentSql.value) return;

  loading.value = true;
  try {
    const r = await fetchExecuteQueryPaged({
      connectionId: selectedConnectionId.value,
      sql: currentSql.value,
      pageNum: pagination.page,
      pageSize: pagination.pageSize
    });

    if (!r.success) {
      message.error(r.message || r.errorMessage || '查询失败');
      return;
    }
    rows.value = { columns: r.columns, rows: r.rows, total: r.total ?? undefined };
    truncated.value = r.truncated;
    truncatedRowsCount.value = r.truncatedRows;
  } catch {
    message.error('加载数据失败');
  } finally {
    loading.value = false;
  }
}

/** 左侧选表 */
function onObjectSelect(payload: { type: string; name: string; schema?: string }) {
  if (payload.type !== 'table') return;
  selectedTable.value = { name: payload.name, schema: payload.schema };
  pagination.page = 1;
  // 换表必须清空批次：旧表的行下标与新表毫无关系，
  //    留着会在应用时把「旧表第 3 行的改动」打到新表第 3 行上。
  editor.reset();
  loadData();
}

/** 单元格改动 */
function onCellChange(payload: { rowIndex: number; column: string; value: unknown }) {
  const r = editor.stageCellChange(payload);
  if (!r.ok) {
    message.warning(r.reason);
    // 拒绝后要把输入框的值打回，否则界面显示的是用户刚输入的错值，
    // 但实际没进批次 —— 用户会以为改了却没生效。强制重查一次即可对齐。
    loadData();
  }
}

/**
 * 20261014-chenweihua: JSON 列填了非法内容（F3.4）
 *
 * <p>这里只负责<b>明确报错</b>。真正的拦截在表格组件里已经做完：
 * 非法 JSON 根本没登记进批次，所以「应用」时不会生成这条 UPDATE。</p>
 *
 * <p> 不在这里 {@code loadData()} 重查：重查会把用户刚敲进去的半个 JSON 冲掉，
 * 而非法输入正是「还没敲完」的高发状态 —— 输入 {@code {} 的右半边之前本来就非法。
 * 报错 + 标红足够，交还控制权给用户的键盘。</p>
 */
function onCellInvalid(payload: { rowIndex: number; column: string; reason: string }) {
  message.error(`列 ${payload.column}：${payload.reason}`);
}

/** 标记删除行 */
function onRowDelete(rowIndex: number) {
  const r = editor.stageRowDelete(rowIndex);
  if (!r.ok) message.warning(r.reason);
}

/** 丢弃全部改动 */
function discardAll() {
  editor.reset();
  loadData();
}

/** 打开预览 */
function openPreview() {
  if (!editor.hasPending()) {
    message.info('没有待应用的改动');
    return;
  }
  if (!hasPk.value) {
    message.error('该表没有可识别的主键，无法安全地定位行，已禁止编辑');
    return;
  }
  previewVisible.value = true;
}

/** 预览对话框要展示的 SQL */
const previewSqls = computed(() => editor.previewSqls());

/** 单条语句的执行结果 */
interface ApplyOutcome {
  done: number;
  failedAt: number | null;
  error: string;
}

/**
 *  逐条执行，遇错即停
 *
 * <p>刻意<b>不并行</b>：这些语句是同一批次里的有序改动（INSERT → UPDATE → DELETE），
 * 并行会让「先插后改」的顺序失效，产生难以复现的数据错乱。</p>
 *
 * <p>刻意<b>不自动回滚</b>：走的是单条 HTTP 端点，没有跨请求事务可用。
 * 代价是「前 N 条成功、第 N+1 条失败」会留下半截改动 ——
 * 所以返回值必须如实带上 done 与失败位置，UI 也必须照实告知
 * 「已执行的不会自动回滚」，而不是弹一句「操作失败」。</p>
 */
async function runSequential(connectionId: string, sqls: string[]): Promise<ApplyOutcome> {
  let done = 0;
  for (const sql of sqls) {
    try {
      // eslint-disable-next-line no-await-in-loop -- 必须串行，见上方注释
      const r = await fetchExecuteSql({ connectionId, sql, returnResult: true });
      // flat 请求：业务/HTTP 失败在 r.error；成功时 r.data 为 SqlExecuteResult
      if (r.error) {
        const backendMsg = (r.error.response?.data as { msg?: string } | undefined)?.msg;
        return { done, failedAt: done + 1, error: backendMsg || '执行失败' };
      }
      if (r.data && r.data.success === false) {
        return { done, failedAt: done + 1, error: r.data.message || '执行失败' };
      }
      done += 1;
    } catch (e) {
      return { done, failedAt: done + 1, error: e instanceof Error ? e.message : String(e) };
    }
  }
  return { done, failedAt: null, error: '' };
}

/** 用户确认后执行 */
async function onApplyConfirm() {
  if (!selectedTable.value || !selectedConnectionId.value) return;

  // 用与预览同一个来源拿语句，保证「所见即所执行」
  const sqls = editor.pendingSqls();
  if (!sqls.length) {
    message.warning('没有可执行的语句');
    previewVisible.value = false;
    return;
  }

  applying.value = true;
  try {
    const outcome = await runSequential(selectedConnectionId.value, sqls);
    if (outcome.failedAt !== null) {
      message.error(
        `第 ${outcome.failedAt} 条语句失败：${outcome.error}。已执行的 ${outcome.done} 条不会自动回滚，请核对数据。`
      );
    } else {
      message.success(`已应用 ${outcome.done} 条语句`);
    }
  } finally {
    applying.value = false;
    previewVisible.value = false;
    // 无论成败都重新加载，让界面反映库里的真实状态
    editor.reset();
    loadData();
  }
}

/** 翻页 —— 翻页前先提醒未保存的改动 */
function onPageChange(page: number) {
  if (editor.hasPending()) {
    message.warning('有未应用的改动，翻页后将丢失。请先应用或丢弃。');
  }
  pagination.page = page;
  editor.reset();
  loadData();
}

/** 换连接 */
watch(selectedConnectionId, () => {
  selectedTable.value = null;
  rows.value = null;
  editor.reset();
});

onMounted(() => {
  loadConnections();
});
</script>

<template>
  <div class="data-browser">
    <!-- 顶部：连接与状态 -->
    <div class="top-bar">
      <NSpace align="center">
        <span class="title">数据浏览</span>
        <NSelect
          v-model:value="selectedConnectionId"
          :options="connectionOptions"
          placeholder="选择数据库连接"
          style="width: 240px"
          clearable
        />
        <NTag v-if="selectedTable" type="success" size="small">{{ selectedTable.name }}</NTag>
        <NTag v-if="truncated" type="warning" size="small">结果已截断</NTag>
      </NSpace>

      <NSpace align="center">
        <NTag v-if="pendingCount" type="warning" size="small">{{ pendingCount }} 处待应用</NTag>
        <NButton size="small" :disabled="!pendingCount" @click="discardAll">丢弃改动</NButton>
        <NButton
          size="small"
          type="primary"
          :disabled="!pendingCount || !canEdit"
          :title="canEdit ? '' : `缺少权限：${DB_PERM.DATA_EDIT}`"
          @click="openPreview"
        >
          预览并应用
        </NButton>
      </NSpace>
    </div>

    <!-- 权限 / 主键 缺失提示 -->
    <NAlert v-if="!canEdit" type="info" :show-icon="false" class="notice">
      当前账号缺少数据编辑权限（{{ DB_PERM.DATA_EDIT }}），页面为只读模式。
    </NAlert>
    <NAlert v-else-if="selectedTable && !hasPk" type="warning" :show-icon="false" class="notice">
      表
      <code>{{ selectedTable.name }}</code>
      没有可识别的主键，无法安全定位行， 为避免误改整表已禁用编辑。
    </NAlert>

    <!-- 主体：左树 + 右表 -->
    <div class="main">
      <!--
         走事件而不是 :on-select prop：ObjectTree 原来两套入口并存，
        SQL 页面用 @select（组件根本没 emit，监听是死的）、数据页用 prop，
        结果 SQL 页点表毫无反应却没人发现。现在统一为 emit('select')。
        左侧栏也用与 SQL 页同一套卡片，两个页面并排看才不会一半有边框一半没有。
      -->
      <div class="left-panel card">
        <ObjectTree :connection-id="selectedConnectionId" @select="onObjectSelect" />
      </div>

      <div class="right-panel card">
        <!-- 未选表时给出明确引导：空白表格让人分不清是「没数据」还是「没选表」 -->
        <div v-if="!selectedTable" class="empty-state">
          <NEmpty description="请从左侧选择一张表" size="large">
            <template #extra>
              <span class="empty-hint">展开数据库 → 表分组 → 点击表名即可浏览数据</span>
            </template>
          </NEmpty>
        </div>

        <template v-else>
          <NSpin :show="loading">
            <ResultTruncatedAlert
              :truncated="truncated"
              :shown-rows="rows?.rows?.length || 0"
              :truncated-rows="truncatedRowsCount"
              :loading="loading"
            />

            <EditableDataTable
              :data="rows"
              :loading="loading"
              :pk-columns="pkColumns"
              :edited-cells="editedCells"
              :deleted-rows="deletedRows"
              :can-edit="canEdit && hasPk"
              @cell-change="onCellChange"
              @cell-invalid="onCellInvalid"
              @row-delete="onRowDelete"
              @row-restore="(i: number) => editor.restoreRow(i)"
            />

            <div v-if="rows?.rows?.length" class="pager">
              <NButton
                size="small"
                quaternary
                :disabled="pagination.page <= 1"
                @click="onPageChange(pagination.page - 1)"
              >
                <template #icon>
                  <NIcon aria-hidden="true"><i class="i-material-symbols-chevron-left" /></NIcon>
                </template>
              </NButton>
              <span class="page-info">第 {{ pagination.page }} 页 · 本页 {{ rows.rows.length }} 行</span>
              <NButton size="small" quaternary @click="onPageChange(pagination.page + 1)">
                <template #icon>
                  <NIcon aria-hidden="true"><i class="i-material-symbols-chevron-right" /></NIcon>
                </template>
              </NButton>
            </div>
          </NSpin>
        </template>
      </div>
    </div>

    <!-- 先预览 SQL 再应用 -->
    <SqlPreviewDialog
      v-model:visible="previewVisible"
      :sql="previewSqls"
      title="确认将要执行的改动"
      confirm-text="确认应用"
      :loading="applying"
      @confirm="onApplyConfirm"
    />
  </div>
</template>

<style scoped>
.data-browser {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
}

.top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 10px 14px;
  background: var(--surface-bg-color);
  border: 1px solid color-mix(in srgb, var(--line-color) 75%, transparent);
  border-radius: 8px;
  box-shadow: var(--shadow-1);
}

.title {
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.2px;
  color: var(--text-1);
}

.notice {
  margin: 0 12px;
  font-size: 13px;
}

.main {
  display: flex;
  flex: 1;
  gap: 12px;
  padding: 12px;
  overflow: hidden;
  min-height: 0;
}

/** 与 SQL 页保持同一套卡片语言：圆角 8 + 1px 发丝描边 + 极浅投影 */
.card {
  background: var(--surface-bg-color);
  border: 1px solid color-mix(in srgb, var(--line-color) 75%, transparent);
  border-radius: 8px;
  box-shadow: var(--shadow-1);
}

/* 左侧栏与 SQL 页同宽同语言（280px + 同一套卡片），换页面时树不会左右跳 */
.left-panel {
  width: 280px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  padding: 10px 12px;
  min-height: 0;
}

.right-panel {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  padding: 12px;
  overflow: auto;
}

.empty-state {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  min-height: 240px;
}

.empty-hint {
  font-size: 12px;
  color: var(--text-3);
}

.pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding-top: 12px;
  border-top: 1px solid var(--line-color);
  margin-top: 12px;
}

.page-info {
  font-size: 12px;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}
</style>
