<script setup lang="ts">
/**
 * SQL编辑器组件
 *
 * 20261013-chenweihua: 编辑内核换成 CodeMirror 6（FE4.1）。
 * 原本这里是原生 <textarea>，而 codemirror@6.65.7 早已装在 package.json 里躺着，
 * 等于白装。真正的 EditorView 生命周期拆在 CodeMirrorSqlEditor.vue 里，
 * 本文件继续只管工具栏 / 状态栏 / 大小写 / 格式化，保持单文件 500 行以内。
 */
import { computed, ref, watch } from 'vue';
import { NButton, NIcon, NPopover, NSpace, NTooltip, useMessage } from 'naive-ui';
import CodeMirrorSqlEditor from './CodeMirrorSqlEditor.vue';

const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  readonly: false,
  placeholder: '请输入 SQL 语句...',
  minHeight: '200px',
  maxHeight: '400px',
  toolbarVisible: false
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
  (e: 'execute'): void;
  (e: 'format'): void;
  (e: 'insert', text: string): void;
}>();

defineOptions({
  name: 'SqlEditor'
});

interface Props {
  modelValue: string;
  readonly?: boolean;
  placeholder?: string;
  minHeight?: string;
  maxHeight?: string;
  toolbarVisible?: boolean;
}

const message = useMessage();
const editorRef = ref<InstanceType<typeof CodeMirrorSqlEditor> | null>(null);

/** SQL关键字 */
const SQL_KEYWORDS = [
  'SELECT',
  'FROM',
  'WHERE',
  'AND',
  'OR',
  'NOT',
  'IN',
  'LIKE',
  'BETWEEN',
  'JOIN',
  'LEFT',
  'RIGHT',
  'INNER',
  'OUTER',
  'FULL',
  'CROSS',
  'ON',
  'GROUP',
  'BY',
  'HAVING',
  'ORDER',
  'ASC',
  'DESC',
  'LIMIT',
  'OFFSET',
  'INSERT',
  'INTO',
  'VALUES',
  'UPDATE',
  'SET',
  'DELETE',
  'CREATE',
  'ALTER',
  'DROP',
  'TABLE',
  'INDEX',
  'VIEW',
  'DATABASE',
  'SCHEMA',
  'PRIMARY',
  'KEY',
  'FOREIGN',
  'REFERENCES',
  'UNIQUE',
  'CHECK',
  'DEFAULT',
  'NULL',
  'NOT',
  'AUTO_INCREMENT',
  'SEQUENCE',
  'CASCADE',
  'RESTRICT',
  'UNION',
  'ALL',
  'EXCEPT',
  'INTERSECT',
  'AS',
  'DISTINCT',
  'CASE',
  'WHEN',
  'THEN',
  'ELSE',
  'END',
  'EXISTS',
  'ANY',
  'SOME',
  'IS',
  'TRUE',
  'FALSE',
  'COUNT',
  'SUM',
  'AVG',
  'MIN',
  'MAX',
  'COALESCE',
  'NULLIF',
  'CAST',
  'CONVERT',
  'CONCAT',
  'SUBSTRING',
  'TRIM',
  'UPPER',
  'LOWER',
  'DATE',
  'TIME',
  'DATETIME',
  'TIMESTAMP',
  'YEAR',
  'MONTH',
  'DAY',
  'HOUR',
  'MINUTE',
  'SECOND',
  'NOW',
  'CURDATE',
  'CURTIME',
  'DATE_ADD',
  'DATE_SUB',
  'DATEDIFF',
  'IFNULL',
  'IF',
  'BEGIN',
  'COMMIT',
  'ROLLBACK',
  'TRANSACTION',
  'SAVEPOINT',
  'GRANT',
  'REVOKE',
  'TRUNCATE',
  'SHOW',
  'DESCRIBE',
  'EXPLAIN'
];

