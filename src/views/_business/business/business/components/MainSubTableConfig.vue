<script setup lang="ts">
/**
 * 主表副表配置组件
 * @author chenweihua
 * 功能：配置主表副表字段映射、联动字段设置
 */
import { h, ref, watch } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NCheckbox,
  NDataTable,
  NDivider,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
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
  NText,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';

interface Props {
  visible: boolean;
  /** 业务配置ID */
  businessId?: string;
  /** 主表名称 */
  mainTableName?: string;
  /** 主表字段列表 */
  mainTableFields?: FieldInfo[];
  /** 副表列表 */
  subTables?: SubTableInfo[];
}

interface FieldInfo {
  /** 字段ID */
  id: string;
  /** 字段名称 */
  label: string;
  /** 字段标识 */
  fieldName: string;
  /** 字段类型 */
  fieldType: string;
  /** 是否重点字段（主表配置列开关） */
  isKey?: boolean;
  /** 是否在摘要中显示（主表配置列开关） */
  inSummary?: boolean;
  /** 是否作为列表列字段（副表配置列开关） */
  isColumnField?: boolean;
}

interface SubTableInfo {
  /** 副表ID */
  id: string;
  /** 副表名称 */
  name: string;
  /** 副表标识 */
  tableName: string;
  /** 副表字段列表 */
  fields: FieldInfo[];
  /** 是否启用 */
  enabled?: boolean;
  /** 关联字段 */
  linkFields?: LinkField[];
}

interface LinkField {
  /** 主表字段 */
  mainField: string;
  /** 副表字段 */
  subField: string;
  /** 联动类型: cascade-级联, filter-过滤 */
  linkType: 'cascade' | 'filter';
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  businessId: '',
  mainTableName: '',
  mainTableFields: () => [],
  subTables: () => []
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (
    e: 'confirm',
    data: {
      mainTableFields: FieldInfo[];
      subTables: SubTableInfo[];
    }
  ): void;
  (e: 'cancel'): void;
  (e: 'selectForm', type: 'main' | 'sub', subTableId?: string): void;
}>();

const message = useMessage();
const loading = ref(false);

// 主表字段列表
const mainFields = ref<FieldInfo[]>([]);

// 副表列表
const subTableList = ref<SubTableInfo[]>([]);

// 当前选中的副表
const activeSubTable = ref<string>('');

// 字段类型映射
const fieldTypeMap: Record<string, { label: string; color: string }> = {
  text: { label: '文本', color: 'default' },
  number: { label: '数字', color: 'info' },
  select: { label: '下拉', color: 'success' },
  date: { label: '日期', color: 'warning' },
  datetime: { label: '日期时间', color: 'warning' },
  user: { label: '用户', color: 'error' },
  dept: { label: '部门', color: 'error' },
  textarea: { label: '多行文本', color: 'default' },
  file: { label: '附件', color: 'info' },
  image: { label: '图片', color: 'info' }
};

// 主表字段配置列
const mainFieldColumns: DataTableColumns<FieldInfo> = [
  {
    title: '字段名称',
    key: 'label',
    width: 150
  },
  {
    title: '字段标识',
    key: 'fieldName',
    width: 150
  },
  {
    title: '类型',
    key: 'fieldType',
    width: 100,
    render: row => {
      const type = fieldTypeMap[row.fieldType] || { label: row.fieldType, color: 'default' };
      return h(NTag, { type: type.color as any, size: 'small' }, { default: () => type.label });
    }
  },
  {
    title: '重点字段',
    key: 'isKey',
    width: 100,
    render: row =>
      h(NSwitch, {
        value: row.isKey || false,
        'onUpdate:value': (val: boolean) => {
          const field = mainFields.value.find(f => f.id === row.id);
          if (field) field.isKey = val;
        }
      })
  },
  {
    title: '摘要显示',
    key: 'inSummary',
    width: 100,
    render: row =>
      h(NSwitch, {
        value: row.inSummary || false,
        'onUpdate:value': (val: boolean) => {
          const field = mainFields.value.find(f => f.id === row.id);
          if (field) field.inSummary = val;
        }
      })
  }
];

// 副表字段配置列
const subFieldColumns: DataTableColumns<FieldInfo> = [
  {
    title: '字段名称',
    key: 'label',
    width: 150
  },
  {
    title: '字段标识',
    key: 'fieldName',
    width: 150
  },
  {
    title: '类型',
    key: 'fieldType',
    width: 100,
    render: row => {
      const type = fieldTypeMap[row.fieldType] || { label: row.fieldType, color: 'default' };
      return h(NTag, { type: type.color as any, size: 'small' }, { default: () => type.label });
    }
  },
  {
    title: '列字段',
    key: 'isColumnField',
    width: 100,
    render: row =>
      h(NSwitch, {
        value: row.isColumnField || false,
        'onUpdate:value': (val: boolean) => {
          const subTable = subTableList.value.find(s => s.id === activeSubTable.value);
          if (subTable) {
            const field = subTable.fields.find(f => f.id === row.id);
            if (field) field.isColumnField = val;
          }
        }
      })
  }
];

