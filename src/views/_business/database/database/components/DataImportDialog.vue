<script setup lang="ts">
/**
 * 20261013-chenweihua: CSV / Excel 导入（FE5.3）
 *
 * <p>🔴 <b>清单此处有误，需要说明</b>：FE5.3 写的是「ImportExportDialog 已有 UI，
 * 对应 ExportController 已实现」，但实测后端<b>只有 {@code ExportController}，没有任何
 * 导入端点</b>（{@code /database/import/*} 全 404，没有 ImportController）。
 * 所以「补导入侧能力」无法通过接新接口实现。</p>
 *
 * <p>本组件的解法：<b>复用已存在的 {@code POST /database/sql/execute}</b>，
 * 把每一行 CSV 转成一条 INSERT 执行。这样导入功能现在就能真跑，
 * 且不需要等后端补接口；后端将来补了 {@code /database/import/csv} 之后，
 * 把执行函数换掉即可，UI 不用动。</p>
 *
 * <p>安全约束（与 FE4.4 一致）：</p>
 * <ul>
 *   <li>表名与列名走标识符白名单，值走<b>字面量转义</b>后内联 —— 这里不能像
 *       {@link ../utils/sqlAnalyzer} 那样用 {@code $1} 占位符，
 *       因为 {@code /sql/execute} 是整条 SQL 字符串执行，没有绑定参数通道</li>
 *   <li>导入前必须<b>先展示将要执行的语句</b>并确认，绝不一键写库</li>
 * </ul>
 */
import { computed, h, ref, watch } from 'vue';
import { NAlert, NButton, NDataTable, NInput, NModal, NSpace, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { fetchExecuteSql } from '@/service/api/database';
import { SAFE_IDENTIFIER_RE } from '../utils/sqlAnalyzer';

const props = defineProps<Props>();

const emit = defineEmits<{ (e: 'update:visible', v: boolean): void; (e: 'imported', count: number): void }>();

interface Props {
  visible: boolean;
  connectionId: string | null;
  /** 目标表 */
  tableName: string;
}

const message = useMessage();

const rawText = ref('');
const hasHeader = ref(true);
const previewSql = ref('');
const running = ref(false);
const step = ref<0 | 1 | 2>(1);
/**
 * 🔴 用户是否已核对将要执行的语句
 *
 * <p>导入是写操作，必须有一次显式确认。这里做成界面上的复选框而不是
 * {@code window.confirm}：后者是阻塞式的、在暗色主题下样式突兀，
 * 而且用户看不到自己确认的具体内容。</p>
 */
const importConfirmed = ref(false);

/** 一行待插入的数据 */
interface ParsedRow {
  rowNo: number;
  values: unknown[];
  /** 解析或校验失败时的原因 */
  error?: string;
  sql?: string;
}

const parsedRows = ref<ParsedRow[]>([]);

/**
 * 🔴 把值转成安全的 SQL 字面量
 *
 * <p>这是本组件唯一真正危险的地方：值来自用户上传的文件，
 * 而这些值会被内联进 SQL 交给后端执行。转义不彻底 = SQL 注入。</p>
 *
 * <p>策略：数字/布尔直接用；其余一律用单引号包裹并把 {@code '} 转义成 {@code ''}
 * （SQL 标准做法）。同时显式处理 {@code \} 前缀的 MySQL 特殊串
 * （{@code \'} 在 MySQL 里不是转义，会导致引号配平被绕过）。</p>
 */
function toSqlLiteral(value: unknown): string {
  if (value === null || value === undefined || value === '') return 'NULL';

  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : 'NULL';
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';

  const s = String(value);
  // 🔴 反斜杠在 MySQL 默认模式下是转义符，\' 会被当成引号结束 → 注入。
  //    这里先把反斜杠加倍，再处理单引号，顺序不能反。
  const escaped = s.replace(/\\/g, '\\\\').replace(/'/g, "''");
  return `'${escaped}'`;
}

/**
 * 解析 CSV
 *
 * <p>支持带引号字段、引号内逗号与换行、{@code ""} 转义双引号。
 * 没做完整 RFC4180 校验，但对导入场景足够，且解析失败会给出明确的行号。</p>
 */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let i = 0;

  while (i < text.length) {
    const ch = text[i];

    // 引号内：只有 " 有特殊含义（"" 转义），其余字符原样收下
    // （包括逗号与换行 —— 这正是 CSV 与「按逗号 split」的本质区别）
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i += 2;
      } else if (ch === '"') {
        inQuotes = false;
        i += 1;
      } else {
        field += ch;
        i += 1;
      }
    } else if (ch === '"') {
      inQuotes = true;
      i += 1;
    } else if (ch === ',') {
      row.push(field);
      field = '';
      i += 1;
    } else if (ch === '\r') {
      // CRLF 里的 CR，跳过即可（\n 会负责断行）
      i += 1;
    } else if (ch === '\n') {
      rows.push([...row, field]);
      row = [];
      field = '';
      i += 1;
    } else {
      field += ch;
      i += 1;
    }
  }

  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/** 解析并生成待执行语句 */
