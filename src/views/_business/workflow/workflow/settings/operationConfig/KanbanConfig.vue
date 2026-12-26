/** * KanbanConfig - 看板配置主组件 * @description 工作流看板配置入口 */
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { NButton, NCard, NCheckbox, NCollapse, NCollapseItem, NSwitch, useMessage } from 'naive-ui';
import Icon from '@/components/common/Icon.vue';
import TabStepConfig from './components/TabStepConfig.vue';
import ListStepConfig from './components/ListStepConfig.vue';
import StatisticsItem from './components/StatisticsItem.vue';

const props = defineProps<{
  /** 步骤列表 */
  stepList: Array<{ key: string; label: string }>;
  /** 所有流程节点数据 */
  allFlowNodeData: Record<string, any>;
  /** 看板配置数据 */
  flowkbSet: {
    tabStep: {
      tabFlag: boolean;
      stepFlag: boolean;
      showTabFlag: boolean;
      tabStepStyle: string;
      tabStepIdList: Array<{ key: string; label: string; value: boolean }>;
    };
    listStep: {
      listFlag: boolean;
      listStepStyle: string;
      badgeStyle: string;
      listPosition: string;
      listStepIdList: Array<{ key: string; label: string; value: boolean }>;
    };
    statisticsFlag: boolean;
    statistics: Array<any>;
    option: boolean;
  };
}>();

const emit = defineEmits<{
  (e: 'update:flowkbSet', value: any): void;
}>();

defineOptions({ name: 'KanbanConfig' });

const message = useMessage();

// 查询条件切换
const option = ref(true);

// 状态

// Tab步骤条
const tabFlag = ref(false);
const stepFlag = ref(false);
const showTabFlag = ref(false);
const tabStepStyle = ref('1');
const tabStepIdList = ref<Array<{ key: string; label: string; value: boolean }>>([]);

// 列表步骤条
const listFlag = ref(false);
const listStepStyle = ref('1');
const badgeStyle = ref('1');
const listPosition = ref('top');
const listStepIdList = ref<Array<{ key: string; label: string; value: boolean }>>([]);

// 统计字段
const statisticsFlag = ref(false);

/**
 * 传给 Tab/ListStepConfig 的步骤列表：子组件 StepItem 声明了必填 value，
 * 但父级原始步骤仅含 key/label（子组件实际只按 key/label 渲染）。
 * 仅做类型边界断言，保持运行时数组引用与内容不变。
 */
const stepListForConfig = computed(
  () => props.stepList as unknown as Array<{ key: string; label: string; value: boolean }>
);

// 方法

/** 初始化数据 */
function initData() {
  if (props.flowkbSet) {
    tabFlag.value = props.flowkbSet.tabStep?.tabFlag || false;
    stepFlag.value = props.flowkbSet.tabStep?.stepFlag || false;
    showTabFlag.value = props.flowkbSet.tabStep?.showTabFlag || false;
    listFlag.value = props.flowkbSet.listStep?.listFlag || false;
    tabStepStyle.value = props.flowkbSet.tabStep?.tabStepStyle || '1';
    listStepStyle.value = props.flowkbSet.listStep?.listStepStyle || '1';
    badgeStyle.value = props.flowkbSet.listStep?.badgeStyle || '1';
    listPosition.value = props.flowkbSet.listStep?.listPosition || 'top';
    statisticsFlag.value = props.flowkbSet.statisticsFlag || false;
    tabStepIdList.value = props.flowkbSet.tabStep?.tabStepIdList || [];
    listStepIdList.value = props.flowkbSet.listStep?.listStepIdList || [];
    option.value = props.flowkbSet.option ?? true;
  }
}

/** 查询条件切换 */
function toggleOption() {
  option.value = !option.value;
  updateFlowkbSet();
}

/** 统计字段开关 */
function toggleStatisticsFlag() {
  statisticsFlag.value = !statisticsFlag.value;
  updateFlowkbSet();
}

