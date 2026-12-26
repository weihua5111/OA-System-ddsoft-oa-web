<script setup lang="ts">
import { computed, h, onMounted, reactive, ref, watch } from 'vue';
import {
  NCard,
  NCheckbox,
  NColorPicker,
  NForm,
  NFormItemGi,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputNumber,
  NSelect,
  NSwitch,
  NText,
  useMessage
} from 'naive-ui';
import { AddOutline, RemoveOutline } from '@vicons/ionicons5';
// 旧路径组件在当前仓库已迁移至 definitionConfig/components（与 legacyConfig/dataOperation 保持一致）
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import DepartmentSelector from '@/views/design/components/DepartmentSelector/index.vue';
import DatabaseConnectionConfig from '../../definitionConfig/components/DatabaseConnectionConfig.vue';
import UploadControl from '../../definitionConfig/components/UploadControl.vue';
import AuthoritySet from '../../definitionConfig/components/AuthoritySet.vue';
import lightUp from '../../definitionConfig/operationConfig/lightUp.vue';
import RoleSelector from '../roleSelector.vue';

const props = defineProps<{
  stepList?: any[];
  allFlowNodeData?: Record<string, any>;
  flowkbSet?: Record<string, any>;
}>();

const message = useMessage();

defineOptions({
  name: 'Kanban'
});

const stepList = ref<any[]>([]);
const allFlowNodeData = ref<Record<string, any>>({});
const flowkbSet = ref<Record<string, any>>({});

/** 统计卡片列表：flowkbSet 为动态对象，这里收窄为数组，保证模板 v-for 下标为 number */
const statisticsList = computed<any[]>(() => (flowkbSet.value.statistics ?? []) as any[]);

watch(
  () => props.flowkbSet,
  val => {
    if (val) {
      tabFlag.value = val.tabStep.tabFlag;
      stepFlag.value = val.tabStep.stepFlag;
      showTabFlag.value = val.tabStep.showTabFlag;
      listFlag.value = val.listStep.listFlag;
      statisticsFlag.value = val.statisticsFlag;
      tabStepIdList.value = val.tabStep.tabStepIdList;
      listStepIdList.value = val.listStep.listStepIdList;
      option.value = val.option;
    }
  },
  { immediate: true, deep: true }
);

watch(
  () => props.stepList,
  val => {
    if (val) {
      stepList.value = val;
    }
  },
  { immediate: true, deep: true }
);

watch(
  () => props.allFlowNodeData,
  val => {
    if (val) {
      allFlowNodeData.value = val;
    }
  },
  { immediate: true, deep: true }
);

const formItemLayout = reactive({
  labelCol: { span: 1 },
  wrapperCol: { span: 23 }
});

const tabFlag = ref(false);
const stepFlag = ref(false);
const showTabFlag = ref(false);
const tabStepIdList = ref<any[]>([]);
const tabStepStyle = ref('1');
const listFlag = ref(false);
const listStepIdList = ref<any[]>([]);
const listStepStyle = ref('1');
const badgeStyle = ref('1');
const listPosition = ref('top');
const statisticsFlag = ref(false);
const authorityShowFlag = ref(false);
const showVisible = ref(false);
const option = ref(true);
const lightUpList = ref<any[]>([]);
const formData = ref<Record<string, any>>({});
const selectIndex = ref(0);
const userLimitNum = ref(0);
const deptLimitNum = ref(0);
const stepKbList = ref<any[]>([]);
const listKbList = ref<any[]>([]);

const stepStyleList = ref([
  { id: '1', label: '默认步骤条' },
  { id: '2', label: '迷你步骤条' }
]);

const listStyleList = ref([
  { id: '1', label: '默认步骤条' },
  { id: '2', label: '卡片步骤条' }
]);

const badgeList = ref([
  { id: '1', label: '默认' },
  { id: '2', label: '圆形' }
]);

const positionOptions = ref([
  { label: '上', value: 'top' },
  { label: '左', value: 'left' }
]);

const dataSourceOptions = ref([
  { label: '表单字段', value: 'form' },
  { label: 'sql值', value: 'sql' },
  { label: '接口值', value: 'Interface' },
  { label: '固定值', value: 'fixed' }
]);

const cycleList = ref([
  { key: 'all', label: '全部' },
  { key: 'year', label: '本年' },
  { key: 'season', label: '本季' },
  { key: 'month', label: '本月' },
  { key: 'week', label: '本周' },
  { key: 'twoYear', label: '近2年' },
  { key: 'threeYear', label: '近3年' },
  { key: 'fourYear', label: '近4年' },
  { key: 'fiveYear', label: '近5年' }
]);

