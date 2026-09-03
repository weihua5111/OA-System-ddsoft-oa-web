<script setup lang="ts">
/**
 * 项目配置页面
 * 从 Vue 2 + Ant Design Vue 迁移到 Vue 3 + Naive UI + TypeScript
 */
import { ref, onMounted } from 'vue';
import {
  NCard,
  NButton,
  NAvatar,
  NSpace,
  NIcon,
  NGrid,
  NGi,
  NForm,
  NFormItem,
  NInput,
  NPopconfirm,
  useMessage
} from 'naive-ui';
;
import { fetchProjectConfig, saveProjectConfig } from './api';
import type { ProjectConfig } from './types';

const message = useMessage();

// 加载状态
const loading = ref(false);

// 提交状态
const submitting = ref(false);

// 项目维护人员
const maintainList = ref<{ id: string; userName: string; photo: string }[]>([]);

// 项目监控人员
const monitorList = ref<{ id: string; userName: string; photo: string }[]>([]);

// 新增维护人员
const newMaintainName = ref('');

// 新增监控人员
const newMonitorName = ref('');

// API基础路径
const baseImgUrl = '/api';

// 加载配置
async function loadConfig() {
  loading.value = true;
  try {
    const res = await fetchProjectConfig();
    if (res.data) {
      maintainList.value = res.data.projectMaintainList || [];
      monitorList.value = res.data.projectMonitorList || [];
    }
  } catch (error) {
    console.error('加载配置失败:', error);
    message.error('加载配置失败');
  } finally {
    loading.value = false;
  }
}

// 添加维护人员
function addMaintain() {
  if (!newMaintainName.value.trim()) {
    message.warning('请输入用户名称');
    return;
  }
  
  // 模拟添加（实际应该调用用户选择器）
  const newUser = {
    id: `maintain_${Date.now()}`,
    userName: newMaintainName.value.trim(),
    photo: ''
  };
  
  // 检查是否已存在
  if (maintainList.value.some(u => u.userName === newUser.userName)) {
    message.warning('该用户已存在');
    return;
  }
  
  maintainList.value.push(newUser);
  newMaintainName.value = '';
  message.success('添加成功');
}

// 移除维护人员
function removeMaintain(index: number) {
  maintainList.value.splice(index, 1);
}

// 添加监控人员
function addMonitor() {
  if (!newMonitorName.value.trim()) {
    message.warning('请输入用户名称');
    return;
  }
  
  // 模拟添加（实际应该调用用户选择器）
  const newUser = {
    id: `monitor_${Date.now()}`,
    userName: newMonitorName.value.trim(),
    photo: ''
  };
  
  // 检查是否已存在
  if (monitorList.value.some(u => u.userName === newUser.userName)) {
    message.warning('该用户已存在');
    return;
  }
  
  monitorList.value.push(newUser);
  newMonitorName.value = '';
  message.success('添加成功');
}

// 移除监控人员
function removeMonitor(index: number) {
  monitorList.value.splice(index, 1);
}

// 保存配置
async function handleSave() {
  submitting.value = true;
  try {
    const config: ProjectConfig = {
      projectMaintainList: maintainList.value,
      projectMonitorList: monitorList.value
    };

    await saveProjectConfig(config);
    message.success('保存成功');
  } catch (error) {
    console.error('保存失败:', error);
    message.error('保存失败');
  } finally {
    submitting.value = false;
  }
}

// 重置配置
function handleReset() {
  loadConfig();
}

onMounted(() => {
  loadConfig();
});
</script>

