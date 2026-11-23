<script setup lang="ts">
/**
 * 外部使用 - 外部查询页面
 * 对应j前端 external/inquire.vue 和 external/taskDetail.vue
 * 功能：输入流水号查询流程进度，显示流程详情和时间线
 */
import { defineOptions } from 'vue';
import { computed, h, onMounted, reactive, ref } from 'vue';
import { useRoute } from 'vue-router';
import {
  NAlert,
  NButton,
  NCard,
  NDescriptions,
  NDescriptionsItem,
  NDivider,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NImage,
  NImageGroup,
  NInput,
  NModal,
  NResult,
  NSpace,
  NSpin,
  NTag,
  NText,
  NTimeline,
  NTimelineItem,
  useMessage
} from 'naive-ui';
import {
  CheckmarkCircleOutline,
  CloseCircleOutline,
  RefreshOutline,
  SearchOutline,
  TimeOutline
} from '@vicons/ionicons5';
import { fetchExternalQuery } from '@/service/api/workflow';
import type { ExternalQueryResp, ExternalStepInfo } from '@/service/api/workflow/types';
import { $t } from '@/locales';
defineOptions({ name: 'WorkflowExternalQuery' });

const route = useRoute();
const message = useMessage();

// ==================== 状态 ====================
const loading = ref(false);
const hasSearched = ref(false);

// 查询表单
const searchForm = reactive({
  sn: ''
});

// 查询结果
const queryResult = ref<ExternalQueryResp | null>(null);

// 查看详情的弹窗
const detailModalVisible = ref(false);
const currentStepInfo = ref<ExternalStepInfo | null>(null);

// ==================== 计算属性 ====================

/** 是否显示查询结果 */
const showResult = computed(() => hasSearched.value && queryResult.value);

/** 获取状态类型 */
const statusType = computed(() => {
  if (!queryResult.value) return 'default';
  const statusMap: Record<string, 'success' | 'warning' | 'error' | 'info' | 'default'> = {
    running: 'info',
    pending: 'warning',
    completed: 'success',
    cancelled: 'error',
    terminated: 'error'
  };
  return statusMap[queryResult.value.status] || 'default';
});

/** 获取状态标签文本 */
const statusLabel = computed(() => {
  if (!queryResult.value) return '';
  const labelMap: Record<string, string> = {
    running: '进行中',
    pending: '待处理',
    completed: '已完成',
    cancelled: '已取消',
    terminated: '已终止'
  };
  return labelMap[queryResult.value.status] || queryResult.value.status;
});

/** 流程进度百分比 */
const progressPercent = computed(() => {
  if (!queryResult.value?.totalSteps) return 0;
  const completed = queryResult.value.completedSteps || 0;
  return Math.round((completed / queryResult.value.totalSteps) * 100);
});

// ==================== 方法 ====================

/**
 * 查询流程
 */
async function handleQuery() {
  if (!searchForm.sn.trim()) {
    message.warning('请输入流水号');
    return;
  }

  loading.value = true;
  hasSearched.value = false;

  try {
    const res = await fetchExternalQuery(searchForm.sn.trim());
    if (res.data) {
      queryResult.value = res.data;
      hasSearched.value = true;
    } else {
      queryResult.value = null;
      hasSearched.value = true;
      message.info('未找到相关流程');
    }
  } catch (error: any) {
    hasSearched.value = true;
    queryResult.value = null;
    const errorMsg = error?.message || '查询失败，请检查流水号是否正确';
    message.error(errorMsg);
  } finally {
    loading.value = false;
  }
}

/**
 * 重置查询
 */
function handleReset() {
  searchForm.sn = '';
  queryResult.value = null;
  hasSearched.value = false;
}

/**
 * 刷新查询
 */
async function handleRefresh() {
  if (searchForm.sn.trim()) {
    await handleQuery();
  }
}

/**
 * 查看步骤详情
 */
function handleViewStepDetail(step: ExternalStepInfo) {
  currentStepInfo.value = step;
  detailModalVisible.value = true;
}

