<script setup lang="ts">
import { ref, watch } from 'vue';
import { NIcon, useMessage } from 'naive-ui';
import { AddOutline, PlayCircleOutline, RemoveOutline } from '@vicons/ionicons5';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import { operators, stepAppendEvents } from '../../definitionConfig/common/dict.js';
import StartProcessSet from '../../definitionConfig/components/StartProcessSet.vue';

const props = defineProps<{
  stepList?: any[];
  allFlowNodeData?: Record<string, any>;
  modelid?: string;
  operationSet: {
    assignButton: any[];
    [key: string]: any;
  };
  stepAppendFunDefineList?: any[];
  formColumnData?: any[];
  publicAttStepList?: any[];
}>();

const emit = defineEmits<{
  (e: 'update:operationSet', val: Record<string, any>): void;
}>();

defineOptions({ name: 'OperationConfig' });

const message = useMessage();

function syncOperationSetToParent() {
  emit('update:operationSet', JSON.parse(JSON.stringify(props.operationSet)));
}

watch(
  () => props.operationSet,
  () => {
    syncOperationSetToParent();
  },
  { deep: true }
);

const startProcessSetRef = ref<InstanceType<typeof StartProcessSet> | null>(null);
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

const stepShow = ref('allStep');
const showStepList = ref<any[]>([]);
const searchUserType = ref('');
const userLimitNum = ref(0);

const exampleOptions = ref([
  { label: '仅新建一份', value: '1' },
  { label: '按当前业务指定步骤经办人数副本份数', value: '2' },
  { label: '按被新建业务第一步骤经办人数副本，挨个自动新建', value: '3' }
]);

function filterOption(input: string, option: any) {
  return (option.label as string).toLowerCase().includes(input.toLowerCase());
}

function setShowDetail(index: number) {
  props.operationSet.assignButton[index].detailShow = !props.operationSet.assignButton[index].detailShow;
}

function changeStepAppendFunFlowModel(type: string, index: number) {
  const fieldArr = getStartProcessFields();
  const processId = props.operationSet[type][index].value;
  const processName = props.operationSet[type][index].flowName;
  const startProParams = props.operationSet[type][index].flowParams;
  startProcessSetRef.value?.add(processId, processName, startProParams, fieldArr, `${type}#${index}`, 'stepAppendFun');
}

function getStartProcessFields() {
  const filterFields: string[] = [];
  for (const item of props.formColumnData || []) {
    const fieldId = item.fieldId;
    const type = item.type;
    if (type == 'upload') {
      if (!filterFields.includes(fieldId)) {
        filterFields.push(fieldId);
      }
    }
    const parentId = item.parentId;
    if (parentId != undefined && parentId != null && parentId != '') {
      if (!filterFields.includes(parentId)) {
        filterFields.push(parentId);
      }
      if (!filterFields.includes(fieldId)) {
        filterFields.push(fieldId);
      }
    }
  }
  const fieldArr: { key: string; label: string }[] = [];
  for (const item of props.formColumnData || []) {
    const fieldId = item.fieldId;
    if (!filterFields.includes(fieldId)) {
      fieldArr.push({ key: fieldId, label: item.fieldName });
    }
  }
  return fieldArr;
}

function setFlowModal(value: any) {
  if (value != undefined && value != null) {
    const funCode = value.funCode;
    const resultType = value.resultType;
    const processId = value.processId;
    const processName = value.processName;
    const processParams = value.processParams;
    if (resultType != undefined) {
      if (funCode == 'stepAppendFun') {
        const resultTypes = resultType.split('#');
        if (resultTypes.length > 0) {
          const stepAppendFunType = resultTypes[0];
          const stepAppendFunIndex = resultTypes[1];
          props.operationSet[stepAppendFunType][stepAppendFunIndex].value = processId;
          props.operationSet[stepAppendFunType][stepAppendFunIndex].flowName = processName;
          props.operationSet[stepAppendFunType][stepAppendFunIndex].flowParams = processParams;
        }
      }
    }
  }
}

