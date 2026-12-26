<script setup lang="ts">
import { ref, watch } from 'vue';
import { NIcon, useMessage } from 'naive-ui';
import { debounce } from 'lodash-es';
import { AddOutline, RemoveOutline } from '@vicons/ionicons5';
import { getCloums, getTables } from '@/api-legacy/databaseApi';
import { operators } from '../../definitionConfig/common/dict.js';
import DatabaseConnectionConfig from '../../definitionConfig/components/DatabaseConnectionConfig.vue';
import LinkExpression from '../../definitionConfig/linkExpression.vue';

const props = defineProps<{
  stepList?: any[];
  allFlowNodeData?: Record<string, any>;
  modelid?: string;
  flowSet?: any[];
  stepAppendFunDefineList?: any[];
  procVersion?: number;
}>();

const emit = defineEmits<{
  (e: 'update:flowSet', val: any[]): void;
}>();

defineOptions({ name: 'DataOperation' });

const message = useMessage();

const stepList = ref(props.stepList || []);
const allFlowNodeData = ref(props.allFlowNodeData || {});
const modelid = ref(props.modelid || '');
/** 流程设置项：conditionList 明确为数组，保证模板 v-for 下标推断为 number；其余动态字段保留索引签名 */
interface FlowSetItem {
  conditionList: any[];
  [key: string]: any;
}
const flowSet = ref<FlowSetItem[]>(props.flowSet || []);
const stepAppendFunDefineList = ref(props.stepAppendFunDefineList || []);
// 20260805-P0-fix：步骤配置三元组隔离必需的 procVersion
const procVersionVal = ref<number>(props.procVersion && props.procVersion >= 1 ? props.procVersion : 1);

function syncFlowSetToParent() {
  emit('update:flowSet', JSON.parse(JSON.stringify(flowSet.value || [])));
}

watch(
  () => props.flowSet,
  val => {
    flowSet.value = val || [];
  },
  { deep: true }
);

watch(
  flowSet,
  () => {
    syncFlowSetToParent();
  },
  { deep: true }
);

const fetching = ref(false);
const lastFetchId = ref(0);
const dataSheet = ref([]);
const linkExpressionModal = ref();
const selectType = ref('condition');
const selectIdx = ref(1);
const sheetIdx = ref(0);

const doSearchList = (value: string) => {
  dataSheet.value = [];
  fetching.value = true;
  lastFetchId.value += 1;
  const fetchId = lastFetchId.value;
  const data = flowSet.value[sheetIdx.value].databaseConnectionConfig;
  getTables({
    drive: data.dataSource,
    url: data.url,
    name: data.user,
    password: data.password,
    dataName: data.database,
    key: value
  })
    .then((res: any) => {
      if (res.code == 0) {
        if (fetchId !== lastFetchId.value) {
          return;
        }
        fetching.value = false;
        dataSheet.value = res.data || [];
      } else {
        message.error('请测试连接是否正常');
      }
    })
    .catch(() => {
      message.error('请测试连接是否正常');
      dataSheet.value = [];
      fetching.value = false;
    });
};

const fetchBankName = debounce(doSearchList, 800);

const valueTypes = ref([
  { value: 'fixedVal', label: '固定值' },
  { value: 'formComponent', label: '表单字段' },
  { value: 'expression', label: '自动表达式' },
  { value: 'sql', label: 'SQL值' },
  { value: 'Interface', label: '接口值' }
]);

const needList = ref([
  { value: 1, label: '需要' },
  { value: 2, label: '不需要' }
]);

const actionList = ref([
  { value: 1, label: '指定按钮' },
  { value: 2, label: '业务被阅读时' },
  { value: 3, label: '业务到达时' },
  { value: 4, label: '业务离开时' },
  { value: 5, label: '业务超时时' },
  { value: 6, label: '本步骤首次提交意见时' }
]);

const movementList = ref([
  { value: 1, label: '新建一行数据库数据' },
  { value: 2, label: '编辑数据库数据' },
  { value: 3, label: '新建业务实体' },
  { value: 4, label: '编辑业务实体' },
  { value: 5, label: '创建数据库表' }
]);

const businessList = ref([
  { value: 1, label: '新建会议' },
  { value: 2, label: '新建账号' },
  { value: 3, label: '新建项目' },
  { value: 4, label: '新建任务' },
  { value: 5, label: '新建文章' },
  { value: 6, label: '新建业务业务' },
  { value: 7, label: '新建表单' },
  { value: 8, label: '新建合同' }
]);