<template>
  <div class="project-configure">
    <NGrid :cols="2" :x-gap="24" :y-gap="24">
      <!-- 项目维护人员 -->
      <NGi>
        <NCard title="项目维护人员" :bordered="false" style="border-radius: 12px">
          <template #header-extra>
            <span style="color: #999; font-size: 12px">拥有项目编辑权限</span>
          </template>

          <div class="user-section">
            <div class="section-desc">生效用户：</div>
            
            <div class="user-list">
              <div
                v-for="(user, index) in maintainList"
                :key="user.id"
                class="user-item"
              >
                <NAvatar
                  :src="user.photo ? baseImgUrl + user.photo : undefined"
                  :size="48"
                  round
                >
                  {{ user.userName?.charAt(0) || '?' }}
                </NAvatar>
                <div class="user-info">
                  <span class="user-name">{{ user.userName }}</span>
                </div>
                <NPopconfirm
                  @positive-click="removeMaintain(index)"
                >
                  <template #trigger>
                    <NButton size="small" quaternary type="error">
                      <template #icon>
                        <NIcon :component="CloseOutline" aria-hidden="true" />
                      </template>
                    </NButton>
                  </template>
                  确定移除该用户？
                </NPopconfirm>
              </div>

              <div v-if="maintainList.length === 0" class="empty-tip">
                暂未设置维护人员
              </div>
            </div>

            <div class="add-form">
              <NInput
                v-model:value="newMaintainName"
                placeholder="输入用户名称"
                size="small"
                style="width: 160px"
                @keyup.enter="addMaintain"
              />
              <NButton type="primary" size="small" @click="addMaintain">
                <template #icon>
                  <NIcon :component="AddOutline" aria-hidden="true" />
                </template>
                添加
              </NButton>
            </div>
          </div>
        </NCard>
      </NGi>

      <!-- 项目监控人员 -->
      <NGi>
        <NCard title="项目监控人员" :bordered="false" style="border-radius: 12px">
          <template #header-extra>
            <span style="color: #999; font-size: 12px">可查看所有项目</span>
          </template>

          <div class="user-section">
            <div class="section-desc">生效用户：</div>
            
            <div class="user-list">
              <div
                v-for="(user, index) in monitorList"
                :key="user.id"
                class="user-item"
              >
                <NAvatar
                  :src="user.photo ? baseImgUrl + user.photo : undefined"
                  :size="48"
                  round
                >
                  {{ user.userName?.charAt(0) || '?' }}
                </NAvatar>
                <div class="user-info">
                  <span class="user-name">{{ user.userName }}</span>
                </div>
                <NPopconfirm
                  @positive-click="removeMonitor(index)"
                >
                  <template #trigger>
                    <NButton size="small" quaternary type="error">
                      <template #icon>
                        <NIcon :component="CloseOutline" aria-hidden="true" />
                      </template>
                    </NButton>
                  </template>
                  确定移除该用户？
                </NPopconfirm>
              </div>

              <div v-if="monitorList.length === 0" class="empty-tip">
                暂未设置监控人员
              </div>
            </div>

            <div class="add-form">
              <NInput
                v-model:value="newMonitorName"
                placeholder="输入用户名称"
                size="small"
                style="width: 160px"
                @keyup.enter="addMonitor"
              />
              <NButton type="primary" size="small" @click="addMonitor">
                <template #icon>
                  <NIcon :component="AddOutline" aria-hidden="true" />
                </template>
                添加
              </NButton>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 配置说明 -->
    <NCard :bordered="false" style="border-radius: 12px; margin-top: 24px">
      <template #header>
        配置说明
      </template>
      
      <div class="config-tips">
        <div class="tip-item">
          <div class="tip-title">项目维护人员</div>
          <div class="tip-content">
            拥有项目编辑权限的用户，可以编辑、删除其所负责的项目。设置后，对应的用户将获得项目的完全控制权。
          </div>
        </div>
        
        <div class="tip-item">
          <div class="tip-title">项目监控人员</div>
          <div class="tip-content">
            可以查看系统中所有项目的用户，包括不属于他们的项目。适用于项目经理或管理层需要全局查看项目情况。
          </div>
        </div>
      </div>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="handleReset">重置</NButton>
          <NButton type="primary" :loading="submitting" @click="handleSave">
            保存配置
          </NButton>
        </NSpace>
      </template>
    </NCard>
  </div>
</template>

<style scoped>
.project-configure {
  padding: 16px;
  background: var(--surface-bg-color);
  min-height: 100%;
}

.user-section {
  padding: 8px 0;
}

.section-desc {
  color: #666;
  font-size: 13px;
  margin-bottom: 16px;
}

.user-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 16px;
  min-height: 100px;
}

.user-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  transition: background 0.3s;
}

.user-item:hover {
  background: #f0f0f0;
}

.user-info {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.user-name {
  font-size: 14px;
  font-weight: 500;
  color: #333;
}

.empty-tip {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 80px;
  color: #999;
  font-size: 13px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.add-form {
  display: flex;
  gap: 8px;
  padding-top: 12px;
  border-top: 1px dashed #e8e8e8;
}

.config-tips {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.tip-item {
  padding: 12px 16px;
  background: #f9f9f9;
  border-radius: 8px;
  border-left: 3px solid #1890ff;
}

.tip-title {
  font-weight: 600;
  color: #333;
  margin-bottom: 8px;
}

.tip-content {
  font-size: 13px;
  color: #666;
  line-height: 1.6;
}

:deep(.n-card) {
  border-radius: 12px;
}

:deep(.n-card__header) {
  font-weight: 600;
}

:deep(.n-card__footer) {
  padding-top: 16px;
  border-top: 1px solid #f0f0f0;
}
</style>
