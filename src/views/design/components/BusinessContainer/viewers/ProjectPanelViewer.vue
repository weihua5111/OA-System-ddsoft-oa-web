<script setup lang="ts">
import { computed, ref } from 'vue';
import { FolderOpened } from '@element-plus/icons-vue';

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

const typeFilter = ref('all');
const statusFilter = ref('');
const showCreateDialog = ref(false);
const showDetailDialog = ref(false);
const selectedProject = ref<any>(null);

const projectForm = ref({
  name: '',
  description: '',
  type: 'development',
  priority: 'normal',
  startDate: '',
  endDate: ''
});

const allProjects = ref([
  {
    id: 1,
    name: 'CRM系统升级',
    description: '升级客户关系管理系统，提升用户体验',
    type: 'development',
    priority: 'high',
    status: 'ongoing',
    progress: 65,
    startDate: '2026-03-01',
    endDate: '2026-05-15',
    members: [
      { name: '张开发', color: '#409EFF' },
      { name: '李开发', color: '#67C23A' },
      { name: '王测试', color: '#E6A23C' },
      { name: '赵产品', color: '#909399' }
    ]
  },
  {
    id: 2,
    name: '数据中心迁移',
    description: '将数据中心迁移至新机房',
    type: 'operation',
    priority: 'high',
    status: 'delayed',
    progress: 40,
    startDate: '2026-02-15',
    endDate: '2026-04-20',
    members: [
      { name: '运维张工', color: '#409EFF' },
      { name: '运维李工', color: '#67C23A' }
    ]
  },
  {
    id: 3,
    name: '营销活动策划',
    description: 'Q2季度营销活动方案策划与执行',
    type: 'business',
    priority: 'normal',
    status: 'ongoing',
    progress: 80,
    startDate: '2026-03-15',
    endDate: '2026-04-30',
    members: [
      { name: '市场王经理', color: '#409EFF' },
      { name: '策划小李', color: '#67C23A' },
      { name: '运营小陈', color: '#E6A23C' }
    ]
  },
  {
    id: 4,
    name: '移动端APP开发',
    description: '开发iOS和Android客户端APP',
    type: 'development',
    priority: 'normal',
    status: 'ongoing',
    progress: 30,
    startDate: '2026-04-01',
    endDate: '2026-07-01',
    members: [
      { name: '移动端刘工', color: '#409EFF' },
      { name: '移动端陈工', color: '#67C23A' },
      { name: 'UI设计师', color: '#E6A23C' }
    ]
  },
  {
    id: 5,
    name: '内部培训系统',
    description: '搭建企业内部培训学习平台',
    type: 'development',
    priority: 'normal',
    status: 'completed',
    progress: 100,
    startDate: '2026-01-01',
    endDate: '2026-03-31',
    members: [
      { name: 'HR小王', color: '#409EFF' },
      { name: '培训师', color: '#67C23A' }
    ]
  },
  {
    id: 6,
    name: '供应商管理优化',
    description: '优化供应商评估与管理流程',
    type: 'business',
    priority: 'normal',
    status: 'paused',
    progress: 25,
    startDate: '2026-03-01',
    endDate: '2026-06-30',
    members: [{ name: '采购经理', color: '#409EFF' }]
  }
]);

const filteredProjects = computed(() => {
  let result = [...allProjects.value];
  if (typeFilter.value !== 'all') {
    result = result.filter(p => p.type === typeFilter.value);
  }
  if (statusFilter.value) {
    result = result.filter(p => p.status === statusFilter.value);
  }
  return result;
});

const ongoingCount = computed(() => allProjects.value.filter(p => p.status === 'ongoing').length);
const completedCount = computed(() => allProjects.value.filter(p => p.status === 'completed').length);
const delayedCount = computed(() => allProjects.value.filter(p => p.status === 'delayed').length);

function getTypeTag(type: string) {
  const types: Record<string, string> = { development: 'primary', operation: 'warning', business: 'success' };
  return types[type] || 'info';
}

function getTypeText(type: string) {
  const texts: Record<string, string> = { development: '研发', operation: '运维', business: '业务' };
  return texts[type] || type;
}

