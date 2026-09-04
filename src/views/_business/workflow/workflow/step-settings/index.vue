<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useMessage } from 'naive-ui';

import ProcessDefSet from '../settings/definitionConfig/ProcessDefSet.vue';

defineOptions({ name: 'StepSettings' });

const route = useRoute();
const router = useRouter();
const message = useMessage();

const modelId = computed(() => String(route.query.definitionId || route.query.modelId || ''));
const flowId = computed(() => String(route.query.flowId || modelId.value));
const procId = computed(() => String(route.query.procId || route.query.flowId || modelId.value));
const procVersion = computed(() => Number(route.query.procVersion) || 0);
const modelKey = computed(() => String(route.query.modelKey || ''));

const visible = ref(true);

// 20260728-修复：只在首次挂载时检查 modelId，避免点其他 tab 路由变化时被重复提示。
// 切 tab 时路由 query 可能在重新计算中瞬时为空，触发误报。
onMounted(() => {
  if (!modelId.value) {
    message.warning('缺少流程定义ID');
  }
});

function handleVisibleChange(val: boolean) {
  visible.value = val;
  if (!val) {
    router.back();
  }
}

function handleSaveSuccess() {
  message.success('步骤设置保存成功');
}
</script>

<template>
  <div class="step-settings-page">
    <ProcessDefSet
      v-if="modelId"
      :visible="visible"
      :flow-id="flowId"
      :model-id="modelId"
      :proc-id="procId"
      :proc-version="procVersion"
      :model-key="modelKey"
      @update:visible="handleVisibleChange"
      @success="handleSaveSuccess"
    />
  </div>
</template>

<style scoped>
.step-settings-page {
  height: 100%;
  overflow: auto;
  min-width: 1280px;
  max-width: 100%;
  width: 100%;
  box-sizing: border-box;
}
</style>