/**
 * 格式化时间
 */
function formatDateTime(dateStr: string | undefined): string {
  if (!dateStr) return '-';
  const date = new Date(dateStr);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

/**
 * 获取步骤状态图标
 */
function getStepStatusIcon(status: string) {
  const iconMap: Record<string, any> = {
    completed: CheckmarkCircleOutline,
    current: TimeOutline,
    pending: TimeOutline,
    rejected: CloseCircleOutline
  };
  return iconMap[status] || TimeOutline;
}

/**
 * 获取步骤状态颜色
 */
function getStepStatusColor(status: string): string {
  const colorMap: Record<string, string> = {
    completed: '#52c41a',
    current: '#1890ff',
    pending: '#d9d9d9',
    rejected: '#ff4d4f'
  };
  return colorMap[status] || '#d9d9d9';
}

/**
 * 获取审批结果标签类型
 */
function getApprovalResultType(result: string | undefined): 'success' | 'warning' | 'error' | 'info' | 'default' {
  const typeMap: Record<string, 'success' | 'warning' | 'error' | 'info' | 'default'> = {
    pass: 'success',
    agree: 'success',
    approved: 'success',
    reject: 'error',
    disagreed: 'error',
    returned: 'warning',
    cancelled: 'default'
  };
  return typeMap[result || ''] || 'default';
}

/**
 * 获取审批结果标签文本
 */
function getApprovalResultLabel(result: string | undefined): string {
  const labelMap: Record<string, string> = {
    pass: '通过',
    agree: '同意',
    approved: '已批准',
    reject: '驳回',
    disagreed: '不同意',
    returned: '退回',
    cancelled: '取消'
  };
  return labelMap[result || ''] || result || '-';
}

// ==================== 生命周期 ====================
onMounted(() => {
  // 从路由参数获取流水号
  const busNo = route.query.busNo as string;
  if (busNo) {
    searchForm.sn = busNo;
    handleQuery();
  }
});
</script>

<template>
  <div class="external-query-page">
    <NSpin :show="loading">
      <!-- 页面头部 -->
      <NCard :bordered="false" class="mb-4">
        <div class="page-header">
          <div class="header-content">
            <h1 class="page-title">
              <NIcon aria-hidden="true"><SearchOutline /></NIcon>
              {{ $t('workflow.external.query') }}
            </h1>
            <p class="page-desc">请输入您的流水号查询流程办理进度</p>
          </div>
        </div>
      </NCard>

      <!-- 查询区域 -->
      <NCard :bordered="false" class="mb-4">
        <div class="search-area">
          <NInput
            v-model:value="searchForm.sn"
            placeholder="请输入流水号"
            size="large"
            clearable
            @keyup.enter="handleQuery"
          >
            <template #prefix>
              <NIcon aria-hidden="true"><SearchOutline /></NIcon>
            </template>
          </NInput>
          <NSpace class="mt-4">
            <NButton type="primary" size="large" :loading="loading" @click="handleQuery">
              <template #icon>
                <NIcon aria-hidden="true"><SearchOutline /></NIcon>
              </template>
              查询
            </NButton>
            <NButton size="large" @click="handleReset">
              <template #icon>
                <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
              </template>
              重置
            </NButton>
          </NSpace>
        </div>
      </NCard>

      <!-- 查询结果 -->
      <template v-if="showResult && queryResult">
        <!-- 基本信息卡片 -->
        <NCard :bordered="false" class="mb-4">
          <template #header>
            <div class="card-header">
              <span>流程信息</span>
              <NTag :type="statusType" size="small">
                {{ statusLabel }}
              </NTag>
            </div>
          </template>

          <NGrid :cols="3" :x-gap="24" :y-gap="16">
            <!-- 流程名称 -->
            <NGi>
              <NDescriptionsItem label="流程名称">
                {{ queryResult.processName || '-' }}
              </NDescriptionsItem>
            </NGi>

            <!-- 业务标题 -->
            <NGi>
              <NDescriptionsItem label="业务标题">
                {{ queryResult.title || '-' }}
              </NDescriptionsItem>
            </NGi>

            <!-- 流水号 -->
            <NGi>
              <NDescriptionsItem label="流水号">
                <NText strong>{{ queryResult.businessKey || queryResult.sn || '-' }}</NText>
              </NDescriptionsItem>
            </NGi>

            <!-- 发起人 -->
            <NGi>
              <NDescriptionsItem label="发起人">
                {{ queryResult.starterName || '-' }}
              </NDescriptionsItem>
            </NGi>

            <!-- 发起部门 -->
            <NGi>
              <NDescriptionsItem label="发起部门">
                {{ queryResult.deptName || '-' }}
              </NDescriptionsItem>
            </NGi>

            <!-- 发起时间 -->
            <NGi>
              <NDescriptionsItem label="发起时间">
                {{ formatDateTime(queryResult.startTime) }}
              </NDescriptionsItem>
            </NGi>

            <!-- 当前步骤 -->
            <NGi>
              <NDescriptionsItem label="当前步骤">
                <NTag type="info" size="small">
                  {{ queryResult.currentStepName || '-' }}
                </NTag>
              </NDescriptionsItem>
            </NGi>

            <!-- 当前处理人 -->
            <NGi>
              <NDescriptionsItem label="当前处理人">
                {{ queryResult.currentHandlerName || '-' }}
              </NDescriptionsItem>
            </NGi>

            <!-- 完成时间 -->
            <NGi>
              <NDescriptionsItem label="完成时间">
                {{ queryResult.endTime ? formatDateTime(queryResult.endTime) : '-' }}
              </NDescriptionsItem>
            </NGi>
          </NGrid>

          <!-- 进度条 -->
          <NDivider />
          <div class="progress-section">
            <div class="progress-label">
              <span>流程进度</span>
              <NText depth="3">({{ queryResult.completedSteps || 0 }} / {{ queryResult.totalSteps || 0 }} 步)</NText>
            </div>
            <div class="progress-bar">
              <NText class="progress-text">{{ progressPercent }}%</NText>
            </div>
          </div>
        </NCard>

        <!-- 流程时间线 -->
        <NCard :bordered="false" class="mb-4">
          <template #header>
            <div class="card-header">
              <span>流程进度</span>
              <NButton text size="small" @click="handleRefresh">
                <template #icon>
                  <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
                </template>
                刷新
              </NButton>
            </div>
          </template>

          <NTimeline v-if="queryResult.history && queryResult.history.length > 0">
            <NTimelineItem
              v-for="(step, index) in queryResult.history"
              :key="step.id || index"
              :type="step.status === 'completed' ? 'success' : step.status === 'current' ? 'info' : 'default'"
              :color="getStepStatusColor(step.status)"
              :title="step.stepName"
              :content="step.assigneeName ? `办理人：${step.assigneeName}` : ''"
              style="cursor: pointer"
              @click="handleViewStepDetail(step)"
            >
              <template #extra>
                <NText depth="3" class="text-sm">
                  {{ formatDateTime(step.endTime || step.startTime) }}
                </NText>
              </template>
              <template #footer>
                <div v-if="step.opinion" class="step-opinion">
                  <NText depth="2">{{ step.opinion }}</NText>
                </div>
                <div v-if="step.result" class="step-result">
                  <NTag :type="getApprovalResultType(step.result)" size="small">
                    {{ getApprovalResultLabel(step.result) }}
                  </NTag>
                </div>
              </template>
            </NTimelineItem>
          </NTimeline>

          <NEmpty v-else description="暂无流程进度信息" />
        </NCard>

        <!-- 备注信息 -->
        <NCard v-if="queryResult.remark" :bordered="false">
          <template #header>
            <span>备注说明</span>
          </template>
          <NText>{{ queryResult.remark }}</NText>
        </NCard>
      </template>

      <!-- 空状态 -->
      <NCard v-else-if="hasSearched && !queryResult" :bordered="false">
        <NResult status="info" title="未找到相关流程" description="请确认流水号是否正确，或联系系统管理员">
          <template #footer>
            <NSpace justify="center">
              <NButton @click="handleReset">重新输入</NButton>
              <NButton type="primary" @click="$router.push('/workflow/external')">返回申请页面</NButton>
            </NSpace>
          </template>
        </NResult>
      </NCard>

      <!-- 提示信息 -->
      <NCard v-if="!hasSearched" :bordered="false">
        <NAlert type="info" :show-icon="true">
          <template #header>
            <NText strong>查询说明</NText>
          </template>
          <ul class="tips-list">
            <li>请输入您的流水号查询流程办理进度</li>
            <li>流水号在您提交申请后生成，可在申请表单中查看</li>
            <li>如有疑问，请联系系统管理员获取帮助</li>
          </ul>
        </NAlert>
      </NCard>

      <!-- 步骤详情弹窗 -->
      <NModal
        v-model:show="detailModalVisible"
        preset="card"
        :title="currentStepInfo?.stepName || '步骤详情'"
        style="width: 600px"
      >
        <NDescriptions v-if="currentStepInfo" :column="1" bordered label-placement="left">
          <NDescriptionsItem label="步骤名称">
            {{ currentStepInfo.stepName || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="办理人">
            {{ currentStepInfo.assigneeName || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="开始时间">
            {{ formatDateTime(currentStepInfo.startTime) }}
          </NDescriptionsItem>
          <NDescriptionsItem label="完成时间">
            {{ currentStepInfo.endTime ? formatDateTime(currentStepInfo.endTime) : '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="状态">
            <NTag
              :type="
                currentStepInfo.status === 'completed'
                  ? 'success'
                  : currentStepInfo.status === 'current'
                    ? 'info'
                    : 'default'
              "
              size="small"
            >
              {{
                currentStepInfo.status === 'completed'
                  ? '已完成'
                  : currentStepInfo.status === 'current'
                    ? '进行中'
                    : '待处理'
              }}
            </NTag>
          </NDescriptionsItem>
          <NDescriptionsItem v-if="currentStepInfo.opinion" label="审批意见">
            {{ currentStepInfo.opinion }}
          </NDescriptionsItem>
          <NDescriptionsItem v-if="currentStepInfo.result" label="审批结果">
            <NTag :type="getApprovalResultType(currentStepInfo.result)" size="small">
              {{ getApprovalResultLabel(currentStepInfo.result) }}
            </NTag>
          </NDescriptionsItem>
        </NDescriptions>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="detailModalVisible = false">关闭</NButton>
          </NSpace>
        </template>
      </NModal>
    </NSpin>
  </div>
</template>

<style scoped>
.external-query-page {
  padding: 16px;
  min-height: calc(100vh - 120px);
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.header-content {
  flex: 1;
}

.page-title {
  font-size: 24px;
  font-weight: 600;
  margin: 0 0 8px 0;
  display: flex;
  align-items: center;
}

.page-desc {
  color: var(--n-text-color-3);
  margin: 0;
}

.search-area {
  max-width: 600px;
  margin: 0 auto;
  text-align: center;
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
}

.progress-section {
  margin-top: 8px;
}

.progress-label {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.progress-bar {
  height: 20px;
  background: linear-gradient(90deg, #1890ff 0%, #69c0ff 100%);
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  padding-right: 12px;
  min-width: 100px;
  max-width: 100%;
}

.progress-text {
  color: #fff;
  font-size: 12px;
  font-weight: 600;
}

.step-opinion {
  margin-top: 8px;
  padding: 8px;
  background: var(--n-color-elevated);
  border-radius: 4px;
}

.step-result {
  margin-top: 8px;
}

.tips-list {
  margin: 0;
  padding-left: 20px;
  line-height: 2;
}

.tips-list li {
  color: var(--n-text-color-3);
}

.mb-4 {
  margin-bottom: 16px;
}

.mt-4 {
  margin-top: 16px;
}

.mr-2 {
  margin-right: 8px;
}

.text-sm {
  font-size: 14px;
}
</style>
