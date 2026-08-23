<script setup lang="ts">
/**
 * 会话管理主页
 * 功能：
 * - 左侧会话列表（支持按设备类型筛选）
 * - 右侧会话配置
 * - 一键强制下线功能
 * - 会话安全策略配置
 */
import { ref, shallowRef, onMounted } from 'vue';
import {
  NCard,
  NButton,
  NGrid,
  NGridItem,
  NSpin,
  NTabs,
  NTabPane,
  useMessage
} from 'naive-ui';
import { useI18n } from 'vue-i18n';
import SessionList from './SessionList.vue';
import SessionConfig from './SessionConfig.vue';

defineOptions({ name: 'SessionIndex' });

const { t } = useI18n();
const message = useMessage();

const loading = ref(false);
const activeTab = ref('list');

function handleTabChange(tab: string) {
  activeTab.value = tab;
}

onMounted(() => {
  loading.value = false;
});
</script>

<template>
  <div class="session-container">
    <NCard :bordered="false" class="session-card">
      <template #header>
        <div class="card-header">
          <span class="header-title">
            <i class="i-tabler:devices text-xl mr-2" />
            {{ t('page.session.title') || '会话管理' }}
          </span>
        </div>
      </template>

      <NTabs v-model:value="activeTab" type="line" animated @update:value="handleTabChange">
        <NTabPane name="list" :tab="t('page.session.sessionList') || '会话列表'">
          <SessionList />
        </NTabPane>
        <NTabPane name="config" :tab="t('page.session.sessionConfig') || '会话配置'">
          <SessionConfig />
        </NTabPane>
      </NTabs>
    </NCard>
  </div>
</template>

<style scoped lang="scss">
.session-container {
  height: 100%;
  padding: 16px;
}

.session-card {
  height: 100%;

  :deep(.n-card__content) {
    height: calc(100% - 60px);
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;

  .header-title {
    display: flex;
    align-items: center;
    font-size: 18px;
    font-weight: 600;
    color: #34365f;
  }
}

:deep(.n-tabs-pane-wrapper) {
  flex: 1;
  overflow: hidden;
}

:deep(.n-tab-pane) {
  height: 100%;
  overflow: auto;
  padding-top: 8px;
}
</style>