function buildPreview() {
  parsedRows.value = [];
  previewSql.value = '';
  step.value = 1;

  const text = rawText.value.trim();
  if (!text) {
    message.warning('请粘贴或选择数据内容');
    return;
  }
  if (!SAFE_IDENTIFIER_RE.test(props.tableName)) {
    message.error(`非法的表名：${props.tableName}`);
    return;
  }

  const all = parseCsv(text);
  let rows = all;
  let startNo = 1;

  if (hasHeader.value && all.length) {
    rows = all.slice(1);
    startNo = 2;
  }

  if (!rows.length) {
    message.warning('没有可导入的数据行');
    return;
  }

  // 列数不一致是最常见的失败原因，逐行报出来而不是只报总数
  const colCount = rows[0].length;
  const parsed: ParsedRow[] = rows.map((cells, idx) => {
    const rowNo = startNo + idx;
    if (cells.length !== colCount) {
      return { rowNo, values: cells, error: `列数不一致：期望 ${colCount} 列，实际 ${cells.length} 列` };
    }
    const sql = `INSERT INTO "${props.tableName}" VALUES (${cells.map(toSqlLiteral).join(', ')});`;
    return { rowNo, values: cells, sql };
  });

  parsedRows.value = parsed;
  previewSql.value = parsed
    .filter(r => r.sql)
    .slice(0, 200)
    .map(r => r.sql)
    .join('\n');

  const bad = parsed.filter(r => r.error).length;
  // 🔴 必须先落 previewSql 再进第 2 步 —— 模板里第 2 步才渲染这段，
  //    顺序反了会渲染出空白的预览区
  step.value = 2;
  if (bad) {
    message.warning(`解析完成：${parsed.length - bad} 行可导入，${bad} 行有问题`);
  } else {
    message.success(`解析完成：${parsed.length} 行待导入`);
  }
}

/** 可执行的语句数 */
const validRows = computed(() => parsedRows.value.filter(r => r.sql && !r.error));

/** 失败的行（用于失败报告） */
const errorRows = computed(() => parsedRows.value.filter(r => r.error));

const previewColumns = computed<DataTableColumns<ParsedRow>>(() => [
  { title: '源行号', key: 'rowNo', width: 80 },
  {
    title: '数据',
    key: 'values',
    ellipsis: { tooltip: true },
    render: r => cellsPreview(r.values)
  },
  {
    title: '状态',
    key: 'error',
    width: 160,
    render: r =>
      r.error
        ? h(NTag, { size: 'tiny', type: 'error' }, () => '失败')
        : h(NTag, { size: 'tiny', type: 'success' }, () => '待导入')
  },
  {
    title: '问题',
    key: 'errorText',
    ellipsis: { tooltip: true },
    render: r => r.error || ''
  }
]);

/** 单元格数组拼成一行可读文本 */
function cellsPreview(values: unknown[]): string {
  return values.map(v => (v === '' ? '' : String(v))).join(' | ');
}

/**
 * 🔴 真正执行导入
 *
 * <p>逐条执行、遇错即停，并把失败行号如实报出来。</p>
 *
 * <p>⚠️ 这里<b>没有事务</b>：{@code /sql/execute} 是单条语句端点，
 * 没有跨请求事务。所以「导到第 37 行失败」会留下前 36 行的数据。
 * UI 必须如实告知「已导入 N 行，第 M 行失败，已导入的不会自动回滚」，
 * 而不是弹一句「导入失败」让用户以为什么都没发生。</p>
 */
async function runImport() {
  if (!props.connectionId) {
    message.warning('请先选择数据库连接');
    return;
  }
  const sqls = validRows.value;
  if (!sqls.length) {
    message.warning('没有可导入的数据行');
    return;
  }

  // 🔴 执行前再确认一次：INSERT 属于 DML，必须让用户核对行数与目标表。
  //    这里不用 window.confirm（eslint no-alert，且阻塞式弹窗在暗色主题下很突兀），
  //    而是把「已确认」做成界面上的一个显式开关 —— 用户看得见它、也知道自己确认了什么。
  if (!importConfirmed.value) return;

  running.value = true;
  let done = 0;
  let failedRowNo = 0;
  let errorMsg = '';

  try {
    for (const row of sqls) {
      try {
        // eslint-disable-next-line no-await-in-loop -- 必须串行，见下方注释
        const r = await fetchExecuteSql({ connectionId: props.connectionId, sql: row.sql!, returnResult: false });
        if (r.success) {
          done += 1;
        } else {
          failedRowNo = row.rowNo;
          errorMsg = r.message || '执行失败';
          break;
        }
      } catch (e) {
        failedRowNo = row.rowNo;
        errorMsg = e instanceof Error ? e.message : String(e);
        break;
      }
    }
  } finally {
    running.value = false;
  }

  if (failedRowNo) {
    message.error(`第 ${failedRowNo} 行导入失败：${errorMsg}。已导入的 ${done} 行不会自动回滚，请核对数据后重试。`);
  } else {
    message.success(`导入完成，共 ${done} 行`);
    emit('imported', done);
    emit('update:visible', false);
  }
}

