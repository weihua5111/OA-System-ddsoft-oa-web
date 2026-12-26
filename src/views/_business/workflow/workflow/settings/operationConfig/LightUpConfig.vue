/** * LightUpConfig - 亮灯预警配置主组件 * @description 工作流亮灯预警配置入口 */
<script setup lang="ts">
import { ref, watch } from 'vue';
import { NDrawer, useMessage } from 'naive-ui';
import LightUpItem from './components/LightUpItem.vue';

/** 子组件 LightUpItem 的 item 精确契约（其内部接口未导出，从实例 props 派生） */
type LightUpItemModel = InstanceType<typeof LightUpItem>['$props']['item'];

const props = defineProps<{
  /** 步骤列表 */
  stepList: Array<{ key: string; label: string }>;
  /** 所有流程节点数据 */
  allFlowNodeData: Record<string, FlowNodeData>;
  /** 亮灯预警列表 */
  lightUpList: LightUpItemConfig[];
}>();

const emit = defineEmits<{
  (e: 'update:lightUpList', value: LightUpItemConfig[]): void;
  (e: 'close'): void;
}>();

defineOptions({ name: 'LightUpConfig' });

/** 亮灯预警配置项接口 */
export interface LightUpItemConfig {
  compareType?: string;
  dataSource?: string;
  process?: string;
  stepId?: string;
  formId?: string;
  formFieldId?: string;
  statisticsType?: string;
  stepList?: unknown[];
  stepSet?: Record<string, unknown>;
  formList?: unknown[];
  fieldList?: unknown[];
  showConnectConfigModal?: boolean;
  databaseConnectionConfig?: Record<string, unknown>;
  sql?: string;
  Interface?: string;
  fixed?: string;
  color?: string;
  prompt?: string;
  dataSourceTwo?: string;
  processTwo?: string;
  stepIdTwo?: string;
  formIdTwo?: string;
  formFieldIdTwo?: string;
  statisticsTypeTwo?: string;
  stepListTwo?: unknown[];
  stepSetTwo?: Record<string, unknown>;
  formListTwo?: unknown[];
  fieldListTwo?: unknown[];
  showConnectConfigModalTwo?: boolean;
  databaseConnectionConfigTwo?: Record<string, unknown>;
  sqlTwo?: string;
  InterfaceTwo?: string;
  fixedTwo?: string;
}

/** 流程节点数据 */
interface FlowNodeData {
  [key: string]: unknown;
}

const message = useMessage();

// 是否显示抽屉
const drawerVisible = ref(false);

// 内部状态
const lightWarningList = ref<LightUpItemConfig[]>([]);

/** 获取默认预警配置项 */
function getDefaultLightUpItem(): LightUpItemConfig {
  return {
    compareType: undefined,
    dataSource: 'form',
    process: undefined,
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
    color: '#ff4500',
    prompt: '',
    dataSourceTwo: 'form',
    processTwo: undefined,
    stepIdTwo: undefined,
    formIdTwo: undefined,
    formFieldIdTwo: undefined,
    statisticsTypeTwo: undefined,
    stepListTwo: [],
    stepSetTwo: {},
    formListTwo: [],
    fieldListTwo: [],
    showConnectConfigModalTwo: false,
    databaseConnectionConfigTwo: {},
    sqlTwo: '',
    InterfaceTwo: '',
    fixedTwo: ''
  };
}

/** 初始化数据 */
function initData() {
  if (props.lightUpList && props.lightUpList.length > 0) {
    lightWarningList.value = JSON.parse(JSON.stringify(props.lightUpList));
  }
}

/** 显示抽屉 */
function show() {
  initData();
  if (lightWarningList.value.length === 0) {
    addLightUp();
  }
  drawerVisible.value = true;
}

/** 关闭抽屉 */
function handleClose() {
  emit('update:lightUpList', lightWarningList.value);
  drawerVisible.value = false;
  emit('close');
}

/** 添加预警条件 */
function addLightUp() {
  lightWarningList.value.push(getDefaultLightUpItem());
}

/** 删除预警条件 */
function deleteLightUp(index: number) {
  lightWarningList.value.splice(index, 1);
  emit('update:lightUpList', lightWarningList.value);
}

/** 更新预警项 */
function updateLightUpItem(index: number, item: LightUpItemConfig) {
  lightWarningList.value[index] = item;
  emit('update:lightUpList', lightWarningList.value);
}

/** 显示数据库连接配置弹窗 */
function showConfigModal(index: number, type: string = '') {
  if (type === 'two') {
    lightWarningList.value[index].showConnectConfigModalTwo = true;
  } else {
    lightWarningList.value[index].showConnectConfigModal = true;
  }
}

/** 确认数据库连接配置 */
function confirmConfig(data: Record<string, unknown>, index: number, type: string = '') {
  if (type === 'two') {
    lightWarningList.value[index].databaseConnectionConfigTwo = data;
  } else {
    lightWarningList.value[index].databaseConnectionConfig = data;
  }
  emit('update:lightUpList', lightWarningList.value);
}

// 暴露方法给父组件
defineExpose({
  show,
  close: handleClose
});

// 监听属性变化
watch(
  () => props.lightUpList,
  () => {
    initData();
  },
  { immediate: true, deep: true }
);
</script>

<template>
  <NDrawer v-model:show="drawerVisible" :width="600" placement="right" title="亮灯预警" @update:show="handleClose">
    <div class="lightup-container">
      <LightUpItem
        v-for="(item, index) in lightWarningList"
        :key="index"
        :item="item as unknown as LightUpItemModel"
        :index="index"
        :total="lightWarningList.length"
        :step-list="stepList"
        :all-flow-node-data="allFlowNodeData"
        @update:item="newItem => updateLightUpItem(index, newItem)"
        @delete="deleteLightUp"
        @add="addLightUp"
        @show-config="showConfigModal"
      />
    </div>
  </NDrawer>
</template>

<style scoped>
.lightup-container {
  padding: 16px;
  max-height: calc(100vh - 100px);
  overflow-y: auto;
}
</style>
