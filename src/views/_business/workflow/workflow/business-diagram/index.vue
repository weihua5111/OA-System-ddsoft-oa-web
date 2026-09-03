<script setup lang="ts">
/**
 * BusinessDiagram - 业务图编辑器页面（老版编辑器）
 * 对应j前端 editProcessImpage 方法
 *
 * 功能：
 * 1. 获取Flowable JSON格式的流程图数据（旧编辑器格式）
 * 2. 转换为BPMN XML加载到编辑器
 * 3. 保存时将BPMN XML转换回Flowable JSON格式
 * 4. 与j前端 /flowhost/#/editor/{id} 功能100%对齐
 *
 * 数据流程：
 * - 加载: Flowable JSON -> flowableJsonToBpmnXml -> BPMN XML -> 编辑器
 * - 保存: 编辑器 -> BPMN XML -> bpmnXmlToFlowableJson -> Flowable JSON
 */
import { defineOptions } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ref, onMounted, h } from 'vue';
import {
  NCard,
  NButton,
  NSpace,
  NAlert,
  NSpin,
  NModal,
  NInput,
  NForm,
  NFormItem,
  useMessage,
  useDialog,
  NGrid,
  NGi,
  NSwitch,
} from 'naive-ui';
import Icon from '@/components/common/Icon.vue';
import BpmnEditor from '@/components/workflow/BpmnEditor.vue';
import { fetchModelDetail, fetchDeployModel } from '@/service/api/workflow/model';
import {
  fetchModelEditorJson,
  fetchSaveModelEditorJson,
  type FlowableEditorJson
} from '@/service/api/workflow/model';
import { flowableJsonToBpmnXml, bpmnXmlToFlowableJson } from '@/components/workflow/utils';

defineOptions({ name: 'BusinessDiagram' });

const route = useRoute();
const router = useRouter();
const message = useMessage();
const dialog = useDialog();

// ==================== 状态 ====================

/** 流程定义ID（也作为模型ID使用） */
const definitionId = ref(route.query.definitionId as string || '');

/** 流程名称 */
const processName = ref(route.query.name as string || '新流程');

/** 加载状态 */
const loading = ref(false);

/** 保存状态 */
const saving = ref(false);

/** 部署状态 */
const deploying = ref(false);

/** BPMN XML */
const bpmnXml = ref('');

/** 是否已加载 */
const hasLoaded = ref(false);

/** 编辑器引用 */
const editorRef = ref<InstanceType<typeof BpmnEditor> | null>(null);

/** 流程Key */
const processKey = ref('');

/** 流程描述 */
const processDescription = ref('');

/** 原始Flowable编辑器JSON数据（用于保存） */
const originalFlowableJson = ref<FlowableEditorJson | null>(null);

// ==================== 方法 ====================

/**
 * 加载流程定义详情
 * 获取流程基本信息用于显示
 */
async function loadProcessDetail() {
  if (!definitionId.value) {
    message.warning('缺少流程定义ID');
    return null;
  }

  try {
    const data = await fetchModelDetail(definitionId.value);
    if (data) {
      processName.value = data.name || processName.value;
      processKey.value = data.key || '';
      processDescription.value = data.description || '';
      return data;
    }
    return null;
  } catch {
    message.error('加载流程详情失败');
    return null;
  }
}

/**
 * 加载Flowable编辑器JSON格式的流程图数据
 * 对应j前端 getModelEditorJson 方法
 * j前端接口: GET /flowable/rest/models/{modelId}/editor/json
 *
 * @returns Flowable编辑器JSON数据
 */
async function loadFlowableEditorJson(): Promise<FlowableEditorJson | null> {
  if (!definitionId.value) {
    return null;
  }

  try {
    const data = await fetchModelEditorJson(definitionId.value);
    if (data) {
      console.log('加载Flowable编辑器JSON成功:', data);
      return data;
    }
    return null;
  } catch (error) {
    console.error('加载Flowable编辑器JSON失败:', error);
    return null;
  }
}

/**
 * 初始化加载
 * 加载流程详情和Flowable编辑器JSON，然后转换为BPMN XML
 */
