<script setup lang="ts">
// 20260117-陈伟华-流程台账配置组件
import { computed, h, reactive, ref, watch } from 'vue';
import { NIcon, useDialog, useMessage } from 'naive-ui';
import type { SelectOption } from 'naive-ui';
import { AddOutline, CloseCircle, LinkOutline, PersonOutline } from '@vicons/ionicons5';
import { safeOpenUrl } from '@/utils/safeUrl';
import { getLedgerConfig, refreshLedgerUrl, saveLedgerConfig } from '@/api-legacy/flow';
import UserSelector from '@/views/design/components/UserSelector/index.vue';

const props = defineProps({
  // 流程定义ID
  procDefId: {
    type: String,
    required: true
  },
  // 当前步骤ID
  stepId: {
    type: String,
    required: true
  },
  // 模型ID
  modelId: {
    type: String,
    required: true
  },
  // 流程版本号（与新版 LedgerConfig 契约保持一致，默认 0）
  procVersion: {
    type: Number,
    default: 0
  },
  // 所有步骤列表（与dataOperation一致）
  stepList: {
    type: Array,
    default: () => []
  },
  // 所有步骤的节点数据（与dataOperation一致，包含表单和字段信息）
  allFlowNodeData: {
    type: Object,
    default: () => ({})
  }
});
const message = useMessage();
const dialog = useDialog();

defineOptions({
  name: 'LedgerConfig'
});

// 20260117-陈伟华-配置数据

/** 下拉选项（表单/字段）：运行时以 key 作为选项值（模板内 map 为 NSelect 的 value），value 为历史保留字段 */
interface FormOption {
  label: string;
  key: string | number;
  value?: string;
  shareStepId?: string | number;
}

/** 台账列配置（前端编辑模型） */
interface LedgerColumn {
  columnName: string;
  dataSource: string;
  propertyKey: string;
  sourceStepId: string;
  sourceFormKey: string;
  sourceFormId: string;
  sourceFormVersion: number;
  sourceFieldId: string;
  searchable: boolean;
  sortOrder: number;
  formList: FormOption[];
  formFieldList: FormOption[];
}

/** 后端返回的列配置行（字段可能缺失或为数字标记） */
interface LedgerColumnData {
  columnName?: string;
  dataSource?: string;
  propertyKey?: string;
  sourceStepId?: string;
  sourceFormKey?: string;
  sourceFormId?: string;
  sourceFormVersion?: number | string;
  sourceFieldId?: string;
  searchable?: number | boolean;
  sortOrder?: number;
  formList?: unknown;
  formFieldList?: unknown;
  [key: string]: unknown;
}

const configId = ref<number | string | null>(null);
const ledgerUrl = ref('');
const pageSize = ref(15);
const viewAllUsers = ref<any[]>([]);
const exportAllUsers = ref<any[]>([]);
const columns = reactive<LedgerColumn[]>([createEmptyColumn()]);