const valueTypeList = ref([
  { value: 'formComponent', label: '表单字段' },
  { value: 'expression', label: '自动表达式' },
  { value: 'sql', label: 'SQL值' },
  { value: 'fixedVal', label: '固定值' },
  { value: 'businessForm', label: '业务表单字段' }
]);

const showConfigModal = (idx: number) => {
  sheetIdx.value = idx;
  flowSet.value[idx].showConnectConfigModal = true;
};

const confirm = (data: any) => {
  flowSet.value[sheetIdx.value].databaseConnectionConfig = data;
};

const changeSheet = (value: string, index: number) => {
  sheetIdx.value = index;
  const data = flowSet.value[sheetIdx.value].databaseConnectionConfig;
  getCloums({
    drive: data.dataSource,
    url: data.url,
    name: data.user,
    password: data.password,
    dataName: data.database,
    table: value
  })
    .then((res: any) => {
      if (res.code == 0) {
        const tableData = flowSet.value[sheetIdx.value].tableData;
        for (const i in tableData) {
          tableData[i].sqlfieldList = res.data;
        }
      } else {
        message.error('请设置连接');
      }
    })
    .catch(() => {
      message.error('请设置连接');
    });
};

const filterOption = (input: string, option: any) => {
  return (option.label as string).toLowerCase().includes(input.toLowerCase());
};

const changeMotion = (val: number, idx: number) => {
  if (val == 1) {
    flowSet.value[idx].columns = [
      { title: '选择存值表单字段', align: 'center', dataIndex: 'formFields', key: 'formFields', slot: 'formFields' },
      { title: '选择被赋值数据库表字段', dataIndex: 'sqlField', key: 'sqlField', slot: 'sqlField' },
      { title: '操作', dataIndex: 'action', slot: 'action' }
    ];
  } else if (val == 2) {
    flowSet.value[idx].columns = [
      { title: '选择存值表单字段', align: 'center', dataIndex: 'formFields', key: 'formFields', slot: 'formFields' },
      { title: '选择被编辑的数据库表字段', dataIndex: 'sqlField', key: 'sqlField', slot: 'sqlField' },
      { title: '设置数据筛选', dataIndex: 'setDataScreen', key: 'setDataScreen', slot: 'setDataScreen' },
      { title: '操作', dataIndex: 'action', slot: 'action' }
    ];
  } else if (val == 3) {
    flowSet.value[idx].columns = [
      {
        title: '选择新建时默认值来源',
        align: 'center',
        dataIndex: 'formFields',
        key: 'formFields',
        slot: 'formFields'
      },
      { title: '选择被默认赋值的字段', dataIndex: 'assignment', key: 'assignment', slot: 'assignment' },
      { title: '操作', dataIndex: 'action', slot: 'action' }
    ];
  } else if (val == 4) {
    flowSet.value[idx].columns = [
      {
        title: '选择编辑时默认值来源',
        align: 'center',
        dataIndex: 'formFields',
        key: 'formFields',
        slot: 'formFields'
      },
      { title: '选择被修改的字段', dataIndex: 'assignment', key: 'assignment', slot: 'assignment' },
      { title: '设置数据筛选', dataIndex: 'setDataScreen', key: 'setDataScreen', slot: 'setDataScreen' },
      { title: '操作', dataIndex: 'action', slot: 'action' }
    ];
  } else if (val == 5) {
    flowSet.value[idx].columns = [
      { title: '选择存值表单字段', align: 'center', dataIndex: 'formFields', key: 'formFields', slot: 'formFields' },
      {
        title: '设计数据库列属性',
        children: [
          { title: '设置表字段名', dataIndex: ' fieldName', key: ' fieldName', slot: 'fieldName' },
          { title: '设置表字段备注', dataIndex: ' fieldNotes', key: ' fieldNotes', slot: 'fieldNotes' },
          { title: '设置字段类型', dataIndex: 'fieldType', key: 'fieldType', slot: 'fieldType' },
          { title: '设置长度', dataIndex: 'fieldLength', key: 'fieldLength', slot: 'fieldLength' },
          { title: '字段说明', dataIndex: 'fieldExplain', key: 'fieldExplain', slot: 'fieldExplain' }
        ]
      },
      { title: '操作', dataIndex: 'action', slot: 'action' }
    ];
  }
};

const changeOperators = (_e: any, _operator: string, _index: number) => {};

