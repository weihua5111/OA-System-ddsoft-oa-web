<script setup lang="ts">
/**
 * 合同详情页面
 * FlowEngine 人事管理模块
 * 功能：查看合同详情、倒计时、合同内容预览
 */
import { defineOptions } from 'vue';
import { ref, reactive, computed, onMounted, onUnmounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NCard,
  NButton,
  NSpace,
  NGrid,
  NGi,
  NTag,
  NIcon,
  NAvatar,
  NAlert,
  NDescriptions,
  NDescriptionsItem,
  NSpin,
  NDivider,
  NEmpty,
  useMessage
} from 'naive-ui';
import {
  CONTRACT_TYPE_OPTIONS,
  CONTRACT_STATUS_OPTIONS,
  type ContractPO
} from '@/types/api/personnel';
import {
  fetchContractDetail,
  signContract
} from '@/service/api/modules/personnel';
import RichTextEditor from '@/components/workflow/RichTextEditor.vue';
import dayjs from 'dayjs';
import 'dayjs/locale/zh-cn';

dayjs.locale('zh-cn');

defineOptions({ name: 'PersonnelmanagementContractDetail' });

const route = useRoute();
const router = useRouter();
const message = useMessage();

// 加载状态
const loading = ref(false);

// 合同数据
const contract = ref<ContractPO>({
  name: '',
  departmentName: '',
  status: '1',
  title: '',
  type: '',
  startTime: '',
  endTime: '',
  entryTime: '',
  numberOfYears: 0,
  probationTime: 0,
  content: '',
  remarks: ''
});

// 倒计时数据
const countdown = reactive({
  days: 0,
  hours: 0,
  minutes: 0,
  seconds: 0
});

let countdownTimer: ReturnType<typeof setInterval> | null = null;

// 状态标签配置
const statusTagType = computed(() => {
  const map: Record<string, 'error' | 'success' | 'warning'> = {
    '0': 'error',
    '1': 'success',
    '2': 'warning'
  };
  return map[contract.value.status || ''] || 'default';
});

const statusText = computed(() => {
  const map: Record<string, string> = {
    '0': '已过期',
    '1': '正常',
    '2': '即将过期'
  };
  return map[contract.value.status || ''] || '未知';
});

// 合同类型文本
const contractTypeText = computed(() => {
  const opt = CONTRACT_TYPE_OPTIONS.find(o => o.value === contract.value.type);
  return opt?.label || '-';
});

// 倒计时显示文本
const countdownText = computed(() => {
  if (contract.value.status === '0') {
    return '已过期';
  }
  if (contract.value.status === '2') {
    return `距离到期：${countdown.days}天 ${countdown.hours}小时 ${countdown.minutes}分钟 ${countdown.seconds}秒`;
  }
  return '合同正常';
});

// 计算倒计时
function calculateCountdown() {
  if (!contract.value.endTime) return;

  const end = dayjs(contract.value.endTime);
  const now = dayjs();
  const diff = end.diff(now, 'second');

  if (diff <= 0) {
    countdown.days = 0;
    countdown.hours = 0;
    countdown.minutes = 0;
    countdown.seconds = 0;
    return;
  }

  countdown.days = Math.floor(diff / (24 * 60 * 60));
  countdown.hours = Math.floor((diff % (24 * 60 * 60)) / (60 * 60));
  countdown.minutes = Math.floor((diff % (60 * 60)) / 60);
  countdown.seconds = Math.floor(diff % 60);
}

// 开始倒计时
function startCountdown() {
  calculateCountdown();
  countdownTimer = setInterval(calculateCountdown, 1000);
}

// 停止倒计时
function stopCountdown() {
  if (countdownTimer) {
    clearInterval(countdownTimer);
    countdownTimer = null;
  }
}

// 加载合同详情
async function loadContractDetail() {
  const id = route.params.id as string;
  if (!id) {
    message.error('合同ID不存在');
    router.back();
    return;
  }

  loading.value = true;
  try {
    const res = await fetchContractDetail(id);
    if (res) {
      contract.value = res;
      startCountdown();
    }
  } catch (e) {
    message.error('加载合同详情失败');
  } finally {
    loading.value = false;
  }
}

// 签署合同
async function handleSign() {
  try {
    await signContract(contract.value.id!);
    message.success('签署成功');
    loadContractDetail();
  } catch (e) {
    message.error('签署失败');
  }
}

// 返回列表
function handleBack() {
  router.push('/personnelmanagement/contract');
}

// 预览文件
function handlePreviewFile(file: any) {
  const fileName = file.fileName || '';
  const ext = fileName.split('.').pop()?.toLowerCase() || '';

  // 图片直接打开
  if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'].includes(ext)) {
    window.open(`/api${file.filePath}`, '_blank');
    return;
  }

  // 其他文件使用预览
  const previewUrl = `/onlineFilePreview/onlinePreview?url=${encodeURIComponent(
    btoa(`/api${file.filePath}`)
  )}`;
  window.open(previewUrl, '_blank');
}

// 下载文件
function handleDownload(file: any) {
  const link = document.createElement('a');
  link.href = `/api${file.filePath}`;
  link.download = file.fileName;
  link.click();
}

onMounted(() => {
  loadContractDetail();
});

onUnmounted(() => {
  stopCountdown();
});
</script>

