<script setup lang="ts">
/**
 * 表设计器（Navicat 风格完整版）
 * - 字段列表（增删改字段、类型、长度、是否主键、自增、非空、默认值、注释、字符集）
 * - 索引列表（增删索引、唯一/普通/全文、索引类型）
 * - 外键列表（增删外键、级联操作）
 * - DDL 预览
 * - 字段上移/下移
 */
import { computed, h, reactive, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDivider,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NSwitch,
  NTabPane,
  NTabs,
  NTag,
  NTooltip,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  DB_PERM,
  fetchAddForeignKey,
  fetchAddIndex,
  fetchAlterTable,
  fetchCreateTable,
  fetchDropForeignKey,
  fetchDropIndex,
  fetchTableStructure
} from '@/service/api/database';
import type { ForeignKeyDefinition, IndexDefinition } from '@/service/api/database';
import { useAuth } from '@/hooks/business/auth';
import type { TableColumn, TableIndex } from '../types';

interface Props {
  visible: boolean;
  connectionId: string | null;
  tableName?: string;
  database?: string;
  mode: 'create' | 'edit';
}

const props = withDefaults(defineProps<Props>(), {
  tableName: '',
  database: '',
  mode: 'create'
});

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void;
  (e: 'success'): void;
}>();

const message = useMessage();
const { hasAuth } = useAuth();
const activeTab = ref('columns');
const saving = ref(false);
const currentTableName = ref(props.tableName);
const tableComment = ref('');
const tableCharset = ref('utf8mb4');
const tableEngine = ref('InnoDB');

/**
 * 🔴 20261013-chenweihua（FE5.1 / F6.3）：权限串对齐
 *
 * <p>清单里写的是「只需把权限串对齐」，但查代码发现 <b>TableDesigner.vue 里本来就没有任何
 * {@code hasAuth} 调用</b> —— 只要弹框能打开，任何登录用户都能点保存。
 * 也就是说这里缺的不是「对齐」，是<b>根本没有</b>。</p>
 *
 * <p>因此补上按钮级鉴权：新建表要 {@code database:object:add}，
 * 改表要 {@code database:object:edit}。这两个串与后端 F2.3 将要落的注解一致
 * （见报告里的权限串清单，供 Agent C 比对）。</p>
 *
 * <p>为什么放在组件内而不是只靠父页面的 {@code v-if}：弹框也可能被别处复用，
 * 权限判断必须跟着组件走，否则换个调用点就绕过去了。</p>
 */
const canSave = computed(() => {
  if (props.mode === 'create') return hasAuth(DB_PERM.OBJECT_ADD);
  return hasAuth(DB_PERM.OBJECT_EDIT);
});

/** 无权限时给出的人话提示 */
const denyReason = computed(() =>
  props.mode === 'create' ? `缺少权限：${DB_PERM.OBJECT_ADD}` : `缺少权限：${DB_PERM.OBJECT_EDIT}`
);

/** 列数据 */
interface ColumnDef {
  key: string;
  name: string;
  type: string;
  length?: number;
  nullable: boolean;
  defaultValue?: string;
  isPrimaryKey: boolean;
  isAutoIncrement: boolean;
  comment: string;
  charset?: string;
  unsigned?: boolean;
  zerofill?: boolean;
}

const columnList = ref<ColumnDef[]>([]);
const indexList = ref<IndexDefinition[]>([]);
const foreignKeyList = ref<ForeignKeyDefinition[]>([]);

const COMMON_TYPES = [
  { label: 'TINYINT', value: 'TINYINT' },
  { label: 'SMALLINT', value: 'SMALLINT' },
  { label: 'INT', value: 'INT' },
  { label: 'BIGINT', value: 'BIGINT' },
  { label: 'FLOAT', value: 'FLOAT' },
  { label: 'DOUBLE', value: 'DOUBLE' },
  { label: 'DECIMAL', value: 'DECIMAL' },
  { label: 'DATE', value: 'DATE' },
  { label: 'TIME', value: 'TIME' },
  { label: 'DATETIME', value: 'DATETIME' },
  { label: 'TIMESTAMP', value: 'TIMESTAMP' },
  { label: 'YEAR', value: 'YEAR' },
  { label: 'CHAR', value: 'CHAR' },
  { label: 'VARCHAR', value: 'VARCHAR' },
  { label: 'TINYTEXT', value: 'TINYTEXT' },
  { label: 'TEXT', value: 'TEXT' },
  { label: 'MEDIUMTEXT', value: 'MEDIUMTEXT' },
  { label: 'LONGTEXT', value: 'LONGTEXT' },
  { label: 'TINYBLOB', value: 'TINYBLOB' },
  { label: 'BLOB', value: 'BLOB' },
  { label: 'MEDIUMBLOB', value: 'MEDIUMBLOB' },
  { label: 'LONGBLOB', value: 'LONGBLOB' },
  { label: 'JSON', value: 'JSON' },
  { label: 'BIT', value: 'BIT' },
  { label: 'ENUM', value: 'ENUM' }
];