const copyOperation = (idx: number, index: number) => {
  const obj = {
    isNeed: 1,
    stepId: '',
    formId: '',
    formFieldId: '',
    formList: [],
    formFieldList: [],
    valType: 'fixedVal',
    operator: '',
    fixedVal: '',
    sqlVal: '',
    InterfaceVal: '',
    expression: '',
    stepIdTwo: '',
    formFieldIdTwo: '',
    formIdTwo: '',
    formListTwo: [],
    formFieldListTwo: []
  };
  flowSet.value[idx].conditionList.push(JSON.parse(JSON.stringify(obj)));
};

const deleteStepRouter = (idx: number, index: number) => {
  flowSet.value[idx].conditionList.splice(index, 1);
};

const changeStep = (stepId: string, index: number, idx: number) => {
  flowSet.value[idx].conditionList[index].formId = '';
  const flowNodeData = allFlowNodeData.value[stepId];
  if (flowNodeData == undefined) return;
  const formArr = flowNodeData.form.formList;
  if (formArr != undefined && formArr != null) {
    const formList: any[] = [];
    const formFieldList: any[] = [];
    for (const i in formArr) {
      if (formArr[i].defaultForm) {
        const key = `${formArr[i].formId}.${formArr[i].formVersion}`;
        if (i == '0') {
          flowSet.value[idx].conditionList[index].formId = key;
          const fields = formArr[i].fields;
          for (const j in fields) {
            formFieldList.push({ label: fields[j].fieldName, key: fields[j].fieldId });
          }
          const formFieldId = flowSet.value[idx].conditionList[index].formFieldId;
          if (formFieldId == '') {
            flowSet.value[idx].conditionList[index].formFieldId = fields[0].fieldId;
          }
          flowSet.value[idx].conditionList[index].formFieldList = formFieldList;
        }
        formList.push({ label: formArr[i].formName, key });
      }
    }
    flowSet.value[idx].conditionList[index].formList = formList;
  }
};

const changeStepValTwo = (stepId: string, index: number, idx: number) => {
  flowSet.value[idx].conditionList[index].formIdTwo = '';
  const flowNodeData = allFlowNodeData.value[stepId];
  if (flowNodeData == undefined) return;
  const formArr = flowNodeData.form.formList;
  if (formArr != undefined && formArr != null) {
    const formList: any[] = [];
    const formFieldList: any[] = [];
    for (const i in formArr) {
      if (formArr[i].defaultForm) {
        const key = `${formArr[i].formId}.${formArr[i].formVersion}`;
        if (i == '0') {
          flowSet.value[idx].conditionList[index].formIdTwo = key;
          const fields = formArr[i].fields;
          for (const j in fields) {
            formFieldList.push({ label: fields[j].fieldName, key: fields[j].fieldId });
          }
          const formFieldIdTwo = flowSet.value[idx].conditionList[index].formFieldIdTwo;
          if (formFieldIdTwo == '' || formFieldIdTwo == null) {
            flowSet.value[idx].conditionList[index].formFieldIdTwo = fields[0].fieldId;
          }
          flowSet.value[idx].conditionList[index].formFieldListTwo = formFieldList;
        }
        formList.push({ label: formArr[i].formName, key });
      }
    }
    flowSet.value[idx].conditionList[index].formListTwo = formList;
  }
};

const changeStepValBetween = (stepId: string, index: number, idx: number) => {
  flowSet.value[idx].conditionList[index].formIdBetween = '';
  const flowNodeData = allFlowNodeData.value[stepId];
  if (flowNodeData == undefined) return;
  const formArr = flowNodeData.form.formList;
  if (formArr != undefined && formArr != null) {
    const formList: any[] = [];
    const formFieldList: any[] = [];
    for (const i in formArr) {
      if (formArr[i].defaultForm) {
        const key = `${formArr[i].formId}.${formArr[i].formVersion}`;
        if (i == '0') {
          flowSet.value[idx].conditionList[index].formIdBetween = key;
          const fields = formArr[i].fields;
          for (const j in fields) {
            formFieldList.push({ label: fields[j].fieldName, key: fields[j].fieldId });
          }
          const formFieldIdBetween = flowSet.value[idx].conditionList[index].formFieldIdBetween;
          if (formFieldIdBetween == '' || formFieldIdBetween == null) {
            flowSet.value[idx].conditionList[index].formFieldIdBetween = fields[0].fieldId;
          }
          flowSet.value[idx].conditionList[index].formFieldListBetween = formFieldList;
        }
        formList.push({ label: formArr[i].formName, key });
      }
    }
    flowSet.value[idx].conditionList[index].formListBetween = formList;
  }
};

