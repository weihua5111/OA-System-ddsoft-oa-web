<script setup lang="ts">
/**
 * 20260117-陈伟华-流程台账配置组件
 * 与 旧tr/src/views/flow/LedgerConfig.vue 100%对齐
 *
 * 功能：
 * 1. 台账URL管理（显示/打开/复制/刷新）
 * 2. 每页条数设置（默认15，最大100）
 * 3. 可查看全部数据人员权限
 * 4. 可导出全部数据人员权限
 * 5. 表格列配置（可搜索、列值来源）
 * 6. 支持流程属性和表单字段两种数据来源
 */
import { computed, reactive, ref, watch } from 'vue';
import { type SelectFilter, useDialog, useMessage } from 'naive-ui';
import { AddCircle, CloseCircle, LinkOutline, PersonOutline } from '@vicons/ionicons5';
import { safeOpenUrl } from '@/utils/safeUrl';
import { getLedgerConfig, refreshLedgerUrl, saveLedgerConfig } from '@/api-legacy/flow';
import UserSelector from '@/views/design/components/UserSelector/index.vue';

// Props定义 - 【对齐旧tr: 第236-261行】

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
  // 流程版本号
  // 2026-10-16：台账配置后端已改为按 (flowId, procVersion) 定位，
  // 必须随请求一起下发，否则跨版本读写会串到同一行。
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

// 状态 - 【对齐旧tr: 第263-291行】

/** 配置ID */
const configId = ref<any>(null);

/** 台账URL */
const ledgerUrl = ref('');

/** 每页条数 - 默认15 */
const pageSize = ref(15);

/** 可查看全部数据人员 */
const viewAllUsers = ref<any[]>([]);

/** 可导出全部数据人员 */
const exportAllUsers = ref<any[]>([]);

/** 列配置列表 - 默认有一个空列 */
const columns = reactive<LedgerColumn[]>([createEmptyColumn()]);

/** 步骤下拉选项（props.stepList 运行时为松散数组，按模板实际读取的 label/key 收窄） */
const stepOptions = computed(() =>
  (props.stepList as Array<{ label?: string; key?: string }>).map(s => ({ label: s.label, value: s.key }))
);

/** 流程属性列表（固定选项）- 【对齐旧tr: 第273-286行】 */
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

/** UI状态 - 【对齐旧tr: 第288-290行】 */
const saving = ref(false);
const userSelectType = ref('');

// 计算属性 - 【对齐旧tr: 第293-311行】

/** 台账URL显示 - 【对齐旧tr: 第294-297行】 */
const ledgerUrlDisplay = computed(() => {
  return ledgerUrl.value || '';
});

/** 可查看全部数据人员显示文本 - 【对齐旧tr: 第298-304行】 */
const viewAllUsersText = computed(() => {
  if (!viewAllUsers.value || viewAllUsers.value.length === 0) {
    return '';
  }
  return viewAllUsers.value.map(u => u.userName).join(', ');
});

/** 可导出全部数据人员显示文本 - 【对齐旧tr: 第305-311行】 */
const exportAllUsersText = computed(() => {
  if (!exportAllUsers.value || exportAllUsers.value.length === 0) {
    return '';
  }
  return exportAllUsers.value.map(u => u.userName).join(', ');
});

// Ref

/** 用户选择器引用 */
const userSelectorRef = ref();

// 监听 - 【对齐旧tr: 第313-329行】

/** 监听procDefId变化 - 【对齐旧tr: 第314-321行】 */
watch(
  () => props.procDefId,
  val => {
    if (val) {
      loadConfig();
    }
  },
  { immediate: true }
);

/** 监听stepId变化 - 【对齐旧tr: 第322-328行】 */
watch(
  () => props.stepId,
  val => {
    if (val && props.procDefId) {
      loadConfig();
    }
  }
);

/** 监听流程版本变化
 * 2026-10-16：台账已按版本隔离，切换版本必须重新拉取，
 * 否则界面上仍显示上一个版本的台账，用户会误以为配置没生效。
 */
watch(
  () => props.procVersion,
  val => {
    if (val && props.procDefId && props.stepId) {
      loadConfig();
    }
  }
);

// 方法 - 【对齐旧tr: 第330-842行】

