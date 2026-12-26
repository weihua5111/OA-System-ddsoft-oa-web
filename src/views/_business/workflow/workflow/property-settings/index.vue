<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NAlert, NButton, NCard, NSpace, useMessage } from 'naive-ui';
import Icon from '@/components/common/Icon.vue';
import { $t } from '@/locales';
// 使用完整版 ProcessDefSet（13个Tab），对应j前端 setAttribute 方法
import ProcessDefSet from '../settings/definitionConfig/ProcessDefSet.vue';

defineOptions({ name: 'ProcessPropertySettings' });

const route = useRoute();
const router = useRouter();
const message = useMessage();

const modelId = computed(() => String(route.query.definitionId || route.query.modelId || ''));
const flowId = computed(() => String(route.query.flowId || modelId.value));
const procId = computed(() => String(route.query.procId || route.query.flowId || modelId.value));
const modelKey = computed(() => String(route.query.modelKey || route.query.key || ''));

const visible = ref(true);

watch(
  modelId,
  val => {
    if (!val) {
      message.warning('缺少流程定义ID');
    }
  },
  { immediate: true }
);

function handleBack() {
  router.back();
}

function handleVisibleChange(val: boolean) {
  visible.value = val;
  if (!val) {
    router.back();
  }
}

function handleSaveSuccess() {
  message.success('属性设置保存成功');
}
</script>

<template>
  <div class="property-settings-page">
    <NCard :bordered="false" class="header-card">
      <div class="header-bar">
        <div class="header-left">
          <NButton quaternary :aria-label="$t('common.ariaLabel.back')" @click="handleBack">
            <template #icon>
              <Icon icon="material-symbols:arrow-back" aria-hidden="true" />
            </template>
            返回
          </NButton>
          <span class="header-title">属性设置</span>
        </div>
        <NSpace>
          <NButton @click="visible = true">
            <template #icon>
              <Icon icon="material-symbols:refresh" aria-hidden="true" />
            </template>
            刷新
          </NButton>
        </NSpace>
      </div>
    </NCard>

    <NAlert v-if="!modelId" type="warning" show-icon class="missing-id-alert">
      缺少流程定义ID，请从流程定义列表进入“属性设置”。
    </NAlert>

    <ProcessDefSet
      v-if="modelId"
      :visible="visible"
      :flow-id="flowId"
      :model-id="modelId"
      :proc-id="procId"
      :model-key="modelKey"
      @update:visible="handleVisibleChange"
      @success="handleSaveSuccess"
    />
  </div>
</template>

<style scoped>
.property-settings-page {
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.header-card {
  border-radius: 8px;
}

.header-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.header-title {
  font-size: 16px;
  font-weight: 500;
}

.missing-id-alert {
  margin-top: 8px;
}
</style>
