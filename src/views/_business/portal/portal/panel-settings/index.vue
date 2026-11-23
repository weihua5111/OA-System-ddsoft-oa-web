<script setup lang="ts">
/**
 * 面板设置主页
 */
import { onMounted, ref } from 'vue';
import { NButton, NCard, NDataTable, NIcon, NSpace, useMessage } from 'naive-ui';
import { AddOutline } from '@vicons/ionicons5';
import { $t } from '@/locales';
import PanelContainer from '../components/PanelContainer.vue';
import SettingList from './components/SettingList.vue';
import AppPanelConfig from './components/AppPanelConfig.vue';
import AddSettingModal from './components/AddSettingModal.vue';

const message = useMessage();

// 状态
const activeTab = ref('list');
const showAddModal = ref(false);
const editingSetting = ref<any>(null);

// 方法
function handleAdd() {
  editingSetting.value = null;
  showAddModal.value = true;
}

function handleEdit(record: any) {
  editingSetting.value = record;
  showAddModal.value = true;
}

function handleDelete(id: string) {
  // 删除逻辑
  message.success($t('common.deleteSuccess'));
}

function handleModalClose() {
  showAddModal.value = false;
  editingSetting.value = null;
}

function handleModalSuccess() {
  showAddModal.value = false;
  editingSetting.value = null;
  // 刷新列表
}

onMounted(() => {
  // 初始化
});
</script>

<template>
  <div class="panel-settings-page">
    <div class="page-header">
      <h2 class="page-title">{{ $t('portal.panel.title') }}</h2>
      <p class="page-description">{{ $t('portal.panel.description') }}</p>
    </div>

    <NCard>
      <div class="settings-content">
        <!-- 设置列表 -->
        <div class="settings-list">
          <SettingList @edit="handleEdit" @delete="handleDelete" />
        </div>

        <!-- 快捷操作 -->
        <div class="settings-actions">
          <NCard :title="$t('portal.panel.quickAdd')" size="small">
            <NSpace vertical>
              <NButton block type="primary" @click="handleAdd">
                <template #icon>
                  <NIcon :component="AddOutline" aria-hidden="true" />
                </template>
                {{ $t('portal.panel.createNewSetting') }}
              </NButton>
            </NSpace>
          </NCard>

          <!-- 帮助信息 -->
          <NCard :title="$t('portal.panel.helpTitle')" size="small" class="help-card">
            <ul class="help-list">
              <li>{{ $t('portal.panel.helpCreate') }}</li>
              <li>{{ $t('portal.panel.helpType') }}</li>
              <li>{{ $t('portal.panel.helpEdit') }}</li>
              <li>{{ $t('portal.panel.helpDelete') }}</li>
            </ul>
          </NCard>
        </div>
      </div>
    </NCard>

    <!-- 添加/编辑弹窗 -->
    <AddSettingModal
      v-model:show="showAddModal"
      :editing-data="editingSetting"
      @close="handleModalClose"
      @success="handleModalSuccess"
    />
  </div>
</template>

<style scoped>
.panel-settings-page {
  padding: 16px;
}

.page-header {
  margin-bottom: 16px;
}

.page-title {
  font-size: 20px;
  font-weight: 600;
  color: var(--text-1);
  margin: 0 0 8px 0;
}

.page-description {
  font-size: 14px;
  color: var(--text-3);
  margin: 0;
}

.settings-content {
  display: flex;
  gap: 16px;
}

.settings-list {
  flex: 1;
}

.settings-actions {
  width: 280px;
  flex-shrink: 0;
}

.help-card {
  margin-top: 16px;
}

.help-list {
  margin: 0;
  padding-left: 20px;
  font-size: 13px;
  color: var(--text-2);
  line-height: 1.8;
}

.help-list li {
  margin-bottom: 4px;
}
</style>
