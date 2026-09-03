<script setup lang="ts">
/**
 * LedgerConfig - 流程台账配置组件
 *
 * 功能:
 * 1. 台账URL配置（显示、打开、复制、刷新）
 * 2. 每页条数配置
 * 3. 权限配置（可查看全部数据人员、可导出全部数据人员）
 * 4. 表格列配置（流程属性、表单字段，支持共享表单）
 * 5. 流程存档配置
 *
 * @example
 * <LedgerConfig
 *   v-model:visible="visible"
 *   :proc-def-id="procDefId"
 *   :step-id="stepId"
 *   :model-id="modelId"
 *   :step-list="stepList"
 *   :all-flow-node-data="allFlowNodeData"
 *   @success="handleSuccess"
 * />
 */
import { ref, reactive, computed, watch, onMounted, h } from 'vue';
import {
  NCard,
  NButton,
  NSpace,
  NInput,
  NInputNumber,
  NSwitch,
  NRadio,
  NSelect,
  NModal,
  NGrid,
  NGi,
  NIcon,
  useMessage,
  NPopconfirm,
  NCollapse,
  NCollapseItem,
  NCheckbox,
  NCheckboxGroup,
  NDataTable,
  NText,
  NTabs,
  NTabPane,
  NPopover,
  NTag,
  NIconWrapper
} from 'naive-ui';
import { $t } from '@/locales';
import {
  fetchLedgerConfig,
  fetchSaveLedgerConfig,
  fetchRefreshLedgerUrl
} from '@/service/api/workflow';
import UserSelector from '@/views/design/components/UserSelector/index.vue';

defineOptions({ name: 'LedgerConfig' });

// ==================== Props & Emits ====================

interface Props {
  /** 弹窗可见性 */
  visible: boolean;
  /** 流程定义ID */
  procDefId: string;
  /** 当前步骤ID */
  stepId: string;
  /** 模型ID */
  modelId: string;
  /** 所有步骤列表 */
  stepList: Array<{ key: string; label: string }>;
  /** 所有步骤的节点数据（包含表单和字段信息） */
  allFlowNodeData: Record<string, any>;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'update:visible', visible: boolean): void;
  (e: 'success'): void;
}>();

// ==================== 类型定义 ====================

/** 流程属性 */
interface FlowProperty {
  key: string;
  name: string;
}

/** 列配置 */
interface ColumnConfig {
  id?: string;
  columnName: string;
  dataSource: 'flow_property' | 'form_field';
  propertyKey: string;
  sourceStepId: string;
  sourceFormKey: string;
  sourceFormId: string;
  sourceFormVersion: number;
  sourceFieldId: string;
  searchable: boolean;
  sortOrder: number;
  formList: Array<{ key: string; label: string; shareStepId?: string }>;
  formFieldList: Array<{ key: string; label: string }>;
}

/** 用户信息 */
interface UserInfo {
  userId: string;
  userName: string;
}

/** 台账配置响应 */
interface LedgerConfigResponse {
  id?: string;
  ledgerUrl?: string;
  pageSize?: number;
  viewAllUsers?: UserInfo[];
  exportAllUsers?: UserInfo[];
  columns?: ColumnConfig[];
  archiveConfig?: string | ArchiveConfig;
}

// ==================== 状态 ====================

const message = useMessage();

/** 加载状态 */
const loading = ref(false);
const saving = ref(false);

/** 配置数据 */
const configId = ref<string | null>(null);
const ledgerUrl = ref('');
const pageSize = ref(15);
const viewAllUsers = ref<UserInfo[]>([]);
const exportAllUsers = ref<UserInfo[]>([]);
const columns = ref<ColumnConfig[]>([]);

/** 存档配置数据 */
interface ArchiveField {
  fieldName: string;
  fieldType: string;
  fieldComment: string;
  sourceType: 'variable' | 'formField' | 'fixed';
  sourceField?: string;
  fixedValue?: string;
}

interface ArchiveConfig {
  enabled: boolean;
  tableName: string;
  tableComment: string;
  fields: ArchiveField[];
  archiveTriggers: string[];
  archiveCondition: string;
  retentionDays: number;
  autoCleanup: boolean;
  cleanupSchedule: string;
  cleanupCondition: string;
}

const archiveConfig = ref<ArchiveConfig>({
  enabled: false,
  tableName: 'flow_ledger_archive',
  tableComment: '流程存档表',
  fields: [],
  archiveTriggers: ['processEnd'],
  archiveCondition: 'all',
  retentionDays: 365,
  autoCleanup: false,
  cleanupSchedule: 'monthly',
  cleanupCondition: ''
});