const changeValueTypes = (_type: string, _valueType: string, _index: number, _idx?: number) => {};

const copyTableData = (idx: number, index: number) => {
  const obj: any = {
    stepId: '',
    stepFormId: '',
    stepFormFieldId: '',
    formList: [],
    formFieldList: [],
    stepIdTwo: '',
    stepFormIdTwo: '',
    formListTwo: [],
    formFieldListTwo: [],
    stepFormFieldIdTwo: '',
    fieldList: [],
    fieldVal: '',
    sqlfieldVal: '',
    sqlfieldList: [],
    expression: '',
    operator: '',
    valType: 'fixedVal',
    fixedVal: '',
    sqlVal: '',
    stepIdThree: '',
    stepFormIdThree: '',
    formListThree: [],
    stepFormFieldListThree: [],
    stepFormFieldIdThree: '',
    fieldName: '',
    fieldType: '',
    fieldLength: '',
    fieldStepId: '',
    fieldFormList: [],
    fieldFormFieldList: [],
    fieldStepFormId: '',
    fieldStepFormFieldId: ''
  };
  obj.sqlfieldList = flowSet.value[idx].tableData[0].sqlfieldList;
  flowSet.value[idx].tableData.push(JSON.parse(JSON.stringify(obj)));
};

const deleteTableData = (idx: number, index: number) => {
  flowSet.value[idx].tableData.splice(index, 1);
};

const changeTableStep = (stepId: string, index: number, type: number | string, idx: number) => {
  if (type == 1) {
    flowSet.value[idx].tableData[index].stepFormId = '';
  } else if (type == 2) {
    flowSet.value[idx].tableData[index].stepFormIdTwo = '';
  } else if (type == 3) {
    flowSet.value[idx].tableData[index].stepFormIdThree = '';
  } else if (type == 4) {
    flowSet.value[idx].tableData[index].fieldStepFormId = '';
  } else if (type == 'Between') {
    flowSet.value[idx].tableData[index].stepFormIdBetween = '';
  }
  const flowNodeData = allFlowNodeData.value[stepId];
  if (flowNodeData == undefined) {
    if (type == 1) {
      flowSet.value[idx].tableData[index].formList = [];
      flowSet.value[idx].tableData[index].formFieldList = [];
      flowSet.value[idx].tableData[index].formId = '';
      flowSet.value[idx].tableData[index].formFieldId = '';
    } else if (type == 2) {
      flowSet.value[idx].tableData[index].formListTwo = [];
      flowSet.value[idx].tableData[index].formFieldListTwo = [];
      flowSet.value[idx].tableData[index].stepFormIdTwo = '';
      flowSet.value[idx].tableData[index].stepFormFieldIdTwo = '';
    } else if (type == 3) {
      flowSet.value[idx].tableData[index].formListThree = [];
      flowSet.value[idx].tableData[index].stepFormFieldListThree = [];
      flowSet.value[idx].tableData[index].stepFormIdThree = '';
      flowSet.value[idx].tableData[index].stepFormFieldIdThree = '';
    } else if (type == 4) {
      flowSet.value[idx].tableData[index].fieldFormList = [];
      flowSet.value[idx].tableData[index].fieldFormFieldList = [];
      flowSet.value[idx].tableData[index].fieldStepFormId = '';
      flowSet.value[idx].tableData[index].fieldStepFormFieldId = '';
    } else if (type == 'Between') {
      flowSet.value[idx].tableData[index].formListBetween = [];
      flowSet.value[idx].tableData[index].formFieldListBetween = [];
      flowSet.value[idx].tableData[index].formIdBetween = '';
      flowSet.value[idx].tableData[index].formFieldIdBetween = '';
    }
    return;
  }
  const formArr = flowNodeData.form.formList;
  if (formArr != undefined && formArr != null) {
    const formList: any[] = [];
    const formFieldList: any[] = [];
    for (const i in formArr) {
      if (formArr[i].defaultForm) {
        const key = `${formArr[i].formId}.${formArr[i].formVersion}`;
        if (i == '0') {
          if (type == 1) {
            flowSet.value[idx].tableData[index].stepFormId = key;
          } else if (type == 2) {
            flowSet.value[idx].tableData[index].stepFormIdTwo = key;
          } else if (type == 3) {
            flowSet.value[idx].tableData[index].stepFormIdThree = key;
          } else if (type == 4) {
            flowSet.value[idx].tableData[index].fieldStepFormId = key;
          } else if (type == 'Between') {
            flowSet.value[idx].tableData[index].stepFormIdBetween = key;
          }
          const fields = formArr[i].fields;
          if (fields.length > 0) {
            for (const j in fields) {
              formFieldList.push({ label: fields[j].fieldName, key: fields[j].fieldId });
            }
            if (type == 1) {
              const stepFormFieldId = flowSet.value[idx].tableData[index].stepFormFieldId;
              if (stepFormFieldId == '' || typeof stepFormFieldId === 'undefined') {
                flowSet.value[idx].tableData[index].stepFormFieldId = fields[0].fieldId;
              }
              flowSet.value[idx].tableData[index].formFieldList = formFieldList;
            } else if (type == 2) {
              const stepFormFieldIdTwo = flowSet.value[idx].tableData[index].stepFormFieldIdTwo;
              if (stepFormFieldIdTwo == '' || typeof stepFormFieldIdTwo === 'undefined') {
                flowSet.value[idx].tableData[index].stepFormFieldIdTwo = fields[0].fieldId;
              }
              flowSet.value[idx].tableData[index].formFieldListTwo = formFieldList;
            } else if (type == 3) {
              const stepFormFieldIdThree = flowSet.value[idx].tableData[index].stepFormFieldIdThree;
              if (stepFormFieldIdThree == '' || typeof stepFormFieldIdThree === 'undefined') {
                flowSet.value[idx].tableData[index].stepFormFieldIdThree = fields[0].fieldId;
              }
              flowSet.value[idx].tableData[index].stepFormFieldListThree = formFieldList;
            } else if (type == 4) {
              const fieldStepFormFieldId = flowSet.value[idx].tableData[index].fieldStepFormFieldId;
              if (fieldStepFormFieldId == '' || typeof fieldStepFormFieldId === 'undefined') {
                flowSet.value[idx].tableData[index].fieldStepFormFieldId = fields[0].fieldId;
              }
              flowSet.value[idx].tableData[index].stepFormFieldListThree = formFieldList;
            } else if (type == 'Between') {
              const stepFormFieldIdBetween = flowSet.value[idx].tableData[index].stepFormFieldIdBetween;
              if (stepFormFieldIdBetween == '' || typeof stepFormFieldIdBetween === 'undefined') {
                flowSet.value[idx].tableData[index].stepFormFieldIdBetween = fields[0].fieldId;
              }
              flowSet.value[idx].tableData[index].stepFormFieldListBetween = formFieldList;
            }
          }
        }
        formList.push({ label: formArr[i].formName, key });
      }
    }
    if (type == 1) {
      flowSet.value[idx].tableData[index].formList = formList;
    } else if (type == 2) {
      flowSet.value[idx].tableData[index].formListTwo = formList;
    } else if (type == 3) {
      flowSet.value[idx].tableData[index].formListThree = formList;
    } else if (type == 4) {
      flowSet.value[idx].tableData[index].fieldFormList = formList;
    } else if (type == 'Between') {
      flowSet.value[idx].tableData[index].formListBetween = formList;
    }
  }
};