const rangeList = ref([
  { key: 'all', label: '全部' },
  { key: 'user', label: '本人' },
  { key: 'dept', label: '本部门' },
  { key: 'company', label: '本公司' },
  { key: 'appointUser', label: '指定人' },
  { key: 'appointDept', label: '指定部门' },
  { key: 'appointRole', label: '指定角色' }
]);

const statisticsTypeList = ref([
  { key: 'Sum', label: '求和' },
  { key: 'maximum', label: '最大' },
  { key: 'minimum', label: '最小' },
  { key: 'average', label: '平均' },
  { key: 'newest', label: '最新' }
]);

const subsectionList = ref([
  { key: 'left', label: '左边' },
  { key: 'center', label: '中间' },
  { key: 'right', label: '右边' }
]);

const predefineColorsclone = ref([
  '#ff4500',
  '#ff8c00',
  '#ffd700',
  '#90ee90',
  '#1e90ff',
  '#c71585',
  'rgba(255,69,0,0.68)',
  'rgb(255,120,0)',
  '#e5c100',
  'rgba(120,180,100,0.5)',
  '#008b8b',
  'rgba(80,130,220,0.73)',
  '#c7158577'
]);

const sheetIdx = ref(0);
const styleList = ref([
  { key: '1', label: '样式1' },
  { key: '2', label: '样式2' }
]);

const combinationList = ref([
  { key: '1', label: '1' },
  { key: '2', label: '2' },
  { key: '3', label: '3' },
  { key: '4', label: '4' },
  { key: '5', label: '5' },
  { key: '6', label: '6' },
  { key: '7', label: '7' }
]);

const chartList = ref([
  { key: '1', label: '横向进度' },
  { key: 'radar', label: '雷达' },
  { key: 'line', label: '折线图' },
  { key: 'pie', label: '饼图' },
  { key: 'category', label: '基础柱状图' },
  { key: '9', label: '堆叠柱状图' },
  { key: '10', label: '动态数据' },
  { key: '11', label: '折柱混合' },
  { key: 'pieHuan', label: '圆角环形图' },
  { key: 'gauge', label: '仪表盘' }
]);

const trendList = ref([
  { key: '1', label: '同比' },
  { key: '2', label: '环比' },
  { key: '3', label: '变化趋势' }
]);

const inputRef = ref<any>(null);
const AuthoritySetRef = ref<any>(null);
const lightUpRef = ref<any>(null);
const userSelectorModelRef = ref<any>(null);
const deptSelectorRef = ref<any>(null);
const roleSelectorRef = ref<any>(null);

onMounted(() => {
  if (props.flowkbSet) {
    tabFlag.value = props.flowkbSet.tabStep.tabFlag;
    stepFlag.value = props.flowkbSet.tabStep.stepFlag;
    showTabFlag.value = props.flowkbSet.tabStep.showTabFlag;
    listFlag.value = props.flowkbSet.listStep.listFlag;
    tabStepStyle.value = props.flowkbSet.tabStep.tabStepStyle;
    listStepStyle.value = props.flowkbSet.listStep.listStepStyle;
    badgeStyle.value = props.flowkbSet.listStep.badgeStyle;
    listPosition.value = props.flowkbSet.listStep.listPosition;
    statisticsFlag.value = props.flowkbSet.statisticsFlag;
    tabStepIdList.value = props.flowkbSet.tabStep.tabStepIdList;
    listStepIdList.value = props.flowkbSet.listStep.listStepIdList;
    option.value = props.flowkbSet.option;
  }

  if (props.stepList) {
    stepKbList.value = JSON.parse(JSON.stringify(props.stepList));
    stepKbList.value.unshift({ key: 'null', label: '全部', sort: 1 });
    stepKbList.value.push({ key: 'finish', label: '已完成' });
    listKbList.value = JSON.parse(JSON.stringify(props.stepList));
    listKbList.value.unshift({ key: 'null', label: '全部', sort: 1 });
    listKbList.value.push({ key: 'finish', label: '已完成' });
  }

  init();
});

