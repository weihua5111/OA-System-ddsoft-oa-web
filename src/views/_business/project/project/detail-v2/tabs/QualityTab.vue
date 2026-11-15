<script setup lang="tsx">
/**
 * 质量管理标签页
 * 项目质量巡检、整改、报验、验收全流程闭环管理
 */
import { computed, ref } from 'vue';
import {
  NBadge,
  NButton,
  NCard,
  NDataTable,
  NGi,
  NGrid,
  NIcon,
  NImage,
  NInput,
  NSelect,
  NSpace,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import {
  AddOutline,
  AlertCircleOutline,
  CheckmarkCircleOutline,
  DocumentTextOutline,
  RefreshOutline,
  SearchOutline,
  TimeOutline
} from '@vicons/ionicons5';
import { qualityIssueList } from '../mock';

const message = useMessage();

/** 当前激活的子Tab */
const activeSubTab = ref('inspection');

/** 搜索关键词 */
const searchKeyword = ref('');

/** 状态筛选 */
const statusFilter = ref('');

/** 质量统计数据 */
const qualityStats = computed(() => [
  { label: '质量整改单', value: 3, unit: '份', color: '#1890ff', icon: DocumentTextOutline },
  { label: '待整改', value: 1, unit: '项', color: '#faad14', icon: AlertCircleOutline },
  { label: '整改中', value: 1, unit: '项', color: '#1890ff', icon: TimeOutline },
  { label: '已完成', value: 1, unit: '项', color: '#52c41a', icon: CheckmarkCircleOutline },
  { label: '整改率', value: 66.7, unit: '%', color: '#722ed1', icon: CheckmarkCircleOutline },
  { label: 'AI+质量', value: '+65%', unit: '', color: '#eb2f96', icon: CheckmarkCircleOutline }
]);

/** 质量整改流程步骤 */
const processSteps = [
  { key: 1, name: '巡检发起', status: 'finished' },
  { key: 2, name: '巡检结果审核', status: 'finished' },
  { key: 3, name: '项目部收到整改确认', status: 'finished' },
  { key: 4, name: '项目部整改回复', status: 'finished' },
  { key: 5, name: '质检整检验收复验', status: 'process' },
  { key: 6, name: '巡检发起人复验', status: 'pending' }
];

/** 整改单基本信息 */
const rectificationInfo = {
  issueNo: 'IPD20240618-00047',
  issueName: '智慧工厂MES系统集成项目',
  issueDept: '系统管理员',
  creator: '系统管理员',
  createTime: '2025-12-24',
  planFinishTime: '2025-12-26'
};

/** 问题清单表格列 */
const issueColumns = [
  { title: '序号', key: 'index', width: 60, align: 'center' as const },
  { title: '问题类型', key: 'type', width: 100 },
  { title: '检查项', key: 'checkItem', width: 100 },
  { title: '整改问题描述', key: 'description', width: 150, ellipsis: { tooltip: true } },
  { title: '整改要求', key: 'requirement', width: 120, ellipsis: { tooltip: true } },
  { title: '预计整改完成时间', key: 'planDate', width: 130 },
  { title: '整改措施说明', key: 'actualDate', width: 130 },
  {
    title: '状态',
    key: 'status',
    width: 80,
    render(row: any) {
      const typeMap: Record<string, 'success' | 'warning' | 'info' | 'error'> = {
        已修复: 'success',
        整改中: 'info',
        待整改: 'warning'
      };
      return (
        <NTag type={typeMap[row.status] || 'default'} size="small">
          {row.status}
        </NTag>
      );
    }
  },
  {
    title: '整改前照片',
    key: 'images',
    width: 100,
    render(row: any) {
      if (row.images && row.images.length > 0) {
        return (
          <div class="issue-images">
            <img
              src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 48 48'%3E%3Crect width='48' height='48' fill='%23f0f0f0'/%3E%3Ccircle cx='24' cy='20' r='8' fill='%23ddd'/%3E%3Cpath d='M10 40 L20 28 L28 36 L38 22 L40 40 Z' fill='%23ddd'/%3E%3C/svg%3E"
              alt="问题照片"
              class="issue-image"
            />
          </div>
        );
      }
      return '-';
    }
  }
];

/** 质量巡检数据 */
const inspectionData = ref([
  {
    id: 1,
    name: '现场质量巡检-001',
    type: '日常巡检',
    inspector: '质检员A',
    date: '2024-09-15',
    status: '已完成',
    issueCount: 3
  },
  {
    id: 2,
    name: '现场质量巡检-002',
    type: '专项巡检',
    inspector: '质检员B',
    date: '2024-09-20',
    status: '进行中',
    issueCount: 2
  },
  {
    id: 3,
    name: '设备进场验收',
    type: '验收巡检',
    inspector: '质检员A',
    date: '2024-09-25',
    status: '待开始',
    issueCount: 0
  }
]);

/** 质量报验数据 */
const acceptanceData = ref([
  {
    id: 1,
    name: '隐蔽工程报验-001',
    type: '隐蔽工程',
    applicant: '施工组长A',
    date: '2024-09-18',
    status: '已通过',
    inspector: '监理工程师'
  },
  {
    id: 2,
    name: '分项工程报验-001',
    type: '分项工程',
    applicant: '施工组长B',
    date: '2024-09-22',
    status: '审核中',
    inspector: '-'
  },
  {
    id: 3,
    name: '分部工程报验-001',
    type: '分部工程',
    applicant: '项目经理',
    date: '2024-09-28',
    status: '待提交',
    inspector: '-'
  }
]);

/** 质量巡检表格列（含 JSX 渲染列，必须在 script 中定义，不可内联到模板属性） */
/** 质量巡检表格列（从模板内联移到 script，避免 JSX 在模板属性中无法编译） */
const inspectionColumns = [
  { title: '序号', key: 'id', width: 60, align: 'center' as const },
  { title: '巡检名称', key: 'name' },
  { title: '巡检类型', key: 'type', width: 100 },
  { title: '巡检人', key: 'inspector', width: 100 },
  { title: '巡检日期', key: 'date', width: 120 },
  { title: '问题数', key: 'issueCount', width: 80 },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render(row: any) {
      const typeMap: Record<string, 'success' | 'info' | 'default'> = {
        已完成: 'success',
        进行中: 'info',
        待开始: 'default'
      };
      return (
        <NTag type={typeMap[row.status] || 'default'} size="small">
          {row.status}
        </NTag>
      );
      return (
        <n-tag type={typeMap[row.status] || 'default'} size="small">
          {row.status}
        </n-tag>
      );
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    render(row: any) {
      return (
        <NSpace size="small">
          <NButton text type="primary" size="small" onClick={() => handleView(row)}>
            查看
          </NButton>
          <NButton text type="primary" size="small">
            编辑
          </NButton>
          <n-button text type="primary" size="small" onClick={() => handleView(row)}>
            查看
          </n-button>
          <n-button text type="primary" size="small">
            编辑
          </n-button>
        </NSpace>
      );
    }
  }
];

/** 质量报验表格列（含 JSX 渲染列，必须在 script 中定义，不可内联到模板属性） */
/** 质量报验表格列（从模板内联移到 script，避免 JSX 在模板属性中无法编译） */
const acceptanceColumns = [
  { title: '序号', key: 'id', width: 60, align: 'center' as const },
  { title: '报验名称', key: 'name' },
  { title: '报验类型', key: 'type', width: 100 },
  { title: '申请人', key: 'applicant', width: 100 },
  { title: '申请日期', key: 'date', width: 120 },
  { title: '验收人', key: 'inspector', width: 100 },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render(row: any) {
      const typeMap: Record<string, 'success' | 'info' | 'default' | 'warning'> = {
        已通过: 'success',
        审核中: 'info',
        待提交: 'default',
        已驳回: 'warning'
      };
      return (
        <NTag type={typeMap[row.status] || 'default'} size="small">
          {row.status}
        </NTag>
      );
      return (
        <n-tag type={typeMap[row.status] || 'default'} size="small">
          {row.status}
        </n-tag>
      );
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    render(row: any) {
      return (
        <NSpace size="small">
          <NButton text type="primary" size="small" onClick={() => handleView(row)}>
            查看
          </NButton>
          <NButton text type="primary" size="small">
            编辑
          </NButton>
          <n-button text type="primary" size="small" onClick={() => handleView(row)}>
            查看
          </n-button>
          <n-button text type="primary" size="small">
            编辑
          </n-button>
        </NSpace>
      );
    }
  }
];

/** 处理新建质量问题 */
function handleAddIssue() {
  message.info('新建质量问题');
}

/** 处理查看详情 */
function handleView(row: any) {
  message.info(`查看：${row.type}`);
}

/** 处理整改 */
function handleRectify(row: any) {
  message.success(`开始整改：${row.type}`);
}
</script>

<template>
  <div class="quality-tab">
    <!-- 顶部AI+质量标签 -->
    <div class="ai-badge">
      <span class="ai-icon">↑</span>
      <span class="ai-text">65%</span>
      <span class="ai-label">AI+质量</span>
    </div>

    <!-- 统计卡片 -->
    <NGrid :cols="6" :x-gap="12" class="stats-grid">
      <NGi v-for="stat in qualityStats" :key="stat.label">
        <div class="stat-card">
          <div class="stat-icon" :style="{ background: stat.color + '15', color: stat.color }">
            <NIcon :component="stat.icon" :size="20" aria-hidden="true" />
          </div>
          <div class="stat-content">
            <div class="stat-value">
              {{ stat.value }}
              <span class="stat-unit">{{ stat.unit }}</span>
            </div>
            <div class="stat-label">{{ stat.label }}</div>
          </div>
        </div>
      </NGi>
    </NGrid>

    <!-- 整改流程进度 -->
    <NCard class="process-card" size="small">
      <div class="process-header">
        <span class="process-title">项目质量整改单</span>
        <div class="process-info">
          <span>整改单编号：{{ rectificationInfo.issueNo }}</span>
          <span>项目名称：{{ rectificationInfo.issueName }}</span>
        </div>
        <NTag type="info" size="small" class="process-status">处理中</NTag>
      </div>
      <div class="process-steps">
        <div v-for="(step, index) in processSteps" :key="step.key" class="process-step" :class="[step.status]">
          <div class="step-dot">
            <span v-if="step.status === 'finished'">✓</span>
            <span v-else-if="step.status === 'process'">{{ step.key }}</span>
            <span v-else>{{ step.key }}</span>
          </div>
          <div class="step-name">{{ step.name }}</div>
          <div v-if="index < processSteps.length - 1" class="step-line"></div>
        </div>
      </div>
      <div class="process-meta">
        <div class="meta-row">
          <span class="meta-label">发起部门：</span>
          <span class="meta-value">{{ rectificationInfo.issueDept }}</span>
          <span class="meta-label">提交人：</span>
          <span class="meta-value">{{ rectificationInfo.creator }}</span>
          <span class="meta-label">整改发起时间：</span>
          <span class="meta-value">{{ rectificationInfo.createTime }}</span>
          <span class="meta-label">限制整改时间：</span>
          <span class="meta-value">{{ rectificationInfo.planFinishTime }}</span>
        </div>
      </div>
    </NCard>

    <!-- 子Tab导航 -->
    <NCard class="content-card" body-style="padding: 0;">
      <NTabs v-model:value="activeSubTab" type="line" size="medium">
        <!-- 整改问题清单 -->
        <NTabPane name="inspection" tab="整改问题清单">
          <div class="tab-content-inner">
            <!-- 操作栏 -->
            <div class="toolbar">
              <NSpace size="small">
                <NInput v-model:value="searchKeyword" placeholder="搜索问题描述" clearable style="width: 200px">
                  <template #prefix>
                    <NIcon :component="SearchOutline" aria-hidden="true" />
                  </template>
                </NInput>
                <NSelect
                  v-model:value="statusFilter"
                  placeholder="状态筛选"
                  clearable
                  style="width: 140px"
                  :options="[
                    { label: '全部状态', value: '' },
                    { label: '待整改', value: 'pending' },
                    { label: '整改中', value: 'processing' },
                    { label: '已修复', value: 'finished' }
                  ]"
                />
                <NButton quaternary size="small">
                  <template #icon>
                    <NIcon :component="RefreshOutline" aria-hidden="true" />
                  </template>
                  刷新
                </NButton>
              </NSpace>
              <NSpace size="small">
                <NButton type="primary" size="small" @click="handleAddIssue">
                  <template #icon>
                    <NIcon :component="AddOutline" aria-hidden="true" />
                  </template>
                  新增问题
                </NButton>
              </NSpace>
            </div>

            <!-- 问题清单表格 -->
            <NDataTable
              :columns="issueColumns"
              :data="qualityIssueList"
              :row-key="(row: any) => row.id"
              size="small"
              bordered
              :pagination="{ pageSize: 10 }"
            >
              <template #empty>
                <div class="empty-text">暂无质量问题</div>
              </template>
            </NDataTable>

            <!-- 流程附件 -->
            <div class="attachments-section">
              <span class="attachments-title">流程附件(0)</span>
            </div>
          </div>
        </NTabPane>

        <!-- 质量巡检 -->
        <NTabPane name="patrol" tab="质量巡检">
          <div class="tab-content-inner">
            <div class="toolbar">
              <NSpace size="small">
                <NInput placeholder="搜索巡检名称" clearable style="width: 200px">
                  <template #prefix>
                    <NIcon :component="SearchOutline" aria-hidden="true" />
                  </template>
                </NInput>
                <NSelect placeholder="巡检类型" clearable style="width: 140px" :options="[]" />
              </NSpace>
              <NButton type="primary" size="small">
                <template #icon>
                  <NIcon :component="AddOutline" aria-hidden="true" />
                </template>
                新建巡检
              </NButton>
            </div>
            <NDataTable
              :columns="inspectionColumns"
              :data="inspectionData"
              :row-key="(row: any) => row.id"
              size="small"
              bordered
            />
          </div>
        </NTabPane>

        <!-- 质量报验 -->
        <NTabPane name="acceptance" tab="质量报验">
          <div class="tab-content-inner">
            <div class="toolbar">
              <NSpace size="small">
                <NInput placeholder="搜索报验名称" clearable style="width: 200px">
                  <template #prefix>
                    <NIcon :component="SearchOutline" aria-hidden="true" />
                  </template>
                </NInput>
                <NSelect placeholder="报验类型" clearable style="width: 140px" :options="[]" />
              </NSpace>
              <NButton type="primary" size="small">
                <template #icon>
                  <NIcon :component="AddOutline" aria-hidden="true" />
                </template>
                新建报验
              </NButton>
            </div>
            <NDataTable
              :columns="acceptanceColumns"
              :data="acceptanceData"
              :row-key="(row: any) => row.id"
              size="small"
              bordered
            />
          </div>
        </NTabPane>

        <!-- 质量验收 -->
        <NTabPane name="final" tab="质量验收">
          <div class="tab-content-inner">
            <div class="empty-placeholder">
              <NIcon :component="DocumentTextOutline" :size="48" style="color: #d1d5db" aria-hidden="true" />
              <p class="empty-text">质量验收数据</p>
              <p class="empty-desc">暂无质量验收记录</p>
            </div>
          </div>
        </NTabPane>
      </NTabs>
    </NCard>
  </div>