const setLinkExp = (values: any) => {
  const index = values.index;
  const linkExpressionValue = values.linkExpression;
  if (selectType.value == 'condition') {
    flowSet.value[selectIdx.value].conditionList[index].expression = linkExpressionValue;
  } else if (selectType.value == 'expressionTwo') {
    flowSet.value[selectIdx.value].conditionList[index].expressionTwo = linkExpressionValue;
  } else if (selectType.value == 'expressionBetween') {
    flowSet.value[selectIdx.value].tableData[index].expressionBetween = linkExpressionValue;
  } else {
    flowSet.value[selectIdx.value].tableData[index].expression = linkExpressionValue;
  }
};

const showLinkExpression = (index: number, type: string, idx: number) => {
  selectType.value = type;
  selectIdx.value = idx;
  let expression = '';
  // 20260805-P0-fix：传递 procVersion 让 LinkExpression 按三元组查询
  const procVersion = procVersionVal.value;
  if (type == 'condition') {
    expression = flowSet.value[idx].conditionList[index].expression;
    linkExpressionModal.value.initData(modelid.value, index, expression, procVersion);
  } else if (type == 'expressionTwo') {
    expression = flowSet.value[idx].conditionList[index].expressionTwo;
    linkExpressionModal.value.initData(modelid.value, index, expression, procVersion);
  } else if (type == 'expressionBetween') {
    expression = flowSet.value[idx].tableData[index].expressionBetween;
    linkExpressionModal.value.initData(modelid.value, index, expression, procVersion);
  } else {
    expression = flowSet.value[idx].tableData[index].expression;
    linkExpressionModal.value.initData(modelid.value, index, expression, procVersion);
  }
};

