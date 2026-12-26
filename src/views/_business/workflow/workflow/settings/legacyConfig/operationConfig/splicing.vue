<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { NButton, NIcon, NInput, NInputNumber, NSelect, NSpace, useMessage } from 'naive-ui';
import { AddOutline, RemoveOutline } from '@vicons/ionicons5';
import { getFormFields, getFormTypeList } from '@/service/api/formDesign/formDesign';
import { getModelStepsTo } from '@/api-legacy/flow';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import DepartmentSelector from '@/views/design/components/DepartmentSelector/index.vue';
import { operators } from '../../definitionConfig/common/dict.js';
import FlowModal from '../../definitionConfig/components/flowModal.vue';
import selectStep from '../../definitionConfig/operationConfig/selectStep.vue';
import RoleSelector from '../roleSelector.vue';

const props = defineProps<{
  stepList: Array<any>;
  allFlowNodeData: Record<string, any>;
  splicingSet: Array<any>;
}>();

defineOptions({
  name: 'Splicing'
});

const operatorsRef = ref(operators);
const selectIndex = ref(0);
const objectList = ref([
  { value: '1', label: '全部' },
  { value: '2', label: '指定人员' },
  { value: '3', label: '指定部门' },
  { value: '4', label: '指定角色' },
  { value: '5', label: '指定职位' }
]);
const dataScopeList = ref([
  { value: '1', label: '当前用户' },
  { value: '2', label: '当前用户部门' },
  { value: '3', label: '当前用户公司' },
  { value: '4', label: '当前用户下属' },
  { value: '5', label: '指定用户' },
  { value: '6', label: '指定部门' },
  { value: '7', label: '指定角色' },
  { value: '8', label: '指定职位' }
]);
const positionList = ref<any[]>([]);
const selectType = ref('');

const flowModalRef = ref();
const stepModalRef = ref();
const userSelectorRef = ref();
const deptSelectorRef = ref();
const roleSelectorRef = ref();

const typeOptions = [
  { value: '1', label: '选择业务' },
  { value: '2', label: '选择任务' },
  { value: '3', label: '选择项目' },
  { value: '4', label: '选择会议' }
];

const valTypeOptions = [
  { value: '1', label: '真' },
  { value: '2', label: '假' }
];

const directionOptions = [
  { value: '1', label: '正向' },
  { value: '2', label: '反向' }
];

onMounted(() => {
  getPositionList();
});

const filterOption = (pattern: string, option: any) => {
  return option.label?.toLowerCase().includes(pattern.toLowerCase()) ?? false;
};

const changeStep = (stepId: any, index: number) => {
  const flowNodeData = props.allFlowNodeData[stepId];
  if (flowNodeData == undefined) {
    return;
  }
  const formArr = flowNodeData.form.formList;
  if (formArr != undefined && formArr != null) {
    const formList = [];
    const formFieldList = [];
    for (const i in formArr) {
      if (formArr[i].defaultForm) {
        const key = `${formArr[i].formId}.${formArr[i].formVersion}`;
        props.splicingSet[index].formId = key;
        const fields = formArr[i].fields;
        if (fields.length > 0) {
          for (const j in fields) {
            formFieldList.push({ label: fields[j].fieldName, key: fields[j].fieldId });
          }
          var formFieldId;
          formFieldId = props.splicingSet[index].formFieldId;
          if (formFieldId == '') {
            props.splicingSet[index].formFieldId = fields[0].fieldId;
          }
        } else {
          props.splicingSet[index].formFieldId = '';
        }
        props.splicingSet[index].formFieldList = formFieldList;

        formList.push({ label: formArr[i].formName, key });
      }
    }
    props.splicingSet[index].formList = formList;
  }
};

