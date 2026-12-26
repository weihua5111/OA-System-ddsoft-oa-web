<script setup lang="ts">
/**
 * 任务汇报组件
 * @author chenweihua
 * @description 任务汇报列表和发布汇报
 */
import { h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDatePicker,
  NEmpty,
  NForm,
  NFormItem,
  NGrid,
  NGridItem,
  NIcon,
  NInput,
  NInputNumber,
  NModal,
  NRadio,
  NRadioGroup,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NTag,
  NUpload,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, UploadFileInfo } from 'naive-ui';
import { AddOutline, CloudUploadOutline, EyeOutline, TrashOutline } from '@vicons/ionicons5';
import { type TaskFile, type TaskReport, type TaskReportDTO, fetchTaskAddReport, fetchTaskReportList } from '../api';

const props = defineProps<{
  taskId: string;
}>();

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

const message = useMessage();

// 状态
const loading = ref(false);
const submitting = ref(false);
const reportList = ref<TaskReport[]>([]);
const reportVisible = ref(false);
const viewVisible = ref(false);
const isEdit = ref(false);
const currentReport = ref<TaskReport | null>(null);
const detailReport = ref<any>(null);

// 汇报类型选项
const reportTypeOptions = [
  { label: '日报', value: 'daily' },
  { label: '周报', value: 'weekly' },
  { label: '月报', value: 'monthly' }
];

// 进度类型选项
const progressTypeOptions = [
  { label: '按期完成', value: '1' },
  { label: '部分完成', value: '2' },
  { label: '无法完成', value: '3' },
  { label: '进度超前', value: '4' }
];

// 汇报表单
const reportForm = reactive({
  reportType: 'daily',
  workDate: null as number | null,
  workContent: '',
  workHour: 0,
  isProblems: false,
  problems: '',
  isHelp: false,
  help: ''
});

const fileList = ref<UploadFileInfo[]>([]);

// 汇报类型文案（模板与表格共用，键为后端字典值）
const REPORT_TYPE_TEXT: Record<string, string> = {
  daily: '日报',
  weekly: '周报',
  monthly: '月报'
};

// 表格列定义
const columns: DataTableColumns<TaskReport> = [
  {
    title: '汇报类型',
    key: 'reportType',
    width: 100,
    render: row => {
      return REPORT_TYPE_TEXT[row.reportType || 'daily'] || row.reportType || '-';
    }
  },
  {
    title: '工作日期',
    key: 'workDate',
    width: 120
  },
  {
    title: '完成情况',
    key: 'workHour',
    width: 100,
    render: row => {
      return `${row.workHour || 0}h`;
    }
  },
  {
    title: '工作内容',
    key: 'workContent',
    ellipsis: { tooltip: true }
  },
  {
    title: '汇报人',
    key: 'reportUser',
    width: 100,
    render: row => row.reportUser?.name || '-'
  },
  {
    title: '汇报时间',
    key: 'createDate',
    width: 160
  },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    fixed: 'right',
    render: row => {
      return h(
        NSpace,
        { size: 6 },
        {
          default: () => [
            h(
              NButton,
              {
                size: 'tiny',
                quaternary: true,
                onClick: () => handleView(row)
              },
              {
                default: () => h(NIcon, null, { default: () => h(EyeOutline) })
              }
            ),
            h(
              NButton,
              {
                size: 'tiny',
                quaternary: true,
                type: 'error',
                onClick: () => handleDelete(row)
              },
              {
                default: () => h(NIcon, null, { default: () => h(TrashOutline) })
              }
            )
          ]
        }
      );
    }
  }
];

// 加载汇报列表
async function loadReports() {
  loading.value = true;
  reportList.value = []; // 重置数据，防止残留
  try {
    const { data, error } = await fetchTaskReportList({
      orderId: props.taskId,
      type: 1
    });
    reportList.value = !error && Array.isArray(data) ? data : [];
  } catch (error) {
    reportList.value = []; // 确保失败时清空数据
    message.error('加载汇报列表失败');
  } finally {
    loading.value = false;
  }
}

// 新建汇报
function handleCreate() {
  isEdit.value = false;
  resetForm();
  reportVisible.value = true;
}

// 查看汇报
async function handleView(report: TaskReport) {
  detailReport.value = report;
  viewVisible.value = true;
}

// 删除汇报
async function handleDelete(report: TaskReport) {
  message.info('删除功能待实现');
}

// 重置表单
function resetForm() {
  Object.assign(reportForm, {
    reportType: 'daily',
    workDate: Date.now(),
    workContent: '',
    workHour: 0,
    isProblems: false,
    problems: '',
    isHelp: false,
    help: ''
  });
  fileList.value = [];
}

// 提交
async function handleSubmit() {
  if (!reportForm.workContent.trim()) {
    message.error('请填写工作内容');
    return;
  }

  submitting.value = true;
  try {
    const payload: TaskReportDTO = {
      orderId: props.taskId,
      reportType: reportForm.reportType,
      workDate: reportForm.workDate ? new Date(reportForm.workDate).toISOString() : undefined,
      workContent: reportForm.workContent,
      workHour: Number(reportForm.workHour) || 0,
      contentUrl: '/oa/task/detail?taskId=',
      appContentUrl: '/app/index.html#/oa/task/detail?taskId='
    };

    await fetchTaskAddReport(payload);

    message.success('汇报成功');
    reportVisible.value = false;
    loadReports();
    emit('refresh');
  } catch (error) {
    message.error('操作失败');
  } finally {
    submitting.value = false;
  }
}