/**
 * 下拉搜索过滤 - 【对齐旧tr: 第331-334行】
 */
const filterOption: SelectFilter = (input, option) => {
  // naive 的 label 允许为渲染函数/VNode/undefined，本页选项均为字符串，统一归一化为文本
  const label = typeof option.label === 'string' ? option.label : '';
  return label.toLowerCase().includes(input.toLowerCase());
};

/** 列配置项（历史数据字段较松散，保留索引签名） */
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
  formList: Array<{ label: string; key: string; shareStepId?: string }>;
  formFieldList: Array<{ label: string; key: string }>;
  [key: string]: any;
}

/**
 * 创建空列配置 - 【对齐旧tr: 第336-352行】
 */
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

/**
 * 加载台账配置 - 【对齐旧tr: 第354-407行】
 * 注意：API参数为(procDefId, stepId)，与旧tr一致
 */
async function loadConfig() {
  if (!props.procDefId || !props.stepId) return;

  try {
    // 【对齐旧tr: getLedgerConfig(this.procDefId, this.stepId)】
    const res = await getLedgerConfig(props.procDefId, props.stepId, props.procVersion);
    if (res.success && res.data) {
      const config = res.data;
      configId.value = config.id;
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
        config.columns.forEach((col: Record<string, any>) => {
          const column = {
            ...col,
            searchable: col.searchable === 1 || col.searchable === true,
            sourceFormKey:
              col.sourceFormId && col.sourceFormVersion ? `${col.sourceFormId}.${col.sourceFormVersion}` : '',
            formList: [],
            formFieldList: []
          };
          // 恢复表单和字段列表 - 【对齐旧tr: 第391-397行】
          if (col.dataSource === 'form_field' && col.sourceStepId) {
            loadFormListForColumn(column);
            if (column.sourceFormKey) {
              loadFieldListForColumn(column);
            }
          }
          // 后端历史列数据为松散 JSON（col 为 Record<string, any>），在入列边界按本地契约断言
          columns.push(column as unknown as LedgerColumn);
        });
      } else {
        columns.length = 0;
        columns.push(createEmptyColumn());
      }
    }
  } catch (error) {
    console.error('加载台账配置失败', error);
  }
}

/**
 * 为列加载表单列表（支持共享表单）- 【对齐旧tr: 第409-447行】
 */
function loadFormListForColumn(column: any) {
  const stepId = column.sourceStepId;
  const flowNodeData = props.allFlowNodeData[stepId];
  if (!flowNodeData || !flowNodeData.form || !flowNodeData.form.formList) {
    column.formList = [];
    return;
  }

  const formArr = flowNodeData.form.formList;
  const formList: any[] = [];
  for (const i in formArr) {
    // 如果是共享表单，需要从被共享的步骤获取字段 - 【对齐旧tr: 第421-439行】
    if (formArr[i].shareStepId) {
      const shareStepId = formArr[i].shareStepId;
      const shareStepData = props.allFlowNodeData[shareStepId];
      if (shareStepData && shareStepData.form && shareStepData.form.formList) {
        for (const j in shareStepData.form.formList) {
          if (shareStepData.form.formList[j].formId === formArr[i].formId) {
            const key = `${formArr[i].formId}.${formArr[i].formVersion}`;
            formList.push({
              label: `${formArr[i].formName} (共享)`,
              key,
              shareStepId
            });
            break;
          }
        }
      }
    } else if (formArr[i].defaultForm) {
      // 非共享表单：只添加默认表单 - 【对齐旧tr: 第440-444行】
      const key = `${formArr[i].formId}.${formArr[i].formVersion}`;
      formList.push({ label: formArr[i].formName, key });
    }
  }
  column.formList = formList;
}

/**
 * 为列加载字段列表（支持共享表单）- 【对齐旧tr: 第449-504行】
 */
