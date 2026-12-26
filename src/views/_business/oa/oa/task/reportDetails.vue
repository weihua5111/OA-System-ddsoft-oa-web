<script setup lang="ts">
/**
 * 汇报详情页面组件
 * @author chenweihua
 * @description 任务汇报详情展示
 */
import { computed, onMounted, ref } from 'vue';
import { NAvatar, NBackTop, NButton, NCard, NDivider, NEmpty, NIcon, NScrollbar, NSpace, NSpin, NTag } from 'naive-ui';
import { ArrowBackOutline, CloudDownloadOutline, TimeOutline } from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';
import { $t } from '@/locales';
import { type TaskFile, type TaskReport, fetchTaskReportList } from './api';

const props = defineProps<{
  taskId: string;
  reportId?: string;
}>();

const emit = defineEmits<{
  (e: 'back'): void;
  (e: 'refresh'): void;
}>();

// 状态
const loading = ref(false);
const reportList = ref<TaskReport[]>([]);
const currentReport = ref<TaskReport | null>(null);

// 加载汇报列表
async function loadReports() {
  loading.value = true;
  try {
    const { data, error } = await fetchTaskReportList({ orderId: props.taskId, type: 1 });
    if (error || !data) {
      reportList.value = [];
      currentReport.value = null;
      return;
    }
    reportList.value = data;

    // 如果有指定 reportId，定位到具体汇报
    if (props.reportId) {
      currentReport.value = reportList.value.find(r => r.id === props.reportId) || null;
    } else if (reportList.value.length > 0) {
      currentReport.value = reportList.value[0];
    }
  } catch (error) {
    console.error('加载汇报详情失败', error);
  } finally {
    loading.value = false;
  }
}

// 选择汇报
function selectReport(report: TaskReport) {
  currentReport.value = report;
}

// 下载附件
function downloadFile(file: TaskFile) {
  const link = document.createElement('a');
  link.href = file.filePath || file.fileUrl || '#';
  link.download = file.fileName;
  link.click();
}

// 打印汇报
function printReport() {
  window.print();
}