</template>

<style scoped>
.quality-tab {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* AI徽章 */
.ai-badge {
  position: absolute;
  top: -12px;
  right: 20px;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 8px;
  color: #fff;
  font-size: 12px;
  font-weight: 500;
}

.ai-icon {
  font-size: 14px;
}

.ai-text {
  font-size: 14px;
  font-weight: 600;
}

.ai-label {
  font-size: 11px;
  opacity: 0.9;
}

/* 统计卡片 */
.stats-grid {
  margin-bottom: 4px;
}

.stat-card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  border: 1px solid #eef0f3;
}

.stat-icon {
  width: 40px;
  height: 40px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.stat-content {
  min-width: 0;
}

.stat-value {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1);
  line-height: 1.2;
}

.stat-unit {
  font-size: 12px;
  font-weight: normal;
  color: var(--text-2);
  margin-left: 2px;
}

.stat-label {
  font-size: 12px;
  color: var(--text-2);
  margin-top: 4px;
}

/* 整改流程卡片 */
.process-card {
  position: relative;
  margin-top: 8px;
}

.process-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.process-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.process-info {
  display: flex;
  gap: 20px;
  font-size: 12px;
  color: var(--text-2);
}

.process-status {
  flex-shrink: 0;
}

/* 流程步骤 */
.process-steps {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 8px 0 16px;
}