const copySplicing = (_index?: number) => {
  const obj = {
    tableName: '',
    direction: '1',
    effective: '1',
    scope: '1',
    dataName: '',
    dataId: '',
    scopeName: '',
    scopeId: '',
    timeRange: '',
    stepId: undefined,
    formId: undefined,
    formFieldId: undefined,
    formList: [],
    formFieldList: [],
    operator: undefined,
    stepIdOne: undefined,
    stepOneList: [],
    formIdOne: undefined,
    formFieldIdOne: undefined,
    formOneList: [],
    formFieldOneList: [],
    processId: '',
    processName: '',
    valType: '1',
    stepSet: {},
    splicingList: [
      {
        stepId: undefined,
        formId: undefined,
        formFieldId: undefined,
        formList: [],
        formFieldList: []
      }
    ]
  };
  props.splicingSet.push(JSON.parse(JSON.stringify(obj)));
};

const deleteSplicing = (idx: number) => {
  props.splicingSet.splice(idx, 1);
};

const processStepChange = (value: any, index: number) => {
  setProcessFormForm('', index);
  setProcessFormField('', index);
  getProcessFormList(value, index);
  setProcessFormStep(value, index);
};

const processFormChange = (value: any, index: number) => {
  setProcessFormField('', index);
  getProcessFormFieldList(value, index);
  setProcessFormForm(value, index);
};

const processFormFieldChange = (value: any, index: number) => {
  setProcessFormField(value, index);
};

const setProcessFormStep = (value: any, index: number) => {
  props.splicingSet[index].stepIdOne = value;
};

const setProcessFormForm = (value: any, index: number) => {
  props.splicingSet[index].formIdOne = value;
};

const setProcessFormField = (value: any, index: number) => {
  props.splicingSet[index].formFieldIdOne = value;
};

const changeFlowModel = (index: number) => {
  flowModalRef.value.show();
  selectIndex.value = index;
};

const setFlowModal = (value: any[]) => {
  if (value.length > 0) {
    const flowData = value[0];
    props.splicingSet[selectIndex.value].processId = flowData.id;
    props.splicingSet[selectIndex.value].processName = flowData.name;
    setProcessFormStep('', selectIndex.value);
    setProcessFormForm('', selectIndex.value);
    setProcessFormField('', selectIndex.value);
    getStepList(flowData.modelid, selectIndex.value);
  }
};

const changeStepModal = (stepList: any[], stepSet: any, index: number) => {
  selectIndex.value = index;
  stepModalRef.value.init(stepList, stepSet, props.splicingSet[index].splicingList);
};

const setStepModal = (value: any[]) => {
  if (value.length > 0) {
    props.splicingSet[selectIndex.value].splicingList = value;
  }
};

const getStepList = async (modelid: string, index: number) => {
  const { data } = await getModelStepsTo(modelid);
  if (data.steps.length > 0) {
    props.splicingSet[index].stepOneList = data.steps;
    const stepSet: Record<string, any> = {};

    for (const item of data.stepSets) {
      stepSet[item.stepId] = item;
    }
    props.splicingSet[index].stepSet = stepSet;
  } else {
    setProcessFormStep('', index);
    setProcessFormForm('', index);
    setProcessFormField('', index);
    props.splicingSet[index].stepOneList = [];
    props.splicingSet[index].stepSet = {};
    props.splicingSet[index].formOneList = [];
    props.splicingSet[index].formFieldOneList = [];
  }
};

const getProcessFormList = (value: any, index: number) => {
  const step = props.splicingSet[index].stepSet[value];
  if (step && step.stepSet) {
    const formArr = JSON.parse(step.stepSet).form.formList;
    if (formArr != undefined && formArr != null) {
      const formList = [];
      const formFieldList = [];
      for (const i in formArr) {
        if (formArr[i].defaultForm) {
          const key = `${formArr[i].formId}.${formArr[i].formVersion}`;
          if (Number(i) === 0) {
            props.splicingSet[index].formIdOne = key;
            const fields = formArr[i].fields;
            if (fields.length > 0) {
              for (const j in fields) {
                formFieldList.push({ label: fields[j].fieldName, key: fields[j].fieldId });
              }
              var formFieldId;
              formFieldId = props.splicingSet[index].formFieldIdOne;
              if (formFieldId == '') {
                props.splicingSet[index].formFieldIdOne = fields[0].fieldId;
              }
            } else {
              props.splicingSet[index].formFieldIdOne = '';
            }
            props.splicingSet[index].formFieldOneList = formFieldList;
          }
          formList.push({ label: formArr[i].formName, key });
        }
      }
      props.splicingSet[index].formOneList = formList;
    }
  }
};

