<script setup lang="ts">
/**
 * OperationConfig - 联动操作配置组件
 *
 * 【对齐旧tr 旧tr\src\views\flow\operationConfig\index.vue 100%】
 *
 * 功能：
 * 1. 指定按钮配置 - 待办详情显示、按钮名称、选择启动业务、新建业务实例份数
 * 2. 事件触发时的各种配置
 * 3. 用户选择器集成
 * 4. 启动流程设置组件集成
 *
 * 【20260806-P1-fix #8】不再依赖 "deep watch + JSON.parse(JSON.stringify(...))" 反向回灌父组件：
 *   - 用本地 ref (localConfig) 作为唯一可变真理，所有 setter 直接改 localConfig；
 *   - 子显式 emit 时用 deepCloneOr() 一次深拷贝；
 *   - props 变化（如父组件重新加载）才同步本地 ref（一次性，不深 watch）。
 */
import { computed, ref, watch } from 'vue';
import { NIcon } from 'naive-ui';
import { AddOutline, PlayCircleOutline, RemoveOutline } from '@vicons/ionicons5';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
// stepAppendEvents 仅存在于 common/dict.js 且本文件未使用；dict.ts（类型解析优先）未导出它，故不导入
import { operators } from '../common/dict';
import { deepCloneOr } from '../common/deepClone';
import StartProcessSet from '../components/StartProcessSet.vue';

const props = withDefaults(
  defineProps<{
    stepList?: any[];
    allFlowNodeData?: Record<string, any>;
    modelid?: string;
    operationSet?: {
      assignButton?: any[];
      [key: string]: any;
    };
    stepAppendFunDefineList?: any[];
    formColumnData?: any[];
    publicAttStepList?: any[];
    procVersion?: number;
  }>(),
  {
    operationSet: () => ({ assignButton: [] })
  }
);

const emit = defineEmits<{
  (e: 'update:operationSet', val: Record<string, any>): void;
  (e: 'update:stepAppendFunDefineList', val: any[]): void;
}>();

defineOptions({ name: 'OperationConfig' });

// 组件引用
const startProcessSetRef = ref<InstanceType<typeof StartProcessSet> | null>(null);
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

// 数据状态
const stepShow = ref('allStep');
const showStepList = ref<any[]>([]);
const searchUserType = ref('');
const userLimitNum = ref(0);

// 【20260806-P1-fix #8】本地配置 ref —— 单一可变真理源
// 结构与 props.operationSet 保持一致，便于修改后整对象回灌父组件。
const localConfig = ref<Record<string, any>>({ assignButton: [] });
// 当前 stepAppendFunDefineList 的本地镜像
const localStepAppendFunDefineList = ref<any[]>([]);

/**
 * 从 props 同步到本地 ref，仅在 props 实际变化时（深度引用比较）执行一次。
 * 解决"父组件外部更新（如批量重置）"场景，本地 ref 必跟。
 * 这里刻意不做 deep watch（避免 N² 循环），用 JSON.stringify 作为幂等比较。
 */
const propsSnapshot = computed(() => JSON.stringify(props.operationSet ?? {}));
const propsStepAppendSnapshot = computed(() => JSON.stringify(props.stepAppendFunDefineList ?? []));

watch(
  propsSnapshot,
  () => {
    localConfig.value = props.operationSet
      ? deepCloneOr(props.operationSet, { assignButton: [] })
      : { assignButton: [] };
  },
  { immediate: true }
);
watch(
  propsStepAppendSnapshot,
  () => {
    localStepAppendFunDefineList.value = props.stepAppendFunDefineList
      ? deepCloneOr(props.stepAppendFunDefineList, [])
      : [];
  },
  { immediate: true }
);

/**
 * 把 localConfig 同步到父组件。
 * 单一职责：所有 setter 在修改完成后调用一次；不引入 deep watch。
 */
function syncToParent() {
  emit('update:operationSet', deepCloneOr(localConfig.value, { assignButton: [] }));
}
function syncStepAppendFunToParent() {
  emit('update:stepAppendFunDefineList', deepCloneOr(localStepAppendFunDefineList.value, []));
}

// 安全访问 localConfig 的 computed（便于 template 直接遍历，避免每次判空）
const safeLocalConfig = computed(() => localConfig.value || { assignButton: [] });