function getStatusType(status: string) {
  const types: Record<string, string> = { ongoing: 'primary', completed: 'success', delayed: 'danger', paused: 'info' };
  return types[status] || 'info';
}

function getStatusText(status: string) {
  const texts: Record<string, string> = { ongoing: '进行中', completed: '已完成', delayed: '已延期', paused: '已暂停' };
  return texts[status] || status;
}

function getProgressColor(project: any) {
  if (project.status === 'delayed') return '#F56C6C';
  if (project.progress >= 80) return '#67C23A';
  if (project.progress >= 50) return '#409EFF';
  return '#E6A23C';
}

function isOverdue(dateStr: string) {
  return new Date(dateStr) < new Date();
}

function viewDetail(project: any) {
  selectedProject.value = project;
  showDetailDialog.value = true;
}

function viewTasks(project: any) {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
}

function editProject(project: any) {
  projectForm.value = {
    name: project.name,
    description: project.description,
    type: project.type,
    priority: project.priority,
    startDate: project.startDate,
    endDate: project.endDate
  };
  showCreateDialog.value = true;
}

function viewGantt(project: any) {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
}

function deleteProject(id: number) {
  allProjects.value = allProjects.value.filter(p => p.id !== id);
}

function createProject() {
  if (!projectForm.value.name) return;
  const startDate =
    projectForm.value.startDate instanceof Date
      ? projectForm.value.startDate.toISOString().split('T')[0]
      : projectForm.value.startDate;
  const endDate =
    projectForm.value.endDate instanceof Date
      ? projectForm.value.endDate.toISOString().split('T')[0]
      : projectForm.value.endDate;
  allProjects.value.push({
    id: Date.now(),
    name: projectForm.value.name,
    description: projectForm.value.description,
    type: projectForm.value.type,
    priority: projectForm.value.priority,
    status: 'ongoing',
    progress: 0,
    startDate: startDate || '',
    endDate: endDate || '',
    members: [{ name: '当前用户', color: '#409EFF' }]
  });
  showCreateDialog.value = false;
  projectForm.value = {
    name: '',
    description: '',
    type: 'development',
    priority: 'normal',
    startDate: '',
    endDate: ''
  };
}

// 20260429-更多按钮点击处理
const handleBuiltinMore = () => {
  if (builtinMore?.url) {
    if (builtinMore?.openMode === 'newWindow') {
      window.open(builtinMore.url, '_blank');
    }
  }
};
</script>

