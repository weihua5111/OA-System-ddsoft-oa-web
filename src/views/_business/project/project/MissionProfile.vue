<script setup lang="ts">
/**
 * 任务档案视图
 * j前端参考: MissionProfile.vue
 *
 * 功能说明：
 * 1. 任务档案详情
 * 2. 任务信息展示
 */
import { onMounted, ref } from 'vue';
import { NAvatar, NButton, NCard, NEmpty, NIcon, NTag, useMessage } from 'naive-ui';

const message = useMessage();
const loading = ref(false);

interface Mission {
  id: string;
  title: string;
  description: string;
  status: string;
  priority: string;
  assignee: { name: string; avatar: string };
  creator: { name: string; avatar: string };
  startDate: string;
  endDate: string;
  progress: number;
  attachments: number;
  comments: number;
}

const mission = ref<Mission | null>(null);

async function loadMission() {
  loading.value = true;
  try {
    // 模拟数据
    mission.value = {
      id: '1',
      title: 'FlowEngine项目管理模块开发',
      description: '完成FlowEngine项目管理模块的Vue3前端开发任务',
      status: '进行中',
      priority: '高',
      assignee: { name: '张三', avatar: '/image/touxiang.svg' },
      creator: { name: '李四', avatar: '/image/touxiang.svg' },
      startDate: '2026-04-01',
      endDate: '2026-04-15',
      progress: 60,
      attachments: 3,
      comments: 12
    };
  } catch (error) {
    console.error('加载任务详情失败:', error);
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  loadMission();
});
</script>

<template>
  <div class="mission-profile-view">
    <NCard v-if="mission" title="任务档案" :bordered="false" style="border-radius: 8px">
      <div class="mission-header">
        <div class="mission-title">{{ mission.title }}</div>
        <NTag type="primary">{{ mission.status }}</NTag>
        <NTag type="error">{{ mission.priority }}优先级</NTag>
      </div>

      <div class="mission-section">
        <div class="section-title">基本信息</div>
        <div class="info-grid">
          <div class="info-item">
            <span class="info-label">负责人</span>
            <div class="info-value">
              <NAvatar :size="24" :src="mission.assignee.avatar" round />
              <span>{{ mission.assignee.name }}</span>
            </div>
          </div>
          <div class="info-item">
            <span class="info-label">创建人</span>
            <div class="info-value">
              <NAvatar :size="24" :src="mission.creator.avatar" round />
              <span>{{ mission.creator.name }}</span>
            </div>
          </div>
          <div class="info-item">
            <span class="info-label">开始时间</span>
            <span class="info-value">{{ mission.startDate }}</span>
          </div>
          <div class="info-item">
            <span class="info-label">结束时间</span>
            <span class="info-value">{{ mission.endDate }}</span>
          </div>
        </div>
      </div>

      <div class="mission-section">
        <div class="section-title">任务描述</div>
        <p class="mission-desc">{{ mission.description }}</p>
      </div>

      <div class="mission-section">
        <div class="section-title">附件 ({{ mission.attachments }})</div>
        <div class="attachments">
          <div v-for="i in mission.attachments" :key="i" class="attachment-item">
            <NIcon :component="FileOutline" :size="20" aria-hidden="true" />
            <span>附件{{ i }}</span>
          </div>
        </div>
      </div>

      <div class="mission-section">
        <div class="section-title">评论 ({{ mission.comments }})</div>
        <NEmpty v-if="mission.comments === 0" description="暂无评论" />
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.mission-profile-view {
  padding: 16px;
}

.mission-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 24px;
}

.mission-title {
  font-size: 20px;
  font-weight: 600;
  color: var(--text-1);
  flex: 1;
}

.mission-section {
  margin-bottom: 24px;
}

.section-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--line-color);
}

.info-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}

.info-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.info-label {
  font-size: 12px;
  color: var(--text-3);
}

.info-value {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  color: var(--text-1);
}

.mission-desc {
  font-size: 14px;
  color: var(--text-2);
  line-height: 1.6;
}

.attachments {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}

.attachment-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  background: var(--hover-bg-color);
  border-radius: 4px;
  font-size: 13px;
  color: var(--text-2);
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>
