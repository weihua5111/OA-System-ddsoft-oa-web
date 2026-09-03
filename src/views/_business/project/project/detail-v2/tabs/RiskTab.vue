<script setup lang="ts">
/**
 * 风险管理标签页
 * 功能：项目风险管理页面，包含风险统计、风险列表、提醒规则设置
 */
import { ref, computed, h } from 'vue';
import {
  NCard,
  NButton,
  NIcon,
  NTag,
  NDataTable,
  NSpace,
  NGrid,
  NGi,
  NDrawer,
  NDrawerContent,
  NDrawerHeader,
  NDrawerFooter,
  NDrawerBody,
  NForm,
  NFormItem,
  NInputNumber,
  NSwitch,
  NRadioGroup,
  NRadio,
  useMessage,
  useDialog
} from 'naive-ui';
import {
  AlertCircleOutline,
  WarningOutline,
  EyeOutline,
  AddOutline,
  SettingsOutline,
  RefreshOutline,
  CheckmarkCircleOutline,
  TimeOutline,
  NotificationsOutline,
  RocketOutline
} from '@vicons/ionicons5';

// Mock数据
import { riskList, riskStats } from '../mock';

const message = useMessage();
const dialog = useDialog();

/** 提醒规则抽屉状态 */
const showRuleDrawer = ref(false);

/** 当前编辑的风险项 */
const currentRisk = ref<any>(null);

/** 提醒规则表单 */
const ruleForm = ref({
  startDays: 7,
  endDays: 0,
  cycleEnabled: false,
  cycleDays: 3,
  remindType: 'all' // all: 所有人, creator: 创建人, permission: 有权限的人
});

/**
 * 风险等级标签类型映射
 */
const levelTagType: Record<string, { type: 'error' | 'warning' | 'info'; color: string }> = {
  '高': { type: 'error', color: '#f5222d' },
  '中': { type: 'warning', color: '#faad14' },
  '低': { type: 'info', color: '#1890ff' }
};

/**
 * 状态标签类型映射
 */
const statusTagType: Record<string, 'success' | 'info' | 'warning' | 'default'> = {
  '已关闭': 'success',
  '处理中': 'warning',
  '监控中': 'info',
  '已处理': 'success'
};

/** 风险统计卡片 */
const statCards = computed(() => [
  {
    key: 'total',
    label: '风险总数',
    value: riskStats.total,
    unit: '项',
    color: '#1890ff',
    icon: AlertCircleOutline
  },
  {
    key: 'high',
    label: '高风险',
    value: riskStats.high,
    unit: '项',
    color: '#f5222d',
    icon: WarningOutline
  },
  {
    key: 'medium',
    label: '中风险',
    value: riskStats.medium,
    unit: '项',
    color: '#faad14',
    icon: AlertCircleOutline
  },
  {
    key: 'low',
    label: '低风险',
    value: riskStats.low,
    unit: '项',
    color: '#52c41a',
    icon: CheckmarkCircleOutline
  },
  {
    key: 'closed',
    label: '已处理',
    value: riskStats.closed,
    unit: '项',
    color: '#722ed1',
    icon: CheckmarkCircleOutline
  },
  {
    key: 'processing',
    label: '处理中',
    value: riskStats.processing,
    unit: '项',
    color: '#fa541c',
    icon: TimeOutline
  }
]);