<template>
  <div class="project-panel-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '项目管理' }}</span>
      <div class="header-actions">
        <ElButton size="small" type="primary" @click="showCreateDialog = true">新建项目</ElButton>
        <ElButton v-if="builtinMore?.enabled !== false" type="primary" link size="small" @click="handleBuiltinMore">
          {{ builtinMore?.text || '更多' }}
          <i class="el-icon-arrow-right"></i>
        </ElButton>
      </div>
    </div>
    <div class="panel-content">
      <div class="stats-bar">
        <div class="stat-item">
          <span class="stat-value">{{ allProjects.length }}</span>
          <span class="stat-label">全部项目</span>
        </div>
        <div class="stat-item">
          <span class="stat-value ongoing">{{ ongoingCount }}</span>
          <span class="stat-label">进行中</span>
        </div>
        <div class="stat-item">
          <span class="stat-value completed">{{ completedCount }}</span>
          <span class="stat-label">已完成</span>
        </div>
        <div class="stat-item">
          <span class="stat-value delayed">{{ delayedCount }}</span>
          <span class="stat-label">已延期</span>
        </div>
      </div>
      <div class="filter-section">
        <ElRadioGroup v-model="typeFilter" size="small">
          <ElRadioButton value="all">全部</ElRadioButton>
          <ElRadioButton value="development">研发</ElRadioButton>
          <ElRadioButton value="operation">运维</ElRadioButton>
          <ElRadioButton value="business">业务</ElRadioButton>
        </ElRadioGroup>
        <ElSelect v-model="statusFilter" placeholder="状态筛选" size="small" clearable style="width: 120px">
          <ElOption label="进行中" value="ongoing" />
          <ElOption label="已完成" value="completed" />
          <ElOption label="已延期" value="delayed" />
          <ElOption label="已暂停" value="paused" />
        </ElSelect>
      </div>
      <div class="project-grid">
        <div v-for="project in filteredProjects" :key="project.id" class="project-card">
          <div class="card-top">
            <div class="project-type">
              <ElTag :type="getTypeTag(project.type)" size="small">{{ getTypeText(project.type) }}</ElTag>
              <ElTag v-if="project.priority === 'high'" type="danger" size="small">紧急</ElTag>
            </div>
            <ElDropdown trigger="click">
              <ElButton size="small" text>...</ElButton>
              <template #dropdown>
                <ElDropdownMenu>
                  <ElDropdownItem @click="editProject(project)">编辑</ElDropdownItem>
                  <ElDropdownItem @click="viewGantt(project)">甘特图</ElDropdownItem>
                  <ElDropdownItem divided @click="deleteProject(project.id)">删除</ElDropdownItem>
                </ElDropdownMenu>
              </template>
            </ElDropdown>
          </div>
          <div class="project-name">{{ project.name }}</div>
          <div class="project-desc">{{ project.description }}</div>
          <div class="project-progress">
            <div class="progress-header">
              <span>进度</span>
              <span class="progress-value">{{ project.progress }}%</span>
            </div>
            <ElProgress :percentage="project.progress" :color="getProgressColor(project)" :show-text="false" />
          </div>
          <div class="project-info">
            <div class="info-row">
              <span class="label">负责人</span>
              <div class="avatar-group">
                <ElAvatar
                  v-for="(m, i) in project.members.slice(0, 3)"
                  :key="i"
                  :size="24"
                  :style="{ background: m.color }"
                >
                  {{ m.name[0] }}
                </ElAvatar>
                <span v-if="project.members.length > 3" class="more">+{{ project.members.length - 3 }}</span>
              </div>
            </div>
            <div class="info-row">
              <span class="label">截止日期</span>
              <span :class="{ overdue: isOverdue(project.endDate) }">{{ project.endDate }}</span>
            </div>
            <div class="info-row">
              <span class="label">状态</span>
              <ElTag :type="getStatusType(project.status)" size="small">{{ getStatusText(project.status) }}</ElTag>
            </div>
          </div>
          <div class="card-footer">
            <ElButton size="small" text @click="viewDetail(project)">详情</ElButton>
            <ElButton size="small" text type="primary" @click="viewTasks(project)">任务</ElButton>
          </div>
        </div>
      </div>
      <div v-if="filteredProjects.length === 0" class="empty-state">
        <ElIcon><FolderOpened /></ElIcon>
        <span>暂无项目</span>
      </div>
    </div>
    <ElDialog v-model="showCreateDialog" title="创建项目" width="500px">
      <ElForm :model="projectForm" label-width="90px">
        <ElFormItem label="项目名称" required>
          <ElInput v-model="projectForm.name" placeholder="请输入项目名称" />
        </ElFormItem>
        <ElFormItem label="项目描述">
          <ElInput v-model="projectForm.description" type="textarea" :rows="3" placeholder="请输入项目描述" />
        </ElFormItem>
        <ElFormItem label="项目类型">
          <ElSelect v-model="projectForm.type">
            <ElOption label="研发项目" value="development" />
            <ElOption label="运维项目" value="operation" />
            <ElOption label="业务项目" value="business" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="优先级">
          <ElSelect v-model="projectForm.priority">
            <ElOption label="普通" value="normal" />
            <ElOption label="紧急" value="high" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="开始日期" required>
          <ElDatePicker v-model="projectForm.startDate" type="date" format="YYYY-MM-DD" style="width: 100%" />
        </ElFormItem>
        <ElFormItem label="截止日期" required>
          <ElDatePicker v-model="projectForm.endDate" type="date" format="YYYY-MM-DD" style="width: 100%" />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="showCreateDialog = false">取消</ElButton>
        <ElButton type="primary" @click="createProject">创建</ElButton>
      </template>
    </ElDialog>
    <ElDialog v-model="showDetailDialog" title="项目详情" width="600px">
      <div v-if="selectedProject" class="project-detail">
        <div class="detail-header">
          <h3>{{ selectedProject.name }}</h3>
          <ElTag :type="getStatusType(selectedProject.status)">{{ getStatusText(selectedProject.status) }}</ElTag>
        </div>
        <div class="detail-body">
          <div class="detail-section">
            <h4>项目信息</h4>
            <div class="info-grid">
              <div class="info-item">
                <span class="label">类型</span>
                <span>{{ getTypeText(selectedProject.type) }}</span>
              </div>
              <div class="info-item">
                <span class="label">优先级</span>
                <ElTag :type="selectedProject.priority === 'high' ? 'danger' : 'info'" size="small">
                  {{ selectedProject.priority === 'high' ? '紧急' : '普通' }}
                </ElTag>
              </div>
              <div class="info-item">
                <span class="label">开始日期</span>
                <span>{{ selectedProject.startDate }}</span>
              </div>
              <div class="info-item">
                <span class="label">截止日期</span>
                <span>{{ selectedProject.endDate }}</span>
              </div>
            </div>
          </div>
          <div class="detail-section">
            <h4>项目描述</h4>
            <p>{{ selectedProject.description }}</p>
          </div>
          <div class="detail-section">
            <h4>项目进度</h4>
            <ElProgress :percentage="selectedProject.progress" :color="getProgressColor(selectedProject)" />
          </div>
          <div class="detail-section">
            <h4>项目成员</h4>
            <div class="member-list">
              <div v-for="m in selectedProject.members" :key="m.name" class="member-item">
                <ElAvatar :size="32" :style="{ background: m.color }">{{ m.name[0] }}</ElAvatar>
                <span>{{ m.name }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
      <template #footer>
        <ElButton @click="showDetailDialog = false">关闭</ElButton>
        <ElButton
          type="primary"
          @click="
            showDetailDialog = false;
            showCreateDialog = true;
          "
        >
          编辑
        </ElButton>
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
.project-panel-viewer {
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
.stats-bar {
  display: flex;
  gap: 24px;
  padding: 12px 16px;
  background: var(--fill-2, rgb(247, 248, 250));
  border-radius: 4px;
  margin-bottom: 12px;
}
.stat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
}
.stat-value {
  font-size: 24px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
}
.stat-value.ongoing {
  color: #409eff;
}
.stat-value.completed {
  color: #67c23a;
}
.stat-value.delayed {
  color: #f56c6c;
}
.stat-label {
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
  margin-top: 2px;
}
.filter-section {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.project-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 12px;
}
.project-card {
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  padding: 12px;
  transition: box-shadow 0.2s;
}
.project-card:hover {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}
.card-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}
.project-type {
  display: flex;
  gap: 6px;
}
.project-name {
  font-weight: 600;
  font-size: 15px;
  margin-bottom: 6px;
}
.project-desc {
  font-size: 13px;
  color: #666;
  margin-bottom: 10px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.project-progress {
  margin-bottom: 10px;
}
.progress-header {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
  margin-bottom: 4px;
}
.progress-value {
  font-weight: 500;
}
.project-info {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 10px;
}
.info-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}
.info-row .label {
  color: var(--text-3, rgb(136, 136, 136));
  min-width: 60px;
}
.avatar-group {
  display: flex;
  align-items: center;
}
.avatar-group .el-avatar {
  border: 2px solid #fff;
  margin-left: -6px;
}
.avatar-group .el-avatar:first-child {
  margin-left: 0;
}
.more {
  font-size: 11px;
  color: var(--text-3, rgb(136, 136, 136));
  margin-left: 4px;
}
.overdue {
  color: #f56c6c;
}
.card-footer {
  display: flex;
  gap: 8px;
  border-top: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  padding-top: 10px;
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
.project-detail {
  padding: 8px 0;
}
.detail-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}
.detail-header h3 {
  margin: 0;
  font-size: 18px;
}
.detail-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.detail-section h4 {
  margin: 0 0 8px;
  font-size: 14px;
  color: var(--text-1, rgb(26, 26, 26));
}
.info-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}
.info-item {
  display: flex;
  gap: 8px;
  font-size: 13px;
}
.info-item .label {
  color: var(--text-3, rgb(136, 136, 136));
}
.detail-section p {
  margin: 0;
  font-size: 14px;
  color: #666;
  line-height: 1.6;
}
.member-list {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.member-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
}
</style>