.process-step {
  display: flex;
  flex-direction: column;
  align-items: center;
  flex: 1;
  position: relative;
}

.step-dot {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--fill-3);
  color: var(--text-2);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 500;
  z-index: 1;
}

.process-step.finished .step-dot {
  background: #52c41a;
  color: #fff;
}

.process-step.process .step-dot {
  background: rgb(var(--primary-color));
  color: #fff;
}

.step-name {
  font-size: 11px;
  color: var(--text-2);
  margin-top: 6px;
  text-align: center;
  max-width: 80px;
}

.process-step.finished .step-name,
.process-step.process .step-name {
  color: var(--text-1);
  font-weight: 500;
}

.step-line {
  position: absolute;
  top: 14px;
  left: 50%;
  width: 100%;
  height: 2px;
  background: var(--fill-3);
}

.process-step.finished .step-line {
  background: #52c41a;
}

/* 流程元信息 */
.process-meta {
  padding-top: 8px;
  border-top: 1px solid var(--line-color);
}

.meta-row {
  display: flex;
  flex-wrap: wrap;
  gap: 16px 24px;
  font-size: 12px;
}

.meta-label {
  color: var(--text-2);
}

.meta-value {
  color: var(--text-1);
}

/* 内容卡片 */
.content-card {
  margin-top: 4px;
}

.tab-content-inner {
  padding: 16px;
}

/* 工具栏 */
.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

/* 问题图片 */
.issue-images {
  display: flex;
  gap: 4px;
}

.issue-image {
  width: 48px;
  height: 48px;
  object-fit: cover;
  border-radius: 4px;
  cursor: pointer;
}

/* 流程附件 */
.attachments-section {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--line-color);
}

.attachments-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
}

/* 空状态 */
.empty-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px 0;
}

.empty-text {
  margin: 12px 0 4px;
  font-size: 14px;
  color: var(--text-2);
}

.empty-desc {
  margin: 0;
  font-size: 12px;
  color: var(--text-3);
}
</style>