// 初始化
onMounted(() => {
  loadReports();
});
</script>

<template>
  <div class="task-report">
    <div class="report-header">
      <span class="report-title">汇报记录</span>
      <NButton type="primary" size="small" @click="handleCreate">
        <template #icon>
          <NIcon aria-hidden="true"><AddOutline /></NIcon>
        </template>
        新增汇报
      </NButton>
    </div>

    <NSpin :show="loading">
      <NEmpty v-if="reportList.length === 0" description="暂无汇报记录" />

      <NDataTable
        v-else
        :columns="columns"
        :data="reportList"
        :row-key="(row: TaskReport) => row.id"
        :pagination="{ pageSize: 10 }"
        :scroll-x="900"
        striped
      />
    </NSpin>

    <!-- 新建汇报弹窗 -->
    <NModal v-model:show="reportVisible" preset="card" title="汇报工作" :style="{ width: '700px' }">
      <NForm label-placement="top">
        <NGrid :cols="2" :x-gap="24">
          <NGridItem>
            <NFormItem label="汇报类型">
              <NRadioGroup v-model:value="reportForm.reportType">
                <NRadio value="daily">日报</NRadio>
                <NRadio value="weekly">周报</NRadio>
                <NRadio value="monthly">月报</NRadio>
              </NRadioGroup>
            </NFormItem>
          </NGridItem>

          <NGridItem>
            <NFormItem label="工作日期">
              <NDatePicker v-model:value="reportForm.workDate" type="date" style="width: 100%" />
            </NFormItem>
          </NGridItem>
        </NGrid>

        <NGrid :cols="2" :x-gap="24">
          <NGridItem>
            <NFormItem label="工时（小时）">
              <NInputNumber
                v-model:value="reportForm.workHour"
                :min="0"
                placeholder="请输入工时"
                style="width: 100%"
              />
            </NFormItem>
          </NGridItem>
        </NGrid>

        <NFormItem label="工作内容" required>
          <NInput v-model:value="reportForm.workContent" type="textarea" :rows="4" placeholder="请输入工作内容" />
        </NFormItem>

        <NGrid :cols="2" :x-gap="24">
          <NGridItem>
            <NFormItem label="存在问题">
              <NSwitch v-model:checked="reportForm.isProblems" />
            </NFormItem>
            <NInput
              v-if="reportForm.isProblems"
              v-model:value="reportForm.problems"
              type="textarea"
              :rows="3"
              placeholder="请输入存在的问题"
            />
          </NGridItem>

          <NGridItem>
            <NFormItem label="需要帮助">
              <NSwitch v-model:checked="reportForm.isHelp" />
            </NFormItem>
            <NInput
              v-if="reportForm.isHelp"
              v-model:value="reportForm.help"
              type="textarea"
              :rows="3"
              placeholder="请输入需要的帮助"
            />
          </NGridItem>
        </NGrid>

        <NFormItem label="附件">
          <NUpload v-model:file-list="fileList" multiple :max="5">
            <NButton>
              <template #icon>
                <NIcon aria-hidden="true"><CloudUploadOutline /></NIcon>
              </template>
              上传附件
            </NButton>
          </NUpload>
        </NFormItem>
      </NForm>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="reportVisible = false">取消</NButton>
          <NButton type="primary" :loading="submitting" @click="handleSubmit">提交</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 查看汇报弹窗 -->
    <NModal v-model:show="viewVisible" preset="card" title="汇报详情" :style="{ width: '700px' }">
      <div v-if="detailReport" class="report-detail">
        <div class="detail-item">
          <span class="detail-label">汇报类型：</span>
          <span class="detail-value">
            {{ REPORT_TYPE_TEXT[detailReport.reportType || 'daily'] }}
          </span>
        </div>
        <div class="detail-item">
          <span class="detail-label">工作日期：</span>
          <span class="detail-value">{{ detailReport.workDate || '-' }}</span>
        </div>
        <div class="detail-item">
          <span class="detail-label">工时：</span>
          <span class="detail-value">{{ detailReport.workHour || 0 }} 小时</span>
        </div>
        <div class="detail-item">
          <span class="detail-label">汇报人：</span>
          <span class="detail-value">{{ detailReport.reportUser?.name || '-' }}</span>
        </div>
        <div class="detail-item">
          <span class="detail-label">汇报时间：</span>
          <span class="detail-value">{{ detailReport.createDate || '-' }}</span>
        </div>
        <div class="detail-content">
          <span class="detail-label">工作内容：</span>
          <div class="content-text">{{ detailReport.workContent || '-' }}</div>
        </div>
        <div v-if="detailReport.dataFileList?.length" class="detail-files">
          <span class="detail-label">附件：</span>
          <div class="file-list">
            <a
              v-for="file in detailReport.dataFileList"
              :key="file.id"
              :href="file.filePath"
              target="_blank"
              class="file-item"
            >
              {{ file.fileName }}
            </a>
          </div>
        </div>
      </div>
    </NModal>
  </div>
</template>

<style scoped>
.task-report {
  padding: 16px 0;
}

.report-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.report-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.report-detail {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.detail-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.detail-label {
  color: var(--text-3);
  min-width: 80px;
}

.detail-value {
  color: var(--text-1);
}

.detail-content {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.content-text {
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 6px;
  line-height: 1.6;
  color: var(--text-1);
}

.detail-files {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.file-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.file-item {
  color: rgb(var(--primary-color));
  text-decoration: none;
}

.file-item:hover {
  text-decoration: underline;
}
</style>