const INDEX_TYPES = [
  { label: 'BTREE', value: 'BTREE' },
  { label: 'HASH', value: 'HASH' },
  { label: 'FULLTEXT', value: 'FULLTEXT' }
];

const CASCADE_OPTIONS = ['CASCADE', 'SET NULL', 'RESTRICT', 'NO ACTION'];

/** 加载表结构（编辑模式） */
async function loadStructure() {
  if (props.mode !== 'edit' || !props.tableName || !props.connectionId) {
    if (props.mode === 'create') {
      columnList.value = [createDefaultColumn(true)];
      indexList.value = [];
      foreignKeyList.value = [];
    }
    return;
  }
  try {
    const result = await fetchTableStructure({
      connectionId: props.connectionId,
      tableName: props.tableName
    });
    tableComment.value = '';
    columnList.value = (result.columns || []).map(c => ({
      key: c.columnName || '',
      name: c.columnName || '',
      type: c.dataType || 'VARCHAR',
      length: extractLength(c.columnType || ''),
      nullable: c.nullable !== false,
      defaultValue: c.defaultValue as string | undefined,
      isPrimaryKey: Boolean(c.isPrimaryKey),
      isAutoIncrement: Boolean(c.isAutoIncrement),
      comment: c.comment || '',
      charset: c.characterSet,
      unsigned: /unsigned/i.test(c.columnType || ''),
      zerofill: /zerofill/i.test(c.columnType || '')
    }));

    // 索引：合并同一索引的列
    const idxMap = new Map<string, IndexDefinition>();
    (result.indexes || []).forEach((idx, i) => {
      const name = idx.indexName || '';
      if (!idxMap.has(name)) {
        idxMap.set(name, {
          key: `idx-${i}`,
          name,
          columns: [idx.columnName || ''],
          unique: !idx.nonUnique,
          type: (idx.indexType as any) || 'BTREE',
          comment: ''
        });
      } else {
        idxMap.get(name)!.columns.push(idx.columnName || '');
      }
    });
    indexList.value = Array.from(idxMap.values());

    // 外键
    const fkMap = new Map<string, ForeignKeyDefinition>();
    (result.foreignKeys || []).forEach((fk, i) => {
      const name = fk.constraintName || '';
      if (!fkMap.has(name)) {
        fkMap.set(name, {
          key: `fk-${i}`,
          name,
          columns: [fk.columnName || ''],
          referencedTable: fk.referencedTableName || '',
          referencedColumns: [fk.referencedColumnName || ''],
          onUpdate: (fk.onUpdate as any) || 'RESTRICT',
          onDelete: (fk.onDelete as any) || 'RESTRICT'
        });
      } else {
        fkMap.get(name)!.columns.push(fk.columnName || '');
      }
    });
    foreignKeyList.value = Array.from(fkMap.values());
  } catch (err) {
    message.error('加载表结构失败');
  }
}

function extractLength(type: string): number | undefined {
  const match = type.match(/\(([\d,]+)\)/);
  return match ? Number.parseInt(match[1].split(',')[0]) : undefined;
}

let keySeed = 0;
function createDefaultColumn(isPrimary: boolean = false): ColumnDef {
  keySeed += 1;
  return {
    key: `new-${keySeed}-${Date.now()}`,
    name: `column_${keySeed}`,
    type: 'VARCHAR',
    length: 255,
    nullable: !isPrimary,
    isPrimaryKey: isPrimary,
    isAutoIncrement: isPrimary,
    comment: ''
  };
}

let idxSeed = 0;
function createDefaultIndex(): IndexDefinition {
  idxSeed += 1;
  return {
    key: `idx-new-${idxSeed}-${Date.now()}`,
    name: `idx_${idxSeed}`,
    columns: [],
    unique: false,
    type: 'BTREE'
  };
}