/** 风险列表列定义 */
const riskColumns = [
  {
    title: '序号',
    key: 'index',
    width: 60,
    align: 'center' as const,
    render: (_: any, index: number) => index + 1
  },
  {
    title: '查看',
    key: 'view',
    width: 70,
    align: 'center' as const,
    render: (row: any) => h(
      NButton,
      {
        size: 'tiny',
        quaternary: true,
        type: 'primary',
        onClick: () => handleViewRisk(row)
      },
      {
        icon: () => h(NIcon, { size: 14 }, { default: () => h(EyeOutline) }),
        default: () => '查看'
      }
    )
  },
  {
    title: '等级',
    key: 'level',
    width: 80,
    align: 'center' as const,
    render: (row: any) => {
      const levelInfo = levelTagType[row.level] || { type: 'default', color: '#999' };
      return h(
        NTag,
        { type: levelInfo.type as any, size: 'small', round: true },
        { default: () => row.level }
      );
    }
  },
  {
    title: '风险分类',
    key: 'category',
    width: 130
  },
  {
    title: '风险事项',
    key: 'description',
    minWidth: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '责任人',
    key: 'owner',
    width: 110
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    align: 'center' as const,
    render: (row: any) => h(
      NTag,
      { type: statusTagType[row.status] || 'default', size: 'small' },
      { default: () => row.status }
    )
  },
  {
    title: '提醒人',
    key: 'reporter',
    width: 100
  },
  {
    title: '创建日期',
    key: 'createdAt',
    width: 120
  },
  {
    title: '操作',
    key: 'action',
    width: 150,
    render: (row: any) => h(
      NSpace,
      { size: 'small' },
      {
        default: () => [
          h(
            NButton,
            {
              size: 'tiny',
              quaternary: true,
              type: 'primary',
              onClick: () => handleSetReminder(row)
            },
            {
              icon: () => h(NIcon, { size: 14 }, { default: () => h(NotificationsOutline) }),
              default: () => '提醒规则'
            }
          ),
          h(
            NButton,
            {
              size: 'tiny',
              quaternary: true,
              type: 'success',
              onClick: () => handleResolve(row)
            },
            {
              icon: () => h(NIcon, { size: 14 }, { default: () => h(CheckmarkCircleOutline) }),
              default: () => '处理'
            }
          )
        ]
      }
    )
  }
];

/** 查看风险详情 */
function handleViewRisk(row: any) {
  message.info(`查看风险详情：${row.category}`);
}

/** 设置提醒规则 */
function handleSetReminder(row: any) {
  currentRisk.value = row;
  ruleForm.value = {
    startDays: 7,
    endDays: 0,
    cycleEnabled: false,
    cycleDays: 3,
    remindType: 'all'
  };
  showRuleDrawer.value = true;
}

/** 处理风险 */
function handleResolve(row: any) {
  dialog.warning({
    title: '确认处理',
    content: `确定将风险"${row.category}"标记为已处理吗？`,
    positiveText: '确认',
    negativeText: '取消',
    onPositiveClick: () => {
      message.success('风险已标记为处理中');
    }
  });
}

/** 保存提醒规则 */
function handleSaveRule() {
  message.success('提醒规则设置成功');
  showRuleDrawer.value = false;
}

/** 关闭抽屉 */
function handleCloseDrawer() {
  showRuleDrawer.value = false;
}

/** 新增风险 */
function handleAddRisk() {
  message.info('新增风险');
}

/** 刷新数据 */
function handleRefresh() {
  message.info('刷新成功');
}
</script>