function loadFieldListForColumn(column: any) {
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
      // 如果是共享表单，从被共享的步骤获取字段 - 【对齐旧tr: 第468-488行】
      if (formArr[i].shareStepId) {
        const shareStepId = formArr[i].shareStepId;
        const shareStepData = props.allFlowNodeData[shareStepId];
        if (shareStepData && shareStepData.form && shareStepData.form.formList) {
          for (const j in shareStepData.form.formList) {
            if (shareStepData.form.formList[j].formId === formArr[i].formId && shareStepData.form.formList[j].fields) {
              const fieldList: any[] = [];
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
        // 非共享表单：直接使用当前步骤的字段 - 【对齐旧tr: 第489-500行】
        const fieldList: any[] = [];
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

/**
 * 数据来源变更 - 【对齐旧tr: 第506-522行】
 */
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

/**
 * 流程属性变更 - 【对齐旧tr: 第524-532行】
 */
function onPropertyChange(index: number) {
  const column = columns[index];
  const prop = flowProperties.find(p => p.key === column.propertyKey);
  if (prop) {
    column.columnName = prop.name;
  }
}

/**
 * 步骤变更（支持共享表单）- 【对齐旧tr: 第534-582行】
 */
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
  const formList: any[] = [];
  for (const i in formArr) {
    // 如果是共享表单，需要从被共享的步骤获取字段 - 【对齐旧tr: 第555-573行】
    if (formArr[i].shareStepId) {
      const shareStepId = formArr[i].shareStepId;
      const shareStepData = props.allFlowNodeData[shareStepId];
      if (shareStepData && shareStepData.form && shareStepData.form.formList) {
        for (const j in shareStepData.form.formList) {
          if (shareStepData.form.formList[j].formId === formArr[i].formId) {
            const key = `${formArr[i].formId}.${formArr[i].formVersion}`;
            formList.push({
              label: `${formArr[i].formName} (共享)`,
              key,
              shareStepId
            });
            break;
          }
        }
      }
    } else if (formArr[i].defaultForm) {
      // 非共享表单：只添加默认表单 - 【对齐旧tr: 第574-578行】
      const key = `${formArr[i].formId}.${formArr[i].formVersion}`;
      formList.push({ label: formArr[i].formName, key });
    }
  }
  column.formList = formList;
}

/**
 * 表单变更（支持共享表单）- 【对齐旧tr: 第584-656行】
 */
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

  // 解析formId和formVersion - 【对齐旧tr: 第599-602行】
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
      // 如果是共享表单，从被共享的步骤获取字段 - 【对齐旧tr: 第617-637行】
      if (formArr[i].shareStepId) {
        const shareStepId = formArr[i].shareStepId;
        const shareStepData = props.allFlowNodeData[shareStepId];
        if (shareStepData && shareStepData.form && shareStepData.form.formList) {
          for (const j in shareStepData.form.formList) {
            if (shareStepData.form.formList[j].formId === formArr[i].formId && shareStepData.form.formList[j].fields) {
              const fieldList: any[] = [];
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
        // 非共享表单：直接使用当前步骤的字段 - 【对齐旧tr: 第639-651行】
        const fieldList: any[] = [];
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

/**
 * 字段变更 - 【对齐旧tr: 第658-666行】
 */
function onFieldChange(index: number) {
  const column = columns[index];
  const field = column.formFieldList.find((f: any) => f.key === column.sourceFieldId);
  if (field) {
    column.columnName = field.label;
  }
}

/**
 * 添加列 - 【对齐旧tr: 第668-674行】
 */
function addColumn(index: number) {
  const newColumn = createEmptyColumn();
  newColumn.sortOrder = index + 1;
  columns.splice(index + 1, 0, newColumn);
  updateSortOrder();
}

/**
 * 删除列 - 【对齐旧tr: 第676-682行】
 */
function removeColumn(index: number) {
  if (columns.length > 1) {
    columns.splice(index, 1);
    updateSortOrder();
  }
}

/**
 * 更新排序号 - 【对齐旧tr: 第684-689行】
 */
function updateSortOrder() {
  columns.forEach((col: any, idx: number) => {
    col.sortOrder = idx;
  });
}

/**
 * 选择人员 - 【对齐旧tr: 第691-701行】
 */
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

/**
 * 人员选择完成 - 【对齐旧tr: 第703-715行】
 */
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

/**
 * 打开台账URL - 【对齐旧tr: 第717-725行】
 */
function openUrl() {
  if (!ledgerUrl.value) {
    message.warning('请先保存配置生成URL');
    return;
  }
  const fullUrl = `${window.location.origin}/flow/ledger/${ledgerUrl.value}`;
  safeOpenUrl(fullUrl, '_blank');
}

/**
 * 复制URL - 【对齐旧tr: 第727-761行】
 * 修复：使用传统方法兼容HTTP协议和所有浏览器
 */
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
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);
    const successful = document.execCommand('copy');

    if (successful) {
      message.success('URL已复制到剪贴板');
    } else {
      message.error('复制失败，请手动复制');
    }
  } catch (err) {
    console.error('复制失败', err);
    message.error('复制失败，请手动复制');
  } finally {
    document.body.removeChild(textarea);
  }
}

/**
 * 刷新URL - 【对齐旧tr: 第763-788行】
 */
async function refreshUrl() {
  if (!configId.value) {
    message.warning('请先保存配置');
    return;
  }

  // naive-ui 的 useDialog 不提供 confirm，确认类弹窗使用 warning（同样支持 positive/negative 按钮）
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
        console.error('刷新URL失败', error);
        message.error('刷新失败');
      }
    }
  });
}

/**
 * 保存配置 - 【对齐旧tr: 第790-842行】
 */
async function saveConfig() {
  // 验证必填项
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
      procVersion: props.procVersion,
      pageSize: pageSize.value || 15,
      viewAllUsers: JSON.stringify(viewAllUsers.value),
      exportAllUsers: JSON.stringify(exportAllUsers.value),
      columns: columns.map((col: any, idx: number) => ({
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

    // 后端语义：仅当后端事务内 UPSERT + 同事务反查校验全部通过，才返回 R.data.saved === true。
    // 失败链路：flatRequest onError 全局已弹过一次具体 msg；这里不再 message.error，避免双 toast。
    let res;
    try {
      res = await saveLedgerConfig(config);
    } catch (err) {
      console.error('[LedgerConfig] 保存异常(请求级):', err);
      return;
    }
    // flatRequest 在后端 success 时返回 { data: SaveResult对象, error: null }
    if (res?.error) {
      console.error('[LedgerConfig] 保存失败(请求级):', res.error);
      return;
    }
    const payload = res?.data ?? res;
    if (payload?.saved !== true) {
      console.error('[LedgerConfig] 保存未确认入库:', res);
      return;
    }
    message.success(payload?.msg || '保存成功');
    if (payload.id) {
      configId.value = payload.id;
    }
  } catch (error) {
    console.error('[LedgerConfig] 本地异常:', error);
    // 本地异常（非 flatRequest 报错）才自己弹提示。
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <!-- 20260117-陈伟华-流程台账配置组件【与旧tr/src/views/flow/LedgerConfig.vue 100%对齐】 -->
  <div class="ledger-config">
    <!-- 台账URL - 【对齐旧tr: 第5-20行】 -->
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

    <!-- 默认每页条数 - 【对齐旧tr: 第22-34行】 -->
    <div class="config-item">
      <span class="item-label">默认每页条数</span>
      <div class="item-content">
        <NInputNumber v-model:value="pageSize" :min="5" :max="100" style="width: 100px" />
        <span class="item-tip">（台账数据列表默认15条/页,最大100）</span>
      </div>
    </div>

    <!-- 可查看全部数据人员 - 【对齐旧tr: 第36-51行】 -->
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
              :component="AddCircle"
              style="cursor: pointer"
              aria-hidden="true"
              @click.stop="selectUsers('viewAll')"
            />
          </template>
        </NInput>
      </div>
    </div>

    <!-- 可导出全部数据人员 - 【对齐旧tr: 第53-69行】 -->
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
              :component="AddCircle"
              style="cursor: pointer"
              aria-hidden="true"
              @click.stop="selectUsers('exportAll')"
            />
          </template>
        </NInput>
        <span class="item-tip">只能导出自己发起与经手的数据，授权后可导出全部</span>
      </div>
    </div>

    <!-- 设置台账表格列 - 【对齐旧tr: 第71-77行】 -->
    <div class="config-item">
      <span class="item-label">设置台账表格列</span>
      <div class="item-content">
        <span class="item-tip">只能查看自己发起与经手的数据，授权后可查看全部</span>
      </div>
    </div>

    <!-- 列配置区域 - 【对齐旧tr: 第79-205行】 -->
    <div class="column-list">
      <div v-for="(column, index) in columns" :key="index" class="column-item">
        <!-- 可搜索开关 - 【对齐旧tr: 第86-92行】 -->
        <!-- 旧tr用a-switch，checked-children="可搜索"，新前端用n-switch实现同样效果 -->
        <NSwitch
          v-model="column.searchable"
          checked-children="可搜索"
          unchecked-children="可搜索"
          style="margin-right: 10px"
        />

        <!-- 设置列值来源 - 【对齐旧tr: 第94-99行】 -->
        <span style="margin-right: 5px">设置列值来源</span>
        <NRadioGroup
          v-model="column.dataSource"
          style="margin-right: 10px"
          @update:value="() => onDataSourceChange(index)"
        >
          <NRadio value="flow_property">流程属性</NRadio>
          <NRadio value="form_field">流程表单</NRadio>
        </NRadioGroup>

        <!-- 流程属性选择 - 【对齐旧tr: 第101-122行】 -->
        <template v-if="column.dataSource === 'flow_property'">
          <NSelect
            v-model="column.propertyKey"
            placeholder="选择流程字段"
            style="width: 140px"
            :options="flowProperties.map(p => ({ label: p.name, value: p.key }))"
            clearable
            filterable
            :filter="filterOption"
            @update:value="() => onPropertyChange(index)"
          />
        </template>

        <!-- 表单字段选择（级联：步骤->表单->字段）- 【对齐旧tr: 第124-188行】 -->
        <template v-if="column.dataSource === 'form_field'">
          <!-- 选择步骤 - 【对齐旧tr: 第127-145行】 -->
          <NSelect
            v-model="column.sourceStepId"
            placeholder="选择步骤"
            style="width: 120px"
            :options="stepOptions"
            clearable
            filterable
            :filter="filterOption"
            @update:value="() => onStepChange(index)"
          />

          <!-- 选择表单 - 【对齐旧tr: 第147-166行】 -->
          <NSelect
            v-model="column.sourceFormKey"
            placeholder="选择表单"
            style="width: 120px; margin-left: 5px"
            :options="column.formList.map(f => ({ label: f.label, value: f.key }))"
            clearable
            filterable
            :filter="filterOption"
            @update:value="() => onFormChange(index)"
          />

          <!-- 选择字段 - 【对齐旧tr: 第168-187行】 -->
          <NSelect
            v-model="column.sourceFieldId"
            placeholder="选择字段"
            style="width: 120px; margin-left: 5px"
            :options="column.formFieldList.map(f => ({ label: f.label, value: f.key }))"
            clearable
            filterable
            :filter="filterOption"
            @update:value="() => onFieldChange(index)"
          />
        </template>

        <!-- 操作按钮 - 【对齐旧tr: 第190-204行】 -->
        <!-- 添加按钮：使用加号图标，颜色#1890ff -->
        <NIcon
          :component="AddCircle"
          style="font-size: 20px; margin-left: 15px; cursor: pointer; color: #1890ff"
          aria-hidden="true"
          @click="addColumn(index)"
        />
        <!-- 删除按钮：当columns.length > 1时显示，使用关闭圆圈图标，颜色#ff4d4f -->
        <NIcon
          v-if="columns.length > 1"
          :component="CloseCircle"
          style="font-size: 20px; margin-left: 8px; cursor: pointer; color: #ff4d4f"
          aria-hidden="true"
          @click="removeColumn(index)"
        />
      </div>
    </div>

    <!-- 保存按钮 - 【对齐旧tr: 第207-212行】 -->
    <div class="save-area">
      <NButton type="primary" :loading="saving" @click="saveConfig">保存台账配置</NButton>
    </div>

    <!-- 人员选择弹窗 - 【对齐旧tr: 第214-218行】 -->
    <UserSelector ref="userSelectorRef" @confirm="onUserSelected" />
  </div>
</template>

<style scoped>
/* 台账配置样式 - 【对齐旧tr: 第847-903行】 */
.ledger-config {
  padding: 15px;
  height: 85vh;
  overflow-y: auto;
  padding-bottom: 400px; /* 增加底部内边距，确保下拉菜单有足够空间 */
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
  padding-bottom: 50px; /* 增加底部内边距 */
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
  margin-bottom: 50px; /* 增加底部外边距 */
}
</style>
