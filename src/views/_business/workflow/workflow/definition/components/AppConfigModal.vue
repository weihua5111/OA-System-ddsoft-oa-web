<script setup lang="ts">
/**
 * 流程「应用配置」弹窗
 *
 * 2026-11-09 chenweihua：原「应用看板」是步骤设置页里的一个 Tab，按步骤各存一份配置；
 * 业务上这份配置整条流程只有一份，与具体步骤无关，因此从步骤设置页移出，
 * 入口改到流程定义列表「操作 → 更多 → 应用配置」，配置读写 fe_wf_model.kb_set。
 */
import { ref, watch } from 'vue';
import { NButton, NModal, NSpin, useMessage } from 'naive-ui';
import { fetchBatchGetStepSettings, fetchGetModelSteps } from '@/service/api/workflow';
import { fetchGetAppConfig, fetchSaveAppConfig } from '@/service/api/workflow/model';
import KanbanConfig from '../../settings/definitionConfig/operationConfig/kanban.vue';
import PreviewBusinessModal from './PreviewBusinessModal.vue';

const props = defineProps<{
  /** 弹窗显隐 */
  visible: boolean;
  /** 流程定义 ID（fe_wf_model 主键） */
  definitionId: string | number;
  /** 流程版本号，用于按版本读取步骤表单配置 */
  procVersion?: number;
}>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
}>();

const message = useMessage();

/** 2026-11-09 chenweihua：配置项较多，弹窗按整屏展示（占满视口、去掉圆角） */
const modalStyle = {
  width: '100vw',
  maxWidth: '100vw',
  height: '100vh',
  borderRadius: 0
};

/** 数据加载中（步骤 / 表单字段 / 配置三路都完成后才渲染表单，避免表单先挂载拿到空配置） */
const loading = ref(false);
/** 保存中，防重复提交 */
const saving = ref(false);
/** 加载完成标记：为 true 时才挂载 kanban.vue */
const ready = ref(false);
const stepList = ref<any[]>([]);
/** 每个步骤的表单配置，统计字段选择「表单字段」时需要 form.formList[].fields */
const allFlowNodeData = ref<Record<string, any>>({});
const flowkbSet = ref<Record<string, any>>({});
/** 业务表格预览弹窗显隐（2026-11-09 标题右侧「预览业务表格」入口） */
const previewVisible = ref(false);

/**
 * 接口返回兼容：request 层对带 code 的 R 响应会解包一层，
 * 这里同时兼容「已解包」与「仍包在 data 里」两种形态。
 */
function unwrap(res: any): any {
  if (res === null || res === undefined) return undefined;
  return 'items' in res || 'steps' in res || !('data' in res) ? res : res.data;
}

/**
 * 配置补全：kanban.vue 在 props.flowkbSet 为真值时会直接使用传入对象，
 * 只做字段级兜底（如 tabStep?.tabFlag），不会补 tabStep / listStep 本身。
 * 如果库里存的是残缺 JSON，后续改配置会往 undefined 上写属性直接报错，
 * 所以这里在传给子组件之前先把结构补齐，同时保证保存下去的一定是完整配置。
 */
function normalizeConfig(raw: any): Record<string, any> {
  const base = {
    option: true,
    statisticsFlag: false,
    statistics: [] as any[],
    tabStep: {
      tabFlag: false,
      stepFlag: false,
      showTabFlag: false,
      tabStepStyle: '1',
      tabStepIdList: [] as any[]
    },
    listStep: {
      listFlag: false,
      listStepStyle: '1',
      badgeStyle: '1',
      listPosition: 'top',
      listStepIdList: [] as any[]
    }
  };
  if (!raw || typeof raw !== 'object') return base;
  const tabStep = raw.tabStep && typeof raw.tabStep === 'object' ? raw.tabStep : {};
  const listStep = raw.listStep && typeof raw.listStep === 'object' ? raw.listStep : {};
  return {
    ...base,
    ...raw,
    statistics: Array.isArray(raw.statistics) ? raw.statistics : [],
    tabStep: {
      ...base.tabStep,
      ...tabStep,
      tabStepIdList: Array.isArray(tabStep.tabStepIdList) ? tabStep.tabStepIdList : []
    },
    listStep: {
      ...base.listStep,
      ...listStep,
      listStepIdList: Array.isArray(listStep.listStepIdList) ? listStep.listStepIdList : []
    }
  };
}