<template>
  <div class="contract-details-container">
    <!-- 顶部背景 -->
    <div class="header-bg">
      <div class="header-content">
        <n-button text @click="handleBack" style="color: #fff">
          <n-icon size="20" aria-hidden="true"><i class="i-ant-design-arrow-left-outlined" /></n-icon>
          返回列表
        </n-button>

        <div class="user-info-row">
          <div class="user-info-left">
            <n-avatar
              :size="64"
              round
              style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%)"
            >
              {{ contract.name?.charAt(0) || '员' }}
            </n-avatar>
            <div class="user-info-text">
              <div class="user-name">{{ contract.name || '-' }}</div>
              <div class="user-dept">{{ contract.departmentName || '-' }}</div>
            </div>
            <n-tag :type="statusTagType" size="medium">
              {{ statusText }}
            </n-tag>
          </div>
          <div class="user-info-right">
            <div class="countdown-text">
              {{ countdownText }}
            </div>
            <n-space>
              <n-button type="primary" @click="handleSign">
                <template #icon>
                  <n-icon aria-hidden="true"><i class="i-ant-design-edit-outlined" /></n-icon>
                </template>
                签署合同
              </n-button>
            </n-space>
          </div>
        </div>
      </div>
    </div>

    <!-- 合同信息卡片 -->
    <div class="content-wrapper">
      <n-card title="合同信息" class="info-card">
        <n-descriptions :column="4" label-placement="left">
          <n-descriptions-item label="合同标题">
            {{ contract.title || '-' }}
          </n-descriptions-item>
          <n-descriptions-item label="合同类型">
            {{ contractTypeText }}
          </n-descriptions-item>
          <n-descriptions-item label="合同甲方">
            {{ contract.partyA || '-' }}
          </n-descriptions-item>
          <n-descriptions-item label="合同乙方">
            {{ contract.name || '-' }}
          </n-descriptions-item>
          <n-descriptions-item label="合同开始时间">
            {{ contract.startTime || '-' }}
          </n-descriptions-item>
          <n-descriptions-item label="合同结束时间">
            {{ contract.endTime || '-' }}
          </n-descriptions-item>
          <n-descriptions-item label="合同年限">
            {{ contract.numberOfYears ? `${contract.numberOfYears}年` : '-' }}
          </n-descriptions-item>
          <n-descriptions-item label="入职日期">
            {{ contract.entryTime || '-' }}
          </n-descriptions-item>
          <n-descriptions-item label="试用期">
            {{ contract.probationTime ? `${contract.probationTime}个月` : '-' }}
          </n-descriptions-item>
        </n-descriptions>
      </n-card>

      <!-- 合同内容 -->
      <n-card title="合同内容" class="content-card">
        <rich-text-editor
          v-model="contract.content"
          :readonly="true"
          :height="400"
          placeholder="暂无合同内容"
        />
      </n-card>

      <!-- 说明备注 -->
      <n-card title="说明备注" class="remarks-card">
        <div v-if="contract.remarks" class="remarks-content">
          {{ contract.remarks }}
        </div>
        <n-empty v-else description="暂无备注" />
      </n-card>

      <!-- 合同附件 -->
      <n-card title="合同附件" class="files-card">
        <template v-if="contract.dataFileList && contract.dataFileList.length > 0">
          <div class="file-list">
            <div
              v-for="(file, index) in contract.dataFileList"
              :key="index"
              class="file-item"
            >
              <div class="file-info">
                <n-icon size="20" color="#1890ff" aria-hidden="true">
                  <i class="i-ant-design-paper-clip-outlined" />
                </n-icon>
                <span class="file-name">{{ file.fileName }}</span>
              </div>
              <n-space>
                <n-button text type="primary" @click="handlePreviewFile(file)">
                  <n-icon aria-hidden="true"><i class="i-ant-design-eye-outlined" /></n-icon>
                  预览
                </n-button>
                <n-button text type="primary" @click="handleDownload(file)">
                  <n-icon aria-hidden="true"><i class="i-ant-design-download-outlined" /></n-icon>
                  下载
                </n-button>
              </n-space>
            </div>
          </div>
        </template>
        <n-empty v-else description="暂无附件" />
      </n-card>
    </div>
  </div>
</template>

<style scoped>
.contract-details-container {
  min-height: calc(100vh - 120px);
}

.header-bg {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  padding: 20px;
}

.header-content {
  max-width: 1400px;
  margin: 0 auto;
}

.user-info-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 16px;
}

.user-info-left {
  display: flex;
  align-items: center;
  gap: 16px;
}

.user-info-text {
  color: #fff;
}

.user-name {
  font-size: 24px;
  font-weight: 600;
}

.user-dept {
  font-size: 14px;
  opacity: 0.9;
}

.user-info-right {
  display: flex;
  align-items: center;
  gap: 20px;
}

.countdown-text {
  font-size: 20px;
  font-weight: 600;
  color: #fff4a9;
}

.content-wrapper {
  max-width: 1400px;
  margin: -40px auto 20px;
  padding: 0 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.info-card,
.content-card,
.remarks-card,
.files-card {
  border-radius: 8px;
}

.remarks-content {
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 6px;
  line-height: 1.8;
  color: #333;
}

.file-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.file-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  background: var(--hover-bg-color);
  border-radius: 6px;
  transition: background 0.3s;
}

.file-item:hover {
  background: var(--hover-bg-color);
}

.file-info {
  display: flex;
  align-items: center;
  gap: 8px;
}

.file-name {
  color: #333;
  font-weight: 500;
}
</style>
