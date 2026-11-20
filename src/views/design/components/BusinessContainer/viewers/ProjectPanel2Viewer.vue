<script setup lang="ts">
import { computed, ref } from 'vue';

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

const searchKeyword = ref('');
const currentPage = ref(1);
const pageSize = ref(10);
const totalCount = ref(0);
const showCreate = ref(false);
const editingProject = ref<any>(null);

const projectForm = ref({
  name: '',
  description: '',
  type: 'development',
  priority: 'normal',
  status: 'ongoing',
  progress: 0,
  startDate: '',
  endDate: ''
});

const allProjects = ref([
  {
    id: 1,
    name: '企业门户升级项目',
    description: '升级企业官网和内部门户系统',
    type: 'development',
    priority: 'high',
    status: 'ongoing',
    progress: 75,
    startDate: '2026-02-01',
    endDate: '2026-05-10',
    members: [
      { name: '张开发', color: '#409EFF' },
      { name: '王前端', color: '#67C23A' },
      { name: '李UI', color: '#E6A23C' },
      { name: '赵产品', color: '#909399' },
      { name: '孙测试', color: '#F56C6C' }
    ]
  },
  {
    id: 2,
    name: '数据库优化项目',
    description: '优化数据库性能，提升查询效率',
    type: 'operation',
    priority: 'high',
    status: 'delayed',
    progress: 45,
    startDate: '2026-01-15',
    endDate: '2026-04-15',
    members: [
      { name: 'DBA老王', color: '#409EFF' },
      { name: 'DBA小李', color: '#67C23A' }
    ]
  },
  {
    id: 3,
    name: '供应链系统重构',
    description: '重构供应链管理系统',
    type: 'development',
    priority: 'normal',
    status: 'ongoing',
    progress: 30,
    startDate: '2026-03-01',
    endDate: '2026-08-01',
    members: [
      { name: '架构师陈', color: '#409EFF' },
      { name: '后端刘', color: '#67C23A' },
      { name: '后端周', color: '#E6A23C' }
    ]
  },
  {
    id: 4,
    name: '财务报销流程优化',
    description: '简化财务报销流程，提升审批效率',
    type: 'business',
    priority: 'normal',
    status: 'completed',
    progress: 100,
    startDate: '2026-01-01',
    endDate: '2026-03-31',
    members: [
      { name: '财务经理', color: '#409EFF' },
      { name: '流程顾问', color: '#67C23A' }
    ]
  },
  {
    id: 5,
    name: '智能客服系统',
    description: '引入AI智能客服，提升服务效率',
    type: 'development',
    priority: 'normal',
    status: 'ongoing',
    progress: 55,
    startDate: '2026-02-15',
    endDate: '2026-06-30',
    members: [
      { name: 'AI工程师', color: '#409EFF' },
      { name: '算法工程师', color: '#67C23A' },
      { name: '产品经理', color: '#E6A23C' }
    ]
  },
  {
    id: 6,
    name: '网络安全加固',
    description: '提升系统安全等级',
    type: 'operation',
    priority: 'high',
    status: 'ongoing',
    progress: 85,
    startDate: '2026-03-01',
    endDate: '2026-04-30',
    members: [
      { name: '安全专家', color: '#409EFF' },
      { name: '运维张工', color: '#67C23A' },
      { name: '运维李工', color: '#E6A23C' }
    ]
  },
  {
    id: 7,
    name: '员工绩效系统',
    description: '开发员工绩效管理系统',
    type: 'development',
    priority: 'normal',
    status: 'paused',
    progress: 20,
    startDate: '2026-03-15',
    endDate: '2026-07-15',
    members: [{ name: 'HR系统负责人', color: '#409EFF' }]
  },
  {
    id: 8,
    name: '客户满意度调研',
    description: '开展年度客户满意度调研',
    type: 'business',
    priority: 'normal',
    status: 'completed',
    progress: 100,
    startDate: '2026-01-10',
    endDate: '2026-02-28',
    members: [
      { name: '市场调研员', color: '#409EFF' },
      { name: '数据分析员', color: '#67C23A' }
    ]
  }
]);

const filteredProjects = computed(() => {
  let result = [...allProjects.value];
  if (searchKeyword.value) {
    result = result.filter(p => p.name.includes(searchKeyword.value) || p.description.includes(searchKeyword.value));
  }
  totalCount.value = result.length;
  const start = (currentPage.value - 1) * pageSize.value;
  return result.slice(start, start + pageSize.value);
});

function getTypeTag(type: string) {
  const tags: Record<string, string> = { development: 'primary', operation: 'warning', business: 'success' };
  return tags[type] || 'info';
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
  return new Date(dateStr) < new Date() && !dateStr.includes('2026-05');
}

function viewDetail(project: any) {
  editingProject.value = project;
  showCreate.value = true;
}

function editProject(project: any) {
  editingProject.value = project;
  projectForm.value = { ...project };
  showCreate.value = true;
}

