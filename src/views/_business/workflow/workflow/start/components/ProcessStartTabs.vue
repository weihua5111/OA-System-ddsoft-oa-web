/**
 * ProcessStartTabs - 流程发起Tab页组件
 * @description 流程发起页面Tab切换组件，包含提交成功提示和进度查看
 * 功能：
 * 1. 提交成功提示和查看详情
 * 2. 订阅/取消订阅动态
 * 3. 步骤进度展示
 * 4. 看板视图集成
 */
<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  NCard,
  NLayout,
  NLayoutSider,
  NLayoutContent,
  NSteps,
  NStep,
  NButton,
  NSpace,
  NSpin,
  NResult,
  NIcon,
  useMessage,
  useDialog
} from 'naive-ui';
;
import FlowKanban from '@/views/_business/workflow/workflow/task/components/FlowKanban.vue';
import { fetchFlowSubscribe } from '@/service/api/workflow';
import { getLocale } from '@/utils/format';

defineOptions({ name: 'ProcessStartTabs' });

const router = useRouter();
const message = useMessage();
const dialog = useDialog();

const props = defineProps<{
  /** 流程实例ID */
  procId?: string;
  /** 步骤ID */
  stepId?: string;
  /** 实例ID */
  instId?: string;
  /** 步骤名称 */
  stepName?: string;
  /** 表单ID */
  formId?: string;
  /** 表单版本 */
  frmVer?: string;
  /** 任务ID */
  taskId?: string;
  /** 是否显示成功提示 */
  showSuccess?: boolean;
  /** 是否订阅 */
  isSubscribe?: boolean;
  /** 看板数据 */
  kbList?: Array<{
    name: string;
    value: number;
    backgroundColor?: string;
    icon?: string;
    style?: number;
  }>;
  /** 步骤列表 */
  stepList?: Array<{
    stepId: string;
    stepName: string;
    dealTime?: string;
    userStatusName?: string;
  }>;
  /** 当前步骤索引 */
  currentStepIndex?: number;
  /** 看板步骤ID列表 */
  tabStepIdList?: Array<{ key: string; label: string; num?: number }>;
  /** 看板样式 */
  tabStepStyle?: string;
  /** 看板显示标志 */
  tabFlag?: boolean;
  /** 统计显示标志 */
  statisticsFlag?: boolean;
  /** 任务类型 */
  taskType?: number;
  /** 步骤标志 */
  stepFlag?: boolean;
  /** 列表标志 */
  listFlag?: boolean;
  /** Tab显示标志 */
  showTabFlag?: boolean;
  /** 应用显示标志 */
  appShow?: string;
  /** 自定义key */
  defalkey?: string;
  /** OA打开类型 */
  oaOpenType?: string;
  /** 应用ID */
  appLication?: string;
  /** 流程定义ID */
  modelId?: string;
}>();

const emit = defineEmits<{
  (e: 'changeStep', stepId: string): void;
  (e: 'subscribe', type: 1 | 2): void;
  (e: 'openDetail'): void;
  (e: 'dataLoaded'): void;
}>();

// 加载状态
const loading = ref(false);

// 本地订阅状态
const localIsSubscribe = ref(false);

// 监听props中的订阅状态
watch(() => props.isSubscribe, (val) => {
  localIsSubscribe.value = val || false;
}, { immediate: true });

// 当前Tab步骤索引
const currentStep = computed(() => {
  if (!props.currentStepIndex) return 0;
  return props.currentStepIndex;
});

// 构建详情URL
function buildDetailUrl(): string {
  const params = new URLSearchParams({
    flowId: props.procId || '',
    stepId: props.stepId || '',
    formId: props.formId || '',
    frmVer: props.frmVer || '',
    instId: props.instId || '',
    taskId: props.taskId || '',
    stepName: props.stepName || '',
    readOnly: 'true'
  });
  return `/workflow/task/detail?${params.toString()}`;
}

// 查看详情
function openDetail() {
  const url = buildDetailUrl();
  window.open(url, '_blank');
  emit('openDetail');
}

// 订阅/取消订阅
async function handleSubscribe(type: 1 | 2) {
  if (!props.instId) {
    message.warning('实例ID不存在');
    return;
  }

  loading.value = true;
  try {
    const res = await fetchFlowSubscribe({ instId: props.instId, type: String(type) });
    if (res.code === 0) {
      localIsSubscribe.value = type === 1;
      message.success(type === 1 ? '订阅成功' : '取消订阅成功');
      emit('subscribe', type);
    } else {
      message.error(res.message || '操作失败');
    }
  } catch (error) {
    message.error('操作失败');
  } finally {
    loading.value = false;
  }
}

// 切换步骤
function changeStep(key: string) {
  emit('changeStep', key);
}

// 格式化时间
function formatTime(time?: string): string {
  if (!time) return '-';
  try {
    return new Date(time).toLocaleString(getLocale());
  } catch {
    return time;
  }
}

// 监听props变化
watch(() => [props.instId, props.stepId], () => {
  // 当实例ID或步骤ID变化时，触发数据加载完成事件
  emit('dataLoaded');
}, { immediate: true });

// 暴露方法
defineExpose({
  openDetail,
  handleSubscribe
});
</script>

<template>
  <div class="process-start-tabs">
    <!-- 提交成功提示 -->
    <NCard v-if="showSuccess" class="success-card">
      <NLayout>
        <NLayoutSider
          :width="220"
          content-style="text-align: center; padding: 16px"
        >
          <NIcon size="50" color="#52c41a" aria-hidden="true">
            <CheckCircleFilled />
          </NIcon>
          <div class="success-title">提交成功</div>
          <NSpace vertical :size="8">
            <NButton type="primary" @click="openDetail">
              查看详情
            </NButton>
            <NButton
              v-if="!localIsSubscribe"
              type="primary"
              @click="handleSubscribe(1)"
            >
              订阅动态
            </NButton>
            <NButton
              v-else
              type="default"
              @click="handleSubscribe(2)"
            >
              取消订阅
            </NButton>
          </NSpace>
        </NLayoutSider>

        <NLayoutContent content-style="padding: 16px">
          <div class="progress-title">当前进度</div>
          <NSteps
            :current="currentStep"
            progress-dot
            style="margin-top: 26px"
          >
            <NStep
              v-for="(step, index) in stepList"
              :key="step.stepId + '_' + index"
              :title="step.stepName"
              :description="step.dealTime || step.userStatusName || '未开始'"
            />
          </NSteps>
        </NLayoutContent>
      </NLayout>
    </NCard>

    <!-- 看板视图 -->
    <FlowKanban
      v-if="tabFlag && tabStepIdList?.length"
      :tab-step-id-list="tabStepIdList"
      :tab-step-style="tabStepStyle"
      :statistics-flag="statisticsFlag"
      :kb-data-list="kbList"
      @change-step="changeStep"
    />
  </div>
</template>

<style scoped>
.process-start-tabs {
  width: 100%;
}

.success-card {
  margin-bottom: 16px;
  border-radius: 12px;
}

.success-title {
  font-size: 18px;
  font-weight: 600;
  margin-top: 6px;
}

.progress-title {
  font-size: 17px;
  font-weight: 700;
  margin-bottom: 16px;
}
</style>
