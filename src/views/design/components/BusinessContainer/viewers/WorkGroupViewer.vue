<script setup lang="ts">
import { computed, ref } from 'vue';
import { UserFilled } from '@element-plus/icons-vue';

// 20260429-支持动态标题配置
withDefaults(
  defineProps<{
    showBuiltinTitle?: boolean;
    builtinTitle?: string;
    builtinMore?: {
      enabled?: boolean;
      text?: string;
      url?: string;
      openMode?: 'modal' | 'newWindow';
      modalSize?: {
        sizeMode?: 'default' | 'custom';
        width?: number;
        height?: number;
      };
    };
  }>(),
  {
    showBuiltinTitle: true,
    builtinMore: () => ({ enabled: true })
  }
);

const activeTab = ref('my');
const showCreate = ref(false);

const groupForm = ref({
  name: '',
  description: '',
  members: [] as string[]
});

const colors = ['#409EFF', '#67C23A', '#E6A23C', '#909399', '#F56C6C', '#9c27b0', '#00bcd4', '#ff5722'];

const allGroups = ref([
  {
    id: 1,
    name: 'CRM系统开发组',
    description: '负责CRM系统升级项目的开发工作',
    color: '#409EFF',
    memberCount: 5,
    taskCount: 23,
    progress: 65,
    members: [
      { name: '张三', role: '组长', color: '#409EFF', completed: 8, total: 12 },
      { name: '李四', role: '开发', color: '#67C23A', completed: 6, total: 10 },
      { name: '王五', role: '开发', color: '#E6A23C', completed: 5, total: 8 },
      { name: '赵六', role: '测试', color: '#909399', completed: 3, total: 5 },
      { name: '钱七', role: 'UI', color: '#F56C6C', completed: 2, total: 3 }
    ]
  },
  {
    id: 2,
    name: '移动端APP组',
    description: '负责iOS和Android客户端开发',
    color: '#67C23A',
    memberCount: 4,
    taskCount: 18,
    progress: 40,
    members: [
      { name: '陈工', role: '组长', color: '#67C23A', completed: 4, total: 8 },
      { name: '周工', role: 'iOS开发', color: '#E6A23C', completed: 3, total: 6 },
      { name: '吴工', role: 'Android', color: '#409EFF', completed: 2, total: 5 },
      { name: '郑工', role: 'UI', color: '#909399', completed: 1, total: 3 }
    ]
  },
  {
    id: 3,
    name: '数据中心迁移组',
    description: '负责数据中心迁移项目实施',
    color: '#E6A23C',
    memberCount: 3,
    taskCount: 12,
    progress: 55,
    members: [
      { name: '运维张', role: '组长', color: '#E6A23C', completed: 5, total: 8 },
      { name: '运维李', role: 'DBA', color: '#409EFF', completed: 4, total: 6 },
      { name: '安全王', role: '安全', color: '#67C23A', completed: 2, total: 4 }
    ]
  },
  {
    id: 4,
    name: '产品规划组',
    description: '负责产品路线规划和需求管理',
    color: '#9c27b0',
    memberCount: 3,
    taskCount: 8,
    progress: 80,
    members: [
      { name: '产品总监', role: '组长', color: '#9c27b0', completed: 6, total: 7 },
      { name: '产品经理A', role: 'PM', color: '#409EFF', completed: 4, total: 5 },
      { name: '产品经理B', role: 'PM', color: '#67C23A', completed: 3, total: 4 }
    ]
  }
]);

const displayGroups = computed(() => {
  if (activeTab.value === 'my') {
    return allGroups.value.slice(0, 3);
  }
  return allGroups.value;
});

function getProgressColor(progress: number) {
  if (progress >= 80) return '#67C23A';
  if (progress >= 50) return '#409EFF';
  return '#E6A23C';
}

function getMemberColor(member: any) {
  const percent = member.completed / member.total;
  if (percent >= 1) return '#67C23A';
  if (percent >= 0.5) return '#409EFF';
  return '#E6A23C';
}

function viewGroup(group: any) {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
}

function inviteMember(group: any) {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
}

function leaveGroup(group: any) {
  allGroups.value = allGroups.value.filter(g => g.id !== group.id);
}

function createGroup() {
  if (!groupForm.value.name) return;
  const color = colors[allGroups.value.length % colors.length];
  allGroups.value.push({
    id: Date.now(),
    name: groupForm.value.name,
    description: groupForm.value.description,
    color,
    memberCount: groupForm.value.members.length,
    taskCount: 0,
    progress: 0,
    members: groupForm.value.members.map((m, i) => ({
      name: m,
      role: '成员',
      color: colors[i % colors.length],
      completed: 0,
      total: 0
    }))
  });
  showCreate.value = false;
  groupForm.value = { name: '', description: '', members: [] };
}

// 20260429-更多按钮点击处理
const handleBuiltinMore = () => {
  if (builtinMore?.url) {
    if (builtinMore?.openMode === 'newWindow') {
      window.open(builtinMore.url, '_blank');
    }
  }
};

const formatPercent = (completed: number, total: number) => {
  if (total === 0) return 0;
  return Math.round((completed / total) * 100);
};
</script>