<template>
  <div class="risk-tab">
    <!-- 顶部标题栏 -->
    <div class="page-header">
      <div class="page-title">
        <div class="title-left">
          <NIcon :component="AlertCircleOutline" size="20" style="color: #f5222d;" aria-hidden="true" />
          <span>项目风险管理</span>
        </div>
        <NTag class="ai-tag" size="small" type="info" round>
          <NIcon :component="RocketOutline" size="12" style="margin-right: 4px;" aria-hidden="true" />
          AI风险识别
        </NTag>
      </div>
      <NSpace size="small">
        <NButton size="small" quaternary @click="handleRefresh">
          <template #icon>
            <NIcon :component="RefreshOutline" aria-hidden="true" />
          </template>
          刷新
        </NButton>
        <NButton size="small" type="primary" @click="handleAddRisk">
          <template #icon>
            <NIcon :component="AddOutline" aria-hidden="true" />
          </template>
          新增风险
        </NButton>
      </NSpace>
    </div>

    <!-- 风险统计卡片 -->
    <div class="stat-cards">
      <div
        v-for="card in statCards"
        :key="card.key"
        class="stat-card"
      >
        <div class="stat-card-icon" :style="{ background: card.color + '15', color: card.color }">
          <NIcon :component="card.icon" size="22" aria-hidden="true" />
        </div>
        <div class="stat-card-content">
          <div class="stat-card-label">{{ card.label }}</div>
          <div class="stat-card-value">
            <span class="stat-number" :style="{ color: card.color }">{{ card.value }}</span>
            <span class="stat-unit">{{ card.unit }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 风险列表 -->
    <NCard class="risk-list-card" content-style="padding: 0;">
      <template #header>
        <div class="card-header">
          <div class="card-title-wrap">
            <NIcon :component="WarningOutline" size="16" style="color: #faad14;" aria-hidden="true" />
            <span class="card-title">风险列表</span>
          </div>
          <NSpace size="small">
            <NTag type="error" size="small">高风险 {{ riskStats.high }}</NTag>
            <NTag type="warning" size="small">中风险 {{ riskStats.medium }}</NTag>
            <NTag type="info" size="small">低风险 {{ riskStats.low }}</NTag>
          </NSpace>
        </div>
      </template>
      <NDataTable
        :columns="riskColumns"
        :data="riskList"
        :bordered="false"
        :single-line="false"
        size="small"
        :pagination="{
          pageSize: 10,
          showSizePicker: true,
          pageSizes: [10, 20, 50]
        }"
      />
    </NCard>

    <!-- 提醒规则抽屉 -->
    <NDrawer
      v-model:show="showRuleDrawer"
      :width="420"
      placement="right"
      @after-hide="handleCloseDrawer"
    >
      <NDrawerContent>
        <NDrawerHeader>
          <div class="drawer-header">
            <NIcon :component="SettingsOutline" size="18" style="color: #1890ff;" aria-hidden="true" />
            <span>绑定提醒规则</span>
          </div>
        </NDrawerHeader>
        <NDrawerBody>
          <div class="rule-form">
            <!-- 风险信息 -->
            <div v-if="currentRisk" class="risk-info-box">
              <div class="risk-info-title">当前风险</div>
              <div class="risk-info-content">
                <NTag :type="levelTagType[currentRisk.level]?.type || 'default'" size="small" round>
                  {{ currentRisk.level }}
                </NTag>
                <span class="risk-info-text">{{ currentRisk.category }}</span>
              </div>
            </div>

            <NForm label-placement="top" label-align="left">
              <!-- 提醒时间区间 -->
              <div class="form-section">
                <div class="section-title">
                  <NIcon :component="TimeOutline" size="14" aria-hidden="true" />
                  <span>提醒时间区间</span>
                </div>
                <NGrid :cols="2" :x-gap="12">
                  <NGi>
                    <NFormItem label="开始提醒天数">
                      <NInputNumber
                        v-model:value="ruleForm.startDays"
                        :min="0"
                        :max="30"
                        placeholder="请输入"
                        style="width: 100%;"
                      />
                      <div class="form-tip">风险到期前N天开始提醒</div>
                    </NFormItem>
                  </NGi>
                  <NGi>
                    <NFormItem label="结束提醒天数">
                      <NInputNumber
                        v-model:value="ruleForm.endDays"
                        :min="0"
                        :max="30"
                        placeholder="请输入"
                        style="width: 100%;"
                      />
                      <div class="form-tip">风险到期后N天停止提醒</div>
                    </NFormItem>
                  </NGi>
                </NGrid>
              </div>

              <!-- 周期提醒设置 -->
              <div class="form-section">
                <div class="section-title">
                  <NIcon :component="NotificationsOutline" size="14" aria-hidden="true" />
                  <span>周期提醒设置</span>
                </div>
                <div class="cycle-setting">
                  <div class="cycle-switch">
                    <span class="switch-label">开启周期提醒</span>
                    <NSwitch v-model:value="ruleForm.cycleEnabled" />
                  </div>
                  <div v-if="ruleForm.cycleEnabled" class="cycle-detail">
                    <NFormItem label="提醒周期（天）">
                      <NInputNumber
                        v-model:value="ruleForm.cycleDays"
                        :min="1"
                        :max="30"
                        placeholder="请输入"
                        style="width: 160px;"
                      />
                    </NFormItem>
                  </div>
                </div>
              </div>

              <!-- 提醒人员设置 -->
              <div class="form-section">
                <div class="section-title">
                  <NIcon :component="EyeOutline" size="14" aria-hidden="true" />
                  <span>提醒哪些人员</span>
                </div>
                <NRadioGroup v-model:value="ruleForm.remindType">
                  <div class="remind-options">
                    <div class="remind-option">
                      <NRadio value="all">提醒所有人</NRadio>
                      <div class="remind-desc">所有项目相关人员都会收到提醒</div>
                    </div>
                    <div class="remind-option">
                      <NRadio value="creator">提醒创建人</NRadio>
                      <div class="remind-desc">仅提醒该风险的创建人</div>
                    </div>
                    <div class="remind-option">
                      <NRadio value="permission">提醒有权限的人</NRadio>
                      <div class="remind-desc">仅提醒拥有风险处理权限的人员</div>
                    </div>
                  </div>
                </NRadioGroup>
              </div>
            </NForm>
          </div>
        </NDrawerBody>
        <NDrawerFooter>
          <NSpace justify="end">
            <NButton @click="showRuleDrawer = false">取消</NButton>
            <NButton type="primary" @click="handleSaveRule">保存设置</NButton>
          </NSpace>
        </NDrawerFooter>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped>