// 联动字段列
const linkFieldColumns: DataTableColumns<LinkField> = [
  {
    title: '主表字段',
    key: 'mainField',
    width: 180,
    render: row => {
      const field = mainFields.value.find(f => f.fieldName === row.mainField);
      return h(NText, {}, { default: () => field?.label || row.mainField });
    }
  },
  {
    title: '联动方式',
    key: 'linkType',
    width: 120,
    render: row =>
      h(
        NTag,
        {
          type: row.linkType === 'cascade' ? 'success' : 'info',
          size: 'small'
        },
        { default: () => (row.linkType === 'cascade' ? '级联' : '过滤') }
      )
  },
  {
    title: '副表字段',
    key: 'subField',
    width: 180,
    render: row => {
      const subTable = subTableList.value.find(s => s.id === activeSubTable.value);
      const field = subTable?.fields.find(f => f.fieldName === row.subField);
      return h(NText, {}, { default: () => field?.label || row.subField });
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 80,
    render: row =>
      h(
        NButton,
        {
          size: 'tiny',
          type: 'error',
          text: true,
          onClick: () => removeLinkField(row)
        },
        { default: () => '删除' }
      )
  }
];

// 获取当前副表
const currentSubTable = () => subTableList.value.find(s => s.id === activeSubTable.value);

// 添加副表
function addSubTable() {
  const newSubTable: SubTableInfo = {
    id: `sub_${Date.now()}`,
    name: `副表${subTableList.value.length + 1}`,
    tableName: '',
    enabled: true,
    fields: [],
    linkFields: []
  };
  subTableList.value.push(newSubTable);
  activeSubTable.value = newSubTable.id;
}

// 删除副表
function deleteSubTable(subTableId: string) {
  subTableList.value = subTableList.value.filter(s => s.id !== subTableId);
  if (activeSubTable.value === subTableId) {
    activeSubTable.value = subTableList.value[0]?.id || '';
  }
}

// 选择主表表单
function handleSelectMainForm() {
  emit('selectForm', 'main');
}

// 选择副表表单
function handleSelectSubForm(subTableId: string) {
  emit('selectForm', 'sub', subTableId);
}

// 添加联动字段
function addLinkField() {
  const subTable = currentSubTable();
  if (!subTable) return;

  if (subTable.linkFields === undefined) {
    subTable.linkFields = [];
  }

  subTable.linkFields.push({
    mainField: mainFields.value[0]?.fieldName || '',
    subField: subTable.fields[0]?.fieldName || '',
    linkType: 'cascade'
  });
}

// 删除联动字段
function removeLinkField(link: LinkField) {
  const subTable = currentSubTable();
  if (subTable) {
    subTable.linkFields = subTable.linkFields?.filter(l => l !== link);
  }
}

// 确认保存
function handleConfirm() {
  loading.value = true;
  try {
    emit('confirm', {
      mainTableFields: [...mainFields.value],
      subTables: JSON.parse(JSON.stringify(subTableList.value))
    });
    emit('update:visible', false);
    message.success('主表副表配置保存成功');
  } finally {
    loading.value = false;
  }
}

// 关闭
function handleClose() {
  emit('update:visible', false);
  emit('cancel');
}

// 监听visible变化，重置/加载数据
watch(
  () => props.visible,
  val => {
    if (val) {
      // 加载主表字段
      mainFields.value =
        props.mainTableFields.length > 0
          ? props.mainTableFields
          : [
              { id: 'm1', label: '客户名称', fieldName: 'customerName', fieldType: 'text' },
              { id: 'm2', label: '联系电话', fieldName: 'phone', fieldType: 'text' },
              { id: 'm3', label: '客户类型', fieldName: 'customerType', fieldType: 'select' },
              { id: 'm4', label: '负责人员', fieldName: 'manager', fieldType: 'user' },
              { id: 'm5', label: '创建时间', fieldName: 'createTime', fieldType: 'datetime' }
            ];

      // 加载副表
      subTableList.value =
        props.subTables.length > 0
          ? JSON.parse(JSON.stringify(props.subTables))
          : [
              {
                id: 'sub_1',
                name: '副表1',
                tableName: 'sub_table_1',
                enabled: true,
                fields: [
                  { id: 's1', label: '订单编号', fieldName: 'orderNo', fieldType: 'text' },
                  { id: 's2', label: '订单金额', fieldName: 'orderAmount', fieldType: 'number' },
                  { id: 's3', label: '下单日期', fieldName: 'orderDate', fieldType: 'date' }
                ],
                linkFields: []
              }
            ];

      activeSubTable.value = subTableList.value[0]?.id || '';
    }
  }
);
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="主表副表配置"
    :style="{ width: '1000px' }"
    :bordered="false"
    :segmented="{ content: true, footer: true }"
    @update:show="val => emit('update:visible', val)"
  >
    <template #header-extra>
      <NTag type="info">配置表间关系和字段联动</NTag>
    </template>

    <NSpace vertical :size="16" style="width: 100%">
      <!-- 说明 -->
      <NAlert type="info" :show-icon="false">
        <template #header>主表副表配置说明</template>
        <div style="font-size: 12px">
          <NText depth="3">1. 主表是业务数据的主体，副表存储关联的明细数据</NText>
          <br />
          <NText depth="3">2. 可以配置主表与副表之间的联动字段，实现数据级联或过滤</NText>
          <br />
          <NText depth="3">3. 副表数据在主表详情页以Tab形式展示</NText>
        </div>
      </NAlert>

      <NGrid :cols="2" :x-gap="16">
        <!-- 主表配置 -->
        <NGi>
          <NCard title="主表配置" size="small">
            <template #header-extra>
              <NButton size="tiny" type="primary" @click="handleSelectMainForm">选择表单</NButton>
            </template>

            <NSpace vertical :size="8">
              <NText depth="3">表名：{{ mainTableName || 'main_table' }}</NText>
              <NText depth="3">字段数量：{{ mainFields.length }}</NText>
            </NSpace>

            <NDivider />

            <NText strong>字段配置</NText>
            <NDataTable
              :columns="mainFieldColumns"
              :data="mainFields"
              :pagination="{ pageSize: 5 }"
              :row-key="(row: FieldInfo) => row.id"
              size="small"
              bordered
              style="margin-top: 8px"
            />
          </NCard>
        </NGi>

        <!-- 副表列表 -->
        <NGi>
          <NCard title="副表列表" size="small">
            <template #header-extra>
              <NButton size="tiny" type="primary" @click="addSubTable">
                <template #icon>
                  <NIcon aria-hidden="true"><i class="i-ant-design-plus-outlined" /></NIcon>
                </template>
                添加副表
              </NButton>
            </template>

            <NSpace vertical :size="8">
              <div
                v-for="sub in subTableList"
                :key="sub.id"
                class="sub-table-item"
                :class="[{ active: activeSubTable === sub.id }]"
                role="button"
                tabindex="0"
                @click="activeSubTable = sub.id"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <NSwitch v-model:value="sub.enabled" size="small" @click.stop />
                <NText class="sub-table-name">{{ sub.name }}</NText>
                <NTag size="tiny" type="info">{{ sub.fields.length }} 字段</NTag>
                <NButton size="tiny" text type="error" @click.stop="deleteSubTable(sub.id)">
                  <NIcon size="14" aria-hidden="true"><i class="i-ant-design-delete-outlined" /></NIcon>
                </NButton>
              </div>

              <NEmpty v-if="subTableList.length === 0" description="暂无副表" size="small" />
            </NSpace>
          </NCard>
        </NGi>
      </NGrid>

      <!-- 副表详情配置 -->
      <NCard v-if="currentSubTable()" title="副表明细配置" size="small">
        <NGrid :cols="2" :x-gap="16">
          <NGi>
            <NSpace vertical :size="8">
              <NText depth="3">副表名称：{{ currentSubTable()?.name }}</NText>
              <NText depth="3">副表标识：{{ currentSubTable()?.tableName || '（未设置）' }}</NText>
              <NButton size="small" @click="handleSelectSubForm(currentSubTable()!.id)">选择表单</NButton>
            </NSpace>

            <NDivider />

            <NText strong>副表字段</NText>
            <NDataTable
              :columns="subFieldColumns"
              :data="currentSubTable()?.fields || []"
              :pagination="{ pageSize: 5 }"
              :row-key="(row: FieldInfo) => row.id"
              size="small"
              bordered
              style="margin-top: 8px"
            />
          </NGi>

          <NGi>
            <NSpace vertical :size="8">
              <NSpace align="center">
                <NText strong>联动字段配置</NText>
                <NButton size="tiny" type="primary" @click="addLinkField">添加联动</NButton>
              </NSpace>
              <NText depth="3" style="font-size: 12px">配置主表与副表之间的字段联动关系</NText>
            </NSpace>

            <NDataTable
              :columns="linkFieldColumns"
              :data="currentSubTable()?.linkFields || []"
              :pagination="false"
              :row-key="(row: LinkField) => `${row.mainField}__${row.subField}__${row.linkType}`"
              size="small"
              bordered
              style="margin-top: 8px"
            />

            <NEmpty v-if="!currentSubTable()?.linkFields?.length" description="暂无联动配置" size="small" />
          </NGi>
        </NGrid>
      </NCard>
    </NSpace>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" :loading="loading" @click="handleConfirm">保存配置</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.sub-table-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 6px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  background: var(--hover-bg-color);
}

.sub-table-item:hover {
  background: rgb(var(--primary-color) / 0.06);
}

.sub-table-item.active {
  background: rgb(var(--primary-color) / 0.06);
  border: 1px solid #667eea;
}

.sub-table-name {
  flex: 1;
  font-weight: 500;
}
</style>
