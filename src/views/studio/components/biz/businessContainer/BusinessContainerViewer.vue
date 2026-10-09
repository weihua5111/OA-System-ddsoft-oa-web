<!--
  20261006-chenweihua
  BusinessContainerViewer — 业务容器分发器
  轻量级 type -> viewer 映射，替代 design/editor 中 746 行的全量注册表
  按类型动态分发到对应 viewer，不耦合具体业务
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * BusinessContainerViewer — 业务容器分发器
 * 按 config.type 动态映射到对应 viewer 组件
 *
 * 20261009-chenweihua：viewer 映射抽取至 viewerRegistry.ts，
 * 新增组件只需在注册表追加一行，分发器无需改动，符合开闭原则。
 */
import { computed, defineAsyncComponent } from 'vue';
import type { BusinessComponentConfig } from '../../../types/business';
import PanelHeader from '../shared/PanelHeader.vue';
import { viewerRegistry } from './viewerRegistry';

interface Props {
  config: BusinessComponentConfig;
  width?: number;
  height?: number;
  /**
   * 20261008-chenweihua：是否可交互。
   * 由画布按「编辑态 / 预览态」透传（对齐 BanShiTongViewer 的同名口径），
   * 只有真正带表单的 viewer 会消费它；其余 viewer 收到也会忽略。
   */
  interactive?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  width: 400,
  height: 300,
  interactive: false
});

/** 从集中注册表解析对应 viewer（异步按需加载） */
const resolvedViewer = computed(() => {
  const loader = viewerRegistry[props.config.type];
  if (!loader) return null;
  return defineAsyncComponent({
    loader,
    delay: 0,
    timeout: 10000
  });
});
</script>

<template>
  <div class="business-container-viewer">
    <!--
      2026-10-07 chenweihua
      businessContainer 自身渲染：带统一标题栏（PanelHeader）+ 内容区。
      之前缺少该分支，落到 fallback，导致标题设置后画布不可见。
    -->
    <div v-if="config.type === 'businessContainer'" class="bc-root">
      <PanelHeader
        :title="config.title"
        :show-title="config.showBuiltinTitle !== false"
        :more="config.builtinMore"
        :config="config"
      />
      <div class="bc-root__body">
        <div class="bc-root__placeholder">
          <i class="i-lucide-box" />
          <span>业务容器</span>
        </div>
      </div>
    </div>

    <component
      :is="resolvedViewer"
      v-else-if="resolvedViewer"
      :config="config"
      :width="width"
      :height="height"
      :interactive="interactive"
    />
    <div v-else class="business-container-viewer__fallback">
      <i class="i-lucide-box" />
      <span>业务容器: {{ config.type }}</span>
    </div>
  </div>
</template>

<style scoped>
.business-container-viewer {
  width: 100%;
  height: 100%;
}

/* businessContainer 自身根：纵向弹性布局，标题栏固定高度，内容区自适应 */
.bc-root {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  background: #fff;
  border-radius: 8px;
  overflow: hidden;
}
.bc-root__body {
  flex: 1;
  min-height: 0;
  overflow: auto;
}
.bc-root__placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  height: 100%;
  color: #9ca3af;
}
.bc-root__placeholder i {
  width: 24px;
  height: 24px;
}

.business-container-viewer__fallback {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  height: 100%;
  color: #9ca3af;
  background: #f9fafb;
  border-radius: 8px;
}
.business-container-viewer__fallback i {
  width: 32px;
  height: 32px;
}
</style>
