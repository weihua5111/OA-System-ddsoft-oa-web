<script setup lang="ts">
/**
 * 面板设置主页
 */
import { ref, onMounted } from 'vue';
import { NCard, NButton, NSpace, NIcon, NDataTable, useMessage } from 'naive-ui';
;
import SettingList from './components/SettingList.vue';
import AppPanelConfig from './components/AppPanelConfig.vue';
import AddSettingModal from './components/AddSettingModal.vue';
import PanelContainer from '../components/PanelContainer.vue';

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
  message.success('删除成功');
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
      <h2 class="page-title">面板设置</h2>
      <p class="page-description">管理门户面板的自定义配置</p>
    </div>

    <NCard>
      <div class="settings-content">
        <!-- 设置列表 -->
        <div class="settings-list">
          <SettingList
            @edit="handleEdit"
            @delete="handleDelete"
          />
        </div>

        <!-- 快捷操作 -->
        <div class="settings-actions">
          <NCard title="快速添加" size="small">
            <NSpace vertical>
              <NButton block type="primary" @click="handleAdd">
                <template #icon>
                  <NIcon :component="AddOutline" aria-hidden="true" />
                </template>
                新建面板设置
              </NButton>
            </NSpace>
          </NCard>

          <!-- 帮助信息 -->
          <NCard title="使用帮助" size="small" class="help-card">
            <ul class="help-list">
              <li>点击"新建面板设置"创建新的面板配置</li>
              <li>选择不同的面板类型可以添加不同的内容</li>
              <li>编辑已有设置可以修改面板参数</li>
              <li>删除不需要的面板设置</li>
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
  color: #333;
  margin: 0 0 8px 0;
}

.page-description {
  font-size: 14px;
  color: #999;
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
  color: #666;
  line-height: 1.8;
}

.help-list li {
  margin-bottom: 4px;
}
</style>
