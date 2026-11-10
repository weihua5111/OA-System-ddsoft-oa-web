<script setup lang="ts">
/**
 * 流程图查看组件（业务图 / 模型图）
 *
 * 20261110-chenweihua：改为直接渲染「极简流程图」画布（与
 * /workflow/workflow/simple-flow-editor 同一套 FlowCanvas），不再请求后端生成的 PNG：
 *   1. 画出来的就是流程设置页里的那张图，所见即所得，不会出现"图片糊成一团"；
 *   2. 支持运行时高亮 —— 已审批过的步骤打绿色对勾、当前所在步骤画红框；
 *   3. 后端 PNG 接口在业务实例 ID 与 Flowable 主键不一致时只能返回空，
 *      而且静态图无法交互，缩放看不清，本方案彻底绕开该链路。
 *
 * 数据来源：
 *   - 图形：GET /flow/model/{modelId}/xml（与 simple-flow-editor 完全相同的接口）
 *   - 高亮：父组件传入的步骤列表，status 口径 process=当前 / finish=已办 / wait=未到
 */
import { computed, ref, watch } from 'vue';
import { NButton, NCard, NEmpty, NModal, NSpace, NSpin, useMessage } from 'naive-ui';
import { fetchModelXml } from '@/service/api/workflow/model';
import type { FlowStep } from '@/service/api/workflow/types';
import { $t } from '@/locales';
import FlowCanvas from '../simple-flow-editor/FlowCanvas.vue';
import { type FlowGraph, parseBpmnXml } from '../simple-flow-editor/flow-bpmn';

const props = withDefaults(
  defineProps<{
    visible?: boolean;
    /** inst=业务图（带运行时高亮）；model=流程定义图 */
    type?: 'model' | 'inst';
    /** 业务实例 ID（type=inst）或流程定义/模型 ID（type=model） */
    id?: string;
    /** 流程定义（模型）ID：业务图优先用它取 BPMN XML */
    definitionId?: string;
    /** 当前查看的步骤 ID，仅在步骤列表缺失时作为"当前步骤"兜底 */
    stepId?: string;
    /** 流程名称，用于弹窗标题 */
    name?: string;
    /** 实例步骤列表（profile.steps），用于高亮当前步骤与已审批步骤 */
    steps?: FlowStep[];
  }>(),
  {
    visible: false,
    type: 'model',
    id: '',
    definitionId: '',
    stepId: '',
    name: '',
    steps: () => []
  }
);

const emit = defineEmits<{
  'update:visible': [val: boolean];
  close: [];
}>();

defineOptions({ name: 'ProcessImage' });

const message = useMessage();

const modalVisible = computed(() => props.visible);

/** 取 XML 用的流程定义 ID：业务图优先用父组件的 definitionId，模型图退回 id */
const modelId = computed(() => props.definitionId || props.id);

const title = computed(() => {
  if (props.name) return `${props.name}业务图`;
  return props.type === 'inst' ? '实例流程图' : '模型流程图';
});

const graph = ref<FlowGraph | null>(null);
const loading = ref(false);
const loadError = ref('');

const stepList = computed<FlowStep[]>(() => props.steps ?? []);

/**
 * 当前所在步骤节点。
 * 只在「步骤列表为空」时用 stepId 兜底：流程已结束时没有任何 process 步骤，
 * 此时不应该把用户正在查看的历史步骤错标成"当前步骤"。
 */
const currentIds = computed<string[]>(() => {
  const ids = stepList.value
    .filter(s => s.status === 'process')
    .map(s => s.stepDefinitionId)
    .filter(Boolean);
  if (!ids.length && stepList.value.length === 0 && props.stepId) {
    ids.push(props.stepId);
  }
  return ids;
});

/** 已审批过的步骤（已办） */
const doneIds = computed<string[]>(() =>
  stepList.value
    .filter(s => s.status === 'finish')
    .map(s => s.stepDefinitionId)
    .filter(Boolean)
);

/** 加载并解析 BPMN XML，失败只影响画布，不抛到页面 */
async function loadChart() {
  graph.value = null;
  loadError.value = '';
  if (!modelId.value) {
    loadError.value = '缺少流程定义 ID，无法显示流程图';
    return;
  }
  loading.value = true;
  try {
    const xml = await fetchModelXml(modelId.value);
    if (typeof xml === 'string' && xml.trim()) {
      graph.value = parseBpmnXml(xml);
    } else {
      loadError.value = '该流程还没有绘制流程图';
    }
  } catch (e) {
    console.error('[ProcessImage] 加载流程图失败:', e);
    loadError.value = '流程图加载失败，请稍后重试';
  } finally {
    loading.value = false;
  }
}

function handleClose() {
  emit('update:visible', false);
  emit('close');
}

function handleRefresh() {
  message.info('已重新加载流程图');
  loadChart();
}

/** 打开时加载；关闭时释放画布数据，避免长页面持有大对象 */
watch(
  () => props.visible,
  v => {
    if (v) {
      loadChart();
    } else {
      graph.value = null;
      loadError.value = '';
    }
  },
  // 父组件用 v-if 挂载本组件（打开即 visible=true），必须立即执行一次加载
  { immediate: true }
);

/** 切换实例 / 定义时，若弹窗开着就重新加载 */
watch(
  () => [props.id, props.definitionId, props.type],
  () => {
    if (props.visible) loadChart();
  }
);
</script>

<template>
  <NModal
    :show="modalVisible"
    preset="card"
    class="process-image-modal"
    style="width: 1080px; max-width: 94vw"
    :title="title"
    @update:show="val => emit('update:visible', val)"
  >
    <div class="process-image-container">
      <!-- 图例严格对应画布上的真实视觉：绿勾=已审批，红框=当前步骤 -->
      <NCard v-if="props.type === 'inst'" size="small" class="image-legend">
        <NSpace vertical size="small">
          <div class="legend-title">补充说明：</div>
          <div class="legend-item">1、绿色对勾表示该步骤已审批过；</div>
          <div class="legend-item">2、红色框表示当前所在步骤；</div>
          <div class="legend-item">3、拖动画布空白处可平移，滚轮可缩放。</div>
        </NSpace>
      </NCard>

      <NSpin :show="loading">
        <div class="flow-chart-box">
          <FlowCanvas v-if="graph" :graph="graph" readonly :current-ids="currentIds" :done-ids="doneIds" />
          <NEmpty v-else-if="!loading" :description="loadError || '暂无流程图'" class="flow-chart-empty" />
        </div>
      </NSpin>
    </div>

    <template #footer>
      <NSpace justify="space-between">
        <NButton @click="handleRefresh">刷新</NButton>
        <NButton @click="handleClose">{{ $t('common.close') }}</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
/* 画布必须有确定高度，FlowCanvas 用 height:100% 撑满 */
.flow-chart-box {
  height: 56vh;
  min-height: 380px;
  border: 1px solid #e8ebef;
  border-radius: 8px;
  overflow: hidden;
}

.flow-chart-empty {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.image-legend {
  margin-bottom: 10px;
}
</style>
