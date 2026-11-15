<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NCard, NIcon, NList, NListItem, NStep, NSteps, NTag, useMessage } from 'naive-ui';

const router = useRouter();
const route = useRoute();
const message = useMessage();

const currentProcess = reactive({
  id: '',
  name: '请假申请流程',
  icon: '📝',
  industry: '通用',
  nodeCount: 5,
  usageCount: 1256
});

const processNodes = ref([
  { id: 'n1', name: '开始节点', description: '流程启动', type: 'success', approver: '' },
  { id: 'n2', name: '填写申请', description: '申请人填写请假信息', type: 'info', approver: '' },
  { id: 'n3', name: '直属领导审批', description: '直属上级审批通过', type: 'warning', approver: '部门经理' },
  { id: 'n4', name: '人事备案', description: 'HR进行备案登记', type: 'info', approver: '人事专员' },
  { id: 'n5', name: '结束节点', description: '流程结束', type: 'success', approver: '' }
]);

const goBack = () => {
  router.back();
};

const handleUse = () => {
  message.success(`正在使用流程「${currentProcess.name}」创建实例...`);
};

const handleFavorite = () => {
  message.info('已添加到收藏');
};

onMounted(() => {
  const processId = route.query.id as string;
  if (processId) {
    currentProcess.id = processId;
  }
});
</script>

<template>
  <div class="process-detail-container">
    <!-- 返回按钮 -->
    <NButton quaternary class="back-btn" @click="goBack">
      <template #icon>
        <NIcon aria-hidden="true"><ArrowBackIcon /></NIcon>
      </template>
      返回
    </NButton>

    <!-- 流程信息 -->
    <NCard class="info-card" :bordered="false">
      <div class="process-header">
        <div class="process-icon-large">{{ currentProcess.icon }}</div>
        <div class="process-info">
          <h2 class="process-name">{{ currentProcess.name }}</h2>
          <div class="process-tags">
            <NTag type="info" size="small">{{ currentProcess.industry }}</NTag>
            <NTag type="success" size="small">已发布</NTag>
          </div>
          <div class="process-stats">
            <span class="stat-item">
              <NIcon aria-hidden="true"><NodesIcon /></NIcon>
              {{ currentProcess.nodeCount }} 节点
            </span>
            <span class="stat-item">
              <NIcon aria-hidden="true"><PeopleIcon /></NIcon>
              {{ currentProcess.usageCount }} 次使用
            </span>
          </div>
        </div>
        <div class="process-actions">
          <NButton type="primary" size="large" @click="handleUse">
            <template #icon>
              <NIcon aria-hidden="true"><PlayIcon /></NIcon>
            </template>
            立即使用
          </NButton>
          <NButton size="large" @click="handleFavorite">
            <template #icon>
              <NIcon aria-hidden="true"><HeartIcon /></NIcon>
            </template>
            收藏
          </NButton>
        </div>
      </div>
    </NCard>

    <div class="content-layout">
      <!-- 流程图预览 -->
      <NCard class="flowchart-card" :bordered="false">
        <template #header>流程图预览</template>
        <div class="flowchart-placeholder">
          <NIcon size="80" color="#ccc" aria-hidden="true"><GitBranchIcon /></NIcon>
          <p>流程图预览区域</p>
          <p class="hint">流程将在这里展示节点和连接关系</p>
        </div>
      </NCard>

      <!-- 节点说明 -->
      <NCard class="nodes-card" :bordered="false">
        <template #header>流程节点说明</template>
        <NList hoverable clickable>
          <NListItem v-for="(node, idx) in processNodes" :key="node.id">
            <div class="node-item">
              <div class="node-icon">
                <NTag circle size="small" :type="node.type">
                  {{ idx + 1 }}
                </NTag>
              </div>
              <div class="node-info">
                <div class="node-name">{{ node.name }}</div>
                <div class="node-desc">{{ node.description }}</div>
                <div v-if="node.approver" class="node-approver">
                  <NIcon size="14" aria-hidden="true"><PersonIcon /></NIcon>
                  审批人: {{ node.approver }}
                </div>
              </div>
            </div>
          </NListItem>
        </NList>
      </NCard>
    </div>

    <!-- 使用说明 -->
    <NCard class="guide-card" :bordered="false">
      <template #header>使用说明</template>
      <NSteps :current="3" vertical>
        <NStep title="选择模板" description="从流程市场选择需要的流程模板" />
        <NStep title="填写表单" description="根据流程要求填写申请表单" />
        <NStep title="提交审批" description="提交后自动流转到相应审批节点" />
        <NStep title="完成流程" description="审批通过后流程完成，相关数据归档" />
      </NSteps>
    </NCard>
  </div>
</template>

<style scoped>
.process-detail-container {
  padding: 20px;
  min-height: calc(100vh - 60px);
}

.back-btn {
  margin-bottom: 16px;
}

.info-card {
  border-radius: 12px;
  margin-bottom: 20px;
}

.process-header {
  display: flex;
  gap: 24px;
  align-items: flex-start;
}

.process-icon-large {
  font-size: 72px;
}

.process-info {
  flex: 1;
}

.process-name {
  margin: 0 0 12px;
  font-size: 24px;
  color: var(--text-1);
}

.process-tags {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.process-stats {
  display: flex;
  gap: 24px;
  color: var(--text-2);
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 4px;
}

.process-actions {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.content-layout {
  display: flex;
  gap: 20px;
  margin-bottom: 20px;
}

.flowchart-card {
  flex: 1;
  border-radius: 12px;
}

.flowchart-placeholder {
  height: 400px;
  background: var(--fill-2);
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  color: var(--text-3);
}

.hint {
  font-size: 12px;
}

.nodes-card {
  width: 400px;
  border-radius: 12px;
}

.node-item {
  display: flex;
  gap: 12px;
  align-items: flex-start;
}

.node-icon {
  flex-shrink: 0;
}

.node-info {
  flex: 1;
}

.node-name {
  font-weight: 600;
  margin-bottom: 4px;
}

.node-desc {
  font-size: 12px;
  color: var(--text-2);
  margin-bottom: 4px;
}

.node-approver {
  font-size: 12px;
  color: #667eea;
  display: flex;
  align-items: center;
  gap: 4px;
}

.guide-card {
  border-radius: 12px;
}
</style>