function copyAssignButton() {
  const obj = {
    detailShow: false,
    button: '',
    event: 'startFlow',
    example: '1',
    addStepId: '',
    tips: '',
    target: 'stepUser',
    userList: [],
    value: '',
    flowName: '',
    flowParams: []
  };
  props.operationSet.assignButton.push(JSON.parse(JSON.stringify(obj)));
}

function deleteAssignButton(idx: number) {
  props.operationSet.assignButton.splice(idx, 1);
}

function setStepAppendFunUser(userType: string, index: number) {
  searchUserType.value = `${userType}#${index}`;
  userLimitNum.value = 0;
  userSelectorRef.value?.show([]);
}

function userSelectorFun(data: any[]) {
  const userArr: any[] = [];
  let userName = '';
  for (const item of data) {
    if (userName.length > 0) {
      userName += '、';
    }
    userName += item.name;
    userArr.push({
      id: item.id,
      name: item.name,
      loginame: item.loginame,
      photo: item.photo
    });
  }
  if (searchUserType.value.includes('assignButton-assignUser')) {
    const searchUserTypeArr = searchUserType.value.split('#');
    if (searchUserTypeArr.length == 2) {
      const idx = searchUserTypeArr[1];
      props.operationSet.assignButton[idx].value = userName;
      props.operationSet.assignButton[idx].userList = userArr;
    }
  }
  searchUserType.value = '';
}
</script>

<template>
  <NForm>
    <NCard style="margin-top: 10px" :bordered="false">
      <NFormItemGi label="指定按钮:">
        <template v-for="(item, index) in operationSet.assignButton" :key="index">
          <div style="margin-left: 20px; margin-top: 10px">
            <NCheckbox style="margin-top: 5px" :checked="item.detailShow" @update:checked="setShowDetail(index)">
              待办详情显示
            </NCheckbox>
            <NInput v-model:value="item.button" placeholder="按钮名称" style="width: 200px" />
            <template>
              <NInput v-model:value="item.value" placeholder="选择启动业务" style="display: none" readonly></NInput>
              <NInput
                v-model:value="item.flowName"
                placeholder="选择启动业务"
                style="width: 500px; margin-left: 5px"
                readonly
                @click="changeStepAppendFunFlowModel('assignButton', index)"
              >
                <template #prefix>
                  <NIcon :component="PlayCircleOutline" aria-hidden="true" />
                </template>
                <template #suffix>
                  <NIcon
                    :component="AddOutline"
                    aria-hidden="true"
                    @click.stop="changeStepAppendFunFlowModel('assignButton', index)"
                  />
                </template>
              </NInput>
              <NSelect
                v-model:value="item.example"
                placeholder="新建业务实例份数"
                clearable
                style="width: 390px; margin-left: 5px"
                :style="{ minWidth: '320px', overflow: 'auto' }"
                :filter="filterOption"
                :options="exampleOptions"
              />
              <template v-if="item.example == '2'">
                <NSelect
                  v-model:value="item.addStepId"
                  style="width: 200px; margin-left: 5px"
                  placeholder="请选择步骤"
                  :options="publicAttStepList"
                  clearable
                  filterable
                  :filter="filterOption"
                />
              </template>
            </template>
            <NInput v-model:value="item.tips" placeholder="提示文案" style="width: 300px; margin-left: 5px" />
            <NIcon :component="AddOutline" style="margin-left: 5px" aria-hidden="true" @click="copyAssignButton" />
            <NIcon
              v-if="operationSet.assignButton.length > 1"
              :component="RemoveOutline"
              aria-hidden="true"
              style="margin-left: 5px; color: red"
              @click="deleteAssignButton(index)"
            />
            <br />
          </div>
        </template>
      </NFormItemGi>
      <StartProcessSet ref="startProcessSetRef" @ok="setFlowModal" />
      <UserSelector ref="userSelectorRef" :limit="userLimitNum" @confirm="userSelectorFun" />
    </NCard>
  </NForm>
</template>

<style lang="less" scoped>
.n-form-item {
  height: auto;
}
</style>