// 格式化日期
function formatDate(dateStr: string | undefined): string {
  if (!dateStr) return '-';
  try {
    const date = new Date(dateStr);
    return date.toLocaleString(getLocale(), {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return dateStr;
  }
}

// 获取汇报人名称
function getReporterName(report?: TaskReport | null): string {
  return report?.reportUser?.name || '-';
}

// 获取汇报人头像
function getReporterPhoto(report?: TaskReport | null): string | undefined {
  return report?.reportUser?.photo;
}

// 初始化
onMounted(() => {
  loadReports();
});
</script>

<template>
  <div class="report-details">
    <!-- 头部导航 -->
    <div class="details-header">
      <NButton quaternary :aria-label="$t('common.ariaLabel.print')" @click="emit('back')">
        <template #icon>
          <NIcon aria-hidden="true"><ArrowBackOutline /></NIcon>
        </template>
        返回
      </NButton>
      <NSpace>
        <NButton size="small" @click="printReport">
          <template #icon><Icon icon="ion:-print-outline" aria-hidden="true" /></template>
          打印
        </NButton>
      </NSpace>
    </div>

    <NSpin :show="loading">
      <div class="details-content">
        <!-- 左侧汇报列表 -->
        <div class="report-sidebar">
          <div class="sidebar-title">汇报列表 ({{ reportList.length }})</div>
          <NScrollbar style="max-height: calc(100vh - 200px)">
            <div
              v-for="report in reportList"
              :key="report.id"
              class="report-item"
              :class="{ active: currentReport?.id === report.id }"
              role="button"
              tabindex="0"
              @click="selectReport(report)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="report-item-header">
                <span class="report-type">{{ report.reportType || '工作汇报' }}</span>
                <span class="report-date">{{ formatDate(report.reportDate) }}</span>
              </div>
              <div class="report-item-content">
                {{ report.workContent?.substring(0, 60) }}{{ report.workContent?.length > 60 ? '...' : '' }}
              </div>
            </div>
            <NEmpty v-if="reportList.length === 0" description="暂无汇报记录" />
          </NScrollbar>
        </div>

        <!-- 右侧汇报详情 -->
        <div class="report-main">
          <NEmpty v-if="!currentReport" description="请选择一条汇报查看详情" />

          <NCard v-else :bordered="false" class="report-card">
            <!-- 汇报头部 -->
            <div class="report-header">
              <div class="report-title">
                <NTag type="info" size="large">
                  {{ currentReport?.reportType || '工作汇报' }}
                </NTag>
                <span v-if="currentReport?.workHour" class="work-hour">{{ currentReport.workHour }}小时</span>
              </div>
              <div class="report-meta">
                <NSpace>
                  <NSpace align="center" :size="6">
                    <NAvatar
                      :src="getReporterPhoto(currentReport)"
                      :size="24"
                      round
                      fallback-src="https://07akioni.oss-cn-beijing.aliyuncs.com/07akioni.jpeg"
                    />
                    <span>{{ getReporterName(currentReport) }}</span>
                  </NSpace>
                  <NSpace align="center" :size="6">
                    <NIcon aria-hidden="true"><TimeOutline /></NIcon>
                    <span>{{ formatDate(currentReport?.reportDate || currentReport?.createDate) }}</span>
                  </NSpace>
                </NSpace>
              </div>
            </div>

            <NDivider />

            <!-- 工作内容 -->
            <div class="report-section">
              <div class="section-title">
                <span class="section-icon">📋</span>
                工作内容
              </div>
              <div class="section-content">{{ currentReport?.workContent }}</div>
            </div>

            <!-- 工作日期 -->
            <div v-if="currentReport?.workDate" class="report-section time-section">
              <div class="time-item">
                <span class="time-label">工作日期:</span>
                <span class="time-value">{{ formatDate(currentReport.workDate) }}</span>
              </div>
            </div>

            <!-- 附件 -->
            <div v-if="currentReport?.dataFileList?.length" class="report-section">
              <div class="section-title">
                <span class="section-icon">📎</span>
                附件 ({{ currentReport.dataFileList.length }})
              </div>
              <div class="file-list">
                <div v-for="file in currentReport.dataFileList" :key="file.id || file.fileName" class="file-item">
                  <NIcon aria-hidden="true"><CloudDownloadOutline /></NIcon>
                  <span class="file-name">{{ file.fileName }}</span>
                  <NButton text size="small" @click="downloadFile(file)">下载</NButton>
                </div>
              </div>
            </div>
          </NCard>
        </div>
      </div>
    </NSpin>

    <NBackTop :right="24" :bottom="24" />
  </div>
</template>

<style scoped>
.report-details {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.details-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  margin-bottom: 16px;
}

.details-content {
  display: flex;
  gap: 16px;
  flex: 1;
  min-height: 0;
}

.report-sidebar {
  width: 280px;
  flex-shrink: 0;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 16px;
}

.sidebar-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line-color);
}

.report-item {
  padding: 12px;
  border-radius: 6px;
  cursor: pointer;
  margin-bottom: 8px;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  border: 1px solid transparent;
}

.report-item:hover {
  background: var(--hover-bg-color);
}

.report-item.active {
  background: rgb(var(--primary-color) / 0.06);
  border-color: rgb(var(--primary-color));
}

.report-item-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.report-date {
  font-size: 12px;
  color: var(--text-3);
}

.report-item-content {
  font-size: 13px;
  color: var(--text-2);
  line-height: 1.5;
}

.report-main {
  flex: 1;
  min-width: 0;
}

.report-card {
  border-radius: 8px;
}

.report-header {
  margin-bottom: 16px;
}

.report-title {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.report-stage {
  font-size: 16px;
  font-weight: 500;
  color: var(--text-1);
}

.report-meta {
  color: var(--text-2);
}

.report-section {
  margin-bottom: 24px;
}

.section-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 12px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.section-icon {
  font-size: 16px;
}

.section-content {
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 6px;
  line-height: 1.8;
  color: var(--text-1);
  word-break: break-all;
}

.section-content.problems {
  background: #fff2e8;
  border-left: 3px solid #fa8c16;
}

.section-content.help {
  background: rgb(var(--primary-color) / 0.06);
  border-left: 3px solid rgb(var(--primary-color));
}

.time-section {
  display: flex;
  gap: 24px;
}

.time-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.time-label {
  color: var(--text-3);
  font-size: 13px;
}

.time-value {
  color: var(--text-1);
  font-size: 13px;
}

.file-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.file-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: var(--hover-bg-color);
  border-radius: 4px;
  transition: background 0.2s;
}

.file-item:hover {
  background: #e6e6e6;
}

.file-name {
  flex: 1;
  font-size: 13px;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media print {
  .details-header,
  .report-sidebar {
    display: none !important;
  }

  .report-details {
    display: block;
  }

  .report-main {
    width: 100%;
  }
}
</style>