let fkSeed = 0;
function createDefaultFk(): ForeignKeyDefinition {
  fkSeed += 1;
  return {
    key: `fk-new-${fkSeed}-${Date.now()}`,
    name: `fk_${fkSeed}`,
    columns: [],
    referencedTable: '',
    referencedColumns: [],
    onUpdate: 'RESTRICT',
    onDelete: 'RESTRICT'
  };
}

function addColumn() {
  columnList.value.push(createDefaultColumn(false));
}
function removeColumn(key: string) {
  columnList.value = columnList.value.filter(c => c.key !== key);
}
function moveColumn(idx: number, dir: -1 | 1) {
  const newIdx = idx + dir;
  if (newIdx < 0 || newIdx >= columnList.value.length) return;
  const arr = columnList.value;
  [arr[idx], arr[newIdx]] = [arr[newIdx], arr[idx]];
}

function addIndex() {
  indexList.value.push(createDefaultIndex());
}
function removeIndex(key: string) {
  indexList.value = indexList.value.filter(i => i.key !== key);
}

function addForeignKey() {
  foreignKeyList.value.push(createDefaultFk());
}
function removeForeignKey(key: string) {
  foreignKeyList.value = foreignKeyList.value.filter(f => f.key !== key);
}

/** 字段表列 */
const colColumns: DataTableColumns<ColumnDef> = [
  {
    title: '#',
    key: 'index',
    width: 70,
    render: (_row, index) =>
      h(
        NSpace,
        { size: 2, align: 'center' },
        {
          default: () => [
            h(NButton, { size: 'tiny', quaternary: true, onClick: () => moveColumn(index, -1) }, () => '↑'),
            h(NButton, { size: 'tiny', quaternary: true, onClick: () => moveColumn(index, 1) }, () => '↓')
          ]
        }
      )
  },
  {
    title: '名',
    key: 'name',
    width: 160,
    render: row =>
      h(NInput, {
        value: row.name,
        size: 'small',
        onUpdateValue: (v: string) => {
          row.name = v;
        }
      })
  },
  {
    title: '类型',
    key: 'type',
    width: 130,
    render: row =>
      h(NSelect, {
        value: row.type,
        size: 'small',
        options: COMMON_TYPES,
        onUpdateValue: (v: string) => {
          row.type = v;
        }
      })
  },
  {
    title: '长度',
    key: 'length',
    width: 80,
    render: row =>
      h(NInputNumber, {
        value: row.length,
        size: 'small',
        showButton: false,
        min: 0,
        onUpdateValue: v => {
          row.length = v || undefined;
        }
      })
  },
  {
    title: '主键',
    key: 'isPrimaryKey',
    width: 60,
    align: 'center',
    render: row =>
      h(NSwitch, {
        value: row.isPrimaryKey,
        size: 'small',
        onUpdateValue: (v: boolean) => {
          row.isPrimaryKey = v;
          if (v) {
            row.nullable = false;
          }
        }
      })
  },
  {
    title: '自增',
    key: 'isAutoIncrement',
    width: 60,
    align: 'center',
    render: row =>
      h(NSwitch, {
        value: row.isAutoIncrement,
        size: 'small',
        onUpdateValue: (v: boolean) => {
          row.isAutoIncrement = v;
        }
      })
  },
  {
    title: '非空',
    key: 'nullable',
    width: 60,
    align: 'center',
    render: row =>
      h(NSwitch, {
        value: !row.nullable,
        size: 'small',
        onUpdateValue: (v: boolean) => {
          row.nullable = !v;
        }
      })
  },
  {
    title: '无符号',
    key: 'unsigned',
    width: 70,
    align: 'center',
    render: row =>
      h(NSwitch, {
        value: Boolean(row.unsigned),
        size: 'small',
        onUpdateValue: (v: boolean) => {
          row.unsigned = v;
        }
      })
  },
  {
    title: '默认值',
    key: 'defaultValue',
    width: 110,
    render: row =>
      h(NInput, {
        value: row.defaultValue,
        size: 'small',
        placeholder: 'NULL',
        onUpdateValue: (v: string) => {
          row.defaultValue = v;
        }
      })
  },
  {
    title: '注释',
    key: 'comment',
    minWidth: 160,
    render: row =>
      h(NInput, {
        value: row.comment,
        size: 'small',
        onUpdateValue: (v: string) => {
          row.comment = v;
        }
      })
  },
  {
    title: '操作',
    key: 'op',
    width: 50,
    align: 'center',
    render: row =>
      h(
        NPopconfirm,
        {
          onPositiveClick: () => removeColumn(row.key)
        },
        {
          trigger: () => h(NButton, { size: 'tiny', quaternary: true, type: 'error' }, () => '删'),
          default: () => '确定删除该字段？'
        }
      )
  }
];