// 20260117-陈伟华-流程属性列表（固定选项）
const flowProperties = [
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

// 20260117-陈伟华-UI状态
const saving = ref(false);
const userSelectType = ref('');

// 20260117-陈伟华-台账URL显示
const ledgerUrlDisplay = computed(() => {
  return ledgerUrl.value || '';
});

/** 步骤下拉选项（运行时 props.stepList 为 Array，这里统一收窄元素类型） */
const stepOptions = computed(() =>
  (props.stepList as Array<{ label: string; key: string | number }>).map(s => ({ label: s.label, value: s.key }))
);

// 20260117-陈伟华-可查看全部数据人员显示文本
const viewAllUsersText = computed(() => {
  if (!viewAllUsers.value || viewAllUsers.value.length === 0) {
    return '';
  }
  return viewAllUsers.value.map(u => u.userName).join(', ');
});

// 20260117-陈伟华-可导出全部数据人员显示文本
const exportAllUsersText = computed(() => {
  if (!exportAllUsers.value || exportAllUsers.value.length === 0) {
    return '';
  }
  return exportAllUsers.value.map(u => u.userName).join(', ');
});

// ref
const userSelectorRef = ref();

watch(
  () => props.procDefId,
  val => {
    if (val) {
      loadConfig();
    }
  },
  { immediate: true }
);

watch(
  () => props.stepId,
  val => {
    if (val && props.procDefId) {
      loadConfig();
    }
  }
);

// 20260117-陈伟华-下拉搜索过滤
function filterOption(input: string, option: SelectOption) {
  return String(option.label ?? '')
    .toLowerCase()
    .includes(input.toLowerCase());
}

// 20260117-陈伟华-创建空列配置
function createEmptyColumn(): LedgerColumn {
  return {
    columnName: '',
    dataSource: 'flow_property',
    propertyKey: '',
    sourceStepId: '',
    sourceFormKey: '', // formId.formVersion
    sourceFormId: '',
    sourceFormVersion: 1,
    sourceFieldId: '',
    searchable: false,
    sortOrder: 0,
    formList: [], // 表单列表
    formFieldList: [] // 字段列表
  };
}

// 20260117-陈伟华-加载台账配置
async function loadConfig() {
  if (!props.procDefId || !props.stepId) return;

  try {
    const res = await getLedgerConfig(props.procDefId, props.stepId, props.procVersion);
    if (res.success && res.data) {
      const config = res.data as {
        id?: number | string;
        ledgerUrl?: string;
        pageSize?: number;
        viewAllUsers?: string;
        exportAllUsers?: string;
        columns?: LedgerColumnData[];
      };
      // 边界断言：后端 id 可能缺省（undefined），保持运行时原值赋值，不转换为 null
      configId.value = config.id as string | number | null;
      ledgerUrl.value = config.ledgerUrl || '';
      pageSize.value = config.pageSize || 15;

      if (config.viewAllUsers) {
        try {
          viewAllUsers.value = JSON.parse(config.viewAllUsers);
        } catch (e) {
          viewAllUsers.value = [];
        }
      }
      if (config.exportAllUsers) {
        try {
          exportAllUsers.value = JSON.parse(config.exportAllUsers);
        } catch (e) {
          exportAllUsers.value = [];
        }
      }

      if (config.columns && config.columns.length > 0) {
        columns.length = 0;
        config.columns.forEach((col: LedgerColumnData) => {
          const column = {
            ...col,
            searchable: col.searchable === 1 || col.searchable === true,
            sourceFormKey:
              col.sourceFormId && col.sourceFormVersion ? `${col.sourceFormId}.${col.sourceFormVersion}` : '',
            formList: [],
            formFieldList: []
          } as LedgerColumn;
          // 20260117-陈伟华-恢复表单和字段列表
          if (col.dataSource === 'form_field' && col.sourceStepId) {
            loadFormListForColumn(column);
            if (column.sourceFormKey) {
              loadFieldListForColumn(column);
            }
          }
          columns.push(column);
        });
      } else {
        columns.length = 0;
        columns.push(createEmptyColumn());
      }
    }
  } catch (error) {
    console.error('20260117-陈伟华-加载台账配置失败', error);
  }
}

// 20260122-陈伟华-为列加载表单列表（支持共享表单）
function loadFormListForColumn(column: LedgerColumn) {
  const stepId = column.sourceStepId;
  const flowNodeData = props.allFlowNodeData[stepId];
  if (!flowNodeData || !flowNodeData.form || !flowNodeData.form.formList) {
    column.formList = [];
    return;
  }

  const formArr = flowNodeData.form.formList;
  const formList: FormOption[] = [];
  for (const i in formArr) {
    // 20260122-陈伟华-如果是共享表单，需要从被共享的步骤获取字段
    if (formArr[i].shareStepId) {
      // 共享表单：使用被共享步骤的表单
      const shareStepId = formArr[i].shareStepId;
      const shareStepData = props.allFlowNodeData[shareStepId];
      if (shareStepData && shareStepData.form && shareStepData.form.formList) {
        // 找到被共享的表单
        for (const j in shareStepData.form.formList) {
          if (shareStepData.form.formList[j].formId === formArr[i].formId) {
            const key = `${formArr[i].formId}.${formArr[i].formVersion}`;
            formList.push({
              label: `${formArr[i].formName} (共享)`,
              key,
              shareStepId // 标记这是共享表单
            });
            break;
          }
        }
      }
    } else if (formArr[i].defaultForm) {
      // 非共享表单：只添加默认表单
      const key = `${formArr[i].formId}.${formArr[i].formVersion}`;
      formList.push({ label: formArr[i].formName, key });
    }
  }
  column.formList = formList;
}

// 20260122-陈伟华-为列加载字段列表（支持共享表单）
function loadFieldListForColumn(column: LedgerColumn) {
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
  for (const i in formArr) {
    const key = `${formArr[i].formId}.${formArr[i].formVersion}`;
    if (key === formKey) {
      // 20260122-陈伟华-如果是共享表单，从被共享的步骤获取字段
      if (formArr[i].shareStepId) {
        const shareStepId = formArr[i].shareStepId;
        const shareStepData = props.allFlowNodeData[shareStepId];
        if (shareStepData && shareStepData.form && shareStepData.form.formList) {
          // 找到被共享的表单
          for (const j in shareStepData.form.formList) {
            if (shareStepData.form.formList[j].formId === formArr[i].formId && shareStepData.form.formList[j].fields) {
              const fieldList: FormOption[] = [];
              for (const k in shareStepData.form.formList[j].fields) {
                fieldList.push({
                  label: shareStepData.form.formList[j].fields[k].fieldName,
                  key: shareStepData.form.formList[j].fields[k].fieldId
                });
              }
              column.formFieldList = fieldList;
              return;
            }
          }
        }
      } else if (formArr[i].fields) {
        // 非共享表单：直接使用当前步骤的字段
        const fieldList: FormOption[] = [];
        for (const j in formArr[i].fields) {
          fieldList.push({
            label: formArr[i].fields[j].fieldName,
            key: formArr[i].fields[j].fieldId
          });
        }
        column.formFieldList = fieldList;
        return;
      }
    }
  }
  column.formFieldList = [];
}

// 20260117-陈伟华-数据来源变更
function onDataSourceChange(index: number) {
  const column = columns[index];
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

// 20260117-陈伟华-流程属性变更
function onPropertyChange(index: number) {
  const column = columns[index];
  const prop = flowProperties.find(p => p.key === column.propertyKey);
  if (prop) {
    column.columnName = prop.name;
  }
}

// 20260122-陈伟华-步骤变更（支持共享表单）
function onStepChange(index: number) {
  const column = columns[index];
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
  const formList: FormOption[] = [];
  for (const i in formArr) {
    // 20260122-陈伟华-如果是共享表单，需要从被共享的步骤获取字段
    if (formArr[i].shareStepId) {
      // 共享表单：使用被共享步骤的表单
      const shareStepId = formArr[i].shareStepId;
      const shareStepData = props.allFlowNodeData[shareStepId];
      if (shareStepData && shareStepData.form && shareStepData.form.formList) {
        // 找到被共享的表单
        for (const j in shareStepData.form.formList) {
          if (shareStepData.form.formList[j].formId === formArr[i].formId) {
            const key = `${formArr[i].formId}.${formArr[i].formVersion}`;
            formList.push({
              label: `${formArr[i].formName} (共享)`,
              key,
              shareStepId // 标记这是共享表单
            });
            break;
          }
        }
      }
    } else if (formArr[i].defaultForm) {
      // 非共享表单：只添加默认表单
      const key = `${formArr[i].formId}.${formArr[i].formVersion}`;
      formList.push({ label: formArr[i].formName, key });
    }
  }
  column.formList = formList;
}

// 20260122-陈伟华-表单变更（支持共享表单）
function onFormChange(index: number) {
  const column = columns[index];
  column.sourceFieldId = '';
  column.columnName = '';

  const formKey = column.sourceFormKey;
  if (!formKey) {
    column.formFieldList = [];
    column.sourceFormId = '';
    column.sourceFormVersion = 1;
    return;
  }

  // 20260117-陈伟华-解析formId和formVersion
  const parts = formKey.split('.');
  column.sourceFormId = parts[0];
  column.sourceFormVersion = parts.length > 1 ? Number.parseInt(parts[1]) : 1;

  const stepId = column.sourceStepId;
  const flowNodeData = props.allFlowNodeData[stepId];

  if (!flowNodeData || !flowNodeData.form || !flowNodeData.form.formList) {
    column.formFieldList = [];
    return;
  }

  const formArr = flowNodeData.form.formList;
  for (const i in formArr) {
    const key = `${formArr[i].formId}.${formArr[i].formVersion}`;
    if (key === formKey) {
      // 20260122-陈伟华-如果是共享表单，从被共享的步骤获取字段
      if (formArr[i].shareStepId) {
        const shareStepId = formArr[i].shareStepId;
        const shareStepData = props.allFlowNodeData[shareStepId];
        if (shareStepData && shareStepData.form && shareStepData.form.formList) {
          // 找到被共享的表单
          for (const j in shareStepData.form.formList) {
            if (shareStepData.form.formList[j].formId === formArr[i].formId && shareStepData.form.formList[j].fields) {
              const fieldList: FormOption[] = [];
              for (const k in shareStepData.form.formList[j].fields) {
                fieldList.push({
                  label: shareStepData.form.formList[j].fields[k].fieldName,
                  key: shareStepData.form.formList[j].fields[k].fieldId
                });
              }
              column.formFieldList = fieldList;
              return;
            }
          }
        }
      } else if (formArr[i].fields) {
        // 非共享表单：直接使用当前步骤的字段
        const fieldList: FormOption[] = [];
        for (const j in formArr[i].fields) {
          fieldList.push({
            label: formArr[i].fields[j].fieldName,
            key: formArr[i].fields[j].fieldId
          });
        }
        column.formFieldList = fieldList;
        return;
      }
    }
  }
  column.formFieldList = [];
}

// 20260117-陈伟华-字段变更
function onFieldChange(index: number) {
  const column = columns[index];
  const field = column.formFieldList.find(f => f.key === column.sourceFieldId);
  if (field) {
    column.columnName = field.label;
  }
}

// 20260117-陈伟华-添加列
function addColumn(index: number) {
  const newColumn = createEmptyColumn();
  newColumn.sortOrder = index + 1;
  columns.splice(index + 1, 0, newColumn);
  updateSortOrder();
}

// 20260117-陈伟华-删除列
function removeColumn(index: number) {
  if (columns.length > 1) {
    columns.splice(index, 1);
    updateSortOrder();
  }
}

// 20260117-陈伟华-更新排序号
function updateSortOrder() {
  columns.forEach((col, idx) => {
    col.sortOrder = idx;
  });
}

// 20260117-陈伟华-选择人员
function selectUsers(type: string) {
  userSelectType.value = type;
  const users = type === 'viewAll' ? viewAllUsers.value : exportAllUsers.value;
  const formattedUsers = users.map(u => ({
    id: u.userId,
    name: u.userName,
    loginame: u.userId
  }));
  userSelectorRef.value?.show(formattedUsers);
}

// 20260117-陈伟华-人员选择完成
function onUserSelected(users: any[]) {
  const formattedUsers = users.map(u => ({
    userId: u.loginame || u.loginName || u.id,
    userName: u.name
  }));

  if (userSelectType.value === 'viewAll') {
    viewAllUsers.value = formattedUsers;
  } else {
    exportAllUsers.value = formattedUsers;
  }
}

// 20260203-陈伟华-打开台账URL
function openUrl() {
  if (!ledgerUrl.value) {
    message.warning('请先保存配置生成URL');
    return;
  }
  const fullUrl = `${window.location.origin}/flow/ledger/${ledgerUrl.value}`;
  safeOpenUrl(fullUrl, '_blank');
}

// 20260117-陈伟华-复制URL
// 20260203-陈伟华-修复：使用传统方法兼容HTTP协议和所有浏览器
function copyUrl() {
  if (!ledgerUrl.value) {
    message.warning('请先保存配置生成URL');
    return;
  }
  const fullUrl = `${window.location.origin}/flow/ledger/${ledgerUrl.value}`;

  // 创建临时textarea元素
  const textarea = document.createElement('textarea');
  textarea.value = fullUrl;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);

  try {
    // 选中并复制
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);
    const successful = document.execCommand('copy');

    if (successful) {
      message.success('URL已复制到剪贴板');
    } else {
      message.error('复制失败，请手动复制');
    }
  } catch (err) {
    console.error('20260203-陈伟华-复制失败', err);
    message.error('复制失败，请手动复制');
  } finally {
    // 清理临时元素
    document.body.removeChild(textarea);
  }
}

