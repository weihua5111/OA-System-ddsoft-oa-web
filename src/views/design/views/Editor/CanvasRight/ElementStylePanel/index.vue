<script lang="ts" setup>
import { computed, defineAsyncComponent, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { ElMessage } from 'element-plus';
import { useMainStore, useTemplatesStore } from '@/views/design/store';
import { ElementNames } from '@/views/design/types/elements';
import useCanvas from '@/views/design/views/Canvas/useCanvas';

// 20260810-陈伟华-性能优化：9 个 StylePanel 改为 defineAsyncComponent。
// 原因：用户在画布上点选不同元素时，才需要相应类型的 StylePanel。
// 静态 import 会让首次进入编辑器就把 Textbox/Image/Path/Circle/Line/
// QRCode/BarCode/Group/BusinessContainer 全部打包并解析，
// 体积大、首屏慢。改为异步后，只有真正选中对应元素时才下载对应 chunk。
const TextboxStylePanel = defineAsyncComponent(() => import('./TextboxStylePanel.vue'));
const ImageStylePanel = defineAsyncComponent(() => import('./ImageStylePanel.vue'));
const PathStylePanel = defineAsyncComponent(() => import('./PathStylePanel.vue'));
const CircleStylePanel = defineAsyncComponent(() => import('./CircleStylePanel.vue'));
const LineStylePanel = defineAsyncComponent(() => import('./LineStylePanel.vue'));
const QRCodeStylePanel = defineAsyncComponent(() => import('./QRCodeStylePanel.vue'));
const BarCodeStylePanel = defineAsyncComponent(() => import('./BarCodeStylePanel.vue'));
const GroupStylePanel = defineAsyncComponent(() => import('./GroupStylePanel.vue'));
const BusinessContainerStylePanel = defineAsyncComponent(() => import('./BusinessContainerStylePanel.vue'));

const panelMap = {
  [ElementNames.TEXTBOX]: TextboxStylePanel,
  [ElementNames.TEXT]: TextboxStylePanel,
  [ElementNames.ITEXT]: TextboxStylePanel,
  [ElementNames.INPUTTEXT]: TextboxStylePanel,
  [ElementNames.VERTICALTEXT]: TextboxStylePanel,
  [ElementNames.ARCTEXT]: TextboxStylePanel,
  [ElementNames.IMAGE]: ImageStylePanel,
  [ElementNames.SVGIMAGE]: ImageStylePanel,
  [ElementNames.CROPIMAGE]: ImageStylePanel,
  [ElementNames.PATH]: PathStylePanel,
  [ElementNames.RECT]: PathStylePanel,
  [ElementNames.ELLIPSE]: PathStylePanel,
  [ElementNames.POLYLINE]: PathStylePanel,
  [ElementNames.CIRCLE]: CircleStylePanel,
  [ElementNames.LINE]: LineStylePanel,
  [ElementNames.ARROW]: LineStylePanel,
  [ElementNames.QRCODE]: QRCodeStylePanel,
  [ElementNames.BARCODE]: BarCodeStylePanel,
  [ElementNames.GROUP]: GroupStylePanel,
  [ElementNames.ACTIVE]: GroupStylePanel,
  [ElementNames.BUSINESS_CONTAINER]: BusinessContainerStylePanel,
  businesscontainer: BusinessContainerStylePanel // 兼容小写类型
};

const mainStore = useMainStore();
const templatesStore = useTemplatesStore();
const { canvasObject } = storeToRefs(mainStore);

// 元素名称
const elementName = ref('');

// 20260111-当前页面ID（用于预览URL）
const pageId = computed(() => {
  const currentTemplate = templatesStore.currentTemplate;
  return currentTemplate?.id || '';
});

// 20260111-复制页面ID
const copyPageId = async () => {
  if (pageId.value) {
    try {
      await navigator.clipboard.writeText(pageId.value);
      ElMessage.success('页面ID已复制');
    } catch (e) {
      // 降级方案
      const input = document.createElement('input');
      input.value = pageId.value;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      ElMessage.success('页面ID已复制');
    }
  }
};

// 监听选中元素变化，同步名称
watch(
  () => canvasObject.value,
  newObj => {
    if (newObj) {
      elementName.value = (newObj as any).layer || (newObj as any).id || '';
    } else {
      elementName.value = '';
    }
  },
  { immediate: true }
);

// 更新元素名称 - 同步到 canvas 对象和图层面板
const updateElementName = () => {
  if (!canvasObject.value) return;

  const [canvas] = useCanvas();
  if (!canvas) return;

  // 更新 canvas 对象的 layer 属性
  (canvasObject.value as any).layer = elementName.value;

  // 触发画布重绘
  canvas.requestRenderAll();

  // 保存到模板
  // templatesStore.modifedElement(canvasObject.value, { layer: elementName.value })
};

const currentPanelComponent = computed(() => {
  if (!canvasObject.value) return null;
  const canvasType = canvasObject.value.name ? canvasObject.value.name : canvasObject.value.type;
  // 先尝试原始名称匹配（如 BusinessContainer），再尝试小写匹配
  return panelMap[canvasType as keyof typeof panelMap] || panelMap[canvasType.toLowerCase() as keyof typeof panelMap];
});
</script>

<template>
  <div class="element-style-panel">
    <!-- 2026-10-03 chenweihua：外观tab精致化重构 - 优化整体容器结构 -->
    <div class="style-panel-container">
      <!-- 元素名称输入框 -->
      <div v-if="canvasObject" class="element-name-row">
        <ElInput
          v-model="elementName"
          placeholder="元素名称"
          size="small"
          @blur="updateElementName"
          @keyup.enter="updateElementName"
        />
      </div>
      <!-- 20260111-显示页面ID，方便预览和调试 -->
      <div v-if="canvasObject" class="element-id-row">
        <span class="id-label">页面ID:</span>
        <span
          class="id-value"
          title="点击复制"
          role="button"
          tabindex="0"
          @click="copyPageId"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          {{ pageId }}
        </span>
      </div>
      <component :is="currentPanelComponent"></component>
    </div>
  </div>
</template>

<style lang="scss" scoped>
// 2026-10-03 chenweihua：外观tab精致化重构 - 统一面板容器样式
.element-style-panel {
  // 2026-10-03 chenweihua：统一紧凑布局，减少冗余间距
  padding: 0;

  .style-panel-container {
    // 2026-10-03 chenweihua：增加内部边距，营造呼吸感
    padding: 12px 14px;
  }

  .element-name-row {
    margin-bottom: 10px;

    :deep(.el-input) {
      .el-input__inner {
        font-size: 13px;
        // 2026-10-03 chenweihua：输入框圆角统一
        border-radius: 6px;
      }
    }
  }

  // 20260111-页面ID显示样式
  .element-id-row {
    margin-bottom: 12px;
    display: flex;
    align-items: center;
    font-size: 12px;
    color: #999;

    .id-label {
      margin-right: 4px;
    }

    .id-value {
      color: #666;
      cursor: pointer;
      padding: 2px 6px;
      background: #f5f5f5;
      border-radius: 3px;
      font-family: monospace;

      &:hover {
        background: #e8e8e8;
        color: #409eff;
      }
    }
  }
}
</style>