const idxColumns: DataTableColumns<IndexDefinition> = [
  {
    title: '索引名',
    key: 'name',
    width: 160,
    render: row =>
      h(NInput, {
        value: row.name,
        size: 'small',
        onUpdateValue: (v: string) => {
          row.name = v;
        }
      })
  },
  {
    title: '列(逗号分隔)',
    key: 'columns',
    minWidth: 200,
    render: row =>
      h(NInput, {
        value: row.columns.join(','),
        size: 'small',
        placeholder: 'col1,col2',
        onUpdateValue: (v: string) => {
          row.columns = v
            .split(',')
            .map(s => s.trim())
            .filter(Boolean);
        }
      })
  },
  {
    title: '类型',
    key: 'type',
    width: 130,
    render: row =>
      h(NSelect, {
        value: row.type,
        size: 'small',
        options: INDEX_TYPES,
        onUpdateValue: (v: any) => {
          row.type = v;
        }
      })
  },
  {
    title: '唯一',
    key: 'unique',
    width: 70,
    align: 'center',
    render: row =>
      h(NSwitch, {
        value: row.unique,
        size: 'small',
        onUpdateValue: (v: boolean) => {
          row.unique = v;
        }
      })
  },
  {
    title: '注释',
    key: 'comment',
    minWidth: 140,
    render: row =>
      h(NInput, {
        value: row.comment,
        size: 'small',
        onUpdateValue: (v: string) => {
          row.comment = v;
        }
      })
  },
  {
    title: '操作',
    key: 'op',
    width: 70,
    align: 'center',
    render: row =>
      h(
        NSpace,
        { size: 2 },
        {
          default: () => [
            h(
              NPopconfirm,
              {
                onPositiveClick: () => removeIndex(row.key)
              },
              {
                trigger: () => h(NButton, { size: 'tiny', quaternary: true, type: 'error' }, () => '删'),
                default: () => '确定删除该索引？'
              }
            )
          ]
        }
      )
  }
];

const fkColumns: DataTableColumns<ForeignKeyDefinition> = [
  {
    title: '外键名',
    key: 'name',
    width: 140,
    render: row =>
      h(NInput, {
        value: row.name,
        size: 'small',
        onUpdateValue: (v: string) => {
          row.name = v;
        }
      })
  },
  {
    title: '本表列',
    key: 'columns',
    width: 140,
    render: row =>
      h(NInput, {
        value: row.columns.join(','),
        size: 'small',
        placeholder: 'col1,col2',
        onUpdateValue: (v: string) => {
          row.columns = v
            .split(',')
            .map(s => s.trim())
            .filter(Boolean);
        }
      })
  },
  {
    title: '引用表',
    key: 'referencedTable',
    width: 140,
    render: row =>
      h(NInput, {
        value: row.referencedTable,
        size: 'small',
        onUpdateValue: (v: string) => {
          row.referencedTable = v;
        }
      })
  },
  {
    title: '引用列',
    key: 'referencedColumns',
    width: 140,
    render: row =>
      h(NInput, {
        value: row.referencedColumns.join(','),
        size: 'small',
        placeholder: 'id',
        onUpdateValue: (v: string) => {
          row.referencedColumns = v
            .split(',')
            .map(s => s.trim())
            .filter(Boolean);
        }
      })
  },
  {
    title: 'ON UPDATE',
    key: 'onUpdate',
    width: 120,
    render: row =>
      h(NSelect, {
        value: row.onUpdate,
        size: 'small',
        options: CASCADE_OPTIONS.map(o => ({ label: o, value: o })),
        onUpdateValue: (v: any) => {
          row.onUpdate = v;
        }
      })
  },
  {
    title: 'ON DELETE',
    key: 'onDelete',
    width: 120,
    render: row =>
      h(NSelect, {
        value: row.onDelete,
        size: 'small',
        options: CASCADE_OPTIONS.map(o => ({ label: o, value: o })),
        onUpdateValue: (v: any) => {
          row.onDelete = v;
        }
      })
  },
  {
    title: '操作',
    key: 'op',
    width: 60,
    align: 'center',
    render: row =>
      h(
        NPopconfirm,
        {
          onPositiveClick: () => removeForeignKey(row.key)
        },
        {
          trigger: () => h(NButton, { size: 'tiny', quaternary: true, type: 'error' }, () => '删'),
          default: () => '确定删除该外键？'
        }
      )
  }
];

