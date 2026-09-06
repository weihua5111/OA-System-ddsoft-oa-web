<template>
  <div>
    <!-- 20260105-陈伟华-性能优化:添加虚拟滚动容器 -->
    <div style="max-height: 70vh; overflow-y: auto;">
      <div v-for="(item, index) in splicingSet" :key="index" style="margin-top: 10px">
        当：
        <n-select
          placeholder="选择步骤"
          style="width: 140px"
          v-model:value="item.stepId"
          :options="stepList"
          @update:value="changeStep(item.stepId, index)"
          clearable
          filterable
          :filter="filterOption"
          :dropdown-style="{ minWidth: '180px', overflow: 'auto' }"
          class="mgr10"
        />
      <n-select
        placeholder="请选择表单"
        style="width: 140px"
        v-model:value="item.formId"
        :options="item.formList"
        clearable
        filterable
        :filter="filterOption"
        :dropdown-style="{ minWidth: '180px', overflow: 'auto' }"
        class="mgr10"
      />
      <n-select
        placeholder="请选择字段"
        style="width: 140px"
        v-model:value="item.formFieldId"
        :options="item.formFieldList"
        clearable
        filterable
        :filter="filterOption"
        :dropdown-style="{ minWidth: '180px', overflow: 'auto' }"
        class="mgr10"
      />
      <n-select
        placeholder="选择运算符"
        style="width: 100px"
        v-model:value="item.operator"
        :options="operators"
        clearable
        filterable
        :filter="filterOption"
        class="mgr10"
      />
      <n-select placeholder="请选择" style="width: 140px" v-model:value="item.type" clearable class="mgr10" :options="typeOptions" />
      <n-input placeholder="请选择业务" @click="changeFlowModel(index)" v-model:value="item.processName" style="width: 200px" class="mgr10" readonly />
      <n-select
        placeholder="选择步骤"
        style="width: 140px"
        v-model:value="item.stepIdOne"
        :options="item.stepOneList"
        @update:value="(value) => processStepChange(value, index)"
        clearable
        filterable
        :filter="filterOption"
        class="mgr10"
        :dropdown-style="{ minWidth: '180px', overflow: 'auto' }"
      />
      <n-select
        placeholder="请选择表单"
        style="width: 140px"
        v-model:value="item.formIdOne"
        @update:value="(value) => processFormChange(value, index)"
        clearable
        filterable
        :filter="filterOption"
        class="mgr10"
        :dropdown-style="{ minWidth: '180px', overflow: 'auto' }"
        :options="item.formOneList"
      />

      <n-select
        placeholder="请选择字段"
        style="width: 140px"
        v-model:value="item.formFieldIdOne"
        clearable
        filterable
        @update:value="(value) => processFormFieldChange(value, index)"
        :filter="filterOption"
        class="mgr10"
        :dropdown-style="{ minWidth: '180px', overflow: 'auto' }"
        :options="item.formFieldOneList"
      />
      为：
      <n-select placeholder="请选择" style="width: 140px" v-model:value="item.valType" clearable class="mgr10" :options="valTypeOptions" />
      时：
      <span @click="changeStepModal(item.stepOneList, item.stepSet, index)" class="mgr10" style="cursor: pointer; color: #18a058;" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">设置列表</span>
      <n-input placeholder="输入自定义表格名（默认业务名）" v-model:value="item.tableName" style="width: 220px" class="mgr10"></n-input>
      <!-- 20260105-陈伟华-启用拼接方向选择器,支持双向拼接功能 -->
      <n-select placeholder="请选择拼接方向" style="width: 140px" v-model:value="item.direction"  class="mgr10" :options="directionOptions" />
      生效对象：
      <n-select
        placeholder="生效对象"
        style="width: 140px"
        v-model:value="item.effective"
        clearable
        class="mgr10"
        @update:value="(value) => handleObj(value, index)"
        :options="objectList"
      />
      <n-input
        v-if="item.effective == 2"
        placeholder="请选择指定人"
        @click="setUser(index, 'effective')"
        v-model:value="item.dataName"
        style="width: 140px"
        readonly
        class="mgr10"
      />
      <n-input
        v-if="item.effective == 3"
        placeholder="请选择指定部门"
        @click="setDept(index, 'effective')"
        v-model:value="item.dataName"
        style="width: 140px"
        readonly
        class="mgr10"
      >
      </n-input>
      <n-input
        v-if="item.effective == 4"
        placeholder="请选择指定角色"
        @click="setRole(index, 'effective')"
        v-model:value="item.dataName"
        style="width: 140px"
        readonly
        class="mgr10"
      >
      </n-input>
      <n-select
        style="width: 140px"
        placeholder="请选择职位"
        v-if="item.effective == '5'"
        :options="positionList"
        clearable
        filterable
        :filter="filterOption"
        v-model:value="item.dataName"
        @update:value="handleRole"
        class="mgr10"
      />

      时间范围：近
      <n-input-number
        :min="1"
        placeholder="为空是全部"
        v-model:value="item.timeRange"
        style="width: 100px; margin-left: 10px; margin-top: 10px"
        class="mgr10"
      ></n-input-number>
      天 数据范围：
      <n-select placeholder="请选择数据范围" style="width: 140px" v-model:value="item.scope" clearable class="mgr10"   @update:value="(value) => handleScope(value, index)" :options="dataScopeList" />
      <n-input
        v-if="item.scope == 5"
        placeholder="请选择指定用户"
        @click="setUser(index, 'scope')"
        v-model:value="item.scopeName"
        style="width: 140px"
        readonly
        class="mgr10"
      />
      <n-input
        v-if="item.scope == 6"
        placeholder="请选择指定部门"
        @click="setDept(index, 'scope')"
        v-model:value="item.scopeName"
        style="width: 140px"
        readonly
        class="mgr10"
      >
      </n-input>
      <n-input
        v-if="item.scope == 7"
        placeholder="请选择指定角色"
        @click="setRole(index, 'scope')"
        v-model:value="item.scopeName"
        style="width: 140px"
        readonly
        class="mgr10"
      >
            <n-select
        style="width: 140px"
        placeholder="请选择职位"
        v-if="item.scope == '8'"
        :options="positionList"
        clearable
        filterable
        :filter="filterOption"
        v-model:value="item.scopeName"
        @update:value="handleRole"
        class="mgr10"
      />
      </n-input>
      <n-icon :size="16" style="margin-left: 5px; cursor: pointer; color: #18a058;" @click="copySplicing(index)" aria-hidden="true">
        <NIcon aria-hidden="true"><AddOutline /></NIcon>
      </n-icon>
      <n-icon
        :size="16"
        style="margin-left: 5px; cursor: pointer; color: #d03050;"
        v-if="splicingSet.length > 1" aria-hidden="true"
        @click="deleteSplicing(index)"
      >
        <NIcon aria-hidden="true"><RemoveOutline /></NIcon>
      </n-icon>
    </div>
    </div>
    <FlowModal ref="flowModalRef" @confirm="setFlowModal"></FlowModal>
    <SelectStep @confirm="setStepModal" ref="stepModal"></SelectStep>
    <UserSelector ref="userSelectorRef" :limit="1" @confirm="userSelectorFun" />
    <DepartmentSelector ref="deptSelectorRef" @confirm="setSelectDept" />
    <RoleSelector ref="roleSelectorRef" @confirm="selectRole"></RoleSelector>
  </div>
