<script setup lang="ts">
/**
 * 合同详情页面
 * FlowEngine 人事管理模块
 * 功能：查看合同详情、倒计时、合同内容预览
 */
import { defineOptions } from 'vue';
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NAlert,
  NAvatar,
  NButton,
  NCard,
  NDescriptions,
  NDescriptionsItem,
  NDivider,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NSpace,
  NSpin,
  NTag,
  useMessage
} from 'naive-ui';
import dayjs from 'dayjs';
import { fetchContractDetail, signContract } from '@/service/api/modules/personnel';
import { CONTRACT_STATUS_OPTIONS, CONTRACT_TYPE_OPTIONS, type ContractPO } from '@/types/api/personnel';
import RichTextEditor from '@/components/workflow/RichTextEditor.vue';
import { openFilePreview } from '@/components/file-viewer';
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
    const { data, error } = await fetchContractDetail(id);
    if (!error && data) {
      // 详情接口返回 { baseInfo, countdown, employeeInfo } 聚合对象，合同主信息在 baseInfo
      contract.value = (data.baseInfo ?? data) as ContractPO;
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
  if (!file) return;
  openFilePreview({
    fileName: file.fileName || file.name || '文件',
    fileHref: file.filePath || file.fileHref || file.fileUrl || file.url || '',
    fileSize: file.fileSize ?? file.size ?? null
    // 合同附件 id 不是 filemanager fileId，勿传入以免打错预览接口
  });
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
        <NButton text style="color: #fff" @click="handleBack">
          <NIcon size="20" aria-hidden="true"><i class="i-ant-design-arrow-left-outlined" /></NIcon>
          返回列表
        </NButton>

        <div class="user-info-row">
          <div class="user-info-left">
            <NAvatar :size="64" round style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%)">
              {{ contract.name?.charAt(0) || '员' }}
            </NAvatar>
            <div class="user-info-text">
              <div class="user-name">{{ contract.name || '-' }}</div>
              <div class="user-dept">{{ contract.departmentName || '-' }}</div>
            </div>
            <NTag :type="statusTagType" size="medium">
              {{ statusText }}
            </NTag>
          </div>
          <div class="user-info-right">
            <div class="countdown-text">
              {{ countdownText }}
            </div>
            <NSpace>
              <NButton type="primary" @click="handleSign">
                <template #icon>
                  <NIcon aria-hidden="true"><i class="i-ant-design-edit-outlined" /></NIcon>
                </template>
                签署合同
              </NButton>
            </NSpace>
          </div>
        </div>
      </div>
    </div>

    <!-- 合同信息卡片 -->
    <div class="content-wrapper">
      <NCard title="合同信息" class="info-card">
        <NDescriptions :column="4" label-placement="left">
          <NDescriptionsItem label="合同标题">
            {{ contract.title || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="合同类型">
            {{ contractTypeText }}
          </NDescriptionsItem>
          <NDescriptionsItem label="合同甲方">
            {{ contract.partyA || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="合同乙方">
            {{ contract.name || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="合同开始时间">
            {{ contract.startTime || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="合同结束时间">
            {{ contract.endTime || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="合同年限">
            {{ contract.numberOfYears ? `${contract.numberOfYears}年` : '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="入职日期">
            {{ contract.entryTime || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="试用期">
            {{ contract.probationTime ? `${contract.probationTime}个月` : '-' }}
          </NDescriptionsItem>
        </NDescriptions>
      </NCard>

      <!-- 合同内容 -->
      <NCard title="合同内容" class="content-card">
        <RichTextEditor v-model="contract.content" :readonly="true" :height="400" placeholder="暂无合同内容" />
      </NCard>

      <!-- 说明备注 -->
      <NCard title="说明备注" class="remarks-card">
        <div v-if="contract.remarks" class="remarks-content">
          {{ contract.remarks }}
        </div>
        <NEmpty v-else description="暂无备注" />
      </NCard>

      <!-- 合同附件 -->
      <NCard title="合同附件" class="files-card">
        <template v-if="contract.dataFileList && contract.dataFileList.length > 0">
          <div class="file-list">
            <div v-for="(file, index) in contract.dataFileList" :key="index" class="file-item">
              <div class="file-info">
                <NIcon size="20" color="#1890ff" aria-hidden="true">
                  <i class="i-ant-design-paper-clip-outlined" />
                </NIcon>
                <span class="file-name">{{ file.fileName }}</span>
              </div>
              <NSpace>
                <NButton text type="primary" @click="handlePreviewFile(file)">
                  <NIcon aria-hidden="true"><i class="i-ant-design-eye-outlined" /></NIcon>
                  预览
                </NButton>
                <NButton text type="primary" @click="handleDownload(file)">
                  <NIcon aria-hidden="true"><i class="i-ant-design-download-outlined" /></NIcon>
                  下载
                </NButton>
              </NSpace>
            </div>
          </div>
        </template>
        <NEmpty v-else description="暂无附件" />
      </NCard>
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
  color: var(--text-1);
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
  color: var(--text-1);
  font-weight: 500;
}
</style>