const getProcessFormFieldList = async (formId: string, index: number) => {
  if (formId) {
    const arr = formId.split('.');
    const param = {
      formId: arr[0],
      version: arr[1]
    };
    // 接口返回的字段列表在当前 request 类型中为 unknown，按本页使用到的字段做精确收窄
    const { data } = (await getFormFields(param)) as { data?: SpliceFormField[] };
    const fieldList = data ?? [];
    if (fieldList.length > 0) {
      for (const i in fieldList) {
        fieldList[i].key = fieldList[i].fieldId;
        fieldList[i].label = fieldList[i].fieldName;
      }
      props.splicingSet[index].formFieldOneList = fieldList;
      if (props.splicingSet[index].formFieldIdOne) {
        setProcessFormField(props.splicingSet[index].formFieldIdOne, index);
      } else {
        setProcessFormField(fieldList[0].formFieldIdOne, index);
      }
    } else {
      setProcessFormField('', index);
      props.splicingSet[index].formFieldOneList = [];
    }
  }
};

interface SpliceFormField {
  fieldId: string | number;
  fieldName: string;
  key?: string | number;
  label?: string;
  formFieldIdOne?: string | number;
  [key: string]: any;
}

const handleObj = (e: any, index: number) => {
  props.splicingSet[index].dataName = '';
  props.splicingSet[index].dataId = '';
};

const handleScope = (e: any, index: number) => {
  props.splicingSet[index].scopeName = '';
  props.splicingSet[index].scopeId = '';
};

const getPositionList = () => {
  if (positionList.value.length == 0) {
    positionList.value = [];
    getFormTypeList({ value: 'sys_user_position' }).then((res: any) => {
      if (res.code == 0) {
        positionList.value = [];
        const data = res.data;
        for (const i in data) {
          const obj = { key: data[i].value, label: data[i].name, name: data[i].name };
          positionList.value.push(obj);
        }
      }
    });
  }
};

const setUser = (index: number, type: string) => {
  selectIndex.value = index;
  selectType.value = type;
  const currentData = selectType.value == 'effective' ? props.splicingSet[index] : props.splicingSet[index];
  const selectedUsers = currentData.dataId ? [{ id: currentData.dataId, name: currentData.dataName }] : [];
  userSelectorRef.value?.show(selectedUsers);
};

const userSelectorFun = (data: any[]) => {
  if (data.length > 0) {
    if (selectType.value == 'effective') {
      props.splicingSet[selectIndex.value].dataName = data[0].name;
      props.splicingSet[selectIndex.value].dataId = data[0].id;
    } else {
      props.splicingSet[selectIndex.value].scopeName = data[0].name;
      props.splicingSet[selectIndex.value].scopeId = data[0].id;
    }
  }
};

const setDept = (index: number, type: string) => {
  selectIndex.value = index;
  selectType.value = type;
  const currentData = props.splicingSet[index];
  const selectedDept = currentData.dataId ? [{ key: currentData.dataId, title: currentData.dataName }] : [];
  deptSelectorRef.value?.show(selectedDept);
};

const setSelectDept = (deptsList: any[]) => {
  if (deptsList.length > 0) {
    if (selectType.value == 'effective') {
      props.splicingSet[selectIndex.value].dataName = deptsList[0].title;
      props.splicingSet[selectIndex.value].dataId = deptsList[0].key;
    } else {
      props.splicingSet[selectIndex.value].scopeName = deptsList[0].name;
      props.splicingSet[selectIndex.value].scopeId = deptsList[0].id;
    }
  }
};

const setRole = (index: number, type: string) => {
  selectIndex.value = index;
  selectType.value = type;

  roleSelectorRef.value.showSelect();
};