function saveProject() {
  if (!projectForm.value.name) return;
  if (editingProject.value) {
    Object.assign(editingProject.value, projectForm.value);
  } else {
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
      ...projectForm.value,
      startDate: startDate || '',
      endDate: endDate || '',
      members: [{ name: '当前用户', color: '#409EFF' }]
    });
  }
  showCreate.value = false;
  editingProject.value = null;
  projectForm.value = {
    name: '',
    description: '',
    type: 'development',
    priority: 'normal',
    status: 'ongoing',
    progress: 0,
    startDate: '',
    endDate: ''
  };
}

function handlePageChange(page: number) {
  currentPage.value = page;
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
  <div class="project-panel2-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '项目列表' }}</span>
      <div class="header-actions">
        <ElInput
          v-model="searchKeyword"
          placeholder="搜索项目"
          size="small"
          prefix-icon="Search"
          style="width: 180px"
        />
        <ElButton size="small" type="primary" @click="showCreate = true">新建</ElButton>
        <ElButton v-if="builtinMore?.enabled !== false" type="primary" link size="small" @click="handleBuiltinMore">
          {{ builtinMore?.text || '更多' }}
          <i class="el-icon-arrow-right"></i>
        </ElButton>
      </div>
    </div>
    <div class="panel-content">
      <ElTable :data="filteredProjects" stripe style="width: 100%">
        <ElTableColumn prop="name" label="项目名称" min-width="180">
          <template #default="{ row }">
            <div class="name-cell">
              <span class="project-name">{{ row.name }}</span>
              <ElTag v-if="row.priority === 'high'" type="danger" size="small">紧急</ElTag>
            </div>
          </template>
        </ElTableColumn>
        <ElTableColumn prop="type" label="类型" width="100">
          <template #default="{ row }">
            <ElTag :type="getTypeTag(row.type)" size="small">{{ getTypeText(row.type) }}</ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn prop="progress" label="进度" width="150">
          <template #default="{ row }">
            <div class="progress-cell">
              <ElProgress
                :percentage="row.progress"
                :color="getProgressColor(row)"
                :show-text="false"
                style="width: 100px; display: inline-block"
              />
              <span class="progress-text">{{ row.progress }}%</span>
            </div>
          </template>
        </ElTableColumn>
        <ElTableColumn prop="status" label="状态" width="100">
          <template #default="{ row }">
            <ElTag :type="getStatusType(row.status)" size="small">{{ getStatusText(row.status) }}</ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn prop="members" label="成员" width="120">
          <template #default="{ row }">
            <div class="members-cell">
              <ElAvatar
                v-for="(m, i) in row.members.slice(0, 3)"
                :key="i"
                :size="24"
                :style="{ background: m.color, marginLeft: i > 0 ? '-6px' : '0' }"
              >
                {{ m.name[0] }}
              </ElAvatar>
              <span v-if="row.members.length > 3" class="more">+{{ row.members.length - 3 }}</span>
            </div>
          </template>
        </ElTableColumn>
        <ElTableColumn prop="endDate" label="截止日期" width="120">
          <template #default="{ row }">
            <span :class="{ overdue: isOverdue(row.endDate) }">{{ row.endDate }}</span>
          </template>
        </ElTableColumn>
        <ElTableColumn label="操作" width="120" fixed="right">
          <template #default="{ row }">
            <ElButton size="small" text @click="viewDetail(row)">详情</ElButton>
            <ElButton size="small" text type="primary" @click="editProject(row)">编辑</ElButton>
          </template>
        </ElTableColumn>
      </ElTable>
      <div class="pagination-wrapper">
        <ElPagination
          v-model:current-page="currentPage"
          :page-size="pageSize"
          :total="totalCount"
          layout="total, prev, pager, next"
          @current-change="handlePageChange"
        />
      </div>
    </div>
    <ElDialog v-model="showCreate" :title="editingProject ? '编辑项目' : '新建项目'" width="500px">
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
        <ElFormItem label="项目状态">
          <ElSelect v-model="projectForm.status">
            <ElOption label="进行中" value="ongoing" />
            <ElOption label="已完成" value="completed" />
            <ElOption label="已延期" value="delayed" />
            <ElOption label="已暂停" value="paused" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="进度">
          <ElSlider v-model="projectForm.progress" :min="0" :max="100" show-input />
        </ElFormItem>
        <ElFormItem label="开始日期">
          <ElDatePicker v-model="projectForm.startDate" type="date" format="YYYY-MM-DD" style="width: 100%" />
        </ElFormItem>
        <ElFormItem label="截止日期">
          <ElDatePicker v-model="projectForm.endDate" type="date" format="YYYY-MM-DD" style="width: 100%" />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="showCreate = false">取消</ElButton>
        <ElButton type="primary" @click="saveProject">保存</ElButton>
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
.project-panel2-viewer {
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
.header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}
.panel-content {
  padding: 12px 16px;
}
.name-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}
.project-name {
  font-weight: 500;
}
.progress-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}
.progress-text {
  font-size: 12px;
  color: #666;
  min-width: 35px;
}
.members-cell {
  display: flex;
  align-items: center;
}
.members-cell .el-avatar {
  border: 2px solid #fff;
}
.more {
  margin-left: 4px;
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
}
.overdue {
  color: #f56c6c;
}
.pagination-wrapper {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
