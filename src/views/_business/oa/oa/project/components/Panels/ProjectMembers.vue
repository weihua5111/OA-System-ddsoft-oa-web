<script setup lang="ts">
/**
 * 成员面板
 * FlowEngine Reborn 前端项目
 */
import { ref, onMounted } from 'vue';
import {
  NCard,
  NSpin,
  NEmpty,
  NButton,
  NIcon,
  NAvatar,
  NTag,
  NSpace,
  NScrollbar
} from 'naive-ui';
import { Icon } from '@iconify/vue';;
import type { ProjectMember } from '../../types';
import { fetchProjectMemberList } from '../../api';

const props = defineProps<{
  projectId?: string;
}>();

/** 加载状态 */
const loading = ref(false);

/** 成员列表 */
const members = ref<ProjectMember[]>([]);

/** 角色配置 */
const roleConfig: Record<string, { type: 'error' | 'warning' | 'info' | 'default'; text: string }> = {
  owner: { type: 'error', text: '所有者' },
  manager: { type: 'warning', text: '管理员' },
  member: { type: 'info', text: '成员' },
  viewer: { type: 'default', text: '观察者' }
};

/** 加载成员列表 */
async function loadMembers() {
  if (!props.projectId) return;
  
  loading.value = true;
  try {
    const res = await fetchProjectMemberList(props.projectId);
    if (res.data?.data) {
      members.value = res.data.data || [];
    }
  } catch (error) {
    console.error('Load members error:', error);
  } finally {
    loading.value = false;
  }
}

/** 获取角色配置 */
function getRoleConfig(role: string) {
  return roleConfig[role] || { type: 'default', text: role };
}

onMounted(() => {
  loadMembers();
});
</script>

<template>
  <NCard title="项目成员" size="small" :bordered="false">
    <template #header-extra>
      <NButton text type="primary" size="small">
        <template #icon>
          <Icon icon="ion:-person-add-outline" aria-hidden="true" />
        </template>
        添加
      </NButton>
    </template>
    
    <NSpin :show="loading">
      <NEmpty v-if="members.length === 0" description="暂无成员" size="small" />
      
      <NScrollbar v-else style="max-height: 300px;">
        <div class="member-list">
          <div v-for="member in members" :key="member.id" class="member-item">
            <NAvatar :size="40" :src="member.userAvatar" round>
              {{ member.userName?.charAt(0) }}
            </NAvatar>
            <div class="member-info">
              <div class="member-name">{{ member.userName }}</div>
              <NTag :type="getRoleConfig(member.role).type" size="small">
                {{ getRoleConfig(member.role).text }}
              </NTag>
            </div>
          </div>
        </div>
      </NScrollbar>
    </NSpin>
  </NCard>
</template>

<style scoped>
.member-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.member-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  transition: background 0.2s;
}

.member-item:hover {
  background: #f0f0f0;
}

.member-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.member-name {
  font-weight: 500;
  color: #262626;
}
</style>