/** 存档字段表格列定义 */
const archiveFieldColumns = [
  { title: '字段名', key: 'fieldName', width: 120 },
  { title: '字段类型', key: 'fieldType', width: 100 },
  { title: '说明', key: 'fieldComment', width: 120 },
  {
    title: '来源',
    key: 'sourceType',
    width: 100,
    render: (row: ArchiveField) => {
      const typeMap: Record<string, string> = {
        variable: '流程变量',
        formField: '表单字段',
        fixed: '固定值'
      };
      return typeMap[row.sourceType] || row.sourceType;
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 80,
    render: (_row: ArchiveField, index: number) => {
      return h('div', { style: 'display: flex; gap: 4px;' }, [
        h(
          NButton,
          {
            size: 'tiny',
            type: 'error',
            text: true,
            onClick: () => removeArchiveField(index)
          },
          { default: () => '删除' }
        )
      ]);
    }
  }
];

/** 用户选择器 */
const userSelectorVisible = ref(false);
const userSelectorType = ref<'viewAll' | 'exportAll'>('viewAll');
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

// ==================== 常量 ====================

/** 流程属性列表 */
const flowProperties: FlowProperty[] = [
  { key: 'sn', name: '流水号' },
  { key: 'name', name: '流程名称' },
  { key: 'startime', name: '新建时间' },
  { key: 'finishTime', name: '结束时间' },
  { key: 'proCateName', name: '流程分类' },
  { key: 'status', name: '流程状态' },
  { key: 'currentStep', name: '当前步骤' },
  { key: 'userName', name: '流程新建人' },
  { key: 'department', name: '所在部门' },
  { key: 'currentHandler', name: '当前办理人' },
  { key: 'urgency', name: '紧急程度' }
];

// ==================== 计算属性 ====================

/** 台账URL显示文本 */
const ledgerUrlDisplay = computed(() => ledgerUrl.value || '');

/** 可查看全部数据人员显示文本 */
const viewAllUsersText = computed(() => {
  if (!viewAllUsers.value || viewAllUsers.value.length === 0) return '';
  return viewAllUsers.value.map(u => u.userName).join(', ');
});

/** 可导出全部数据人员显示文本 */
const exportAllUsersText = computed(() => {
  if (!exportAllUsers.value || exportAllUsers.value.length === 0) return '';
  return exportAllUsers.value.map(u => u.userName).join(', ');
});

/** 步骤选项 */
const stepOptions = computed(() => {
  return props.stepList.map(step => ({
    label: step.label,
    value: step.key
  }));
});

// ==================== 方法 ====================

/** 创建空列配置 */
function createEmptyColumn(): ColumnConfig {
  return {
    columnName: '',
    dataSource: 'flow_property',
    propertyKey: '',
    sourceStepId: '',
    sourceFormKey: '',
    sourceFormId: '',
    sourceFormVersion: 1,
    sourceFieldId: '',
    searchable: false,
    sortOrder: 0,
    formList: [],
    formFieldList: []
  };
}

/** 加载台账配置 */
async function loadConfig() {
  if (!props.procDefId || !props.stepId) return;

  loading.value = true;
  try {
    const res = await fetchLedgerConfig(props.stepId);
    const config = res.data as LedgerConfigResponse | null;

    if (config) {
      configId.value = config.id || null;
      ledgerUrl.value = config.ledgerUrl || '';
      pageSize.value = config.pageSize || 15;

      if (config.viewAllUsers) {
        viewAllUsers.value = config.viewAllUsers;
      } else {
        viewAllUsers.value = [];
      }

      if (config.exportAllUsers) {
        exportAllUsers.value = config.exportAllUsers;
      } else {
        exportAllUsers.value = [];
      }

      if (config.columns && config.columns.length > 0) {
        columns.value = config.columns.map(col => {
          const searchableValue = col.searchable as boolean | number | string;
          const column: ColumnConfig = {
            ...col,
            searchable: searchableValue === 1 || searchableValue === true || searchableValue === '1',
            sourceFormKey: col.sourceFormId && col.sourceFormVersion
              ? col.sourceFormId + '.' + col.sourceFormVersion
              : '',
            formList: [],
            formFieldList: []
          };
          // 恢复表单和字段列表
          if (col.dataSource === 'form_field' && col.sourceStepId) {
            loadFormListForColumn(column);
            if (column.sourceFormKey) {
              loadFieldListForColumn(column);
            }
          }
          return column;
        });
      } else {
        columns.value = [createEmptyColumn()];
      }

      // 加载存档配置
      if (config.archiveConfig) {
        if (typeof config.archiveConfig === 'string') {
          try {
            archiveConfig.value = JSON.parse(config.archiveConfig);
          } catch {
            // ignore parse error
          }
        } else {
          archiveConfig.value = config.archiveConfig;
        }
      } else {
        // 重置存档配置
        archiveConfig.value = {
          enabled: false,
          tableName: 'flow_ledger_archive',
          tableComment: '流程存档表',
          fields: [],
          archiveTriggers: ['processEnd'],
          archiveCondition: 'all',
          retentionDays: 365,
          autoCleanup: false,
          cleanupSchedule: 'monthly',
          cleanupCondition: ''
        };
      }
    } else {
      resetForm();
    }
  } catch {
    message.error('加载台账配置失败');
    resetForm();
  } finally {
    loading.value = false;
  }
}

/** 重置表单 */
function resetForm() {
  configId.value = null;
  ledgerUrl.value = '';
  pageSize.value = 15;
  viewAllUsers.value = [];
  exportAllUsers.value = [];
  columns.value = [createEmptyColumn()];
  // 重置存档配置
  archiveConfig.value = {
    enabled: false,
    tableName: 'flow_ledger_archive',
    tableComment: '流程存档表',
    fields: [],
    archiveTriggers: ['processEnd'],
    archiveCondition: 'all',
    retentionDays: 365,
    autoCleanup: false,
    cleanupSchedule: 'monthly',
    cleanupCondition: ''
  };
}

/** 为列加载表单列表（支持共享表单） */
function loadFormListForColumn(column: ColumnConfig) {
  const stepId = column.sourceStepId;
  const flowNodeData = props.allFlowNodeData[stepId];
  if (!flowNodeData || !flowNodeData.form || !flowNodeData.form.formList) {
    column.formList = [];
    return;
  }

  const formArr = flowNodeData.form.formList;
  const formList: Array<{ key: string; label: string; shareStepId?: string }> = [];

  for (const formItem of formArr) {
    if (formItem.shareStepId) {
      // 共享表单：使用被共享步骤的表单
      const shareStepId = formItem.shareStepId;
      const shareStepData = props.allFlowNodeData[shareStepId];
      if (shareStepData && shareStepData.form && shareStepData.form.formList) {
        for (const shareForm of shareStepData.form.formList) {
          if (shareForm.formId === formItem.formId) {
            const key = formItem.formId + '.' + formItem.formVersion;
            formList.push({
              label: formItem.formName + ' (共享)',
              key: key,
              shareStepId: shareStepId
            });
            break;
          }
        }
      }
    } else if (formItem.defaultForm) {
      // 非共享表单：只添加默认表单
      const key = formItem.formId + '.' + formItem.formVersion;
      formList.push({ label: formItem.formName, key: key });
    }
  }
  column.formList = formList;
}

/** 为列加载字段列表（支持共享表单） */
function loadFieldListForColumn(column: ColumnConfig) {
  const stepId = column.sourceStepId;
  const formKey = column.sourceFormKey;
  if (!stepId || !formKey) {
    column.formFieldList = [];
    return;
  }

  const flowNodeData = props.allFlowNodeData[stepId];
  if (!flowNodeData || !flowNodeData.form || !flowNodeData.form.formList) {
    column.formFieldList = [];
    return;
  }

  const formArr = flowNodeData.form.formList;
  for (const formItem of formArr) {
    const key = formItem.formId + '.' + formItem.formVersion;
    if (key === formKey) {
      if (formItem.shareStepId) {
        // 共享表单：从被共享的步骤获取字段
        const shareStepId = formItem.shareStepId;
        const shareStepData = props.allFlowNodeData[shareStepId];
        if (shareStepData && shareStepData.form && shareStepData.form.formList) {
          for (const shareForm of shareStepData.form.formList) {
            if (shareForm.formId === formItem.formId && shareForm.fields) {
              column.formFieldList = shareForm.fields.map((field: any) => ({
                label: field.fieldName,
                key: field.fieldId
              }));
              return;
            }
          }
        }
      } else if (formItem.fields) {
        // 非共享表单
        column.formFieldList = formItem.fields.map((field: any) => ({
          label: field.fieldName,
          key: field.fieldId
        }));
        return;
      }
    }
  }
  column.formFieldList = [];
}

/** 数据来源变更 */
function onDataSourceChange(index: number) {
  const column = columns.value[index];
  if (column.dataSource === 'flow_property') {
    column.sourceStepId = '';
    column.sourceFormKey = '';
    column.sourceFormId = '';
    column.sourceFieldId = '';
    column.formList = [];
    column.formFieldList = [];
    column.columnName = '';
  } else {
    column.propertyKey = '';
    column.columnName = '';
  }
}

/** 流程属性变更 */
function onPropertyChange(index: number) {
  const column = columns.value[index];
  const prop = flowProperties.find(p => p.key === column.propertyKey);
  if (prop) {
    column.columnName = prop.name;
  }
}

/** 步骤变更（支持共享表单） */
function onStepChange(index: number) {
  const column = columns.value[index];
  column.sourceFormKey = '';
  column.sourceFormId = '';
  column.sourceFieldId = '';
  column.formFieldList = [];
  column.columnName = '';

  const stepId = column.sourceStepId;
  const flowNodeData = props.allFlowNodeData[stepId];

  if (!flowNodeData || !flowNodeData.form || !flowNodeData.form.formList) {
    column.formList = [];
    return;
  }

  const formArr = flowNodeData.form.formList;
  const formList: Array<{ key: string; label: string; shareStepId?: string }> = [];

  for (const formItem of formArr) {
    if (formItem.shareStepId) {
      const shareStepId = formItem.shareStepId;
      const shareStepData = props.allFlowNodeData[shareStepId];
      if (shareStepData && shareStepData.form && shareStepData.form.formList) {
        for (const shareForm of shareStepData.form.formList) {
          if (shareForm.formId === formItem.formId) {
            const key = formItem.formId + '.' + formItem.formVersion;
            formList.push({
              label: formItem.formName + ' (共享)',
              key: key,
              shareStepId: shareStepId
            });
            break;
          }
        }
      }
    } else if (formItem.defaultForm) {
      const key = formItem.formId + '.' + formItem.formVersion;
      formList.push({ label: formItem.formName, key: key });
    }
  }
  column.formList = formList;
}

/** 表单变更（支持共享表单） */
function onFormChange(index: number) {
  const column = columns.value[index];
  column.sourceFieldId = '';
  column.columnName = '';

  const formKey = column.sourceFormKey;
  if (!formKey) {
    column.formFieldList = [];
    column.sourceFormId = '';
    column.sourceFormVersion = 1;
    return;
  }

  // 解析formId和formVersion
  const parts = formKey.split('.');
  column.sourceFormId = parts[0];
  column.sourceFormVersion = parts.length > 1 ? parseInt(parts[1]) : 1;

  const stepId = column.sourceStepId;
  const flowNodeData = props.allFlowNodeData[stepId];

  if (!flowNodeData || !flowNodeData.form || !flowNodeData.form.formList) {
    column.formFieldList = [];
    return;
  }

  const formArr = flowNodeData.form.formList;
  for (const formItem of formArr) {
    const key = formItem.formId + '.' + formItem.formVersion;
    if (key === formKey) {
      if (formItem.shareStepId) {
        const shareStepId = formItem.shareStepId;
        const shareStepData = props.allFlowNodeData[shareStepId];
        if (shareStepData && shareStepData.form && shareStepData.form.formList) {
          for (const shareForm of shareStepData.form.formList) {
            if (shareForm.formId === formItem.formId && shareForm.fields) {
              column.formFieldList = shareForm.fields.map((field: any) => ({
                label: field.fieldName,
                key: field.fieldId
              }));
              return;
            }
          }
        }
      } else if (formItem.fields) {
        column.formFieldList = formItem.fields.map((field: any) => ({
          label: field.fieldName,
          key: field.fieldId
        }));
        return;
      }
    }
  }
  column.formFieldList = [];
}

/** 字段变更 */
function onFieldChange(index: number) {
  const column = columns.value[index];
  const field = column.formFieldList.find(f => f.key === column.sourceFieldId);
  if (field) {
    column.columnName = field.label;
  }
}

/** 添加列 */
function addColumn(index: number) {
  const newColumn = createEmptyColumn();
  newColumn.sortOrder = index + 1;
  columns.value.splice(index + 1, 0, newColumn);
  updateSortOrder();
}

/** 删除列 */
function removeColumn(index: number) {
  if (columns.value.length > 1) {
    columns.value.splice(index, 1);
    updateSortOrder();
  }
}

/** 更新排序号 */
function updateSortOrder() {
  columns.value.forEach((col, idx) => {
    col.sortOrder = idx;
  });
}

// ==================== 存档字段管理 ====================

/** 添加存档字段 */
function addArchiveField() {
  if (!archiveConfig.value.fields) {
    archiveConfig.value.fields = [];
  }
  archiveConfig.value.fields.push({
    fieldName: '',
    fieldType: 'varchar',
    fieldComment: '',
    sourceType: 'variable'
  });
}

/** 删除存档字段 */
function removeArchiveField(index: number) {
  if (archiveConfig.value.fields) {
    archiveConfig.value.fields.splice(index, 1);
  }
}

/** 更新存档字段 */
function updateArchiveField(index: number, field: ArchiveField) {
  if (archiveConfig.value.fields) {
    archiveConfig.value.fields[index] = field;
  }
}

/** 打开用户选择器 */
function openUserSelector(type: 'viewAll' | 'exportAll') {
  userSelectorType.value = type;
  const users = type === 'viewAll' ? viewAllUsers.value : exportAllUsers.value;
  const formattedUsers = users.map(u => ({
    id: u.userId,
    name: u.userName
  }));
  userSelectorRef.value?.show(formattedUsers);
}

/** 用户选择确认 */
function handleUserSelected(users: Array<{ id: string; name: string }>) {
  const formattedUsers = users.map(u => ({
    userId: u.id,
    userName: u.name
  }));

  if (userSelectorType.value === 'viewAll') {
    viewAllUsers.value = formattedUsers;
  } else {
    exportAllUsers.value = formattedUsers;
  }
}

/** 打开台账URL */
function openUrl() {
  if (!ledgerUrl.value) {
    message.warning('请先保存配置生成URL');
    return;
  }
  const fullUrl = window.location.origin + '/flow/ledger/' + ledgerUrl.value;
  window.open(fullUrl, '_blank');
}

/** 复制URL */
function copyUrl() {
  if (!ledgerUrl.value) {
    message.warning('请先保存配置生成URL');
    return;
  }
  const fullUrl = window.location.origin + '/flow/ledger/' + ledgerUrl.value;

  const textarea = document.createElement('textarea');
  textarea.value = fullUrl;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);

  try {
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);
    const successful = document.execCommand('copy');
    if (successful) {
      message.success('URL已复制到剪贴板');
    } else {
      message.error('复制失败，请手动复制');
    }
  } catch {
    message.error('复制失败，请手动复制');
  } finally {
    document.body.removeChild(textarea);
  }
}