</template>
<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { operators } from '../../definitionConfig/common/dict.js';
import FlowModal from '../../definitionConfig/components/flowModal.vue';
import { getModelStepsTo } from '@/api-legacy/flow';
import { getFormFields, getFormTypeList } from '@/service/api/formDesign/formDesign';
import selectStep from '../../definitionConfig/operationConfig/selectStep.vue';
import RoleSelector from '../roleSelector.vue';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import DepartmentSelector from '@/views/design/components/DepartmentSelector/index.vue';
import { NButton, NInput, NSelect, NIcon, NInputNumber, NSpace, useMessage } from 'naive-ui';

import {
  AddOutline,
  RemoveOutline
} from '@vicons/ionicons5';;;

defineOptions({
  name: 'Splicing',
});

const props = defineProps<{
  stepList: Array<any>;
  allFlowNodeData: Record<string, any>;
  splicingSet: Array<any>;
}>();

const operatorsRef = ref(operators);
const selectIndex = ref(0);
const objectList = ref([
  { value: '1', label: '全部' },
  { value: '2', label: '指定人员' },
  { value: '3', label: '指定部门' },
  { value: '4', label: '指定角色' },
  { value: '5', label: '指定职位' },
]);
const dataScopeList = ref([
  { value: '1', label: '当前用户' },
  { value: '2', label: '当前用户部门' },
  { value: '3', label: '当前用户公司' },
  { value: '4', label: '当前用户下属' },
  { value: '5', label: '指定用户' },
  { value: '6', label: '指定部门' },
  { value: '7', label: '指定角色' },
  { value: '8', label: '指定职位' },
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
  { value: '4', label: '选择会议' },
];

const valTypeOptions = [
  { value: '1', label: '真' },
  { value: '2', label: '假' },
];

const directionOptions = [
  { value: '1', label: '正向' },
  { value: '2', label: '反向' },
];

onMounted(() => {
  getPositionList();
});

const filterOption = (pattern: string, option: any) => {
  return option.label?.toLowerCase().includes(pattern.toLowerCase()) ?? false;
};

const changeStep = (stepId: any, index: number) => {
  console.log(stepId, 'stepId', index);
  let flowNodeData = props.allFlowNodeData[stepId];
  console.log(flowNodeData, 'flowNodeData');
  if (flowNodeData == undefined) {
    return;
  }
  let formArr = flowNodeData['form']['formList'];
  if (formArr != undefined && formArr != null) {
    let formList = new Array();
    let formFieldList = new Array();
    for (let i in formArr) {
      if (formArr[i].defaultForm) {
        let key = formArr[i].formId + '.' + formArr[i].formVersion;
        props.splicingSet[index].formId = key;
        let fields = formArr[i].fields;
        if (fields.length > 0) {
          for (let j in fields) {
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

        formList.push({ label: formArr[i].formName, key: key });
      }
    }
    props.splicingSet[index].formList = formList;
  }
};

const copySplicing = () => {
  var obj = {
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
        formFieldList: [],
      },
    ],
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
    let flowData = value[0];
    console.log(flowData, '============');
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
    let stepSet: Record<string, any> = {};

    for (let item of data.stepSets) {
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
  let step = props.splicingSet[index].stepSet[value];
  console.log(step, 'step');
  if (step && step.stepSet) {
    let formArr = JSON.parse(step.stepSet).form.formList;
    console.log(formArr, 'formArr');
    if (formArr != undefined && formArr != null) {
      let formList = new Array();
      let formFieldList = new Array();
      for (let i in formArr) {
        if (formArr[i].defaultForm) {
          let key = formArr[i].formId + '.' + formArr[i].formVersion;
          if (i == 0) {
            props.splicingSet[index].formIdOne = key;
            let fields = formArr[i].fields;
            if (fields.length > 0) {
              for (let j in fields) {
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
          formList.push({ label: formArr[i].formName, key: key });
        }
      }
      props.splicingSet[index].formOneList = formList;
    }
  }
};

const getProcessFormFieldList = async (formId: string, index: number) => {
  if (formId) {
    var arr = formId.split('.');
    var param = {
      formId: arr[0],
      version: arr[1],
    };
    const { data } = await getFormFields(param);
    if (data.length > 0) {
      for (var i in data) {
        data[i].key = data[i].fieldId;
        data[i].label = data[i].fieldName;
      }
      props.splicingSet[index].formFieldOneList = data;
      if (props.splicingSet[index].formFieldIdOne) {
        setProcessFormField(props.splicingSet[index].formFieldIdOne, index);
      } else {
        setProcessFormField(data[0].formFieldIdOne, index);
      }
    } else {
      setProcessFormField('', index);
      props.splicingSet[index].formFieldOneList = [];
    }
  }
};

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
        let data = res.data;
        for (let i in data) {
          let obj = { key: data[i].value, label: data[i].name, name: data[i].name };
          positionList.value.push(obj);
        }
      }
    });
  }
};

const setUser = (index: number, type: string) => {
  selectIndex.value = index;
  selectType.value = type;
  const currentData = selectType.value == 'effective'
    ? props.splicingSet[index]
    : props.splicingSet[index];
  const selectedUsers = currentData.dataId ? [{ id: currentData.dataId, name: currentData.dataName }] : [];
  userSelectorRef.value?.show(selectedUsers);
};

const userSelectorFun = (data: any[]) => {
  console.log(data);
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
  console.log(data);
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
  console.log(e);
};
</script>
<style scoped lang="less">
.mgr10 {
  margin-right: 10px;
}
</style>