/** 生成 CREATE TABLE DDL */
const ddlPreview = computed(() => {
  if (!currentTableName.value) return '-- 请输入表名';
  if (props.mode === 'create') {
    const cols = columnList.value.map(c => {
      let type = c.type;
      if (c.length && ['VARCHAR', 'CHAR', 'DECIMAL', 'FLOAT', 'DOUBLE'].includes(c.type)) {
        type += `(${c.length})`;
      }
      if (c.unsigned) type += ' UNSIGNED';
      if (c.zerofill) type += ' ZEROFILL';
      const parts = [`\`${c.name}\` ${type}`];
      if (c.isPrimaryKey) parts.push('PRIMARY KEY');
      if (c.isAutoIncrement) parts.push('AUTO_INCREMENT');
      if (!c.nullable) parts.push('NOT NULL');
      if (c.defaultValue !== undefined && c.defaultValue !== '') {
        parts.push(`DEFAULT '${c.defaultValue}'`);
      }
      if (c.charset) parts.push(`CHARACTER SET ${c.charset}`);
      if (c.comment) parts.push(`COMMENT '${c.comment.replace(/'/g, "''")}'`);
      return parts.join(' ');
    });

    // 索引
    const idxs = indexList.value.filter(i => i.name && i.columns.length);
    const idxSql = idxs.map(i => {
      const t = i.unique ? 'UNIQUE INDEX' : 'INDEX';
      return `${t} \`${i.name}\` (${i.columns.map(c => `\`${c}\``).join(', ')})${i.type !== 'BTREE' ? ` USING ${i.type}` : ''}${i.comment ? ` COMMENT '${i.comment}'` : ''}`;
    });

    // 外键
    const fks = foreignKeyList.value.filter(
      f => f.name && f.columns.length && f.referencedTable && f.referencedColumns.length
    );
    const fkSql = fks.map(f => {
      return `CONSTRAINT \`${f.name}\` FOREIGN KEY (${f.columns.map(c => `\`${c}\``).join(', ')}) REFERENCES \`${f.referencedTable}\` (${f.referencedColumns.map(c => `\`${c}\``).join(', ')}) ON UPDATE ${f.onUpdate} ON DELETE ${f.onDelete}`;
    });

    const allDefs = [...cols, ...idxSql, ...fkSql];

    let ddl = `CREATE TABLE \`${currentTableName.value}\` (\n  ${allDefs.join(',\n  ')}\n) ENGINE=${tableEngine.value} DEFAULT CHARSET=${tableCharset.value}`;
    if (tableComment.value) {
      ddl += ` COMMENT='${tableComment.value.replace(/'/g, "''")}'`;
    }
    ddl += ';';
    return ddl;
  }
  return `ALTER TABLE \`${currentTableName.value}\`\n-- 修改字段/索引/外键等`;
});

/** 保存 */
async function handleSave() {
  // 🔴 权限校验放在最前面（而不是只禁用按钮）：
  //    按钮禁用可以被绕过（devtools 里去掉 disabled 就完事），
  //    而真正的闸门必须在发请求之前。
  if (!canSave.value) {
    message.error(denyReason.value);
    return;
  }
  if (!props.connectionId) {
    message.warning('请先选择数据库连接');
    return;
  }
  if (!currentTableName.value) {
    message.warning('请输入表名');
    return;
  }
  if (columnList.value.length === 0) {
    message.warning('请至少添加一列');
    return;
  }
  saving.value = true;
  try {
    if (props.mode === 'create') {
      await fetchCreateTable({
        connectionId: props.connectionId,
        database: props.database,
        ddl: ddlPreview.value
      });
      message.success('创建成功');
    } else {
      // ALTER 模式：分别处理列变更、索引、外键
      await fetchAlterTable({
        connectionId: props.connectionId,
        database: props.database,
        tableName: currentTableName.value,
        ddl: ddlPreview.value
      });
      // 同步添加/删除索引
      for (const idx of indexList.value) {
        if (idx.key.startsWith('idx-new-')) {
          await fetchAddIndex({
            connectionId: props.connectionId,
            database: props.database,
            tableName: currentTableName.value,
            index: idx
          });
        }
      }
      // 同步外键
      for (const fk of foreignKeyList.value) {
        if (fk.key.startsWith('fk-new-')) {
          await fetchAddForeignKey({
            connectionId: props.connectionId,
            database: props.database,
            tableName: currentTableName.value,
            foreignKey: fk
          });
        }
      }
      message.success('修改成功');
    }
    emit('success');
    emit('update:visible', false);
  } catch {
    message.error('保存失败');
  } finally {
    saving.value = false;
  }
}