/** 刷新URL */
async function refreshUrl() {
  if (!configId.value) {
    message.warning('请先保存配置');
    return;
  }

  const confirmed = await new Promise<boolean>((resolve) => {
    NModal.confirm({
      type: 'warning',
      title: '确认刷新URL',
      content: '刷新后原URL将失效，确定要刷新吗？',
      positiveText: '确定',
      negativeText: '取消',
      onPositiveClick: () => resolve(true),
      onNegativeClick: () => resolve(false)
    });
  });

  if (!confirmed) return;

  try {
    const res = await fetchRefreshLedgerUrl(props.stepId);
    if (res.data) {
      ledgerUrl.value = res.data as string;
      message.success('URL刷新成功');
    }
  } catch {
    message.error('刷新URL失败');
  }
}

/** 保存配置 */
async function saveConfig() {
  // 验证
  for (let i = 0; i < columns.value.length; i++) {
    const col = columns.value[i];
    if (col.dataSource === 'flow_property' && !col.propertyKey) {
      message.warning(`第${i + 1}列请选择流程属性`);
      return;
    }
    if (col.dataSource === 'form_field' && (!col.sourceStepId || !col.sourceFormKey || !col.sourceFieldId)) {
      message.warning(`第${i + 1}列请完整选择步骤、表单和字段`);
      return;
    }
  }

  saving.value = true;
  try {
    const configData = {
      procId: props.procDefId,
      stepId: props.stepId,
      modelId: props.modelId,
      pageSize: pageSize.value || 15,
      viewAllUsers: JSON.stringify(viewAllUsers.value),
      exportAllUsers: JSON.stringify(exportAllUsers.value),
      columns: columns.value.map((col, idx) => ({
        id: col.id,
        columnName: col.columnName,
        dataSource: col.dataSource,
        propertyKey: col.propertyKey,
        sourceStepId: col.sourceStepId,
        sourceFormId: col.sourceFormId,
        sourceFormVersion: col.sourceFormVersion,
        sourceFieldId: col.sourceFieldId,
        searchable: col.searchable ? 1 : 0,
        sortOrder: idx
      })),
      // 存档配置
      archiveConfig: JSON.stringify(archiveConfig.value)
    } as any;

    const res = await fetchSaveLedgerConfig(configData);
    if (res.data) {
      const result = res.data as any;
      configId.value = result.id || configId.value;
      ledgerUrl.value = result.ledgerUrl || ledgerUrl.value;
      message.success('保存成功');
      emit('success');
    }
  } catch {
    message.error('保存失败');
  } finally {
    saving.value = false;
  }
}