const selectRole = (data: any[]) => {
  if (data.length > 0) {
    if (selectType.value == 'effective') {
      props.splicingSet[selectIndex.value].dataName = data[0].roleName;
      props.splicingSet[selectIndex.value].dataId = data[0].cloumId;
    } else {
      props.splicingSet[selectIndex.value].scopeName = data[0].roleName;
      props.splicingSet[selectIndex.value].scopeId = data[0].cloumId;
    }
  }
};

const handleRole = (e: any) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};
</script>

<template>
  <div>
    <!-- 20260105-陈伟华-性能优化:添加虚拟滚动容器 -->
    <div style="max-height: 70vh; overflow-y: auto">
      <div v-for="(item, index) in splicingSet" :key="index" style="margin-top: 10px">
        当：
        <NSelect
          v-model:value="item.stepId"
          placeholder="选择步骤"
          style="width: 140px"
          :options="stepList"
          clearable
          filterable
          :filter="filterOption"
          :dropdown-style="{ minWidth: '180px', overflow: 'auto' }"
          class="mgr10"
          @update:value="changeStep(item.stepId, index)"
        />
        <NSelect
          v-model:value="item.formId"
          placeholder="请选择表单"
          style="width: 140px"
          :options="item.formList"
          clearable
          filterable
          :filter="filterOption"
          :dropdown-style="{ minWidth: '180px', overflow: 'auto' }"
          class="mgr10"
        />
        <NSelect
          v-model:value="item.formFieldId"
          placeholder="请选择字段"
          style="width: 140px"
          :options="item.formFieldList"
          clearable
          filterable
          :filter="filterOption"
          :dropdown-style="{ minWidth: '180px', overflow: 'auto' }"
          class="mgr10"
        />
        <NSelect
          v-model:value="item.operator"
          placeholder="选择运算符"
          style="width: 100px"
          :options="operators"
          clearable
          filterable
          :filter="filterOption"
          class="mgr10"
        />
        <NSelect
          v-model:value="item.type"
          placeholder="请选择"
          style="width: 140px"
          clearable
          class="mgr10"
          :options="typeOptions"
        />
        <NInput
          v-model:value="item.processName"
          placeholder="请选择业务"
          style="width: 200px"
          class="mgr10"
          readonly
          @click="changeFlowModel(index)"
        />
        <NSelect
          v-model:value="item.stepIdOne"
          placeholder="选择步骤"
          style="width: 140px"
          :options="item.stepOneList"
          clearable
          filterable
          :filter="filterOption"
          class="mgr10"
          :dropdown-style="{ minWidth: '180px', overflow: 'auto' }"
          @update:value="value => processStepChange(value, index)"
        />
        <NSelect
          v-model:value="item.formIdOne"
          placeholder="请选择表单"
          style="width: 140px"
          clearable
          filterable
          :filter="filterOption"
          class="mgr10"
          :dropdown-style="{ minWidth: '180px', overflow: 'auto' }"
          :options="item.formOneList"
          @update:value="value => processFormChange(value, index)"
        />

        <NSelect
          v-model:value="item.formFieldIdOne"
          placeholder="请选择字段"
          style="width: 140px"
          clearable
          filterable
          :filter="filterOption"
          class="mgr10"
          :dropdown-style="{ minWidth: '180px', overflow: 'auto' }"
          :options="item.formFieldOneList"
          @update:value="value => processFormFieldChange(value, index)"
        />
        为：
        <NSelect
          v-model:value="item.valType"
          placeholder="请选择"
          style="width: 140px"
          clearable
          class="mgr10"
          :options="valTypeOptions"
        />
        时：
        <span
          class="mgr10"
          style="cursor: pointer; color: #18a058"
          role="button"
          tabindex="0"
          @click="changeStepModal(item.stepOneList, item.stepSet, index)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          设置列表
        </span>
        <NInput
          v-model:value="item.tableName"
          placeholder="输入自定义表格名（默认业务名）"
          style="width: 220px"
          class="mgr10"
        ></NInput>
        <!-- 20260105-陈伟华-启用拼接方向选择器,支持双向拼接功能 -->
        <NSelect
          v-model:value="item.direction"
          placeholder="请选择拼接方向"
          style="width: 140px"
          class="mgr10"
          :options="directionOptions"
        />
        生效对象：
        <NSelect
          v-model:value="item.effective"
          placeholder="生效对象"
          style="width: 140px"
          clearable
          class="mgr10"
          :options="objectList"
          @update:value="value => handleObj(value, index)"
        />
        <NInput
          v-if="item.effective == 2"
          v-model:value="item.dataName"
          placeholder="请选择指定人"
          style="width: 140px"
          readonly
          class="mgr10"
          @click="setUser(index, 'effective')"
        />
        <NInput
          v-if="item.effective == 3"
          v-model:value="item.dataName"
          placeholder="请选择指定部门"
          style="width: 140px"
          readonly
          class="mgr10"
          @click="setDept(index, 'effective')"
        ></NInput>
        <NInput
          v-if="item.effective == 4"
          v-model:value="item.dataName"
          placeholder="请选择指定角色"
          style="width: 140px"
          readonly
          class="mgr10"
          @click="setRole(index, 'effective')"
        ></NInput>
        <NSelect
          v-if="item.effective == '5'"
          v-model:value="item.dataName"
          style="width: 140px"
          placeholder="请选择职位"
          :options="positionList"
          clearable
          filterable
          :filter="filterOption"
          class="mgr10"
          @update:value="handleRole"
        />

        时间范围：近
        <NInputNumber
          v-model:value="item.timeRange"
          :min="1"
          placeholder="为空是全部"
          style="width: 100px; margin-left: 10px; margin-top: 10px"
          class="mgr10"
        ></NInputNumber>
        天 数据范围：
        <NSelect
          v-model:value="item.scope"
          placeholder="请选择数据范围"
          style="width: 140px"
          clearable
          class="mgr10"
          :options="dataScopeList"
          @update:value="value => handleScope(value, index)"
        />
        <NInput
          v-if="item.scope == 5"
          v-model:value="item.scopeName"
          placeholder="请选择指定用户"
          style="width: 140px"
          readonly
          class="mgr10"
          @click="setUser(index, 'scope')"
        />
        <NInput
          v-if="item.scope == 6"
          v-model:value="item.scopeName"
          placeholder="请选择指定部门"
          style="width: 140px"
          readonly
          class="mgr10"
          @click="setDept(index, 'scope')"
        ></NInput>
        <NInput
          v-if="item.scope == 7"
          v-model:value="item.scopeName"
          placeholder="请选择指定角色"
          style="width: 140px"
          readonly
          class="mgr10"
          @click="setRole(index, 'scope')"
        >
          <NSelect
            v-if="item.scope == '8'"
            v-model:value="item.scopeName"
            style="width: 140px"
            placeholder="请选择职位"
            :options="positionList"
            clearable
            filterable
            :filter="filterOption"
            class="mgr10"
            @update:value="handleRole"
          />
        </NInput>
        <NIcon
          :size="16"
          style="margin-left: 5px; cursor: pointer; color: #18a058"
          aria-hidden="true"
          @click="copySplicing(index)"
        >
          <NIcon aria-hidden="true"><AddOutline /></NIcon>
        </NIcon>
        <NIcon
          v-if="splicingSet.length > 1"
          :size="16"
          style="margin-left: 5px; cursor: pointer; color: #d03050"
          aria-hidden="true"
          @click="deleteSplicing(index)"
        >
          <NIcon aria-hidden="true"><RemoveOutline /></NIcon>
        </NIcon>
      </div>
    </div>
    <FlowModal ref="flowModalRef" @confirm="setFlowModal"></FlowModal>
    <SelectStep ref="stepModal" @confirm="setStepModal"></SelectStep>
    <UserSelector ref="userSelectorRef" :limit="1" @confirm="userSelectorFun" />
    <DepartmentSelector ref="deptSelectorRef" @confirm="setSelectDept" />
    <RoleSelector ref="roleSelectorRef" @confirm="selectRole"></RoleSelector>
  </div>
</template>

<style scoped lang="less">
.mgr10 {
  margin-right: 10px;
}
</style>
