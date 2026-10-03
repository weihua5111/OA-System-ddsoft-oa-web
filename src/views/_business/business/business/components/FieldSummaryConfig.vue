/** * 字段摘要配置组件 * @author chenweihua * 功能：配置业务/表单字段摘要，设置哪些字段需要在列表、详情等位置显示摘要 */
<script setup lang="ts">
import { computed, h, ref, watch } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NCheckbox,
  NCheckboxGroup,
  NDataTable,
  NDivider,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NModal,
  NSpace,
  NSwitch,
  NTag,
  NText,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';

interface Props {
  visible: boolean;
  /** 业务配置ID */
  businessId?: string;
  /** 表单字段列表 */
  fieldList?: FieldItem[];
  /** 已配置的摘要字段 */
  summaryFields?: string[];
}

interface FieldItem {
  /** 字段ID */
  id: string;
  /** 字段名称 */
  label: string;
  /** 字段标识 */
  fieldName: string;
  /** 字段类型 */
  fieldType: string;
  /** 是否在摘要中显示 */
  inSummary?: boolean;
  /** 摘要中显示顺序 */
  summaryOrder?: number;
  /** 摘要中显示宽度 */
  summaryWidth?: number;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  businessId: '',
  fieldList: () => [],
  summaryFields: () => []
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (
    e: 'confirm',
    data: {
      summaryFields: string[];
      fieldSettings: Record<string, FieldItem>;
    }
  ): void;
  (e: 'cancel'): void;
}>();

const message = useMessage();
const loading = ref(false);

// 模拟字段列表
const mockFieldList: FieldItem[] = [
  { id: 'f1', label: '客户名称', fieldName: 'customerName', fieldType: 'text' },
  { id: 'f2', label: '联系电话', fieldName: 'phone', fieldType: 'text' },
  { id: 'f3', label: '客户类型', fieldName: 'customerType', fieldType: 'select' },
  { id: 'f4', label: '客户等级', fieldName: 'level', fieldType: 'select' },
  { id: 'f5', label: '负责人员', fieldName: 'manager', fieldType: 'user' },
  { id: 'f6', label: '所属部门', fieldName: 'dept', fieldType: 'dept' },
  { id: 'f7', label: '创建时间', fieldName: 'createTime', fieldType: 'datetime' },
  { id: 'f8', label: '客户地址', fieldName: 'address', fieldType: 'textarea' },
  { id: 'f9', label: '备注', fieldName: 'remark', fieldType: 'textarea' },
  { id: 'f10', label: '合同金额', fieldName: 'amount', fieldType: 'number' },
  { id: 'f11', label: '合同状态', fieldName: 'status', fieldType: 'select' },
  { id: 'f12', label: '到期日期', fieldName: 'expireDate', fieldType: 'date' }
];

// 字段列表
const fieldData = ref<FieldItem[]>([]);

// 摘要字段设置
const fieldSettings = ref<Record<string, FieldItem>>({});

// 已选摘要字段
const selectedSummaryFields = ref<string[]>([]);

// 字段类型映射
const fieldTypeMap: Record<string, { label: string; color: string }> = {
  text: { label: '文本', color: 'default' },
  number: { label: '数字', color: 'info' },
  select: { label: '下拉', color: 'success' },
  date: { label: '日期', color: 'warning' },
  datetime: { label: '日期时间', color: 'warning' },
  user: { label: '用户', color: 'error' },
  dept: { label: '部门', color: 'error' },
  textarea: { label: '多行文本', color: 'default' }
};