function init() {
  if (tabStepIdList.value.length <= 0) {
    tabStepIdList.value.push({ editable: false, key: 'null', label: '全部', value: true, sort: 1 });
  }

  if (listStepIdList.value.length <= 0) {
    listStepIdList.value.push({ editable: false, key: 'null', label: '全部', value: true, sort: 1 });
  }
  for (var i in stepKbList.value) {
    stepKbList.value[i].value = false;
    for (var j in tabStepIdList.value) {
      if (stepKbList.value[i].key == tabStepIdList.value[j].key) {
        stepKbList.value[i] = tabStepIdList.value[j];
        stepKbList.value[i].sort = Number(i) + 2;
      }
    }
  }
  for (var i in listKbList.value) {
    listKbList.value[i].value = false;
    for (var j in listStepIdList.value) {
      if (listKbList.value[i].key == listStepIdList.value[j].key) {
        listKbList.value[i] = listStepIdList.value[j];
        listKbList.value[i].sort = Number(i) + 2;
      }
    }
  }
}

function showConfigModal(idx: number) {
  sheetIdx.value = idx;
  flowkbSet.value.statistics[idx].showConnectConfigModal = true;
}

function confirm(data: any) {
  flowkbSet.value.statistics[sheetIdx.value].databaseConnectionConfig = data;
}

function submit() {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
}

function changeStyle() {
  flowkbSet.value.tabStep.tabStepStyle = tabStepStyle.value;
  flowkbSet.value.listStep.listStepStyle = listStepStyle.value;
  flowkbSet.value.listStep.badgeStyle = badgeStyle.value;
  flowkbSet.value.listStep.listPosition = listPosition.value;
}

function switchOnChange() {
  flowkbSet.value.option = option.value;
}

function filterOption(input: string, option: any) {
  return (option.label as string).toLowerCase().includes(input.toLowerCase());
}

function copyKanban(_index?: number) {
  const obj = {
    dataSource: 'form',
    stepId: undefined,
    formId: undefined,
    formFieldId: undefined,
    formList: [],
    formFieldList: [],
    range: undefined,
    statisticsType: undefined,
    cycle: undefined,
    showConnectConfigModal: false,
    databaseConnectionConfig: {},
    sql: '',
    Interface: '',
    fixed: '',
    company: '',
    companySize: '',
    companyColor: '',
    name: '',
    nameSize: '',
    cardHeight: '',
    nameColor: '',
    backgroundfileList: [],
    backgroundImg: '',
    backgroundColor: '',
    backgroundWidth: '',
    subsection: undefined,
    iconList: [],
    icon: '',
    iconHeight: '',
    iconWidth: '',
    style: '1',
    combination: undefined,
    chart: undefined,
    chartColor: '',
    trend: undefined,
    tips: '',
    userList: [],
    deptList: [],
    roleList: [],
    lightUpOpen: false,
    lightUpList: [
      {
        compareType: undefined,
        dataSource: 'form',
        stepId: undefined,
        formId: undefined,
        formFieldId: undefined,
        statisticsType: undefined,
        stepList: [],
        stepSet: {},
        formList: [],
        fieldList: [],
        showConnectConfigModal: false,
        databaseConnectionConfig: {},
        sql: '',
        Interface: '',
        fixed: '',
        color: '',
        stepListTwo: [],
        stepSetTwo: {},
        formListTwo: [],
        fieldListTwo: [],
        showConnectConfigModalTwo: false,
        databaseConnectionConfigTwo: {},
        sqlTwo: '',
        InterfaceTwo: '',
        fixedTwo: ''
      }
    ]
  };
  flowkbSet.value.statistics.push(JSON.parse(JSON.stringify(obj)));
}

function deleteKanban(idx: number) {
  flowkbSet.value.statistics.splice(idx, 1);
}

function isEnable(type: string) {
  if (type == 'tab') {
    tabFlag.value = !tabFlag.value;
    flowkbSet.value.tabStep.tabFlag = tabFlag.value;
  } else if (type == 'list') {
    listFlag.value = !listFlag.value;
    flowkbSet.value.listStep.listFlag = listFlag.value;
  } else if (type == 'step') {
    stepFlag.value = !stepFlag.value;
    flowkbSet.value.tabStep.stepFlag = stepFlag.value;
  } else if (type == 'showTabFlag') {
    showTabFlag.value = !showTabFlag.value;
    flowkbSet.value.tabStep.showTabFlag = showTabFlag.value;
  } else {
    statisticsFlag.value = !statisticsFlag.value;
    flowkbSet.value.statisticsFlag = statisticsFlag.value;
  }
}

function handleChangeStep(type: string, value: any) {
  if (type == 'tab') {
    flowkbSet.value.tabStep.tabStepIdList = tabStepIdList.value;
  } else if (type == 'list') {
    flowkbSet.value.listStep.listStepIdList = listStepIdList.value;
  }
}