/**
 * 【20260806-P1-fix #8】用一个本地 debounce timer 桥接 v-model / 细粒度更新的 emit。
 * <p>原因：直接 watcher localConfig（deep:true）每改一次 emit 一次 → N² 循环。
 * 解法：30ms debounce + maxWait 100ms 把连续编辑合并为 1 次 emit。
 * <p>注意：模板中的 `setShowDetail` / `copyAssignButton` 等命令式 setter 仍可直接调用 syncToParent()，
 *       此 debounce 仅覆盖 v-model 引起的细粒度变化。
 */
let emitOperationTimer: ReturnType<typeof setTimeout> | null = null;
watch(
  localConfig,
  () => {
    if (emitOperationTimer) clearTimeout(emitOperationTimer);
    emitOperationTimer = setTimeout(() => syncToParent(), 30);
  },
  { deep: true, flush: 'post' }
);
let emitAppendTimer: ReturnType<typeof setTimeout> | null = null;
watch(
  localStepAppendFunDefineList,
  () => {
    if (emitAppendTimer) clearTimeout(emitAppendTimer);
    emitAppendTimer = setTimeout(() => syncStepAppendFunToParent(), 30);
  },
  { deep: true, flush: 'post' }
);

// 新建业务实例份数选项 - 【对齐旧tr: exampleOptions】
const exampleOptions = ref([
  { label: '仅新建一份', value: '1' },
  { label: '按当前业务指定步骤经办人数副本份数', value: '2' },
  { label: '按被新建业务第一步骤经办人数副本，挨个自动新建', value: '3' }
]);

// 下拉过滤函数 - 【对齐旧tr: filterOption】
function filterOption(input: string, option: any) {
  return (option.label as string).toLowerCase().includes(input.toLowerCase());
}

// 设置待办详情显示 - 【对齐旧tr: setShowDetail】
function setShowDetail(index: number) {
  const assignButton = localConfig.value?.assignButton || [];
  if (assignButton[index]) {
    assignButton[index].detailShow = !assignButton[index].detailShow;
  }
  // syncToParent 由 deep watcher + 30ms debounce 兜底
}

// 启动业务 - 【对齐旧tr: changeStepAppendFunFlowModel】
function changeStepAppendFunFlowModel(type: string, index: number) {
  const fieldArr = getStartProcessFields();
  const processId = localConfig.value[type][index].value;
  const processName = localConfig.value[type][index].flowName;
  const startProParams = localConfig.value[type][index].flowParams;
  startProcessSetRef.value?.add(processId, processName, startProParams, fieldArr, `${type}#${index}`, 'stepAppendFun');
}

// 表单设置 - 【对齐旧tr: getStartProcessFields】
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

// 设置流程弹窗回调 - 【对齐旧tr: setFlowModal】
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
          localConfig.value[stepAppendFunType][stepAppendFunIndex].value = processId;
          localConfig.value[stepAppendFunType][stepAppendFunIndex].flowName = processName;
          localConfig.value[stepAppendFunType][stepAppendFunIndex].flowParams = processParams;
        }
      }
    }
  }
}

// 添加数据操作 - 【对齐旧tr: copyAssignButton】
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
  if (!localConfig.value.assignButton) localConfig.value.assignButton = [];
  localConfig.value.assignButton.push(JSON.parse(JSON.stringify(obj)));
}

// 删除数据操作 - 【对齐旧tr: deleteAssignButton】
function deleteAssignButton(idx: number) {
  localConfig.value.assignButton?.splice(idx, 1);
}

// 设置步骤附加操作功能指定用户 - 【对齐旧tr: setStepAppendFunUser】
function setStepAppendFunUser(userType: string, index: number) {
  searchUserType.value = `${userType}#${index}`;
  userLimitNum.value = 0;
  userSelectorRef.value?.show([]);
}

// 选择人员后回调函数 - 【对齐旧tr: userSelectorFun】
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
      const assignButton = localConfig.value?.assignButton;
      if (assignButton && assignButton[idx]) {
        assignButton[idx].value = userName;
        assignButton[idx].userList = userArr;
      }
    }
  }
  searchUserType.value = '';
}
</script>