async function initializeData() {
  if (!definitionId.value) {
    message.warning('缺少流程定义ID');
    return;
  }

  loading.value = true;
  try {
    // 1. 并行加载流程详情和Flowable编辑器JSON
    const [detailData, editorJsonData] = await Promise.all([
      loadProcessDetail(),
      loadFlowableEditorJson()
    ]);

    // 2. 如果有Flowable编辑器JSON，则转换为BPMN XML
    if (editorJsonData && editorJsonData.model) {
      console.log('检测到Flowable JSON格式，开始转换...');
      originalFlowableJson.value = editorJsonData;

      // 将Flowable JSON转换为BPMN XML
      const xml = flowableJsonToBpmnXml(editorJsonData.model);
      bpmnXml.value = xml;
      console.log('Flowable JSON转换为BPMN XML成功');

      // 如果有流程名称，使用编辑器JSON中的名称
      if (editorJsonData.name) {
        processName.value = editorJsonData.name;
      }
    } else {
      // 如果没有编辑器JSON，使用默认模板
      console.log('未检测到Flowable JSON，使用默认模板');
      bpmnXml.value = getDefaultBpmnTemplate();
      originalFlowableJson.value = null;
    }

    hasLoaded.value = true;
  } catch (error) {
    console.error('加载流程数据失败:', error);
    message.error('加载流程数据失败');
    bpmnXml.value = getDefaultBpmnTemplate();
    originalFlowableJson.value = null;
    hasLoaded.value = true;
  } finally {
    loading.value = false;
  }
}

/**
 * 获取默认BPMN模板
 * 创建一个包含开始事件的空白流程
 */
function getDefaultBpmnTemplate(): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL"
                 xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI"
                 xmlns:dc="http://www.omg.org/spec/DD/20100524/DC"
                 xmlns:di="http://www.omg.org/spec/DD/20100524/DI"
                 xmlns:flowable="http://flowable.org/bpmn"
                 id="Definitions_${definitionId.value}"
                 targetNamespace="http://flowable.org/test">
  <bpmn:process id="Process_${definitionId.value}"
                 isExecutable="true"
                 name="${processName.value}">
    <bpmn:startEvent id="StartEvent_1" name="开始事件" />
  </bpmn:process>
  <bpmndi:BPMNDiagram id="BPMNDiagram_1">
    <bpmndi:BPMNPlane id="BPMNPlane_1" bpmnElement="Process_${definitionId.value}">
      <bpmndi:BPMNShape id="StartEvent_1_di" bpmnElement="StartEvent_1">
        <dc:Bounds x="150" y="80" width="36" height="36" />
        <bpmndi:BPMNLabel>
          <dc:Bounds x="152" y="123" width="32" height="14" />
        </bpmndi:BPMNLabel>
      </bpmndi:BPMNShape>
    </bpmndi:BPMNPlane>
  </bpmndi:BPMNDiagram>
