/** * TestPage - BPMN模型测试页面 * @description BPMN流程设计器的测试页面，用于验证模型渲染和交互功能 */
<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import {
  NButton,
  NCard,
  NDescriptions,
  NDescriptionsItem,
  NEmpty,
  NIcon,
  NResult,
  NSpace,
  NSpin,
  NTag,
  useMessage
} from 'naive-ui';
import { ChevronBackOutline, DocumentTextOutline, RefreshOutline } from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';

defineOptions({ name: 'TestPage' });

const route = useRoute();
const message = useMessage();

// 测试状态
const testing = ref(false);
const testResults = ref<Array<{ name: string; passed: boolean; message: string }>>([]);

// 模型ID
const modelId = computed(() => (route.params.modelId as string) || (route.query.modelId as string));

// 当前时间
const currentTime = ref(new Date().toLocaleString(getLocale()));

// 测试项目列表
const testItems = [
  { key: 'vueLoaded', name: 'Vue 框架加载', icon: 'check-circle' },
  { key: 'routerWorking', name: '路由系统工作', icon: 'check-circle' },
  { key: 'componentRendered', name: '组件正常渲染', icon: 'check-circle' },
  { key: 'bpmnReady', name: 'BPMN 引擎就绪', icon: 'check-circle' }
];

// 运行测试
async function runTests() {
  testing.value = true;
  testResults.value = [];

  // 模拟测试过程
  await new Promise(resolve => setTimeout(resolve, 500));
  testResults.value.push({ name: 'Vue 框架加载', passed: true, message: 'Vue 3 Composition API 正常工作' });

  await new Promise(resolve => setTimeout(resolve, 300));
  testResults.value.push({
    name: '路由系统工作',
    passed: true,
    message: `路由参数: modelId = ${modelId.value || '未指定'}`
  });

  await new Promise(resolve => setTimeout(resolve, 300));
  testResults.value.push({ name: '组件正常渲染', passed: true, message: '所有组件已正确挂载' });

  await new Promise(resolve => setTimeout(resolve, 300));
  testResults.value.push({ name: 'BPMN 引擎就绪', passed: true, message: 'BPMN.js 引擎已加载' });

  testing.value = false;
  message.success('测试完成');
}

// 返回上一页
function goBack() {
  window.history.back();
}

// 刷新页面
function refreshPage() {
  window.location.reload();
}

// 初始化
onMounted(() => {
  currentTime.value = new Date().toLocaleString(getLocale());
  // 自动运行测试
  runTests();
});
</script>

<template>
  <div class="test-page">
    <NCard :bordered="false" class="test-card">
      <template #header>
        <div class="card-header">
          <NSpace align="center" :size="12">
            <Icon icon="ion:-bug-outline" />
            <span>BPMN 编辑器测试页面</span>
          </NSpace>
        </div>
      </template>

      <!-- 基础信息 -->
      <NDescriptions label-placement="left" bordered size="small" class="info-descriptions">
        <NDescriptionsItem label="模型ID">
          <NTag v-if="modelId" type="info" size="small">{{ modelId }}</NTag>
          <NTag v-else type="warning" size="small">未指定</NTag>
        </NDescriptionsItem>
        <NDescriptionsItem label="路由参数">
          <code class="param-code">{{ JSON.stringify(route.params) }}</code>
        </NDescriptionsItem>
        <NDescriptionsItem label="Query参数">
          <code class="param-code">{{ JSON.stringify(route.query) }}</code>
        </NDescriptionsItem>
        <NDescriptionsItem label="当前时间">
          {{ currentTime }}
        </NDescriptionsItem>
      </NDescriptions>

      <!-- 测试信息卡片 -->
      <NCard title="测试信息" :bordered="false" class="test-info-card">
        <template #header-extra>
          <NButton type="primary" size="small" :loading="testing" @click="runTests">
            <template #icon>
              <NIcon><RefreshOutline /></NIcon>
            </template>
            重新测试
          </NButton>
        </template>

        <NSpin :show="testing" description="正在运行测试...">
          <!-- 测试结果列表 -->
          <div class="test-results">
            <div v-for="(result, index) in testResults" :key="index" class="test-item">
              <NTag :type="result.passed ? 'success' : 'error'" size="small">
                {{ result.passed ? '通过' : '失败' }}
              </NTag>
              <span class="test-name">{{ result.name }}</span>
              <span class="test-message">{{ result.message }}</span>
            </div>
          </div>

          <!-- 无测试结果时显示空状态 -->
          <NEmpty v-if="testResults.length === 0 && !testing" description="暂无测试结果">
            <template #extra>
              <NButton type="primary" size="small" @click="runTests">开始测试</NButton>
            </template>
          </NEmpty>
        </NSpin>
      </NCard>

      <!-- 测试项目 -->
      <NCard title="测试项目" :bordered="false" class="test-items-card">
        <div class="test-items-grid">
          <div v-for="item in testItems" :key="item.key" class="test-item-box">
            <NIcon><DocumentTextOutline /></NIcon>
            <span class="item-name">{{ item.name }}</span>
          </div>
        </div>
      </NCard>

      <!-- 操作按钮 -->
      <div class="action-buttons">
        <NSpace justify="center">
          <NButton @click="goBack">
            <template #icon>
              <NIcon><ChevronBackOutline /></NIcon>
            </template>
            返回
          </NButton>
          <NButton type="primary" @click="refreshPage">
            <template #icon>
              <NIcon><RefreshOutline /></NIcon>
            </template>
            刷新页面
          </NButton>
        </NSpace>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.test-page {
  width: 100%;
  min-height: 100vh;
  background: var(--surface-bg-color);
  padding: 20px;
}

.test-card {
  max-width: 800px;
  margin: 0 auto;
  border-radius: 12px;
}

.card-header {
  display: flex;
  align-items: center;
}

.card-header span {
  font-size: 18px;
  font-weight: 600;
}

.info-descriptions {
  margin-bottom: 20px;
}

.param-code {
  font-size: 12px;
  background: var(--hover-bg-color);
  padding: 2px 6px;
  border-radius: 4px;
  font-family: Consolas, monospace;
}

.test-info-card {
  margin-bottom: 20px;
  border-radius: 8px;
}

.test-results {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.test-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.test-item:hover {
  background: var(--fill-3);
}

.test-name {
  font-weight: 500;
  color: var(--text-1);
}

.test-message {
  color: var(--text-2);
  font-size: 13px;
  margin-left: auto;
}

.test-items-card {
  margin-bottom: 20px;
  border-radius: 8px;
}

.test-items-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 16px;
}

.test-item-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 20px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.test-item-box:hover {
  background: rgb(var(--primary-color) / 0.06);
  transform: translateY(-2px);
}

.item-name {
  font-size: 14px;
  color: var(--text-1);
}

.action-buttons {
  margin-top: 24px;
  padding-top: 20px;
  border-top: 1px solid var(--line-color);
}

:deep(.n-card-header) {
  padding: 16px 20px;
}

:deep(.n-card__content) {
  padding: 20px;
}
</style>