/** 常用SQL模板 */
const SQL_TEMPLATES = [
  { label: '查询所有', sql: 'SELECT * FROM table_name;' },
  { label: '分页查询', sql: 'SELECT * FROM table_name\nORDER BY id DESC\nLIMIT 20 OFFSET 0;' },
  { label: '条件查询', sql: "SELECT * FROM table_name\nWHERE column = 'value';" },
  { label: '模糊查询', sql: "SELECT * FROM table_name\nWHERE column LIKE '%keyword%';" },
  { label: '统计查询', sql: 'SELECT COUNT(*) AS total\nFROM table_name;' },
  { label: '关联查询', sql: 'SELECT a.*, b.*\nFROM table_a a\nLEFT JOIN table_b b ON a.id = b.a_id;' },
  { label: '新增数据', sql: "INSERT INTO table_name (column1, column2)\nVALUES ('value1', 'value2');" },
  { label: '更新数据', sql: "UPDATE table_name\nSET column = 'new_value'\nWHERE id = 1;" },
  { label: '删除数据', sql: 'DELETE FROM table_name\nWHERE id = 1;' },
  {
    label: '创建表',
    sql: 'CREATE TABLE table_name (\n  id INT PRIMARY KEY AUTO_INCREMENT,\n  name VARCHAR(50) NOT NULL,\n  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP\n);'
  }
];

/** 当前 SQL 文本（直接读 prop，避免再造一份可能不同步的本地副本） */
const currentSql = computed(() => props.modelValue || '');

/** 写入编辑器：优先走 EditorView 的 setDoc，光标跳到末尾 */
function writeDoc(text: string) {
  if (editorRef.value) {
    editorRef.value.setDoc(text);
  } else {
    // 工具栏行那个 SqlEditor 实例没有挂编辑器，向上传播
    emit('update:modelValue', text);
  }
}

/** 插入文本到光标位置 */
function insertText(text: string) {
  if (editorRef.value) {
    editorRef.value.insertAtCursor(text);
    return;
  }
  // 工具栏编辑器没有挂载 CodeMirror 实例，向上传播插入事件
  emit('insert', text);
}