const selectBusiness = (value: any, idx: number) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

const copyFlowSet = () => {
  const obj = {
    showConnectConfigModal: false,
    databaseConnectionConfig: {},
    valueType: '',
    businessType: 1,
    movement: 1,
    action: undefined,
    button: undefined,
    sheet: undefined,
    columns: [
      { title: '选择存值表单字段', align: 'center', dataIndex: 'formFields', key: 'formFields', slot: 'formFields' },
      { title: '选择被赋值数据库表字段', dataIndex: 'sqlField', key: 'sqlField', slot: 'sqlField' },
      { title: '操作', dataIndex: 'action', slot: 'action' }
    ],
    conditionList: [
      {
        isNeed: 1,
        stepId: '',
        formId: '',
        formFieldId: '',
        formList: [],
        formFieldList: [],
        valType: 'fixedVal',
        operator: '',
        fixedVal: '',
        sqlVal: '',
        expression: '',
        stepIdTwo: '',
        formFieldIdTwo: '',
        formIdTwo: '',
        formListTwo: [],
        formFieldListTwo: []
      }
    ],
    tableData: [
      {
        stepId: '',
        stepFormId: '',
        stepFormFieldId: '',
        formList: [],
        formFieldList: [],
        stepIdTwo: '',
        stepFormIdTwo: '',
        formListTwo: [],
        formFieldListTwo: [],
        stepFormFieldIdTwo: '',
        fieldList: [],
        fieldVal: '',
        expression: '',
        operator: '',
        valType: 'fixedVal',
        fixedVal: '',
        sqlVal: '',
        stepIdThree: '',
        stepFormIdThree: '',
        formListThree: [],
        stepFormFieldListThree: [],
        stepFormFieldIdThree: '',
        fieldName: '',
        fieldType: '',
        fieldLength: '',
        fieldStepId: '',
        fieldFormList: [],
        fieldFormFieldList: [],
        fieldStepFormId: '',
        fieldStepFormFieldId: ''
      }
    ]
  };
  flowSet.value.push(JSON.parse(JSON.stringify(obj)));
};

const deleteflowSet = (idx: number) => {
  flowSet.value.splice(idx, 1);
};
</script>

