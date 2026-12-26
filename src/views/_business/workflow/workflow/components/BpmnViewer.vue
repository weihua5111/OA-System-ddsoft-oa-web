<script setup lang="ts">
/**
 * BPMN流程图查看器组件
 * 用于渲染和查看BPMN流程图
 *
 * @description 基于bpmn-js实现流程图展示和下载
 */
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { NButton, NCard, NIcon, NSpace, NSpin, useMessage } from 'naive-ui';
import { DownloadOutline, ImageOutline } from '@vicons/ionicons5';
import { $t } from '@/locales';

interface Props {
  definitionId?: string;
  xml?: string;
  readOnly?: boolean;
  showToolbar?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  definitionId: '',
  xml: '',
  readOnly: true,
  showToolbar: true
});

const emit = defineEmits<{
  'xml-change': [xml: string];
  'import-done': [];
  'view-change': [];
}>();

const message = useMessage();

const loading = ref(false);
const canvasRef = ref<HTMLElement | null>(null);
const containerRef = ref<HTMLElement | null>(null);

let bpmnModeler: any = null;
let eventBus: any = null;
const currentXml = ref('');

async function initBpmnViewer() {
  if (!canvasRef.value) return;

  try {
    loading.value = true;
    // bpmn-js/lib/Modeler 为 default 导出（CJS），不能按命名导出 BpmnModeler 解构
    const ModelerModule = await import('bpmn-js/lib/Modeler');
    const Modeler = ModelerModule.default;

    bpmnModeler = new Modeler({
      container: canvasRef.value,
      keyboard: { bindTo: document },
      propertiesPanel: {
        parent: '#js-properties-panel'
      }
    });

    eventBus = bpmnModeler.get('eventBus');

    eventBus.on('shape.added', () => emit('view-change'));
    eventBus.on('connection.added', () => emit('view-change'));

    if (props.xml) {
      await bpmnViewerImportXML(props.xml);
    }

    emit('import-done');
  } catch (error) {
    console.error('Failed to initialize BPMN viewer:', error);
    message.error('流程图加载失败');
  } finally {
    loading.value = false;
  }
}

async function bpmnViewerImportXML(xml: string) {
  if (!bpmnModeler) return;
  try {
    await bpmnModeler.importXML(xml);
    zoomToFit();
  } catch (error) {
    console.error('Failed to import XML:', error);
  }
}

function zoomToFit() {
  if (!bpmnModeler) return;
  const canvas = bpmnModeler.get('canvas');
  canvas.zoom('fit-viewport');
}

function downloadBpmn() {
  if (!bpmnModeler) return;
  bpmnModeler.saveXML({ format: true }, (err: any, xml: string) => {
    if (err) {
      message.error('导出失败');
      return;
    }
    const blob = new Blob([xml], { type: 'application/xml' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'diagram.bpmn';
    link.click();
    URL.revokeObjectURL(url);
    emit('xml-change', xml);
  });
}

function downloadSvg() {
  if (!bpmnModeler) return;
  bpmnModeler.saveSVG((err: any, svg: string) => {
    if (err) {
      message.error('导出失败');
      return;
    }
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'diagram.svg';
    link.click();
    URL.revokeObjectURL(url);
  });
}

function destroyBpmnViewer() {
  if (bpmnModeler) {
    bpmnModeler.destroy();
    bpmnModeler = null;
  }
}

watch(
  () => props.xml,
  newXml => {
    if (newXml && bpmnModeler) {
      bpmnViewerImportXML(newXml);
    }
  }
);

onMounted(async () => {
  await nextTick();
  await initBpmnViewer();
});

onBeforeUnmount(() => {
  destroyBpmnViewer();
});

defineExpose({ zoomToFit, downloadBpmn, downloadSvg, getModeler: () => bpmnModeler });
</script>

<template>
  <NCard class="bpmn-viewer-card" content-class="bpmn-viewer-content">
    <template #header>
      <NSpace v-if="showToolbar">
        <NButton size="small" @click="zoomToFit">
          <template #icon>
            <Icon icon="ion:-fullscreen-outline" aria-hidden="true" />
          </template>
          {{ $t('workflow.bpmn.fitView') }}
        </NButton>
        <NButton size="small" @click="downloadBpmn">
          <template #icon>
            <NIcon aria-hidden="true"><DownloadOutline /></NIcon>
          </template>
          {{ $t('workflow.bpmn.downloadBpmn') }}
        </NButton>
        <NButton size="small" @click="downloadSvg">
          <template #icon>
            <NIcon aria-hidden="true"><ImageOutline /></NIcon>
          </template>
          {{ $t('workflow.bpmn.downloadSvg') }}
        </NButton>
      </NSpace>
    </template>

    <NSpin :show="loading">
      <div ref="containerRef" class="bpmn-container">
        <div ref="canvasRef" class="bpmn-canvas" />
        <div id="js-properties-panel" class="bpmn-properties-panel" />
      </div>
    </NSpin>
  </NCard>
</template>