/** 步骤表单配置里的 JsonNode 可能是对象也可能是字符串，统一转成纯对象 */
function asJson(value: any): any {
  if (value === null || value === undefined) return undefined;
  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch {
      return undefined;
    }
  }
  if (typeof value === 'object') {
    try {
      return JSON.parse(JSON.stringify(value));
    } catch {
      return undefined;
    }
  }
  return undefined;
}

/** 拉取配置：步骤列表 →（步骤表单配置 + 已保存配置并行） */
async function load() {
  ready.value = false;
  loading.value = true;
  try {
    const definitionId = String(props.definitionId);

    // 1. 步骤列表（不需要 stepSets 快照，表单配置下面单独按版本批量取）
    const stepsRes = unwrap(await fetchGetModelSteps(definitionId, false));
    stepList.value = Array.isArray(stepsRes?.steps) ? stepsRes.steps : [];
    const stepIds = stepList.value.map((s: any) => String(s.key || '')).filter(Boolean);

    // 2. 步骤表单配置与已保存配置互不依赖，并行请求减少等待
    const [batchRes, configRes] = await Promise.all([
      stepIds.length > 0
        ? fetchBatchGetStepSettings(definitionId, stepIds, props.procVersion).then(unwrap)
        : Promise.resolve(undefined),
      fetchGetAppConfig(definitionId).then(unwrap)
    ]);

    // 3. 只留 form 部分给「字段清单」的步骤/表单联动下拉用
    const nodeData: Record<string, any> = {};
    const items: any[] = Array.isArray((batchRes as any)?.items) ? (batchRes as any).items : [];
    items.forEach((item: any) => {
      const stepId = item?.stepId;
      if (!stepId) return;
      const form = asJson(item.formConfig);
      if (form) nodeData[stepId] = { form };
    });
    allFlowNodeData.value = nodeData;

    // 4. 配置结构补齐后再挂载表单，避免残缺 JSON 让子组件写 undefined 报错
    flowkbSet.value = normalizeConfig(configRes);

    ready.value = true;
  } catch (error: any) {
    message.error(error?.msg || error?.message || '应用配置加载失败');
  } finally {
    loading.value = false;
  }
}

/** kanban.vue 内部直接改写同一个对象并通过该事件回传 */
function handleConfigChange(value: Record<string, any>) {
  flowkbSet.value = value || {};
}

function close() {
  emit('update:visible', false);
}

async function handleSave() {
  if (saving.value) return;
  saving.value = true;
  try {
    await fetchSaveAppConfig(props.definitionId, flowkbSet.value);
    message.success('应用配置已保存');
    close();
  } catch (error: any) {
    message.error(error?.msg || error?.message || '保存失败');
  } finally {
    saving.value = false;
  }
}

// 每次打开都重新拉取，避免切换流程后看到上一条流程的配置
watch(
  () => props.visible,
  visible => {
    if (visible) {
      load();
    } else {
      ready.value = false;
      // 关闭应用配置时同步关闭预览，避免下次打开直接停在预览层
      previewVisible.value = false;
    }
  },
  { immediate: true }
);
</script>

<template>
  <!-- 单一根节点：应用配置弹窗 + 其上的业务表格预览弹窗 -->
  <div class="app-config-modal">
    <NModal
      :show="visible"
      preset="card"
      title="应用配置"
      :style="modalStyle"
      :mask-closable="false"
      display-directive="if"
      @update:show="value => emit('update:visible', value)"
    >
      <!-- 标题右侧：按当前配置预览业务流程表格 -->
      <template #header-extra>
        <NButton type="primary" ghost :disabled="!ready" @click="previewVisible = true">预览业务表格</NButton>
      </template>

      <NSpin :show="loading">
        <div class="app-config-body">
          <KanbanConfig
            v-if="ready"
            :step-list="stepList"
            :all-flow-node-data="allFlowNodeData"
            :flowkb-set="flowkbSet"
            @update:flowkb-set="handleConfigChange"
          />
        </div>
      </NSpin>

      <template #footer>
        <div class="app-config-footer">
          <NButton @click="close">取消</NButton>
          <NButton type="primary" :loading="saving" :disabled="!ready" @click="handleSave">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 业务表格预览：复用当前（可能未保存）的配置 -->
    <PreviewBusinessModal
      :visible="previewVisible"
      :definition-id="props.definitionId"
      :config="flowkbSet"
      @update:visible="value => (previewVisible = value)"
    />
  </div>
</template>

<style scoped>
/* 整屏弹窗：内容区高度扣掉标题栏与底部按钮栏，超出时内部滚动 */
.app-config-body {
  max-height: calc(100vh - 160px);
  overflow: auto;
}

.app-config-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