.risk-tab {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* 页面头部 */
.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  border: 1px solid #e8ecf0;
}

.page-title {
  display: flex;
  align-items: center;
  gap: 12px;
}

.title-left {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 600;
  color: #1f2937;
}

.ai-tag {
  background: linear-gradient(135deg, #e6f4ff, #f0f5ff);
  border: none;
  color: #1890ff;
  font-weight: 500;
}

/* 统计卡片 */
.stat-cards {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 12px;
}

.stat-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 14px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  border: 1px solid #e8ecf0;
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
}

.stat-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
  transform: translateY(-1px);
}

.stat-card-icon {
  width: 44px;
  height: 44px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.stat-card-content {
  flex: 1;
  min-width: 0;
}

.stat-card-label {
  font-size: 12px;
  color: #6b7280;
  margin-bottom: 4px;
}

.stat-card-value {
  display: flex;
  align-items: baseline;
  gap: 4px;
}

.stat-number {
  font-size: 20px;
  font-weight: 600;
  line-height: 1.2;
}

.stat-unit {
  font-size: 12px;
  color: #9ca3af;
}

/* 风险列表卡片 */
.risk-list-card {
  border-radius: 8px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.card-title-wrap {
  display: flex;
  align-items: center;
  gap: 6px;
}

.card-title {
  font-size: 14px;
  font-weight: 600;
  color: #1f2937;
}

/* 抽屉样式 */
.drawer-header {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 600;
  color: #1f2937;
}

.rule-form {
  padding: 8px 0;
}

.risk-info-box {
  background: #f5f9ff;
  border: 1px solid #d6e8ff;
  border-radius: 8px;
  padding: 12px 14px;
  margin-bottom: 20px;
}

.risk-info-title {
  font-size: 12px;
  color: #6b7280;
  margin-bottom: 6px;
}

.risk-info-content {
  display: flex;
  align-items: center;
  gap: 8px;
}

.risk-info-text {
  font-size: 13px;
  font-weight: 500;
  color: #1f2937;
}

.form-section {
  margin-bottom: 24px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  color: #1f2937;
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid #f0f0f0;
}

.form-tip {
  font-size: 11px;
  color: #9ca3af;
  margin-top: 4px;
}

.cycle-setting {
  padding: 4px 0;
}

.cycle-switch {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  background: #f9fafb;
  border-radius: 6px;
  margin-bottom: 12px;
}

.switch-label {
  font-size: 13px;
  color: #374151;
}

.cycle-detail {
  padding-left: 12px;
  margin-top: 8px;
}

.remind-options {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.remind-option {
  padding: 10px 12px;
  background: #f9fafb;
  border-radius: 6px;
  border: 1px solid #e8ecf0;
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
}

.remind-option:hover {
  border-color: #1890ff;
  background: #f5f9ff;
}

.remind-desc {
  font-size: 11px;
  color: #9ca3af;
  margin-top: 4px;
  padding-left: 24px;
}
</style>
