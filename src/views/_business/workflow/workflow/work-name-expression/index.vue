<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NAlert, NButton, NCard, NSpace, useMessage } from 'naive-ui';
import Icon from '@/components/common/Icon.vue';
import { $t } from '@/locales';
import NumberConfig from '../settings/definitionConfig/components/NumberConfig.vue';

defineOptions({ name: 'WorkNameExpression' });

const route = useRoute();
const router = useRouter();
const message = useMessage();

const modelId = computed(() => String(route.query.definitionId || route.query.modelId || ''));
const flowId = computed(() => String(route.query.flowId || modelId.value));

function handleBack() {
  router.back();
}

function handleSaved() {
  message.success('名称表达式保存成功');
}
</script>

<template>
  <div class="work-name-expression-page">
    <NCard :bordered="false" class="header-card">
      <div class="header-bar">
        <div class="header-left">
          <NButton quaternary :aria-label="$t('common.ariaLabel.back')" @click="handleBack">
            <template #icon>
              <Icon icon="material-symbols:arrow-back" aria-hidden="true" />
            </template>
            返回
          </NButton>
          <span class="header-title">名称表达式</span>
        </div>
        <NSpace>
          <NButton @click="router.go(0)">
            <template #icon>
              <Icon icon="material-symbols:refresh" aria-hidden="true" />
            </template>
            刷新
          </NButton>
        </NSpace>
      </div>
    </NCard>

    <NAlert v-if="!modelId" type="warning" show-icon class="missing-id-alert">
      缺少流程定义ID，请从流程定义列表进入“名称表达式”。
    </NAlert>

    <NCard v-else :bordered="false" class="content-card">
      <NumberConfig :flow-id="flowId" :model-id="modelId" @success="handleSaved" />
    </NCard>
  </div>
</template>

<style scoped>
.work-name-expression-page {
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.header-card,
.content-card {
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