// 表格列定义
const columns: DataTableColumns<FieldItem> = [
  {
    title: '选择',
    key: 'selected',
    width: 60,
    render: row =>
      h(NSwitch, {
        value: selectedSummaryFields.value.includes(row.id),
        'onUpdate:value': (val: boolean) => {
          if (val) {
            if (!selectedSummaryFields.value.includes(row.id)) {
              selectedSummaryFields.value.push(row.id);
            }
          } else {
            selectedSummaryFields.value = selectedSummaryFields.value.filter(id => id !== row.id);
          }
          updateFieldSettings(row.id);
        }
      })
  },
  {
    title: '字段名称',
    key: 'label',
    width: 120
  },
  {
    title: '字段标识',
    key: 'fieldName',
    width: 140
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
    title: '摘要顺序',
    key: 'summaryOrder',
    width: 120,
    render: row => {
      if (!selectedSummaryFields.value.includes(row.id)) {
        return h(NText, { depth: 3 }, { default: () => '-' });
      }
      return h(
        'span',
        {
          style: { fontWeight: 600, color: '#667eea' }
        },
        selectedSummaryFields.value.indexOf(row.id) + 1
      );
    }
  },
  {
    title: '显示宽度',
    key: 'summaryWidth',
    width: 120,
    render: row => {
      if (!selectedSummaryFields.value.includes(row.id)) {
        return h(NText, { depth: 3 }, { default: () => '-' });
      }
      return h(
        'span',
        { style: { fontSize: '12px', color: '#86909c' } },
        `${fieldSettings.value[row.id]?.summaryWidth || 100}px`
      );
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    render: row => {
      if (!selectedSummaryFields.value.includes(row.id)) {
        return h(NText, { depth: 3 }, { default: () => '-' });
      }
      return h(
        NSpace,
        { size: 4 },
        {
          default: () => [
            h(
              NButton,
              {
                size: 'tiny',
                text: true,
                disabled: selectedSummaryFields.value.indexOf(row.id) === 0,
                onClick: () => moveField(row.id, -1)
              },
              { default: () => '上移' }
            ),
            h(
              NButton,
              {
                size: 'tiny',
                text: true,
                disabled: selectedSummaryFields.value.indexOf(row.id) === selectedSummaryFields.value.length - 1,
                onClick: () => moveField(row.id, 1)
              },
              { default: () => '下移' }
            )
          ]
        }
      );
    }
  }
];

// 上移/下移字段
function moveField(fieldId: string, direction: number) {
  const index = selectedSummaryFields.value.indexOf(fieldId);
  const newIndex = index + direction;
  if (newIndex >= 0 && newIndex < selectedSummaryFields.value.length) {
    const temp = selectedSummaryFields.value[index];
    selectedSummaryFields.value[index] = selectedSummaryFields.value[newIndex];
    selectedSummaryFields.value[newIndex] = temp;
    // 更新顺序
    selectedSummaryFields.value.forEach((id, i) => {
      if (fieldSettings.value[id]) {
        fieldSettings.value[id].summaryOrder = i + 1;
      }
    });
  }
}

// 更新字段设置
function updateFieldSettings(fieldId: string) {
  if (!fieldSettings.value[fieldId]) {
    fieldSettings.value[fieldId] = {
      ...fieldData.value.find(f => f.id === fieldId)!,
      summaryOrder: selectedSummaryFields.value.indexOf(fieldId) + 1,
      summaryWidth: 100
    };
  } else {
    fieldSettings.value[fieldId].summaryOrder = selectedSummaryFields.value.indexOf(fieldId) + 1;
  }
}

// 全选/取消全选
function toggleSelectAll(checked: boolean) {
  if (checked) {
    selectedSummaryFields.value = fieldData.value.map(f => f.id);
  } else {
    selectedSummaryFields.value = [];
  }
  // 初始化所有字段设置
  fieldData.value.forEach(f => {
    fieldSettings.value[f.id] = {
      ...f,
      summaryOrder: selectedSummaryFields.value.indexOf(f.id) + 1,
      summaryWidth: 100
    };
  });
}

// 确认保存
function handleConfirm() {
  loading.value = true;
  try {
    // 更新所有选中字段的顺序
    selectedSummaryFields.value.forEach((id, index) => {
      if (fieldSettings.value[id]) {
        fieldSettings.value[id].summaryOrder = index + 1;
      }
    });

    emit('confirm', {
      summaryFields: selectedSummaryFields.value,
      fieldSettings: { ...fieldSettings.value }
    });
    emit('update:visible', false);
    message.success('字段摘要配置保存成功');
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
      // 加载字段列表
      fieldData.value = props.fieldList.length > 0 ? props.fieldList : mockFieldList;

      // 加载已选摘要字段
      selectedSummaryFields.value = [...props.summaryFields];

      // 初始化字段设置
      fieldSettings.value = {};
      fieldData.value.forEach(f => {
        fieldSettings.value[f.id] = {
          ...f,
          summaryOrder: selectedSummaryFields.value.indexOf(f.id) + 1,
          summaryWidth: 100
        };
      });
    }
  }
);

// 摘要预览
const summaryPreview = computed(() => {
  return selectedSummaryFields.value
    .map(id => fieldSettings.value[id]?.label || '')
    .filter(Boolean)
    .join(' | ');
});
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="字段摘要配置"
    :style="{ width: '900px' }"
    :bordered="false"
    :segmented="{ content: true, footer: true }"
    @update:show="val => emit('update:visible', val)"
  >
    <template #header-extra>
      <NTag type="info">配置列表和详情页显示字段</NTag>
    </template>

    <NGrid :cols="1" :y-gap="16">
      <!-- 说明 -->
      <NGi>
        <NAlert type="info" :show-icon="false">
          <template #header>字段摘要说明</template>
          <div style="font-size: 12px">
            <NText depth="3">1. 勾选的字段将在业务列表、详情页等位置显示为摘要信息</NText>
            <br />
            <NText depth="3">2. 可以拖拽调整显示顺序，序号越小显示越靠前</NText>
            <br />
            <NText depth="3">3. 建议选择3-5个关键字段作为摘要显示</NText>
          </div>
        </NAlert>
      </NGi>

      <!-- 摘要预览 -->
      <NGi v-if="selectedSummaryFields.length > 0">
        <NCard size="small" title="摘要预览">
          <div class="summary-preview">
            <NText>{{ summaryPreview || '（暂无字段）' }}</NText>
          </div>
        </NCard>
      </NGi>

      <!-- 批量操作 -->
      <NGi>
        <NSpace>
          <NCheckbox
            :checked="selectedSummaryFields.length === fieldData.length && fieldData.length > 0"
            :indeterminate="selectedSummaryFields.length > 0 && selectedSummaryFields.length < fieldData.length"
            @update:checked="toggleSelectAll"
          >
            {{ selectedSummaryFields.length === fieldData.length ? '取消全选' : '全选' }}
          </NCheckbox>
          <NText depth="3">已选择 {{ selectedSummaryFields.length }} 个字段</NText>
        </NSpace>
      </NGi>

      <!-- 字段列表 -->
      <NGi>
        <NDataTable
          :columns="columns"
          :data="fieldData"
          :pagination="{
            pageSize: 10
          }"
          :row-key="(row: FieldItem) => row.id"
          size="small"
          bordered
        />
      </NGi>
    </NGrid>

    <template #footer>
      <NSpace justify="space-between">
        <NSpace>
          <NTag type="success">{{ selectedSummaryFields.length }} 个字段</NTag>
          <NTag type="info">将在列表/详情页显示</NTag>
        </NSpace>
        <NSpace>
          <NButton @click="handleClose">取消</NButton>
          <NButton type="primary" :loading="loading" @click="handleConfirm">保存配置</NButton>
        </NSpace>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.summary-preview {
  padding: 12px 16px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 6px;
  color: #fff;
  font-size: 13px;
}
</style>
