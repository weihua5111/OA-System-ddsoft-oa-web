<script setup lang="ts">
import { useRouter } from 'vue-router';
import { NButton, NCard, NGrid, NGridItem, NIcon, NSpace, NTag, NText } from 'naive-ui';
import { AppsOutline, DocumentTextOutline, FolderOutline, ListOutline, VideocamOutline } from '@vicons/ionicons5';

const router = useRouter();

const modules = [
  { name: '任务管理', path: '/oa/task', icon: TaskOutline, color: '#1890ff', desc: '任务创建、分配、跟踪、统计' },
  { name: '项目管理', path: '/oa/project', icon: FolderOutline, color: '#52c41a', desc: '项目规划、阶段、里程碑管理' },
  {
    name: '会议管理',
    path: '/meeting/meeting',
    icon: VideocamOutline,
    color: '#faad14',
    desc: '会议室预约、会议通知、签到'
  },
  { name: '工作清单', path: '/oa/worklist', icon: ListOutline, color: '#f5222d', desc: '日常工作清单、待办事项' },
  {
    name: '工单管理',
    path: '/oa/workorder',
    icon: DocumentTextOutline,
    color: '#722ed1',
    desc: '工单提交、处理、评价'
  },
  { name: '合同管理', path: '/oa/contract', icon: AppsOutline, color: '#13c2c2', desc: '合同全生命周期管理' },
  { name: '专题管理', path: '/oa/topic', icon: AppsOutline, color: '#eb2f96', desc: '应用专题、办事专题、服务专题' }
];

function navigate(path: string) {
  router.push(path);
}
</script>

<template>
  <div class="oa-container">
    <NCard title="OA项目管理" :bordered="false" class="oa-card">
      <NGrid :cols="3" :x-gap="16" :y-gap="16">
        <NGridItem v-for="m in modules" :key="m.path">
          <NCard hoverable class="module-card" @click="navigate(m.path)">
            <div class="module-content">
              <div class="module-icon" :style="{ backgroundColor: m.color + '15', color: m.color }">
                <NIcon :size="32" aria-hidden="true"><component :is="m.icon" /></NIcon>
              </div>
              <div class="module-info">
                <NText strong style="font-size: 16px">{{ m.name }}</NText>
                <NText depth="3" style="font-size: 12px; margin-top: 4px; display: block">{{ m.desc }}</NText>
              </div>
            </div>
          </NCard>
        </NGridItem>
      </NGrid>
    </NCard>
  </div>
</template>

<style scoped>
.oa-container {
  padding: 16px;
  min-height: 100%;
}
.oa-card {
  border-radius: 8px;
}
.module-card {
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}
.module-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}
.module-content {
  display: flex;
  align-items: center;
  gap: 16px;
}
.module-icon {
  width: 56px;
  height: 56px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.module-info {
  flex: 1;
}
</style>
