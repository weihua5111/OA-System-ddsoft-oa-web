<script setup lang="ts">
/**
 * 权限设置弹窗组件
 * @description 为首页模板设置可使用的用户/部门/角色
 */
import { ref } from 'vue';
import { NButton, NCard, NForm, NFormItem, NInput, NModal, NSpace, NTransfer, useMessage } from 'naive-ui';
import type { HomePanel } from '@/service/api/homePanel';
import { bindPanelUser, getHomePanelById } from '@/service/api/homePanel';

const emit = defineEmits<{
  refresh: [];
}>();
const message = useMessage();
const visible = ref(false);
const loading = ref(false);
const currentPanel = ref<HomePanel | null>(null);

// 用户穿梭框数据
const userOptions = ref<{ key: string; label: string }[]>([]);
const selectedUsers = ref<string[]>([]);

// 加载弹窗
async function show(panel: HomePanel) {
  currentPanel.value = panel;
  visible.value = true;

  // 加载当前模板数据
  try {
    const res = await getHomePanelById(panel.panelId);
    if (res?.data) {
      const panelData = res.data;
      selectedUsers.value = panelData.userList || [];
    }
  } catch (error) {
    console.error('加载模板数据失败:', error);
  }

  // TODO: 加载系统用户列表
  userOptions.value = [
    { key: '1', label: '管理员' },
    { key: '2', label: '用户1' },
    { key: '3', label: '用户2' }
  ];
}

// 提交权限设置
async function handleSubmit() {
  if (!currentPanel.value) return;

  loading.value = true;
  try {
    await bindPanelUser(currentPanel.value.panelId, selectedUsers.value);
    message.success('权限设置成功');
    visible.value = false;
    emit('refresh');
  } catch (error) {
    console.error('权限设置失败:', error);
    message.error('权限设置失败');
  } finally {
    loading.value = false;
  }
}

defineExpose({ show });
</script>

<template>
  <NModal v-model:show="visible" preset="card" title="权限设置" style="width: 600px" :bordered="false">
    <NCard :bordered="false" size="small">
      <div class="authority-info">
        <span class="label">当前模板：</span>
        <span class="value">{{ currentPanel?.panelName }}</span>
      </div>

      <NFormItem label="授权用户" label-placement="top">
        <NTransfer
          v-model:value="selectedUsers"
          :options="userOptions"
          virtual-scroll
          filterable
          source-title="可选用户"
          target-title="已授权用户"
        />
      </NFormItem>
    </NCard>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="visible = false">取消</NButton>
        <NButton type="primary" :loading="loading" @click="handleSubmit">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.authority-info {
  margin-bottom: 16px;
  padding: 12px;
  background: var(--surface-bg-color);
  border-radius: 4px;
}

.authority-info .label {
  color: var(--text-2);
}

.authority-info .value {
  color: var(--text-1);
  font-weight: 500;
}
</style>