/** 添加统计字段 */
function addStatistics() {
  if (!props.flowkbSet.statistics) {
    props.flowkbSet.statistics = [];
  }
  props.flowkbSet.statistics.push({
    dataSource: 'form',
    stepId: undefined,
    formId: undefined,
    formFieldId: undefined,
    formList: [],
    formFieldList: [],
    range: 'all',
    statisticsType: 'Sum',
    cycle: 'all',
    company: '',
    companySize: 14,
    companyColor: '#333333',
    name: '',
    nameSize: 14,
    nameColor: '#333333',
    cardHeight: 120,
    backgroundColor: '',
    backgroundWidth: 200,
    subsection: undefined,
    iconHeight: 40,
    iconWidth: 40,
    style: '1',
    chart: undefined,
    chartColor: '',
    trend: undefined,
    tips: '',
    lightUpOpen: false,
    lightUpList: []
  });
  updateFlowkbSet();
}

/** 删除统计字段 */
function deleteStatistics(index: number) {
  props.flowkbSet.statistics.splice(index, 1);
  updateFlowkbSet();
}

/** 更新统计项 */
function updateStatItem(index: number, item: any) {
  props.flowkbSet.statistics[index] = item;
  updateFlowkbSet();
}

/** 打开亮灯预警配置 */
function openLightUpConfig(statItem: any, index: number) {
  message.info('亮灯预警配置功能开发中');
}

/** 打开权限设置 */
function openPermissionConfig(statItem: any, index: number) {
  message.info('权限设置功能开发中');
}

/** 更新flowkbSet */
function updateFlowkbSet() {
  const data = {
    tabStep: {
      tabFlag: tabFlag.value,
      stepFlag: stepFlag.value,
      showTabFlag: showTabFlag.value,
      tabStepStyle: tabStepStyle.value,
      tabStepIdList: tabStepIdList.value
    },
    listStep: {
      listFlag: listFlag.value,
      listStepStyle: listStepStyle.value,
      badgeStyle: badgeStyle.value,
      listPosition: listPosition.value,
      listStepIdList: listStepIdList.value
    },
    statisticsFlag: statisticsFlag.value,
    statistics: props.flowkbSet?.statistics || [],
    option: option.value
  };
  emit('update:flowkbSet', data);
}

// 监听属性变化
watch(
  () => props.flowkbSet,
  () => {
    initData();
  },
  { immediate: true, deep: true }
);
</script>

<template>
  <NCard title="看板配置" :bordered="false" class="kanban-config">
    <!-- 查询条件切换 -->
    <div class="form-item-row">
      <span class="label">查询条件：</span>
      <NSwitch v-model:value="option" :checked-value="true" :unchecked-value="false" @update:value="toggleOption">
        <template #checked>全部</template>
        <template #unchecked>最新</template>
      </NSwitch>
    </div>

    <!-- Tab步骤条配置 -->
    <TabStepConfig
      v-model="tabFlag"
      v-model:step-flag="stepFlag"
      v-model:show-tab-flag="showTabFlag"
      v-model:tab-step-style="tabStepStyle"
      v-model:tab-step-id-list="tabStepIdList"
      :step-list="stepListForConfig"
    />

    <!-- 列表步骤条配置 -->
    <ListStepConfig
      v-model="listFlag"
      v-model:list-step-style="listStepStyle"
      v-model:badge-style="badgeStyle"
      v-model:list-position="listPosition"
      v-model:list-step-id-list="listStepIdList"
      :step-list="stepListForConfig"
    />

    <!-- 统计字段配置 -->
    <div class="form-item-row">
      <span class="label">统计字段：</span>
      <NCheckbox :checked="statisticsFlag" @change="toggleStatisticsFlag">是否启用</NCheckbox>
    </div>

    <!-- 统计字段列表 -->
    <div v-if="statisticsFlag && flowkbSet?.statistics" class="statistics-list">
      <StatisticsItem
        v-for="(statItem, index) in flowkbSet.statistics"
        :key="index"
        :item="statItem"
        :index="index"
        :step-list="stepList"
        :all-flow-node-data="allFlowNodeData"
        @update:item="item => updateStatItem(index, item)"
        @delete="deleteStatistics"
        @open-light-up="openLightUpConfig"
        @open-permission="openPermissionConfig"
      />

      <!-- 添加统计字段按钮 -->
      <NButton type="primary" class="mt-3" @click="addStatistics">
        <template #icon>
          <Icon icon="material-symbols:add" aria-hidden="true" />
        </template>
        添加统计字段
      </NButton>
    </div>
  </NCard>
</template>

<style scoped>
.kanban-config {
  margin-bottom: 16px;
}

.form-item-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.label {
  font-weight: 500;
  min-width: 80px;
}

.statistics-list {
  margin-top: 16px;
}

.mt-3 {
  margin-top: 12px;
}
</style>