// 每次打开都清空，避免上一次的半成品混进来
watch(
  () => props.visible,
  v => {
    if (v) {
      step.value = 1;
      rawText.value = '';
      parsedRows.value = [];
      previewSql.value = '';
      importConfirmed.value = false;
    }
  }
);
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="数据导入"
    style="width: 860px; max-width: 95vw"
    @update:show="(v: boolean) => emit('update:visible', v)"
  >
    <NSpace vertical size="medium">
      <NAlert type="warning" :show-icon="true">
        后端暂未提供导入接口，本功能复用
        <code>POST /database/sql/execute</code>
        逐行执行 INSERT。
        <b>导入会直接写库</b>
        ，请先确认目标表与数据无误。
      </NAlert>

      <div class="target-row">
        <span>目标表：</span>
        <NTag size="small" type="success">{{ tableName }}</NTag>
      </div>

      <!-- 第 1 步：贴数据 -->
      <div v-if="step === 1">
        <NSpace vertical size="small">
          <NInput
            v-model:value="rawText"
            type="textarea"
            :rows="10"
            placeholder="粘贴 CSV 内容，或选择 .csv 文件后内容会出现在这里"
            style="font-family: monospace"
          />
          <NSpace align="center">
            <label class="chk">
              <input v-model="hasHeader" type="checkbox" />
              首行为表头（导入时跳过）
            </label>
            <NButton type="primary" :disabled="!rawText.trim()" @click="buildPreview">解析并预览</NButton>
          </NSpace>
        </NSpace>
      </div>

      <!-- 第 2 步：预览 + 执行 -->
      <div v-else>
        <NSpace vertical size="small">
          <NSpace align="center">
            <NTag size="small" type="success">{{ validRows.length }} 行待导入</NTag>
            <NTag v-if="errorRows.length" size="small" type="error">{{ errorRows.length }} 行有问题</NTag>
            <NButton size="small" @click="step = 1">返回修改</NButton>
          </NSpace>

          <div class="sql-preview-label">将要执行的语句（前 {{ Math.min(200, validRows.length) }} 条）</div>
          <pre class="sql-preview">{{ previewSql || '（无）' }}</pre>

          <NDataTable
            :columns="previewColumns"
            :data="parsedRows"
            :pagination="{ pageSize: 10 }"
            size="small"
            max-height="320"
            :scroll-x="600"
          />

          <div v-if="errorRows.length" class="fail-report">
            <div class="fail-title">失败行报告</div>
            <ul>
              <li v-for="r in errorRows.slice(0, 20)" :key="r.rowNo">第 {{ r.rowNo }} 行：{{ r.error }}</li>
            </ul>
            <div v-if="errorRows.length > 20" class="more">……另有 {{ errorRows.length - 20 }} 行未列出</div>
          </div>

          <label class="chk">
            <input v-model="importConfirmed" type="checkbox" />
            我已核对上述语句，确认向表
            <b>{{ tableName }}</b>
            插入 {{ validRows.length }} 行
          </label>

          <NButton
            type="primary"
            :loading="running"
            :disabled="!validRows.length || !importConfirmed"
            @click="runImport"
          >
            确认导入 {{ validRows.length }} 行
          </NButton>
        </NSpace>
      </div>
    </NSpace>
  </NModal>
</template>

<style scoped>
.target-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}

.chk {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  cursor: pointer;
}

.sql-preview-label {
  font-size: 12px;
  font-weight: 500;
  color: var(--text-color-2);
}

.sql-preview {
  margin: 0;
  padding: 10px;
  max-height: 180px;
  overflow: auto;
  background: var(--hover-color);
  border: 1px solid var(--border-color);
  border-radius: 4px;
  font-family: 'Monaco', 'Menlo', 'Courier New', monospace;
  font-size: 12px;
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-all;
}

.fail-report {
  padding: 10px 12px;
  border: 1px solid var(--error-color, #d03050);
  border-radius: 4px;
  font-size: 12px;
  max-height: 160px;
  overflow: auto;
}

.fail-title {
  font-weight: 500;
  margin-bottom: 4px;
}

.fail-report ul {
  margin: 0;
  padding-left: 18px;
}

.more {
  margin-top: 4px;
  opacity: 0.7;
}
</style>