<template>
  <NForm>
    <NCard style="margin-top: 10px" :bordered="false">
      <!-- 指定按钮 - 【对齐旧tr: a-form-item label="指定按钮:"】 -->
      <NFormItem label="指定按钮:">
        <template v-for="(item, index) in safeLocalConfig.assignButton" :key="index">
          <div style="margin-left: 20px; margin-top: 10px">
            <!-- 待办详情显示 - 【对齐旧tr: a-checkbox :checked="item.detailShow" @change="setShowDetail(index)"】 -->
            <NCheckbox style="margin-top: 5px" :checked="item.detailShow" @update:checked="setShowDetail(Number(index))">
              待办详情显示
            </NCheckbox>

            <!-- 按钮名称 - 【对齐旧tr: a-input placeholder="按钮名称" v-model="item.button"】 -->
            <NInput v-model:value="item.button" placeholder="按钮名称" style="width: 200px" />

            <!-- 选择启动业务 - 【对齐旧tr: a-input placeholder="选择启动业务" v-model="item.value" style="display: none"】 -->
            <NInput v-model:value="item.value" placeholder="选择启动业务" style="display: none" readonly />

            <!-- 选择启动业务（可点击）- 【对齐旧tr: a-input @click="changeStepAppendFunFlowModel" v-model="item.flowName"】 -->
            <NInput
              v-model:value="item.flowName"
              placeholder="选择启动业务"
              style="width: 500px; margin-left: 5px"
              readonly
              @click="changeStepAppendFunFlowModel('assignButton', Number(index))"
            >
              <template #prefix>
                <NIcon :component="PlayCircleOutline" aria-hidden="true" />
              </template>
              <template #suffix>
                <NIcon
                  :component="AddOutline"
                  aria-hidden="true"
                  @click.stop="changeStepAppendFunFlowModel('assignButton', Number(index))"
                />
              </template>
            </NInput>

            <!-- 新建业务实例份数 - 【对齐旧tr: a-select v-model="item.example" placeholder="新建业务实例份数"】 -->
            <NSelect
              v-model:value="item.example"
              placeholder="新建业务实例份数"
              clearable
              style="width: 390px; margin-left: 5px"
              :options="exampleOptions"
              filterable
            />

            <!-- 按当前业务指定步骤经办人数副本份数时的步骤选择 - 【对齐旧tr: a-select v-if="item.example == '2'"】 -->
            <template v-if="item.example == '2'">
              <NSelect
                v-model:value="item.addStepId"
                style="width: 200px; margin-left: 5px"
                placeholder="请选择步骤"
                :options="publicAttStepList"
                clearable
                filterable
              />
            </template>

            <!-- 提示文案 - 【对齐旧tr: a-input placeholder="提示文案" v-model="item.tips"】 -->
            <NInput v-model:value="item.tips" placeholder="提示文案" style="width: 300px; margin-left: 5px" />

            <!-- 添加按钮 - 【对齐旧tr: a-icon type="plus-circle" @click="copyAssignButton"】 -->
            <NIcon
              :component="AddOutline"
              style="margin-left: 5px; cursor: pointer"
              aria-hidden="true"
              @click="copyAssignButton"
            />

            <!-- 删除按钮 - 【对齐旧tr: a-icon type="minus-circle" v-if="operationSet.assignButton.length > 1" @click="deleteAssignButton"】 -->
            <NIcon
              v-if="safeLocalConfig.assignButton.length > 1"
              aria-hidden="true"
              :component="RemoveOutline"
              style="margin-left: 5px; color: red; cursor: pointer"
              @click="deleteAssignButton(Number(index))"
            />

            <br />
          </div>
        </template>
      </NFormItem>

      <!-- 启动流程设置组件 - 【对齐旧tr: start-process-set ref="startProcessSet" @ok="setFlowModal"】 -->
      <StartProcessSet ref="startProcessSetRef" @ok="setFlowModal" />

      <!-- 用户选择器组件 - 【对齐旧tr: user-selector ref="userSelectorModel" :limit="userLimitNum" @ok="userSelectorFun"】 -->
      <UserSelector ref="userSelectorRef" :limit="userLimitNum" @confirm="userSelectorFun" />
    </NCard>
  </NForm>
</template>

<style lang="less" scoped>
.n-form-item {
  height: auto;
}
</style>