</bpmn:definitions>`;
}

/**
 * 保存流程图
 * 将BPMN XML转换回Flowable JSON格式并保存
 * 对应j前端 saveModelEditorJson 方法
 * j前端接口: PUT /flowable/rest/models/{modelId}/editor/json
 */
async function handleSave() {
  if (!editorRef.value) {
    message.warning('编辑器未初始化');
    return;
  }

  saving.value = true;
  try {
    // 1. 获取编辑器中的BPMN XML
    const xml = await editorRef.value.getXml();
    if (!xml) {
      message.error('获取流程XML失败');
      return;
    }

    // 2. 将BPMN XML转换为Flowable JSON格式
    console.log('开始转换BPMN XML为Flowable JSON...');
    const flowableJsonStr = bpmnXmlToFlowableJson(xml);
    const flowableJson = JSON.parse(flowableJsonStr);

    // 3. 构建完整的Flowable编辑器JSON
    const editorJson: FlowableEditorJson = {
      modelId: definitionId.value,
      name: processName.value,
      model: flowableJson
    };

    // 4. 调用旧版API保存Flowable JSON格式
    await fetchSaveModelEditorJson(definitionId.value, editorJson);
    console.log('Flowable JSON保存成功');

    // 5. 同时保存BPMN XML（如果后端支持）
    try {
      // 这里可以同时保存BPMN XML到新接口，作为备份
      // await fetchSaveModelXml(definitionId.value, xml);
    } catch {
      console.warn('保存BPMN XML失败，但Flowable JSON已保存成功');
    }

    message.success('保存成功');
  } catch (error) {
    console.error('保存失败:', error);
    message.error('保存失败');
  } finally {
    saving.value = false;
  }
}

/**
 * 发布/部署流程
 * 保存并部署流程到Flowable引擎
 */
/**
 * 确认并部署（带版本号确认框）
 */
async function confirmAndDeploy() {
  if (!definitionId.value) {
    message.warning('缺少流程定义ID');
    return;
  }

  let currentVersion = 0;
  try {
    const res: any = await fetchModelDetail(definitionId.value);
    const model = res?.data ?? res;
    currentVersion = model?.procVersion ?? model?.version ?? 0;
  } catch {
    // 查失败不阻塞
  }

  const newVersion = currentVersion + 1;

  dialog.warning({
    title: '确认部署',
    content: () =>
      h('div', {}, [
        h('p', { style: { marginBottom: '8px' } }, `即将为流程「${processName.value}」创建新版本：`),
        h('p', { style: { marginLeft: '16px', color: '#999', fontSize: '14px' } },
          `v${currentVersion} → v${newVersion}`),
        h('p', { style: { marginTop: '12px', color: '#e6a23c' } },
          '发布后，旧版本流程实例不受影响。')
      ]),
    positiveText: '确认部署',
    negativeText: '取消',
    onPositiveClick: () => handleDeploy()
  });
}

/**
 * 部署流程（内部方法，由 confirmAndDeploy 调用）
 */
async function handleDeploy() {
  if (!definitionId.value) {
    message.warning('缺少流程定义ID');
    return;
  }

  deploying.value = true;
  try {
    // 1. 先保存
    await handleSave();

    // 2. 然后部署
    const res: any = await fetchDeployModel(definitionId.value);
    const result: any = res?.data ?? res;
    if (result?.skipped) {
      message.warning(result.message || '流程内容无变化，已跳过部署');
    } else {
      message.success(`部署成功（v${result?.newVersion ?? '?'}）`);
      if (result?.newModelId) {
        definitionId.value = String(result.newModelId);
      }
    }
  } catch {
    message.error('部署失败');
  } finally {
    deploying.value = false;
  }
}

/**
 * 返回列表
 * 关闭当前页面返回到流程定义列表
 */
function handleBack() {
  router.push('/workflow/definition');
}

/**
 * 刷新页面
 * 重新加载流程数据
 */
function handleRefresh() {
  hasLoaded.value = false;
  initializeData();
}

/**
 * 下载XML文件
 * 导出当前流程图为BPMN XML文件
 */
function handleDownload() {
  if (editorRef.value) {
    editorRef.value.downloadXml();
    message.success('XML下载已触发');
  }
}

// ==================== 生命周期 ====================

onMounted(() => {
  if (definitionId.value) {
    initializeData();
  }
});
</script>

<template>
  <div class="business-diagram-container">
    <!-- 顶部工具栏 -->
    <NCard size="small" class="toolbar" :bordered="false">
      <div class="toolbar-content">
        <div class="toolbar-left">
          <NButton quaternary @click="handleBack" :aria-label="$t('common.ariaLabel.back')">
            <template #icon>
              <Icon icon="material-symbols:arrow-back" aria-hidden="true" />
            </template>
            返回
          </NButton>
          <div class="toolbar-title">
            <Icon icon="material-symbols:account-tree" aria-hidden="true" />
            <span class="title-text">业务图编辑器</span>
            <span v-if="processName" class="process-name">{{ processName }}</span>
          </div>
        </div>
        <NSpace>
          <NButton @click="handleDownload">
            <template #icon>
              <Icon icon="material-symbols:download" aria-hidden="true" />
            </template>
            下载XML
          </NButton>
          <NButton @click="handleRefresh">
            <template #icon>
              <Icon icon="material-symbols:refresh" aria-hidden="true" />
            </template>
            刷新
          </NButton>
          <NButton :loading="saving" @click="handleSave">
            <template #icon>
              <Icon icon="material-symbols:save" aria-hidden="true" />
            </template>
            保存
          </NButton>
          <NButton type="primary" :loading="deploying" :disabled="!definitionId" @click="confirmAndDeploy">
            <template #icon>
              <Icon icon="material-symbols:publish" aria-hidden="true" />
            </template>
            部署
          </NButton>
        </NSpace>
      </div>
    </NCard>

    <!-- 提示信息 -->
    <NAlert type="info" :show-icon="true" class="info-alert" v-if="definitionId">
      <template #header>
        业务图编辑器说明
      </template>
      <div class="alert-content">
        <p>使用业务图编辑器设计流程图，包括开始事件、结束事件、用户任务、排他网关、并行网关等BPMN元素。</p>
        <p class="tip">拖拽左侧工具栏的元素到画布中设计流程，右侧属性面板可设置节点属性。保存后点击"部署"使流程生效。</p>
      </div>
    </NAlert>

    <!-- 编辑器区域 -->
    <div class="editor-wrapper">
      <NSpin :show="loading" description="正在加载流程图...">
        <NCard :bordered="false" class="editor-card" body-style="padding: 0; height: 100%;">
          <!-- 加载完成后显示编辑器 -->
          <template v-if="hasLoaded && definitionId">
            <BpmnEditor
              ref="editorRef"
              :xml="bpmnXml"
              :process-name="processName"
              :show-toolbar="true"
              :show-properties-panel="false"
              :show-flowable-properties="true"
              @save="handleSave"
            />
          </template>
          <!-- 未指定流程定义ID时显示提示 -->
          <template v-else-if="!definitionId">
            <div class="empty-state">
              <Icon icon="material-symbols:warning" :size="48" class="empty-icon" aria-hidden="true" />
              <p class="empty-text">缺少流程定义ID</p>
              <p class="empty-tip">请从流程定义列表进入业务图编辑器</p>
              <NButton type="primary" @click="handleBack">
                返回流程定义列表
              </NButton>
            </div>
          </template>
          <!-- 加载中状态 -->
          <template v-else>
            <div class="loading-state">
              <NSpin :show="true" description="正在加载流程图数据..." />
            </div>
          </template>
        </NCard>
      </NSpin>
    </div>
  </div>
</template>

<style scoped>
/* 主容器布局 */
.business-diagram-container {
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 12px;
  background: var(--n-color);
}

/* 工具栏样式 */
.toolbar {
  flex-shrink: 0;
}

.toolbar-content {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.toolbar-left {
  display: flex;
  align-items: center;
  gap: 16px;
}

.toolbar-title {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-left: 16px;
  border-left: 1px solid var(--n-border-color);
}

.title-text {
  font-size: 16px;
  font-weight: 500;
  color: var(--n-text-color-1);
}

.process-name {
  font-size: 14px;
  color: var(--n-text-color-3);
}

/* 提示信息样式 */
.info-alert {
  flex-shrink: 0;
}

.alert-content {
  line-height: 1.8;
}

.alert-content .tip {
  color: var(--n-text-color-3);
  font-size: 13px;
  margin-top: 4px;
}

.deploy-confirm {
  padding: 8px 0;
}

.deploy-confirm .tip {
  color: var(--n-text-color-3);
  font-size: 12px;
  margin-top: 8px;
}

/* 编辑器区域样式 */
.editor-wrapper {
  flex: 1;
  min-height: 0;
}

.editor-card {
  height: 100%;
}

/* 空状态样式 */
.empty-state {
  height: 100%;
  min-height: 400px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.empty-icon {
  color: var(--n-warning-color);
}

.empty-text {
  font-size: 18px;
  font-weight: 500;
  color: var(--n-text-color-1);
}

.empty-tip {
  font-size: 14px;
  color: var(--n-text-color-3);
}

/* 加载状态样式 */
.loading-state {
  height: 100%;
  min-height: 400px;
  display: flex;
  justify-content: center;
  align-items: center;
  background: var(--hover-bg-color);
  border-radius: 8px;
}
</style>