/** 关闭弹窗 */
function handleClose() {
  emit('update:visible', false);
}

// ==================== 监听 ====================

/** 监听可见性变化 */
watch(() => props.visible, (val) => {
  if (val && props.procDefId && props.stepId) {
    loadConfig();
  }
});

/** 监听流程定义ID和步骤ID变化 */
watch(
  [() => props.procDefId, () => props.stepId],
  ([procDefId, stepId]) => {
    if (props.visible && procDefId && stepId) {
      loadConfig();
    }
  }
);
</script>

<template>
  <NModal
    :show="visible"
    preset="dialog"
    class="ledger-config-modal"
    style="width: 900px; max-width: 90vw;"
    :title="'台账配置'"
    :positive-text="'保存'"
    :negative-text="'取消'"
    :loading="saving"
    @positive-click="saveConfig"
    @negative-click="handleClose"
    @update:show="(val: boolean) => emit('update:visible', val)"
  >
    <div class="ledger-config">
      <!-- 台账URL -->
      <div class="config-item">
        <div class="item-label">台账URL</div>
        <div class="item-content">
          <NInput
            v-model:value="ledgerUrlDisplay"
            readonly
            placeholder="保存后自动生成"
            style="width: 400px;"
          >
            <template #prefix>
              <NIcon aria-hidden="true"><Icon icon="material-symbols:link" aria-hidden="true" /></NIcon>
            </template>
          </NInput>
          <NButton type="primary" text @click="openUrl" :disabled="!ledgerUrl">
            <template #icon>
              <NIcon aria-hidden="true"><Icon icon="material-symbols:open-in-new" aria-hidden="true" /></NIcon>
            </template>
            打开
          </NButton>
          <NButton type="primary" text @click="copyUrl" :disabled="!ledgerUrl">
            <template #icon>
              <NIcon aria-hidden="true"><Icon icon="material-symbols:content-copy" aria-hidden="true" /></NIcon>
            </template>
            复制
          </NButton>
          <NButton type="primary" text @click="refreshUrl" :disabled="!configId">
            <template #icon>
              <NIcon aria-hidden="true"><Icon icon="material-symbols:refresh" aria-hidden="true" /></NIcon>
            </template>
            刷新
          </NButton>
        </div>
      </div>

      <!-- 默认每页条数 -->
      <div class="config-item">
        <div class="item-label">默认每页条数</div>
        <div class="item-content">
          <NInputNumber
            v-model:value="pageSize"
            :min="5"
            :max="100"
            style="width: 100px;"
          />
          <span class="item-tip">（台账数据列表默认15条/页，最大100）</span>
        </div>
      </div>

      <!-- 可查看全部数据人员 -->
      <div class="config-item">
        <div class="item-label">可查看全部数据人员</div>
        <div class="item-content">
          <NInput
            :value="viewAllUsersText"
            readonly
            placeholder="请选择"
            style="width: 400px; cursor: pointer;"
            @click="openUserSelector('viewAll')"
          >
            <template #prefix>
              <NIcon aria-hidden="true"><Icon icon="material-symbols:person" aria-hidden="true" /></NIcon>
            </template>
            <template #suffix>
              <NIcon
                class="cursor-pointer"
                @click.stop="openUserSelector('viewAll')"
               aria-hidden="true">
                <Icon icon="material-symbols:add-circle" aria-hidden="true" />
              </NIcon>
            </template>
          </NInput>
          <span class="item-tip">只能查看自己发起与经手的数据，授权后可查看全部</span>
        </div>
      </div>

      <!-- 可导出全部数据人员 -->
      <div class="config-item">
        <div class="item-label">可导出全部数据人员</div>
        <div class="item-content">
          <NInput
            :value="exportAllUsersText"
            readonly
            placeholder="请选择"
            style="width: 400px; cursor: pointer;"
            @click="openUserSelector('exportAll')"
          >
            <template #prefix>
              <NIcon aria-hidden="true"><Icon icon="material-symbols:person" aria-hidden="true" /></NIcon>
            </template>
            <template #suffix>
              <NIcon
                class="cursor-pointer"
                @click.stop="openUserSelector('exportAll')"
               aria-hidden="true">
                <Icon icon="material-symbols:add-circle" aria-hidden="true" />
              </NIcon>
            </template>
          </NInput>
          <span class="item-tip">只能导出自己发起与经手的数据，授权后可导出全部</span>
        </div>
      </div>

      <!-- 设置台账表格列 -->
      <div class="config-item">
        <div class="item-label">设置台账表格列</div>
        <div class="item-content">
          <span class="item-tip">只能查看自己发起与经手的数据，授权后可查看全部</span>
        </div>
      </div>

      <!-- 列配置区域 -->
      <div class="column-list">
        <div
          v-for="(column, index) in columns"
          :key="index"
          class="column-item"
        >
          <!-- 可搜索开关 -->
          <NSwitch
            v-model:value="column.searchable"
            size="small"
          >
            <template #checked>可搜索</template>
            <template #unchecked>可搜索</template>
          </NSwitch>

          <!-- 设置列值来源 -->
          <span style="margin: 0 8px;">设置列值来源</span>
          <NSelect
            v-model:value="column.dataSource"
            :options="[
              { label: '流程属性', value: 'flow_property' },
              { label: '流程表单', value: 'form_field' }
            ]"
            style="width: 120px;"
            @update:value="() => onDataSourceChange(index)"
          />

          <!-- 流程属性选择 -->
          <template v-if="column.dataSource === 'flow_property'">
            <NSelect
              v-model:value="column.propertyKey"
              :options="flowProperties.map(p => ({ label: p.name, value: p.key }))"
              placeholder="选择流程字段"
              filterable
              clearable
              style="width: 140px;"
              @update:value="() => onPropertyChange(index)"
            />
          </template>

          <!-- 表单字段选择（级联：步骤->表单->字段） -->
          <template v-if="column.dataSource === 'form_field'">
            <!-- 选择步骤 -->
            <NSelect
              v-model:value="column.sourceStepId"
              :options="stepOptions"
              placeholder="选择步骤"
              filterable
              clearable
              style="width: 120px; margin-left: 8px;"
              @update:value="() => onStepChange(index)"
            />

            <!-- 选择表单 -->
            <NSelect
              v-model:value="column.sourceFormKey"
              :options="column.formList.map(f => ({ label: f.label, value: f.key }))"
              placeholder="选择表单"
              filterable
              clearable
              :disabled="!column.sourceStepId"
              style="width: 120px; margin-left: 8px;"
              @update:value="() => onFormChange(index)"
            />

            <!-- 选择字段 -->
            <NSelect
              v-model:value="column.sourceFieldId"
              :options="column.formFieldList.map(f => ({ label: f.label, value: f.key }))"
              placeholder="选择字段"
              filterable
              clearable
              :disabled="!column.sourceFormKey"
              style="width: 120px; margin-left: 8px;"
              @update:value="() => onFieldChange(index)"
            />
          </template>

          <!-- 操作按钮 -->
          <NButton
            type="primary"
            text
            @click="addColumn(index)"
            style="margin-left: 15px;"
          >
            <template #icon>
              <NIcon aria-hidden="true"><Icon icon="material-symbols:add-circle" aria-hidden="true" /></NIcon>
            </template>
          </NButton>
          <NButton
            v-if="columns.length > 1"
            type="error"
            text
            @click="removeColumn(index)"
          >
            <template #icon>
              <NIcon aria-hidden="true"><Icon icon="material-symbols:close-circle" aria-hidden="true" /></NIcon>
            </template>
          </NButton>
        </div>
      </div>

      <!-- 流程存档配置 -->
      <div class="archive-config">
        <div class="config-item">
          <div class="item-label">流程存档</div>
          <div class="item-content">
            <NSwitch v-model:value="archiveConfig.enabled" />
            <span class="item-tip">开启后自动存档流程数据</span>
          </div>
        </div>

        <template v-if="archiveConfig.enabled">
          <!-- 存档时机 -->
          <div class="config-item">
            <div class="item-label">存档时机</div>
            <div class="item-content">
              <NCheckboxGroup v-model:value="archiveConfig.archiveTriggers">
                <NSpace vertical>
                  <NCheckbox value="processEnd" label="流程结束时" />
                  <NCheckbox value="stepComplete" label="每个步骤完成时" />
                  <NCheckbox value="manual" label="手动触发" />
                </NSpace>
              </NCheckboxGroup>
            </div>
          </div>

          <!-- 存档表配置 -->
          <NCollapse :default-expanded-names="['archiveTable']" style="margin-left: 172px; margin-top: 12px;">
            <NCollapseItem title="数据表配置" name="archiveTable">
              <NSpace vertical :size="12">
                <NGrid :cols="2" :x-gap="16">
                  <NGi>
                    <NFormItem label="表名" label-placement="left">
                      <NInput
                        v-model:value="archiveConfig.tableName"
                        placeholder="flow_ledger_archive"
                        style="width: 100%;"
                      />
                    </NFormItem>
                  </NGi>

                  <NGi>
                    <NFormItem label="表说明" label-placement="left">
                      <NInput
                        v-model:value="archiveConfig.tableComment"
                        placeholder="流程存档表"
                        style="width: 100%;"
                      />
                    </NFormItem>
                  </NGi>
                </NGrid>

                <!-- 存档字段配置 -->
                <NFormItem label="存档字段">
                  <NSpace vertical>
                    <NButton size="small" type="primary" @click="addArchiveField">
                      <template #icon>
                        <NIcon aria-hidden="true"><Icon icon="material-symbols:add" aria-hidden="true" /></NIcon>
                      </template>
                      添加字段
                    </NButton>

                    <NDataTable
                      :columns="archiveFieldColumns"
                      :data="archiveConfig.fields || []"
                      size="small"
                      :bordered="true"
                      max-height="200"
                    />
                  </NSpace>
                </NFormItem>
              </NSpace>
            </NCollapseItem>
          </NCollapse>

          <!-- 归档条件 -->
          <NCollapse :default-expanded-names="['archiveCondition']" style="margin-left: 172px; margin-top: 12px;">
            <NCollapseItem title="归档条件" name="archiveCondition">
              <NSpace vertical :size="12">
                <NGrid :cols="2" :x-gap="16">
                  <NGi>
                    <NFormItem label="流程状态" label-placement="left">
                      <NSelect
                        v-model:value="archiveConfig.archiveCondition"
                        :options="[
                          { label: '全部', value: 'all' },
                          { label: '仅完成', value: 'completed' },
                          { label: '仅取消', value: 'cancelled' }
                        ]"
                        style="width: 100%;"
                      />
                    </NFormItem>
                  </NGi>

                  <NGi>
                    <NFormItem label="保留天数" label-placement="left">
                      <NInputNumber
                        v-model:value="archiveConfig.retentionDays"
                        :min="0"
                        style="width: 100%;"
                      />
                      <NText depth="3" style="margin-left: 8px">天</NText>
                    </NFormItem>
                  </NGi>
                </NGrid>

                <NText depth="3" style="padding-left: 8px;">
                  0表示永久保留
                </NText>
              </NSpace>
            </NCollapseItem>
          </NCollapse>

          <!-- 数据清理配置 -->
          <NCollapse :default-expanded-names="archiveConfig.autoCleanup ? ['cleanup'] : []" style="margin-left: 172px; margin-top: 12px;">
            <NCollapseItem title="数据清理" name="cleanup">
              <NSpace vertical :size="12">
                <NFormItem label="启用自动清理">
                  <NSwitch v-model="archiveConfig.autoCleanup" />
                </NFormItem>

                <template v-if="archiveConfig.autoCleanup">
                  <NGrid :cols="2" :x-gap="16">
                    <NGi>
                      <NFormItem label="清理周期" label-placement="left">
                        <NSelect
                          v-model:value="archiveConfig.cleanupSchedule"
                          :options="[
                            { label: '每天', value: 'daily' },
                            { label: '每周', value: 'weekly' },
                            { label: '每月', value: 'monthly' }
                          ]"
                          style="width: 100%;"
                        />
                      </NFormItem>
                    </NGi>

                    <NGi>
                      <NFormItem label="清理条件" label-placement="left">
                        <NInput
                          v-model:value="archiveConfig.cleanupCondition"
                          placeholder="保留最近N条"
                          style="width: 100%;"
                        />
                      </NFormItem>
                    </NGi>
                  </NGrid>
                </template>
              </NSpace>
            </NCollapseItem>
          </NCollapse>
        </template>
      </div>
    </div>

    <!-- 用户选择器 -->
    <UserSelector
      ref="userSelectorRef"
      :limit="0"
      @confirm="handleUserSelected"
    />
  </NModal>
</template>

<style scoped lang="scss">
.ledger-config-modal {
  :deep(.n-dialog) {
    max-height: 85vh;
    overflow: auto;
  }
}

.ledger-config {
  padding: 16px 0;
}

.config-item {
  display: flex;
  align-items: flex-start;
  margin-bottom: 16px;

  .item-label {
    width: 160px;
    color: #333;
    font-size: 14px;
    line-height: 32px;
    text-align: right;
    padding-right: 12px;
    flex-shrink: 0;
  }

  .item-content {
    flex: 1;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }

  .item-tip {
    color: #999;
    font-size: 12px;
    margin-left: 8px;
  }
}

.column-list {
  margin-left: 172px;
  margin-top: 12px;
  padding-bottom: 20px;
}

.column-item {
  display: flex;
  align-items: center;
  margin-bottom: 12px;
  flex-wrap: wrap;
  padding: 8px 12px;
  background: var(--surface-bg-color);
  border-radius: 6px;
}

.cursor-pointer {
  cursor: pointer;
}

/* 存档配置样式 */
.archive-config {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px dashed #e8e8e8;

  .archive-fields-table {
    margin-top: 12px;
  }
}
</style>