<template>
  <div class="work-group-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '工作小组' }}</span>
      <div class="header-actions">
        <ElButton size="small" type="primary" @click="showCreate = true">创建小组</ElButton>
        <ElButton v-if="builtinMore?.enabled !== false" type="primary" link size="small" @click="handleBuiltinMore">
          {{ builtinMore?.text || '更多' }}
          <i class="el-icon-arrow-right"></i>
        </ElButton>
      </div>
    </div>
    <div class="panel-content">
      <ElTabs v-model="activeTab">
        <ElTabPane label="我的小组" name="my" />
        <ElTabPane label="全部小组" name="all" />
      </ElTabs>
      <div class="group-list">
        <div v-for="group in displayGroups" :key="group.id" class="group-card">
          <div class="group-header">
            <div class="group-avatar" :style="{ background: group.color }">{{ group.name[0] }}</div>
            <div class="group-info">
              <div class="group-name">{{ group.name }}</div>
              <div class="group-meta">
                <span>{{ group.memberCount }}人</span>
                <span>·</span>
                <span>{{ group.taskCount }}个任务</span>
              </div>
            </div>
            <ElDropdown trigger="click">
              <ElButton size="small" text>...</ElButton>
              <template #dropdown>
                <ElDropdownMenu>
                  <ElDropdownItem @click="viewGroup(group)">查看详情</ElDropdownItem>
                  <ElDropdownItem @click="inviteMember(group)">邀请成员</ElDropdownItem>
                  <ElDropdownItem divided @click="leaveGroup(group)">退出小组</ElDropdownItem>
                </ElDropdownMenu>
              </template>
            </ElDropdown>
          </div>
          <div class="group-desc">{{ group.description }}</div>
          <div class="group-progress">
            <div class="progress-label">
              <span>整体进度</span>
              <span class="progress-value">{{ group.progress }}%</span>
            </div>
            <ElProgress :percentage="group.progress" :color="getProgressColor(group.progress)" :show-text="false" />
          </div>
          <div class="member-section">
            <div class="section-title">成员进度</div>
            <div class="member-list">
              <div v-for="member in group.members" :key="member.name" class="member-item">
                <div class="member-info">
                  <ElAvatar :size="28" :style="{ background: member.color }">{{ member.name[0] }}</ElAvatar>
                  <div class="member-detail">
                    <div class="member-name">{{ member.name }}</div>
                    <div class="member-role">{{ member.role }}</div>
                  </div>
                </div>
                <div class="member-progress">
                  <div class="progress-text">
                    <span>{{ member.completed }}/{{ member.total }}</span>
                    <span class="percent">{{ formatPercent(member.completed, member.total) }}%</span>
                  </div>
                  <ElProgress
                    :percentage="formatPercent(member.completed, member.total)"
                    :show-text="false"
                    :color="getMemberColor(member)"
                    size="small"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
        <div v-if="displayGroups.length === 0" class="empty-state">
          <ElIcon><UserFilled /></ElIcon>
          <span>暂无小组</span>
        </div>
      </div>
    </div>
    <ElDialog v-model="showCreate" title="创建小组" width="450px">
      <ElForm :model="groupForm" label-width="80px">
        <ElFormItem label="小组名称" required>
          <ElInput v-model="groupForm.name" placeholder="请输入小组名称" />
        </ElFormItem>
        <ElFormItem label="小组描述">
          <ElInput v-model="groupForm.description" type="textarea" :rows="3" placeholder="请输入小组描述" />
        </ElFormItem>
        <ElFormItem label="小组成员">
          <ElSelect v-model="groupForm.members" multiple placeholder="请选择成员" style="width: 100%">
            <ElOption label="张三" value="张三" />
            <ElOption label="李四" value="李四" />
            <ElOption label="王五" value="王五" />
            <ElOption label="赵六" value="赵六" />
            <ElOption label="钱七" value="钱七" />
          </ElSelect>
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="showCreate = false">取消</ElButton>
        <ElButton type="primary" @click="createGroup">创建</ElButton>
      </template>
    </ElDialog>
  </div>
</template>

<style scoped>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}
.work-group-viewer {
  width: 100%;
  min-height: 100%;
  background: rgb(var(--container-bg-color, 255 255 255));
  overflow-y: auto;
}
.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.title {
  font-weight: 600;
  font-size: 16px;
  color: var(--text-1, rgb(26, 26, 26));
}
.panel-content {
  padding: 12px 16px;
}
.group-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 12px;
}
.group-card {
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  padding: 16px;
  transition: box-shadow 0.2s;
}
.group-card:hover {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}
.group-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 10px;
}
.group-avatar {
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  font-weight: 600;
  color: #fff;
}
.group-info {
  flex: 1;
}
.group-name {
  font-weight: 600;
  font-size: 16px;
  margin-bottom: 2px;
}
.group-meta {
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
}
.group-desc {
  font-size: 13px;
  color: #666;
  margin-bottom: 12px;
  line-height: 1.5;
}
.group-progress {
  margin-bottom: 12px;
}
.progress-label {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
  margin-bottom: 4px;
}
.progress-value {
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
}
.member-section {
  border-top: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  padding-top: 12px;
}
.section-title {
  font-size: 13px;
  font-weight: 500;
  margin-bottom: 10px;
  color: var(--text-1, rgb(26, 26, 26));
}
.member-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.member-item {
  display: flex;
  align-items: center;
  gap: 12px;
}
.member-info {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 140px;
}
.member-detail {
  display: flex;
  flex-direction: column;
}
.member-name {
  font-size: 13px;
  font-weight: 500;
}
.member-role {
  font-size: 11px;
  color: var(--text-3, rgb(136, 136, 136));
}
.member-progress {
  flex: 1;
  min-width: 100px;
}
.progress-text {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: var(--text-3, rgb(136, 136, 136));
  margin-bottom: 3px;
}
.percent {
  font-weight: 500;
}
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 48px;
  color: #999;
}
.empty-state .el-icon {
  font-size: 48px;
  margin-bottom: 12px;
}
</style>