// 20260117-陈伟华-刷新URL
async function refreshUrl() {
  if (!configId.value) {
    message.warning('请先保存配置');
    return;
  }

  // naive-ui useDialog 仅提供 warning/info/success/error，无 confirm；使用 warning 承载二次确认
  dialog.warning({
    title: '确认刷新URL？',
    content: '刷新后原URL将失效，确定要刷新吗？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        const res = await refreshLedgerUrl(props.procDefId, props.stepId, props.procVersion);
        if (res.success) {
          ledgerUrl.value = res.data;
          message.success('URL刷新成功');
        } else {
          message.error(res.message || '刷新失败');
        }
      } catch (error) {
        console.error('20260117-陈伟华-刷新URL失败', error);
        message.error('刷新失败');
      }
    }
  });
}

// 20260117-陈伟华-保存配置
async function saveConfig() {
  for (let i = 0; i < columns.length; i++) {
    const col = columns[i];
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
    const config = {
      procId: props.procDefId,
      stepId: props.stepId,
      modelId: props.modelId,
      pageSize: pageSize.value || 15,
      viewAllUsers: JSON.stringify(viewAllUsers.value),
      exportAllUsers: JSON.stringify(exportAllUsers.value),
      columns: columns.map((col, idx) => ({
        columnName: col.columnName,
        dataSource: col.dataSource,
        propertyKey: col.propertyKey,
        sourceStepId: col.sourceStepId,
        sourceFormId: col.sourceFormId,
        sourceFormVersion: col.sourceFormVersion,
        sourceFieldId: col.sourceFieldId,
        searchable: col.searchable ? 1 : 0,
        sortOrder: idx
      }))
    };

    const res = await saveLedgerConfig(config);
    if (res.success) {
      message.success('保存成功');
      if (res.data) {
        configId.value = res.data.id;
        ledgerUrl.value = res.data.ledgerUrl;
      }
    } else {
      message.error(res.message || '保存失败');
    }
  } catch (error) {
    console.error('20260117-陈伟华-保存配置失败', error);
    message.error('保存失败');
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <!-- 20260117-陈伟华-流程台账配置组件 -->
  <div class="ledger-config">
    <!-- 台账URL -->
    <div class="config-item">
      <span class="item-label">台账URL</span>
      <div class="item-content">
        <NInput v-model:value="ledgerUrlDisplay" readonly placeholder="保存后自动生成" style="width: 500px">
          <template #prefix>
            <NIcon :component="LinkOutline" aria-hidden="true" />
          </template>
        </NInput>
        <NButton text :disabled="!ledgerUrl" @click="openUrl">打开</NButton>
        <NButton text :disabled="!ledgerUrl" @click="copyUrl">复制</NButton>
        <NButton text :disabled="!configId" @click="refreshUrl">刷新</NButton>
      </div>
    </div>

    <!-- 默认每页条数 -->
    <div class="config-item">
      <span class="item-label">默认每页条数</span>
      <div class="item-content">
        <NInputNumber v-model:value="pageSize" :min="5" :max="100" style="width: 100px" />
        <span class="item-tip">（台账数据列表默认15条/页,最大100）</span>
      </div>
    </div>

    <!-- 可查看全部数据人员 -->
    <div class="config-item">
      <span class="item-label">可查看全部数据人员</span>
      <div class="item-content">
        <NInput
          v-model:value="viewAllUsersText"
          readonly
          placeholder="请选择"
          style="width: 500px; cursor: pointer"
          @click="selectUsers('viewAll')"
        >
          <template #prefix>
            <NIcon :component="PersonOutline" aria-hidden="true" />
          </template>
          <template #suffix>
            <NIcon
              :component="AddOutline"
              style="cursor: pointer"
              aria-hidden="true"
              @click.stop="selectUsers('viewAll')"
            />
          </template>
        </NInput>
      </div>
    </div>

    <!-- 可导出全部数据人员 -->
    <div class="config-item">
      <span class="item-label">可导出全部数据人员</span>
      <div class="item-content">
        <NInput
          v-model:value="exportAllUsersText"
          readonly
          placeholder="请选择"
          style="width: 500px; cursor: pointer"
          @click="selectUsers('exportAll')"
        >
          <template #prefix>
            <NIcon :component="PersonOutline" aria-hidden="true" />
          </template>
          <template #suffix>
            <NIcon
              :component="AddOutline"
              style="cursor: pointer"
              aria-hidden="true"
              @click.stop="selectUsers('exportAll')"
            />
          </template>
        </NInput>
        <span class="item-tip">只能导出自己发起与经手的数据，授权后可导出全部</span>
      </div>
    </div>

    <!-- 设置台账表格列 -->
    <div class="config-item">
      <span class="item-label">设置台账表格列</span>
      <div class="item-content">
        <span class="item-tip">只能查看自己发起与经手的数据，授权后可查看全部</span>
      </div>
    </div>

    <!-- 列配置区域 -->
    <div class="column-list">
      <div v-for="(column, index) in columns" :key="index" class="column-item">
        <!-- 可搜索开关 -->
        <NSwitch
          v-model="column.searchable"
          checked-children="可搜索"
          unchecked-children="不可搜索"
          style="margin-right: 10px"
        />

        <!-- 设置列值来源 -->
        <span style="margin-right: 5px">设置列值来源</span>
        <NRadioGroup v-model="column.dataSource" style="margin-right: 10px" @update:value="onDataSourceChange(index)">
          <NRadio value="flow_property">流程属性</NRadio>
          <NRadio value="form_field">流程表单</NRadio>
        </NRadioGroup>

        <!-- 流程属性选择 -->
        <template v-if="column.dataSource === 'flow_property'">
          <NSelect
            v-model="column.propertyKey"
            placeholder="选择流程字段"
            style="width: 140px"
            :options="flowProperties.map(p => ({ label: p.name, value: p.key }))"
            clearable
            filterable
            :filter="filterOption"
            @update:value="onPropertyChange(index)"
          />
        </template>

        <!-- 表单字段选择（级联：步骤->表单->字段） -->
        <template v-if="column.dataSource === 'form_field'">
          <!-- 选择步骤 -->
          <NSelect
            v-model="column.sourceStepId"
            placeholder="选择步骤"
            style="width: 120px"
            :options="stepOptions"
            clearable
            filterable
            :filter="filterOption"
            @update:value="onStepChange(index)"
          />

          <!-- 选择表单 -->
          <NSelect
            v-model="column.sourceFormKey"
            placeholder="选择表单"
            style="width: 120px; margin-left: 5px"
            :options="column.formList.map(f => ({ label: f.label, value: f.key }))"
            clearable
            filterable
            :filter="filterOption"
            @update:value="onFormChange(index)"
          />

          <!-- 选择字段 -->
          <NSelect
            v-model="column.sourceFieldId"
            placeholder="选择字段"
            style="width: 120px; margin-left: 5px"
            :options="column.formFieldList.map(f => ({ label: f.label, value: f.key }))"
            clearable
            filterable
            :filter="filterOption"
            @update:value="onFieldChange(index)"
          />
        </template>

        <!-- 操作按钮 -->
        <NIcon
          :component="AddOutline"
          style="font-size: 20px; margin-left: 15px; cursor: pointer; color: #1890ff"
          aria-hidden="true"
          @click="addColumn(index)"
        />
        <NIcon
          v-if="columns.length > 1"
          :component="CloseCircle"
          style="font-size: 20px; margin-left: 8px; cursor: pointer; color: #ff4d4f"
          aria-hidden="true"
          @click="removeColumn(index)"
        />
      </div>
    </div>

    <!-- 保存按钮 -->
    <div class="save-area">
      <NButton type="primary" :loading="saving" @click="saveConfig">保存台账配置</NButton>
    </div>

    <!-- 人员选择弹窗 -->
    <UserSelector ref="userSelectorRef" @confirm="onUserSelected" />
  </div>
</template>

<style scoped>
/* 20260117-陈伟华-台账配置样式 */
.ledger-config {
  padding: 15px;
  height: 85vh;
  overflow-y: auto;
  padding-bottom: 400px; /* 20260122-增加底部内边距，确保下拉菜单有足够空间 */
}

.config-item {
  margin-bottom: 15px;
  display: flex;
  align-items: flex-start;
}

.item-label {
  display: inline-block;
  width: 140px;
  color: var(--text-1);
  font-size: 14px;
  line-height: 32px;
  text-align: right;
  padding-right: 10px;
  flex-shrink: 0;
}

.item-content {
  display: inline-block;
  text-align: left;
  flex: 1;
}

.item-tip {
  color: var(--text-3);
  font-size: 12px;
  margin-left: 10px;
}

.column-list {
  margin-left: 150px;
  margin-top: 10px;
  padding-bottom: 50px; /* 20260122-增加底部内边距 */
}

.column-item {
  display: flex;
  align-items: center;
  margin-bottom: 12px;
  flex-wrap: wrap;
}

.save-area {
  margin-top: 20px;
  margin-left: 150px;
  margin-bottom: 50px; /* 20260122-增加底部外边距 */
}
</style>