function changeData() {
  // Vue 3 响应式自动更新
}

function changeForm() {
  // Vue 3 响应式自动更新
}

function changeCycle() {
  // Vue 3 响应式自动更新
}

function changeUserStep(stepId: string, index: number) {
  flowkbSet.value.statistics[index].formId = '';

  const flowNodeData = allFlowNodeData.value[stepId];
  if (flowNodeData == undefined) {
    return;
  }
  const formArr = flowNodeData.form.formList;
  if (formArr != undefined && formArr != null) {
    const formList: any[] = [];
    const formFieldList: any[] = [];
    for (const i in formArr) {
      if (formArr[i].defaultForm) {
        const key = `${formArr[i].formId}.${formArr[i].formVersion}`;
        if (Number(i) === 0) {
          flowkbSet.value.statistics[index].formId = key;

          const fields = formArr[i].fields;
          for (const j in fields) {
            formFieldList.push({ label: fields[j].fieldName, key: fields[j].fieldId });
          }

          const formFieldId = flowkbSet.value.statistics[index].formFieldId;

          if (formFieldId == '') {
            flowkbSet.value.statistics[index].formFieldId = fields[0].fieldId;
          }
          flowkbSet.value.statistics[index].formFieldList = formFieldList;
        }
        formList.push({ label: formArr[i].formName, key });
      }
    }
    flowkbSet.value.statistics[index].formList = formList;
  }
}

function handleChange(listObj: any, key: string) {
  function fun(fileList: any[]) {
    listObj[key] = updateImg(fileList);
  }
  return fun;
}

function updateImg(fileList: any[], imgText?: string) {
  const arr: string[] = [];
  fileList.forEach(function (file: any, index: number) {
    const url = file.url || file.response.data.url;
    arr.push(url);
  });
  return arr.join(',');
}

function showPermissions(item: any, index: number) {
  formData.value = item;
  selectIndex.value = index;
  authorityShowFlag.value = true;
}

function close(data: any) {
  const userList = data[0];
  const deptList = data[1];
  const roleList = data[2];
  flowkbSet.value.statistics[selectIndex.value].userList = userList;
  flowkbSet.value.statistics[selectIndex.value].deptList = deptList;
  flowkbSet.value.statistics[selectIndex.value].roleList = roleList;
  authorityShowFlag.value = false;
}

function showLightUp(item: any, index: number) {
  lightUpList.value = item.lightUpList;
  selectIndex.value = index;
  showVisible.value = true;
}

function closeLight(data: any) {
  flowkbSet.value.statistics[selectIndex.value].lightUpList = data;
  showVisible.value = false;
}

function setLightUp(index: number) {
  flowkbSet.value.statistics[index].lightUpOpen = !flowkbSet.value.statistics[index].lightUpOpen;
}

function setAssignUser(index: number) {
  selectIndex.value = index;
  userLimitNum.value = 0;
  const currentData = flowkbSet.value.statistics[index];
  const selectedUsers = currentData.assignUserList?.length
    ? currentData.assignUserList.map((u: any) => ({ id: u.id, name: u.name }))
    : [];
  userSelectorModelRef.value?.show(selectedUsers);
}

function setAssignDept(index: number) {
  selectIndex.value = index;
  deptLimitNum.value = 0;
  const currentData = flowkbSet.value.statistics[index];
  const selectedDept = currentData.assignDeptList?.length
    ? currentData.assignDeptList.map((d: any) => ({ key: d.key || d.id, title: d.title || d.name }))
    : [];
  deptSelectorRef.value?.show(selectedDept);
}

function setAssignRole(index: number) {
  selectIndex.value = index;
  roleSelectorRef.value?.showSelect();
}

function userSelectorFun(data: any) {
  const userArr: any[] = [];
  let userName = '';

  for (const i in data) {
    if (userName.length > 0) {
      userName += '、';
    }
    userName += data[i].name;
    userArr.push({
      id: data[i].id,
      name: data[i].name,
      loginame: data[i].loginame,
      photo: data[i].photo
    });
  }
  flowkbSet.value.statistics[selectIndex.value].assignUserName = userName;
  flowkbSet.value.statistics[selectIndex.value].assignUserList = userArr;
}

