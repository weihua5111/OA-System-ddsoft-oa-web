<script setup lang="ts">
import { ref, reactive, onMounted, computed } from 'vue';
import {
  NCard,
  NSpace,
  NButton,
  NGrid,
  NGi,
  NIcon,
  NInput,
  NPopconfirm,
  NEmpty,
  NSpin,
  NModal,
  NForm,
  NFormItem,
  NSwitch
} from 'naive-ui';
import type { DesktopConfig, ShortcutItem, DesktopConfigSaveDTO } from '@/types/api/desktop';
import { DEFAULT_SHORTCUTS } from '@/types/api/desktop';
import {
  fetchDesktopConfigList,
  fetchDefaultConfig,
  saveDesktopConfig,
  deleteDesktopConfig
} from '@/service/api/desktop';

const loading = ref(false);
const shortcuts = ref<ShortcutItem[]>([]);
const editVisible = ref(false);
const editId = ref<number | null>(null);
const formData = reactive({
  name: '',
  isDefault: false
});
const configData = ref<ShortcutItem[]>([]);

onMounted(() => {
  loadConfig();
});

async function loadConfig() {
  loading.value = true;
  try {
    const res = await fetchDefaultConfig(1); // 快捷方式类型
    if (res) {
      configData.value = res.shortcuts || [];
    } else {
      configData.value = [...DEFAULT_SHORTCUTS];
    }
    shortcuts.value = configData.value;
  } catch (error) {
    configData.value = [...DEFAULT_SHORTCUTS];
    shortcuts.value = configData.value;
  } finally {
    loading.value = false;
  }
}

function handleEdit() {
  editId.value = null;
  formData.name = '我的快捷方式';
  formData.isDefault = true;
  configData.value = [...shortcuts.value];
  editVisible.value = true;
}

async function handleSave() {
  const data: DesktopConfigSaveDTO = {
    id: editId.value ?? undefined,
    configType: 1,
    configName: formData.name,
    configData: JSON.stringify(configData.value),
    isDefault: formData.isDefault ? 1 : 0,
    sortOrder: 1
  };

  await saveDesktopConfig(data);
  window.$message.success('保存成功');
  editVisible.value = false;
  loadConfig();
}

async function handleDelete(id: number) {
  await deleteDesktopConfig(id);
  window.$message.success('删除成功');
  loadConfig();
}

function handleClose() {
  editVisible.value = false;
}

function addShortcut() {
  configData.value.push({
    name: '新快捷方式',
    icon: 'i-carbon-launch',
    url: '/',
    sortOrder: configData.value.length + 1
  });
}

function removeShortcut(index: number) {
  configData.value.splice(index, 1);
}

function getIconClass(icon?: string) {
  return icon || 'i-carbon-launch';
}
</script>

<template>
  <div class="desktop-page">
    <NCard title="桌面配置" :bordered="false">
      <NSpace vertical :size="16">
        <NSpace justify="space-between">
          <span style="color: #666">快捷方式</span>
          <NButton type="primary" size="small" @click="handleEdit">编辑</NButton>
        </NSpace>

        <NSpin :show="loading">
          <NEmpty v-if="shortcuts.length === 0" description="暂无快捷方式" />
          <NGrid v-else :cols="4" :x-gap="16" :y-gap="16">
            <NGi v-for="item in shortcuts" :key="item.id || item.name">
              <NCard
                hoverable
                size="small"
                class="shortcut-card"
              >
                <NSpace vertical align="center" :size="8">
                  <NIcon size="32" :depth="2" aria-hidden="true">
                    <span :class="getIconClass(item.icon)" />
                  </NIcon>
                  <span class="shortcut-name">{{ item.name }}</span>
                </NSpace>
              </NCard>
            </NGi>
          </NGrid>
        </NSpin>
      </NSpace>
    </NCard>

    <NModal
      v-model:show="editVisible"
      preset="card"
      title="编辑快捷方式"
      style="width: 600px"
      :mask-closable="false"
    >
      <NForm label-placement="left" label-width="80">
        <NFormItem label="配置名称">
          <NInput v-model:value="formData.name" placeholder="请输入配置名称" />
        </NFormItem>
        <NFormItem label="设为默认">
          <NSwitch v-model:value="formData.isDefault" />
        </NFormItem>
      </NForm>

      <NSpace vertical :size="12">
        <NSpace justify="space-between">
          <span style="font-weight: 500">快捷方式列表</span>
          <NButton size="small" @click="addShortcut">添加</NButton>
        </NSpace>

        <NSpace vertical :size="8">
          <NCard
            v-for="(item, index) in configData"
            :key="index"
            size="small"
          >
            <NSpace align="center">
              <NIcon size="24" aria-hidden="true">
                <span :class="getIconClass(item.icon)" />
              </NIcon>
              <NInput
                v-model:value="item.name"
                placeholder="名称"
                style="width: 150px"
                size="small"
              />
              <NInput
                v-model:value="item.icon"
                placeholder="图标类名"
                style="width: 180px"
                size="small"
              />
              <NInput
                v-model:value="item.url"
                placeholder="链接地址"
                style="width: 150px"
                size="small"
              />
              <NPopconfirm @positive-click="removeShortcut(index)">
                <template #trigger>
                  <NButton size="small" type="error" quaternary>删除</NButton>
                </template>
                <template #default><span>确定删除该快捷方式？</span></template>
              </NPopconfirm>
            </NSpace>
          </NCard>
        </NSpace>
      </NSpace>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="handleClose">取消</NButton>
          <NButton type="primary" @click="handleSave">保存</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.desktop-page {
  padding: 16px;
}

.shortcut-card {
  text-align: center;
  cursor: pointer;
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
}

.shortcut-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.shortcut-name {
  font-size: 13px;
  color: #333;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