/** 格式化SQL */
function handleFormat() {
  let sql = currentSql.value.trim();
  if (!sql) {
    message.warning('没有需要格式化的SQL');
    return;
  }

  sql = sql.replace(/,/g, ',\n  ');
  sql = sql.replace(/\s+FROM\s+/gi, '\nFROM ');
  sql = sql.replace(/\s+WHERE\s+/gi, '\nWHERE ');
  sql = sql.replace(/\s+AND\s+/gi, '\n  AND ');
  sql = sql.replace(/\s+OR\s+/gi, '\n  OR ');
  sql = sql.replace(/\s+JOIN\s+/gi, '\nJOIN ');
  sql = sql.replace(/\s+LEFT\s+JOIN\s+/gi, '\nLEFT JOIN ');
  sql = sql.replace(/\s+RIGHT\s+JOIN\s+/gi, '\nRIGHT JOIN ');
  sql = sql.replace(/\s+INNER\s+JOIN\s+/gi, '\nINNER JOIN ');
  sql = sql.replace(/\s+ON\s+/gi, '\n  ON ');
  sql = sql.replace(/\s+GROUP\s+BY\s+/gi, '\nGROUP BY ');
  sql = sql.replace(/\s+HAVING\s+/gi, '\nHAVING ');
  sql = sql.replace(/\s+ORDER\s+BY\s+/gi, '\nORDER BY ');
  sql = sql.replace(/\s+SET\s+/gi, '\nSET ');
  sql = sql.replace(/\s+VALUES\s*\(/gi, '\nVALUES (');
  sql = sql.replace(/\(/g, '(\n  ');
  sql = sql.replace(/\)/g, '\n)');
  sql = sql.replace(/\n{3,}/g, '\n\n');

  writeDoc(sql.trim());
  emit('format');

  message.success('SQL格式化成功');
}

/** 执行SQL */
function handleExecute() {
  if (!currentSql.value.trim()) {
    message.warning('请输入SQL语句');
    return;
  }
  emit('execute');
}

/** 大写关键字 */
function handleUpperCase() {
  let sql = currentSql.value;
  SQL_KEYWORDS.forEach(keyword => {
    const regex = new RegExp(`\\b${keyword}\\b`, 'gi');
    sql = sql.replace(regex, keyword);
  });
  writeDoc(sql);
}

/** 小写关键字 */
function handleLowerCase() {
  let sql = currentSql.value.toLowerCase();
  SQL_KEYWORDS.forEach(keyword => {
    const regex = new RegExp(`\\b${keyword.toLowerCase()}\\b`, 'gi');
    sql = sql.replace(regex, keyword.toLowerCase());
  });
  writeDoc(sql);
}

/** 清空编辑器 */
function handleClear() {
  writeDoc('');
}

watch(
  () => props.readonly,
  v => {
    if (v) message.warning('当前为只读模式');
  }
);

/** 暴露给父组件的方法 */
defineExpose({
  handleUpperCase,
  handleLowerCase,
  handleFormat,
  handleClear,
  handleExecute,
  insertText,
  SQL_TEMPLATES
});
</script>

<template>
  <div class="sql-editor">
    <!-- 工具栏：只在 toolbarVisible 为 true 时渲染 -->
    <div v-if="toolbarVisible" class="editor-toolbar">
      <NSpace :size="8" align="center">
        <NTooltip trigger="hover">
          <template #trigger>
            <NButton size="small" :disabled="readonly" @click="handleUpperCase">
              <template #icon>
                <NIcon aria-hidden="true"><i class="i-material-symbols-text-fields" /></NIcon>
              </template>
              大写
            </NButton>
          </template>
          关键字转大写
        </NTooltip>

        <NTooltip trigger="hover">
          <template #trigger>
            <NButton size="small" :disabled="readonly" @click="handleLowerCase">
              <template #icon>
                <NIcon aria-hidden="true"><i class="i-material-symbols-text-fields" /></NIcon>
              </template>
              小写
            </NButton>
          </template>
          关键字转小写
        </NTooltip>

        <NTooltip trigger="hover">
          <template #trigger>
            <NButton size="small" :disabled="readonly" @click="handleFormat">
              <template #icon>
                <NIcon aria-hidden="true"><i class="i-material-symbols-auto-fix-high" /></NIcon>
              </template>
              格式化
            </NButton>
          </template>
          格式化SQL (Ctrl+L)
        </NTooltip>

        <NTooltip trigger="hover">
          <template #trigger>
            <NButton size="small" :disabled="readonly" @click="handleClear">
              <template #icon>
                <NIcon aria-hidden="true"><i class="i-material-symbols-clear-all" /></NIcon>
              </template>
              清空
            </NButton>
          </template>
          清空编辑器
        </NTooltip>

        <NPopover trigger="hover" placement="bottom-start">
          <template #trigger>
            <NButton size="small">
              <template #icon>
                <NIcon aria-hidden="true"><i class="i-material-symbols-code" /></NIcon>
              </template>
              模板
            </NButton>
          </template>
          <div class="template-list">
            <div
              v-for="template in SQL_TEMPLATES"
              :key="template.label"
              class="template-item"
              role="button"
              tabindex="0"
              @click="insertText(template.sql)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              {{ template.label }}
            </div>
          </div>
        </NPopover>

        <NTooltip trigger="hover">
          <template #trigger>
            <NButton type="primary" :disabled="readonly" @click="handleExecute">
              <template #icon>
                <NIcon aria-hidden="true"><i class="i-material-symbols-play-arrow" /></NIcon>
              </template>
              执行
            </NButton>
          </template>
          执行SQL (Ctrl+Enter)
        </NTooltip>
      </NSpace>
    </div>

    <!-- 编辑器内容：CodeMirror 6 实例 -->
    <div class="editor-content">
      <CodeMirrorSqlEditor
        ref="editorRef"
        :model-value="modelValue"
        :readonly="readonly"
        :placeholder="placeholder"
        :min-height="minHeight"
        :max-height="maxHeight"
        @update:model-value="(v: string) => emit('update:modelValue', v)"
        @execute="handleExecute"
        @format="handleFormat"
      />
    </div>

    <!-- 状态栏 -->
    <div class="editor-status">
      <span class="status-info">{{ currentSql.length }} 字符</span>
      <span class="status-info">{{ currentSql.split('\n').length }} 行</span>
      <span v-if="!readonly" class="status-tip">Ctrl+Enter 执行 | Ctrl+L 格式化</span>
    </div>
  </div>
</template>

<style scoped>
.sql-editor {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--surface-bg-color);
}

.editor-toolbar {
  padding: 8px 12px;
  background: var(--surface-bg-color);
  border-bottom: 1px solid var(--line-color);
}

.editor-content {
  position: relative;
  flex: 1;
  overflow: auto;
  min-height: 0;
}

.editor-status {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 6px 12px;
  background: var(--surface-bg-color);
  border-top: 1px solid var(--line-color);
  font-size: 12px;
  color: var(--text-3);
}

.status-info {
  padding: 2px 8px;
  background: var(--surface-bg-color);
  border-radius: 3px;
}

.status-tip {
  margin-left: auto;
  color: var(--text-2);
}

.template-list {
  display: flex;
  flex-direction: column;
  max-height: 300px;
  overflow-y: auto;
}

.template-item {
  padding: 8px 12px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.template-item:hover {
  background: var(--hover-bg-color);
}
</style>