function setSelectDept(data: any) {
  let titles = '';
  for (const i in data) {
    if (titles.length > 0) {
      titles += '、';
    }
    titles += data[i].title;
  }
  flowkbSet.value.statistics[selectIndex.value].assignDeptName = titles;
  flowkbSet.value.statistics[selectIndex.value].assignDeptList = data;
}

function selectRole(data: any) {
  const title: string[] = [];
  data.forEach((item: any) => {
    title.push(item.roleName);
  });
  flowkbSet.value.statistics[selectIndex.value].assignRoleName = title.join(',');
  flowkbSet.value.statistics[selectIndex.value].assignRoleList = data;
}

function changeCombination(e: any) {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
}

function setFunConfig(index: number, type: string) {
  if (type == 'tab') {
    stepKbList.value[index].value = !stepKbList.value[index].value;
    var obj = JSON.parse(JSON.stringify(stepKbList.value[index]));
  } else if (type == 'list') {
    listKbList.value[index].value = !listKbList.value[index].value;
    var obj = JSON.parse(JSON.stringify(listKbList.value[index]));
  }
  updateStepFunConfig(obj, type);
}

function updateStepFunConfig(obj: any, type: string) {
  let funArr: any[] = [];
  if (type == 'tab') {
    funArr = tabStepIdList.value;
  } else if (type == 'list') {
    funArr = listStepIdList.value;
  }

  for (const i in funArr) {
    const children = funArr[i];
    if (children.key == obj.key) {
      funArr.splice(Number(i), 1);
    }
  }
  if (obj.value) {
    funArr.push(obj);
  }
  funArr.sort(function (a: any, b: any) {
    return a.sort - b.sort;
  });
}

function editButton(index: number, type: string) {
  if (type == 'tab') {
    for (const i in stepKbList.value) {
      if (!stepKbList.value[i].label) {
        stepKbList.value[index].editable = true;
      }
      stepKbList.value[i].editable = false;
    }
    stepKbList.value[index].editable = true;
    setTimeout(() => {
      inputRef.value?.[0]?.focus();
    }, 500);
  } else {
    for (const j in listKbList.value) {
      if (!listKbList.value[j].label) {
        listKbList.value[index].editable = true;
      }
      listKbList.value[j].editable = false;
    }
    listKbList.value[index].editable = true;
    setTimeout(() => {
      inputRef.value?.[0]?.focus();
    }, 500);
  }
}

function handleEdit(value: string, index: number, type: string) {
  if (type == 'tab') {
    stepKbList.value[index].label = value;
  } else {
    listKbList.value[index].label = value;
  }
}

function hideEdittable(index: number, label: string, type: string) {
  if (!label) {
    return message.error('内容不能为空');
  }
  if (type == 'tab') {
    stepKbList.value[index].label = label;
    for (var i in stepKbList.value) {
      stepKbList.value[i].editable = false;
    }
    var obj = JSON.parse(JSON.stringify(stepKbList.value[index]));
  } else {
    listKbList.value[index].label = label;
    for (var i in listKbList.value) {
      listKbList.value[i].editable = false;
    }
    var obj = JSON.parse(JSON.stringify(listKbList.value[index]));
  }
  updateStepFunConfig(obj, type);
}
</script>