watch(
  () => props.visible,
  v => {
    if (v) {
      currentTableName.value = props.tableName;
      loadStructure();
    }
  }
);
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    :title="mode === 'create' ? '新建表' : `设计表 - ${tableName}`"
    style="width: 1200px; max-width: 95vw"
    :segmented="{ content: 'soft', footer: 'soft' }"
    @update:show="(v: boolean) => emit('update:visible', v)"
  >
    <NSpace vertical size="medium">
      <NSpace align="center" wrap>
        <span>表名：</span>
        <NInput v-model:value="currentTableName" placeholder="表名" style="width: 200px" :disabled="mode === 'edit'" />
        <span>注释：</span>
        <NInput v-model:value="tableComment" placeholder="表注释（可选）" style="width: 200px" />
        <span>字符集：</span>
        <NSelect
          v-model:value="tableCharset"
          :options="[
            { label: 'utf8mb4', value: 'utf8mb4' },
            { label: 'utf8', value: 'utf8' },
            { label: 'gbk', value: 'gbk' },
            { label: 'latin1', value: 'latin1' }
          ]"
          style="width: 120px"
        />
        <span>存储引擎：</span>
        <NSelect
          v-model:value="tableEngine"
          :options="[
            { label: 'InnoDB', value: 'InnoDB' },
            { label: 'MyISAM', value: 'MyISAM' },
            { label: 'MEMORY', value: 'MEMORY' }
          ]"
          style="width: 120px"
        />
      </NSpace>

      <NTabs v-model:value="activeTab" type="line">
        <NTabPane name="columns" tab="字段">
          <NSpace vertical>
            <NSpace>
              <NButton type="primary" size="small" @click="addColumn">
                <template #icon>
                  <NIcon aria-hidden="true"><i class="i-material-symbols-add" /></NIcon>
                </template>
                添加字段
              </NButton>
              <NTag :bordered="false" type="info">共 {{ columnList.length }} 个字段</NTag>
            </NSpace>
            <NDataTable
              :columns="colColumns"
              :data="columnList"
              :bordered="true"
              size="small"
              :max-height="350"
              :scroll-x="1100"
            />
          </NSpace>
        </NTabPane>

        <NTabPane name="indexes" tab="索引">
          <NSpace vertical>
            <NSpace>
              <NButton type="primary" size="small" @click="addIndex">
                <template #icon>
                  <NIcon aria-hidden="true"><i class="i-material-symbols-add" /></NIcon>
                </template>
                添加索引
              </NButton>
              <NTag :bordered="false" type="info">共 {{ indexList.length }} 个索引</NTag>
            </NSpace>
            <NDataTable :columns="idxColumns" :data="indexList" :bordered="true" size="small" :max-height="350" />
          </NSpace>
        </NTabPane>

        <NTabPane name="foreignKeys" tab="外键">
          <NSpace vertical>
            <NSpace>
              <NButton type="primary" size="small" @click="addForeignKey">
                <template #icon>
                  <NIcon aria-hidden="true"><i class="i-material-symbols-add" /></NIcon>
                </template>
                添加外键
              </NButton>
              <NTag :bordered="false" type="info">共 {{ foreignKeyList.length }} 个外键</NTag>
            </NSpace>
            <NDataTable
              :columns="fkColumns"
              :data="foreignKeyList"
              :bordered="true"
              size="small"
              :max-height="350"
              :scroll-x="900"
            />
          </NSpace>
        </NTabPane>

        <NTabPane name="ddl" tab="DDL预览">
          <pre class="ddl-preview">{{ ddlPreview }}</pre>
        </NTabPane>
      </NTabs>
    </NSpace>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:visible', false)">取消</NButton>
        <NButton
          type="primary"
          :loading="saving"
          :disabled="!canSave"
          :title="canSave ? '' : denyReason"
          @click="handleSave"
        >
          保存
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.ddl-preview {
  background: #1e1e1e;
  color: #d4d4d4;
  padding: 16px;
  border-radius: 4px;
  font-family: 'Monaco', 'Menlo', 'Courier New', monospace;
  font-size: 13px;
  white-space: pre-wrap;
  max-height: 450px;
  overflow: auto;
}
</style>