<template>
  <NForm>
    <NCard v-for="(items, idx) in flowSet" :key="idx" style="margin-top: 10px">
      <div style="margin-left: 20px; margin-bottom: 15px">
        动作类型：
        <NSelect
          v-model:value="items.action"
          style="width: 150px"
          placeholder="请选择"
          :options="actionList"
          clearable
          filterable
          :filter="filterOption"
          :style="{ minWidth: '180px', overflow: 'auto' }"
          class="mgr10"
        />
        <NSelect
          v-if="items.action == 1"
          v-model:value="items.button"
          style="width: 150px"
          placeholder="选择按钮"
          :options="stepAppendFunDefineList"
          clearable
          filterable
          :filter="filterOption"
          :style="{ minWidth: '180px', overflow: 'auto' }"
          class="mgr10"
        />
      </div>
      <div v-for="(item, index) in items.conditionList" :key="index" style="margin-left: 20px; margin-bottom: 15px">
        <template>
          是否需要条件:
          <NSelect
            v-model:value="item.isNeed"
            style="width: 100px"
            :options="needList"
            clearable
            filterable
            :filter="filterOption"
            :style="{ minWidth: '180px', overflow: 'auto' }"
            class="mgr10"
          />
          当
          <NSelect
            v-model:value="item.stepId"
            placeholder="选择步骤"
            style="width: 120px; margin-left: 10px"
            :options="stepList"
            clearable
            filterable
            :filter="filterOption"
            :style="{ minWidth: '180px', overflow: 'auto' }"
            class="mgr10"
            @update:value="changeStep(item.stepId, index, idx)"
          />
          <NSelect
            v-model:value="item.formId"
            placeholder="请选择表单"
            style="width: 120px"
            :options="item.formList"
            clearable
            filterable
            :filter="filterOption"
            :style="{ minWidth: '180px', overflow: 'auto' }"
            class="mgr10"
          />
          <NSelect
            v-model:value="item.formFieldId"
            placeholder="请选择字段"
            style="width: 120px"
            :options="item.formFieldList"
            clearable
            filterable
            :filter="filterOption"
            :style="{ minWidth: '180px', overflow: 'auto' }"
            class="mgr10"
          />
          的值
          <NSelect
            v-model:value="item.operator"
            placeholder="请选择运算符"
            style="width: 120px"
            :options="operators"
            clearable
            filterable
            :filter="filterOption"
            class="mgr10"
            @update:value="changeOperators('stepRouter', item.operator, index)"
          />
          <template v-if="item.operator == 'BETWEEN'">值1：</template>
          <NSelect
            v-model:value="item.valType"
            placeholder="请选择表达式"
            style="width: 120px"
            :options="valueTypes"
            clearable
            filterable
            :filter="filterOption"
            class="mgr10"
            @update:value="changeValueTypes('stepRouter', item.valType, index, idx)"
          />
          <NInput
            v-if="item.valType == 'fixedVal'"
            v-model:value="item.fixedVal"
            placeholder="输入固定值"
            style="width: 220px"
            class="mgr10"
          ></NInput>
          <NInput
            v-if="item.valType == 'sql'"
            v-model:value="item.sqlVal"
            placeholder="输入SQL值"
            style="width: 220px"
            class="mgr10"
          ></NInput>
          <NInput
            v-if="item.valType == 'Interface'"
            v-model:value="item.InterfaceVal"
            placeholder="输入接口值"
            style="width: 220px"
            class="mgr10"
          ></NInput>

          <template v-if="item.valType == 'expression'">
            <NInput
              v-model:value="item.expression"
              placeholder="输入表达式"
              style="width: 220px; margin-top: 5px"
              readonly
              class="mgr10"
              @click="showLinkExpression(index, 'condition', idx)"
            ></NInput>
          </template>
          <NSelect
            v-if="item.valType == 'formComponent'"
            v-model:value="item.stepIdTwo"
            placeholder="选择步骤"
            style="width: 120px; margin-top: 3px"
            :options="stepList"
            clearable
            filterable
            :filter="filterOption"
            :style="{ minWidth: '180px', overflow: 'auto' }"
            class="mgr10"
            @update:value="changeStepValTwo(item.stepIdTwo, index, idx)"
          />
          <NSelect
            v-if="item.valType == 'formComponent'"
            v-model:value="item.formIdTwo"
            placeholder="请选择表单"
            style="width: 120px"
            :options="item.formListTwo"
            clearable
            filterable
            :filter="filterOption"
            :style="{ minWidth: '180px', overflow: 'auto' }"
            class="mgr10"
          />
          <NSelect
            v-if="item.valType == 'formComponent'"
            v-model:value="item.formFieldIdTwo"
            placeholder="请选择字段"
            style="width: 100px"
            :options="item.formFieldListTwo"
            clearable
            filterable
            :filter="filterOption"
            :style="{ minWidth: '180px', overflow: 'auto' }"
            class="mgr10"
          />
          <template v-if="item.operator == 'BETWEEN'">
            与 值2：
            <NInput
              v-if="item.valType == 'fixedVal'"
              v-model:value="item.fixedValTwo"
              placeholder="输入固定值"
              style="width: 220px"
              class="mgr10"
            ></NInput>
            <NInput
              v-if="item.valType == 'sql'"
              v-model:value="item.sqlValTwo"
              placeholder="输入SQL值"
              style="width: 220px"
              class="mgr10"
            ></NInput>
            <NInput
              v-if="item.valType == 'Interface'"
              v-model:value="item.InterfaceValTwo"
              placeholder="输入接口值"
              style="width: 220px"
              class="mgr10"
            ></NInput>

            <template v-if="item.valType == 'expression'">
              <NInput
                v-model:value="item.expressionTwo"
                placeholder="输入表达式"
                style="width: 220px; margin-top: 5px"
                readonly
                class="mgr10"
                @click="showLinkExpression(index, 'expressionTwo', idx)"
              ></NInput>
            </template>
            <NSelect
              v-if="item.valType == 'formComponent'"
              v-model:value="item.stepIdBetween"
              placeholder="选择步骤"
              style="width: 120px; margin-top: 3px"
              :options="stepList"
              clearable
              filterable
              :filter="filterOption"
              :style="{ minWidth: '180px', overflow: 'auto' }"
              class="mgr10"
              @update:value="changeStepValBetween(item.stepIdBetween, index, idx)"
            />
            <NSelect
              v-if="item.valType == 'formComponent'"
              v-model:value="item.formIdBetween"
              placeholder="请选择表单"
              style="width: 120px"
              :options="item.formListBetween"
              clearable
              filterable
              :filter="filterOption"
              :style="{ minWidth: '180px', overflow: 'auto' }"
              class="mgr10"
            />
            <NSelect
              v-if="item.valType == 'formComponent'"
              v-model:value="item.formFieldIdBetween"
              placeholder="请选择字段"
              style="width: 100px"
              :options="item.formFieldListBetween"
              clearable
              filterable
              :filter="filterOption"
              :style="{ minWidth: '180px', overflow: 'auto' }"
              class="mgr10"
            />
          </template>
          <NIcon
            :component="AddOutline"
            style="margin-left: 5px"
            aria-hidden="true"
            @click="copyOperation(idx, index)"
          />
          <NIcon
            v-if="items.conditionList.length > 1"
            :component="RemoveOutline"
            style="margin-left: 5px"
            :style="{ color: 'red' }"
            aria-hidden="true"
            @click="deleteStepRouter(idx, index)"
          />
        </template>
      </div>
      <div style="margin-left: 20px">
        选择动作：
        <NSelect
          v-model:value="items.movement"
          placeholder="请选择"
          style="width: 200px"
          :options="movementList"
          clearable
          filterable
          :filter="filterOption"
          :style="{ minWidth: '180px', overflow: 'auto' }"
          class="mgr10"
          @update:value="changeMotion(items.movement, idx)"
        />
        <template v-if="items.movement != 3 && items.movement != 4">
          <a href="#">设置连接：</a>
          <NInput
            v-model:value="items.databaseConnectionConfig.database"
            readonly
            placeholder="点击设置"
            style="width: 200px; margin-left: 10px"
            class="mgr10"
            @click="showConfigModal(idx)"
          />
          <template v-if="items.databaseConnectionConfig && items.movement != 5">
            选择表
            <NSelect
              v-model:value="items.sheet"
              placeholder="请输入表名"
              style="width: 200px; margin-left: 10px"
              :options="dataSheet.map(i => ({ label: i['TABLES.TABLE_NAME'], value: i['TABLES.TABLE_NAME'] }))"
              clearable
              filterable
              :show-arrow="false"
              :filter="() => false"
              :loading="fetching"
              :style="{ minWidth: '180px', overflow: 'auto' }"
              @update:value="changeSheet(items.sheet, idx)"
            />
          </template>
          <template v-if="items.databaseConnectionConfig && items.movement == 5">
            设置表名
            <NInput v-model:value="items.sheet" placeholder="输入表名" style="width: 200px"></NInput>
            设置表说明
            <NInput v-model:value="items.explain" placeholder="输入表说明" style="width: 200px"></NInput>
          </template>
        </template>
        <template v-else>
          选择新建业务实体：
          <NSelect
            v-model:value="items.businessType"
            placeholder="请选择"
            style="width: 200px"
            :options="businessList"
            clearable
            filterable
            :filter="filterOption"
            :style="{ minWidth: '180px', overflow: 'auto' }"
            class="mgr10"
            @update:value="selectBusiness(items.businessType, idx)"
          />
          <template v-if="items.businessType == 6">
            设置启动业务时发起人：
            <NSelect
              v-model:value="items.valueType"
              placeholder="请选择值来源类型"
              style="width: 200px"
              :options="valueTypeList"
              clearable
              filterable
              :filter="filterOption"
              :style="{ minWidth: '180px', overflow: 'auto' }"
              class="mgr10"
            />
          </template>
        </template>
      </div>
      <div style="margin-left: 20px; margin-top: 20px">
        <NDataTable bordered :columns="items.columns" :data="items.tableData" :pagination="false" />
      </div>
      <!-- 20261120-Vue3 修正：Vue2 的 :visible.sync 在 Vue3 已被移除（编译后不产生 onUpdate:visible）， -->
      <DatabaseConnectionConfig
        ref="connectConfig"
        v-model:visible="items.showConnectConfigModal"
        :data="items.databaseConnectionConfig"
        @confirm="confirm"
      />
      <div style="margin-top: 20px">
        <NIcon :component="AddOutline" style="margin-left: 5px" aria-hidden="true" @click="copyFlowSet" />
        <NIcon
          v-if="flowSet.length > 1"
          :component="RemoveOutline"
          style="margin-left: 5px"
          :style="{ color: 'red' }"
          aria-hidden="true"
          @click="deleteflowSet(idx)"
        />
      </div>
    </NCard>
    <LinkExpression ref="linkExpressionModal" @confirm="setLinkExp" />
  </NForm>
</template>

<style lang="less" scoped>
.mgr10 {
  margin-right: 10px;
}
</style>