<template>
  <NCard :bordered="false" :body-style="{ padding: 0 }">
    <NForm style="margin-top: 15px" v-bind="formItemLayout">
      <!-- <n-form-item-gi label=""> -->
      <span>查询条件：</span>
      <NSwitch
        v-model:value="option"
        checked-children="全部"
        unchecked-children="最新"
        @update:value="switchOnChange"
      />
      <!-- </n-form-item-gi> -->
      <NFormItemGi label="tab步骤条">
        <NCheckbox :checked="tabFlag" style="margin-right: 10px" @update:checked="isEnable('tab')">是否启用</NCheckbox>

        <div v-for="(item, index) in stepKbList" :key="index" style="display: inline-block">
          <NCheckbox
            :checked="item.value"
            :class="0 == index ? null : 'funConfigItem'"
            :disabled="index == 0"
            @update:checked="setFunConfig(index, 'tab')"
          ></NCheckbox>
          <template v-if="!item.editable && item.label">
            <span
              :key="index"
              role="button"
              tabindex="0"
              @click="editButton(index, 'tab')"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              {{ item.label }}
            </span>
          </template>
          <NInput
            v-else
            ref="inputRef"
            :value="item.label"
            style="width: 80px; margin-left: 8px"
            @change="(e: any) => handleEdit(e.target.value, index, 'tab')"
            @keyup.enter="hideEdittable(index, item.label, 'tab')"
            @blur="hideEdittable(index, item.label, 'tab')"
          />
        </div>
        <NSelect
          v-model:value="tabStepStyle"
          clearable
          style="margin-left: 10px; width: 200px"
          placeholder="请选择样式"
          :options="stepStyleList"
          @update:value="changeStyle"
        />
        <NCheckbox :checked="stepFlag" style="margin: 0 10px" @update:checked="isEnable('step')">
          是否启用自定义列
        </NCheckbox>
        <NCheckbox :checked="showTabFlag" style="margin: 0 10px" @update:checked="isEnable('showTabFlag')">
          不显示原tab
        </NCheckbox>
      </NFormItemGi>
      <NFormItemGi label="列表步骤条">
        <NCheckbox :checked="listFlag" style="margin-right: 10px" @update:checked="isEnable('list')">
          是否启用
        </NCheckbox>
        <div v-for="(item, idx) in listKbList" :key="idx" style="display: inline-block">
          <NCheckbox
            :checked="item.value"
            :class="0 == idx ? null : 'funConfigItem'"
            :disabled="idx == 0"
            @update:checked="setFunConfig(idx, 'list')"
          ></NCheckbox>
          <template v-if="!item.editable && item.label">
            <span
              :key="idx"
              role="button"
              tabindex="0"
              @click="editButton(idx, 'list')"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              {{ item.label }}
            </span>
          </template>
          <NInput
            v-else
            ref="inputRef"
            :key="idx"
            :value="item.label"
            style="width: 80px; margin-left: 8px"
            @change="(e: any) => handleEdit(e.target.value, idx, 'list')"
            @keyup.enter="hideEdittable(idx, item.label, 'list')"
            @blur="hideEdittable(idx, item.label, 'list')"
          />
        </div>
        <NSelect
          v-model:value="listStepStyle"
          clearable
          style="width: 200px; margin-left: 10px"
          class="mgr10"
          placeholder="请选择样式"
          :options="listStyleList"
          @update:value="changeStyle"
        />
        <NSelect
          v-model:value="badgeStyle"
          clearable
          style="width: 200px"
          placeholder="请选择角标样式"
          class="mgr10"
          :options="badgeList"
          @update:value="changeStyle"
        />
        <NSelect
          v-model:value="listPosition"
          style="width: 200px"
          placeholder="显示位置"
          :options="positionOptions"
          @update:value="changeStyle"
        />
      </NFormItemGi>
      <NFormItemGi label="统计字段">
        <div style="position: absolute">
          <NCheckbox :checked="statisticsFlag" style="margin-right: 10px" @update:checked="isEnable('statistics')">
            是否启用
          </NCheckbox>
        </div>
        <template v-for="(item, index) in statisticsList" :key="index">
          <div class="stsatis">
            <NSelect
              v-model:value="item.dataSource"
              clearable
              style="width: 200px"
              placeholder="请选择数据来源"
              class="mgr10"
              :options="dataSourceOptions"
              @update:value="changeData"
            />
            <template v-if="item.dataSource == 'form'">
              <NSelect
                v-model:value="item.stepId"
                placeholder="选择业务步骤"
                style="width: 200px"
                :options="stepList"
                clearable
                filterable
                :filter="filterOption"
                :style="{ minWidth: '180px', overflow: 'auto' }"
                class="mgr10"
                @update:value="(val: any) => changeUserStep(val, index)"
              />
              的
              <NSelect
                v-model:value="item.formId"
                placeholder="选择表单"
                style="width: 180px"
                :options="item.formList"
                clearable
                filterable
                :filter="filterOption"
                :style="{ minWidth: '180px', overflow: 'auto' }"
                class="mgr10"
                @update:value="changeForm"
              />
              的
              <NSelect
                v-model:value="item.formFieldId"
                placeholder="选择组件"
                style="width: 180px"
                :options="item.formFieldList"
                clearable
                filterable
                :filter="filterOption"
                :style="{ minWidth: '180px', overflow: 'auto' }"
                class="mgr10"
              />
              <NSelect
                v-model:value="item.cycle"
                placeholder="统计周期"
                style="width: 120px"
                :options="cycleList"
                clearable
                filterable
                :filter="filterOption"
                :style="{ minWidth: '120px', overflow: 'auto' }"
                class="mgr10"
                @update:value="changeCycle"
              />
              <NSelect
                v-model:value="item.range"
                placeholder="统计范围"
                style="width: 120px"
                :options="rangeList"
                clearable
                filterable
                :filter="filterOption"
                :style="{ minWidth: '120px', overflow: 'auto' }"
                class="mgr10"
                @update:value="changeCycle"
              />
              <NInput
                v-model:value="item.assignUserName"
                v-if="item.range == 'appointUser'"
                placeholder="请选择指定人"
                style="width: 300px; margin-left: 10px"
                readonly
                class="mgr10"
                @click="setAssignUser(index)"
              ></NInput>
              <NInput
                v-model:value="item.assignDeptName"
                placeholder="请选择指定部门"
                readonly
                style="width: 300px; margin-left: 10px"
                class="mgr10"
                v-if="item.range == 'appointDept'"
                @click="setAssignDept(index)"
              ></NInput>
              <NInput
                v-model:value="item.assignRoleName"
                v-if="item.range == 'appointRole'"
                placeholder="请选择指定角色"
                readonly
                style="width: 300px; margin-left: 10px"
                class="mgr10"
                @click="setAssignRole(index)"
              />
              <NSelect
                v-model:value="item.statisticsType"
                placeholder="统计类型"
                style="width: 120px"
                :options="statisticsTypeList"
                clearable
                filterable
                :filter="filterOption"
                :style="{ minWidth: '120px', overflow: 'auto' }"
                class="mgr10"
                @update:value="changeCycle"
              />
            </template>
            <template v-if="item.dataSource == 'sql'">
              <NText tag="a" style="color: #1890ff; cursor: pointer" @click="showConfigModal(index)">设置连接：</NText>
              <NInput
                v-model:value="item.databaseConnectionConfig.database"
                readonly
                placeholder="点击设置"
                style="width: 200px"
                class="mgr10"
                @click="showConfigModal(index)"
              />
              <NInput v-model:value="item.sql" placeholder="输入sql语句" style="width: 500px" class="mgr10" />
              <DatabaseConnectionConfig ref="connectConfig" :visible="item.showConnectConfigModal" @confirm="confirm" />
            </template>
            <template v-if="item.dataSource == 'Interface'">
              <NInput v-model:value="item.Interface" placeholder="输入接口" style="width: 500px" class="mgr10" />
            </template>
            <template v-if="item.dataSource == 'fixed'">
              <NInput v-model:value="item.fixed" placeholder="输入固定值" style="width: 500px" class="mgr10" />
            </template>
            <NInput v-model:value="item.company" placeholder="计量单位" style="width: 100px" class="mgr10" />
            <NInput v-model:value="item.companySize" placeholder="字号" style="width: 80px" class="mgr10" />
            <div class="picker mgr10">
              <NColorPicker
                v-model:value="item.companyColor"
                :show-alpha="true"
                :swatches="predefineColorsclone"
              ></NColorPicker>
            </div>
            <NInput v-model:value="item.name" placeholder="自定义名称" style="width: 120px" class="mgr10" />
            <NInput v-model:value="item.nameSize" placeholder="字号" style="width: 80px" class="mgr10" />
            <NInput v-model:value="item.cardHeight" placeholder="自定义最小高度" style="width: 120px" class="mgr10" />
            <div class="picker mgr10">
              <NColorPicker
                v-model:value="item.nameColor"
                :show-alpha="true"
                :swatches="predefineColorsclone"
              ></NColorPicker>
            </div>
            <div>
              <span style="padding-left: 10px">背景图：</span>
              <div class="uploadImg">
                <UploadControl
                  ref="UploadControl"
                  v-model="item.backgroundfileList"
                  style="position: relative; left: 4px; top: 20px"
                  :handle-change-done="handleChange(item, 'backgroundImg')"
                  :handle-change-removed="handleChange(item, 'backgroundImg')"
                  :limit="1"
                ></UploadControl>
              </div>

              <div class="btnblock">
                <span style="margin-left: 10px">背景颜色:</span>
                <div class="picker mgr10">
                  <NColorPicker
                    v-model:value="item.backgroundColor"
                    :show-alpha="true"
                    :swatches="predefineColorsclone"
                  ></NColorPicker>
                </div>
              </div>
              <NInputNumber
                v-model:value="item.backgroundWidth"
                placeholder="背景宽度"
                style="width: 100px"
                class="mgr10"
              />

              <NSelect
                v-model:value="item.subsection"
                placeholder="设置分段参数"
                style="width: 140px"
                :options="subsectionList"
                clearable
                filterable
                :filter="filterOption"
                :style="{ minWidth: '120px', overflow: 'auto' }"
                class="mgr10"
              />
              <span>上传图标：</span>
              <div class="uploadImg">
                <UploadControl
                  ref="UploadControl"
                  v-model="item.iconList"
                  style="position: relative; left: 4px; top: 20px"
                  :handle-change-done="handleChange(item, 'icon')"
                  :handle-change-removed="handleChange(item, 'icon')"
                  :limit="1"
                ></UploadControl>
              </div>
              <NInput
                v-model:value="item.iconHeight"
                placeholder="图标高度"
                style="width: 100px; margin-right: 10px; margin-left: 10px"
              />
              <NInput v-model:value="item.iconWidth" placeholder="图标宽度" style="width: 100px; margin-right: 10px" />
              <NSelect
                v-model:value="item.style"
                placeholder="设置样式"
                style="width: 120px"
                :options="styleList"
                clearable
                filterable
                :filter="filterOption"
                :style="{ minWidth: '120px', overflow: 'auto' }"
                class="mgr10"
              />
              <NSelect
                v-model:value="item.combination"
                placeholder="组合（默认不选）"
                style="width: 160px"
                :options="combinationList"
                clearable
                filterable
                :filter="filterOption"
                :style="{ minWidth: '120px', overflow: 'auto' }"
                class="mgr10"
                @update:value="changeCombination"
              />
              <NSelect
                v-model:value="item.chart"
                placeholder="配套图表"
                style="width: 160px"
                :options="chartList"
                clearable
                filterable
                :filter="filterOption"
                :style="{ minWidth: '160px', overflow: 'auto' }"
                class="mgr10"
              />
              <NSelect
                v-model:value="item.trend"
                placeholder="趋势情况"
                style="width: 120px"
                :options="trendList"
                clearable
                filterable
                :filter="filterOption"
                :style="{ minWidth: '120px', overflow: 'auto' }"
                class="mgr10"
              />
              <div class="btnblock">
                <span>报表颜色:</span>
                <div class="picker mgr10">
                  <NColorPicker
                    v-model:value="item.chartColor"
                    :show-alpha="true"
                    :swatches="predefineColorsclone"
                  ></NColorPicker>
                </div>
              </div>
              <NInput v-model:value="item.tips" placeholder="提示内容" style="width: 120px; margin-right: 10px" />
              <NCheckbox
                :checked="item.lightUpOpen"
                style="margin-right: 10px"
                @update:checked="setLightUp(index)"
              ></NCheckbox>
              <NText tag="a" style="color: #1890ff; cursor: pointer" @click="showLightUp(item, index)">
                亮灯预警设置
              </NText>

              <NText tag="a" style="color: #1890ff; cursor: pointer" @click="showPermissions(item, index)">
                权限设置
              </NText>
              <NIcon :component="AddOutline" style="margin-left: 5px" aria-hidden="true" @click="copyKanban(index)" />
              <NIcon
                v-if="flowkbSet.statistics.length > 1"
                :component="RemoveOutline"
                style="margin-left: 5px"
                :style="{ color: 'red' }"
                aria-hidden="true"
                @click="deleteKanban(index)"
              />
            </div>
          </div>
        </template>
      </NFormItemGi>
    </NForm>
    <AuthoritySet ref="AuthoritySet" v-model:visible="authorityShowFlag" :authority-obj="formData" @close="close" />
    <LightUp ref="lightUp" :show-visible="showVisible" :light-up-list="lightUpList" @close="closeLight" />
    <UserSelector ref="userSelectorModelRef" :limit="userLimitNum" @confirm="userSelectorFun" />
    <DepartmentSelector ref="deptSelectorRef" @confirm="setSelectDept" />
    <RoleSelector ref="roleSelectorRef" @confirm="selectRole"></RoleSelector>
  </NCard>
</template>

<style lang="less" scoped>
.n-form-item {
  height: auto;
}
.activeClass {
  margin-left: 26px;
  margin-top: 10px;
}
.btnblock {
  position: relative;
  display: inline-block;
  margin-right: 6px;
}
.picker {
  display: inline-block;
  position: relative;
  top: 10px;
}
.uploadImg {
  display: inline-block;
  position: relative;
  top: 12px;
  width: 110px;
}
.stsatis {
  position: relative;
  top: -15px;
  display: inline-block;
  padding: 20px;
  margin: 25px;
  margin-bottom: 0;
  border: 1px solid #ccc;
}
.funConfigItem {
  margin-left: 20px;
}
.mgr10 {
  margin-right: 10px;
}
</style>
