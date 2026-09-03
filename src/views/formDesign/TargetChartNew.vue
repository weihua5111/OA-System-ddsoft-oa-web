<template>
  <div class="target-chart-container" v-if="autoHeightFlag">
    <n-spin :show="spinning">
      <!-- 头部信息卡片 -->
      <n-card
        :bordered="false"
        :content-style="{ padding: '11px 30px' }"
        style="border-radius: 12px; margin-bottom: 16px"
        v-if="switchAll === 1"
      >
        <n-form inline>
          <n-grid :cols="24" :x-gap="16">
            <n-gi :span="4">
              <div class="form-title">
                <span style="font-size: 18px; font-weight: 700; color: #333333; line-height: 38px">
                  {{ chartObj.formName }}
                </span>
                <n-tooltip trigger="hover" v-if="chartObj.introduce" placement="right">
                  <template #trigger>
                    <n-icon size="14" style="cursor: pointer; margin-left: 10px" aria-hidden="true">
                      <Icon icon="ion:-info-circle-outline" aria-hidden="true" />
                    </n-icon>
                  </template>
                  <div v-html="chartObj.introduce"></div>
                </n-tooltip>
                <n-icon
                  :color="ifFollowWithInterest ? 'red' : ''"
                  size="14"
                  style="cursor: pointer; margin-left: 10px"
                  @click="handleLike"
                 aria-hidden="true">
                  <component :is="ifFollowWithInterest ? Heart : HeartOutline" />
                </n-icon>
              </div>
            </n-gi>
            <n-gi :span="20">
              <div class="header-form-items">
                <n-form-item label="选择用户">
                  <n-input
                    v-model:value="userName"
                    placeholder="选择用户"
                    readonly
                    style="width: 200px"
                    @click="getUser"
                  />
                </n-form-item>
                <n-form-item label="部门">
                  <n-tree-select
                    v-model:value="searchForm.paramDeptId"
                    :options="companyList"
                    placeholder="选择部门"
                    style="width: 200px; margin-right: 15px"
                    clearable
                    show-path
                    @update:value="handleChangeCompanyId"
                  />
                </n-form-item>
                <n-form-item label="统计时间">
                  <n-date-picker
                    v-model:value="contrachDate"
                    type="daterange"
                    clearable
                    @update:value="onChangeDate"
                  />
                </n-form-item>
                <n-form-item label="" v-if="isShowExportFlag">
                  <n-button text type="primary" @click="exportDetail">导出明细</n-button>
                </n-form-item>
              </div>
            </n-gi>
          </n-grid>
        </n-form>
      </n-card>

      <!-- 图表区域 -->
      <div v-if="!spinning">
        <n-grid :cols="24" :x-gap="16">
          <!-- 指标值 -->
          <n-gi :span="8" v-if="showValueType.length > 0" style="margin-bottom: 16px">
            <chart1
              :one-field-data="oneFieldData"
              :chart-obj="chartObj"
              :show-value-type="showValueType"
              :tags="tags"
            />
          </n-gi>

          <!-- 监控预警 -->
          <n-gi :span="8" v-if="chartObj.dashboardDataValue" style="margin-bottom: 16px">
            <chart2 :chart-obj="chartObj" :warning-field-value="warningFieldValue" />
          </n-gi>

          <!-- 风险提示 -->
          <n-gi :span="8" v-if="chartObj.riskWarning" style="margin-bottom: 16px">
            <div class="chart-header">
              <span class="header-title">风险提示</span>
              <span class="header-right" @click="getHistoryList" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">历史提示</span>
            </div>
            <div class="chart-content">
              {{ chartObj.riskWarning }}
            </div>
          </n-gi>

          <!-- 关联数据分析 -->
          <n-gi :span="8" v-if="associationData.length > 0" style="margin-bottom: 16px">
            <chart5 :association-data="associationData" :chart-obj="chartObj" />
          </n-gi>

          <!-- 单位分析 -->
          <n-gi :span="8" v-if="chartObj.composeUnit == 1" style="margin-bottom: 16px">
            <div class="chart-header">
              <span class="header-title">单位分析</span>
              <n-tooltip trigger="hover" v-if="chartObj.unitPrompt">
                <template #trigger>
                  <n-icon size="14" aria-hidden="true">
                    <Icon icon="ion:-info-circle-outline" aria-hidden="true" />
                  </n-icon>
                </template>
                {{ chartObj.unitPrompt }}
              </n-tooltip>
            </div>
            <div class="chart-unitAnalysis">
              <div v-for="(item, index) in unitAnalysisData" :key="index" class="chart-item">
                <n-grid :cols="24" :x-gap="8">
                  <n-gi :span="6">
                    <div class="chart-num" style="overflow: hidden; white-space: nowrap">
                      {{ item.department }}
                    </div>
                  </n-gi>
                  <n-gi :span="6">
                    <div class="unitAnalysis-num">
                      <span>申请:</span> <span>{{ item.applyForNum }}</span>
                    </div>
                  </n-gi>
                  <n-gi :span="6">
                    <div class="unitAnalysis-num">
                      <span>办理：</span> <span>{{ item.dealNum }}</span>
                    </div>
                  </n-gi>
                  <n-gi :span="6">
                    <div class="unitAnalysis-num">
                      <span>效率排名：</span> <span>{{ index }}</span>
                    </div>
                  </n-gi>
                </n-grid>
              </div>
            </div>
          </n-gi>

          <!-- 个人分析 -->
          <n-gi :span="8" v-if="chartObj.personalAnalysis == 1" style="margin-bottom: 16px">
            <div class="chart-header">
              <span class="header-title">个人分析</span>
              <n-tooltip trigger="hover" v-if="chartObj.personPrompt">
                <template #trigger>
                  <n-icon size="14" aria-hidden="true">
                    <Icon icon="ion:-info-circle-outline" aria-hidden="true" />
                  </n-icon>
                </template>
                {{ chartObj.personPrompt }}
              </n-tooltip>
            </div>
            <div class="chart-unitAnalysis">
              <div v-for="(item, index) in personnelEfficiencyData" :key="index" class="chart-item">
                <n-grid :cols="24" :x-gap="8">
                  <n-gi :span="6">
                    <n-popover trigger="hover" placement="bottom">
                      <template #trigger>
                        <n-avatar
                          :size="16"
                          :src="'/api' + item.photo"
                          @error="onAvatarError"
                          style="cursor: pointer"
                        />
                      </template>
                      <user-info-card :user-id="item.userId" />
                    </n-popover>
                    <span style="margin-left: 10px; position: relative; top: 2px">{{ item.username }}</span>
                  </n-gi>
                  <n-gi :span="10">
                    <div class="unitAnalysis-num" style="position: relative; top: 2px">
                      <span>耗时:</span> <span>{{ item.spendTimeTwo }}</span>
                    </div>
                  </n-gi>
                  <n-gi :span="8">
                    <div class="unitAnalysis-num" style="position: relative; top: -5px">
                      <n-rate :size="12" v-model:value="item.starNum" readonly />
                    </div>
                  </n-gi>
                </n-grid>
              </div>
            </div>
          </n-gi>

          <!-- 动态图表 -->
          <template v-for="(item, index) in compositionList" :key="index">
            <n-gi :span="8" v-if="item.length > 0" style="margin-bottom: 16px">
              <many-chart :chart-data="item" :type="item[0].type" />
            </n-gi>
          </template>
        </n-grid>

        <!-- 趋势分析 -->
        <n-grid :cols="1" :x-gap="16" style="margin-bottom: 16px" v-if="mapAccumulate.length > 0">
          <n-gi>
            <chart3 :map-accumulate="mapAccumulate" :chart-obj="chartObj" />
          </n-gi>
        </n-grid>

        <!-- 办件分析 -->
        <n-grid :cols="1" :x-gap="16" style="margin-bottom: 16px" v-if="chartObj.documentsAnalysis == 1">
          <n-gi>
            <chart6 :chart-data="processAnalysisData" :chart-obj="chartObj" />
          </n-gi>
        </n-grid>
      </div>

      <!-- 历史提示弹窗 -->
      <n-modal
        v-model:show="showHistoryFlag"
        preset="card"
        title="历史提示"
        :style="{ width: '800px' }"
        :mask-closable="false"
        :bordered="false"
      >
        <n-data-table
          :columns="columns"
          :data="historyData"
          :row-key="(row: any) => row.id"
          :pagination="pagination"
          @update:page="onTableChange"
        />
      </n-modal>

      <!-- 用户选择器 -->
      <user-selector ref="usrselector" @ok="selectusr" :limit="1" />
    </n-spin>
  </div>
</template>

<script setup lang="ts">
/**
 * 指标图表页面 - Vue3版本
 *
 * 从j前端(旧tr)迁移并适配到Vue3 + Naive UI
 * 功能：指标数据展示、图表分析、趋势分析、导出明细等
 *
 * @迁移日期 2026-05-28
 * @适配说明 已从Ant Design Vue + Options API迁移到Naive UI + Composition API
 */
import { ref, reactive, onMounted, onUnmounted, h } from 'vue';
import { useRoute } from 'vue-router';
import {
  NSpin,
  NCard,
  NGrid,
  NGi,
  NForm,
  NFormItem,
  NInput,
  NButton,
  NIcon,
  NTreeSelect,
  NDatePicker,
  NTooltip,
  NAvatar,
  NPopover,
  NRate,
  NDataTable,
  NModal,
  useMessage,
  NSpace,
  NTag
} from 'naive-ui';
import type { DataTableColumns, PaginationProps } from 'naive-ui';
import { Icon } from '@iconify/vue';;

import moment from 'dayjs';
import {
  getFormDataReport,
  getFormDataTrendAnalysis,
  getFormDataCompositionAnalysis,
  getFormFormdesignChart,
  getFormDataAuthority,
  addFromFollow,
  deleteByFollow,
  getFormWarningHistory,
  getFormExportDetails
} from '@/service/api/formDesign/formDesign';

import UserInfoCard from '@/components/UserInfoCard/index.vue';

defineOptions({ name: 'TargetChartNew' });

const route = useRoute();
const message = useMessage();

// 自动高度
const autoHeightFlag = ref(true);

// 搜索表单
const searchForm = reactive({
  userId: '',
  formId: route.query.formId as string,
  paramDeptId: null as string | null,
  startTime: '',
  endTime: ''
});

const userName = ref('');
const companyList = ref<any[]>([]);

// 指标数据
const oneFieldData = ref({
  currentValue: 0,
  qoqCurrentValue: 0,
  yoyCurrentValue: 0,
  accumulateValue: 0,
  qoqAccumulateValue: 0,
  yoyAccumulateValue: 0,
  averageValue: 0,
  qoqAverageValue: 0,
  yoyAverageValue: 0
});

const warningFieldValue = ref<number>(0);
const associationData = ref<any[]>([]);
const chartObj = ref<any>({});
const showValueType = ref<any[]>([]);
const tags = ref<any[]>([]);
const contrachDate = ref<[number, number] | null>(null);

// 趋势分析
const mapAccumulate = ref<any[]>([]);
const compositionList = ref<any[]>([]);
const personnelEfficiencyData = ref<any[]>([]);
const processAnalysisData = ref<any[]>([]);
const unitAnalysisData = ref<any[]>([]);

// 状态
const spinning = ref(true);
const ifFollowWithInterest = ref(false);
const isShowExportFlag = ref(false);
const switchAll = ref(0);

// 分页
const pagination: PaginationProps = reactive({
  page: 1,
  pageSize: 20
});

// 历史记录
const showHistoryFlag = ref(false);
const historyData = ref<any[]>([]);

const columns: DataTableColumns<any> = [
  { title: '提示', key: 'warningprompt' },
  {
    title: '时间',
    key: 'creationtime',
    render: (row) => moment(row.creationtime).format('YYYY-MM-DD')
  }
];

// 获取权限
function getFormDataAuthority() {
  getFormDataAuthority({ formId: searchForm.formId }).then((res: any) => {
    if (res.code === 200 || res.code === 0) {
      if (res.data) {
        getChatData();
      } else {
        message.error('没有权限访问');
      }
    } else {
      message.error('没有权限');
    }
  });
}

// 获取图表数据
function getChatData() {
  spinning.value = true;
  mapAccumulate.value = [];
  personnelEfficiencyData.value = [];
  processAnalysisData.value = [];
  unitAnalysisData.value = [];
  compositionList.value = [];
  associationData.value = [];
  chartObj.value = {};

  getFormDataReport(searchForm).then((res: any) => {
    if (res.code === 200 || res.code === 0) {
      const data = res.data;
      chartObj.value = data;
      switchAll.value = data.switchAll || 0;
      warningFieldValue.value = Number(data.warningFieldValue);
      oneFieldData.value = data.oneFieldData || {};
      showValueType.value = data.valueType ? JSON.parse(data.valueType) : [];
      tags.value = data.label ? JSON.parse(data.label) : [];
      associationData.value = data.associationData || [];
      ifFollowWithInterest.value = data.ifFollowWithInterest;
    }
  });

  getFormDataTrendAnalysis(searchForm).then((res: any) => {
    if (res.code === 200 || res.code === 0) {
      if (res.data?.dataList) {
        mapAccumulate.value = res.data.dataList;
      }
    }
  });

  getFormDataCompositionAnalysis(searchForm).then((res: any) => {
    if (res.code === 200 || res.code === 0) {
      compositionList.value = res.data || [];
    }
  });

  getFormFormdesignChart(searchForm).then((res: any) => {
    if (res.code === 200 || res.code === 0) {
      if (res.data) {
        if (res.data.personnelEfficiencyData) {
          personnelEfficiencyData.value = res.data.personnelEfficiencyData;
        }
        if (res.data.processAnalysisData) {
          processAnalysisData.value = res.data.processAnalysisData;
        }
        if (res.data.unitAnalysisData) {
          unitAnalysisData.value = res.data.unitAnalysisData;
        }
      }
      spinning.value = false;
    }
  });
}

// 日期变更
function onChangeDate(value: [number, number] | null) {
  if (value) {
    const startDate = new Date(value[0]);
    const endDate = new Date(value[1]);
    searchForm.startTime = startDate.toISOString().split('T')[0];
    searchForm.endTime = endDate.toISOString().split('T')[0];
  } else {
    searchForm.startTime = '';
    searchForm.endTime = '';
  }
  spinning.value = true;
  getChatData();
}

// 部门变更
function handleChangeCompanyId(value: string) {
  searchForm.paramDeptId = value;
  spinning.value = true;
  getChatData();
}

// 获取用户
function getUser() {
  const usrselector = document.querySelector('[data-usrselector]');
  if (usrselector) {
    (usrselector as any).show?.();
  }
}

// 用户选择回调
function selectusr(data: any[]) {
  if (data && data.length > 0) {
    for (const item of data) {
      searchForm.userId = item.id;
      userName.value = item.name;
    }
  } else {
    searchForm.userId = '';
    userName.value = '';
  }
  spinning.value = true;
  getChatData();
}

// 是否关注
function handleLike() {
  if (ifFollowWithInterest.value) {
    deleteByFollow({ formId: searchForm.formId }).then((res: any) => {
      if (res.code === 200 || res.code === 0) {
        ifFollowWithInterest.value = false;
        message.success('取消关注');
      }
    });
  } else {
    addFromFollow({ formId: searchForm.formId }).then((res: any) => {
      if (res.code === 200 || res.code === 0) {
        ifFollowWithInterest.value = true;
        message.success('关注成功');
      }
    });
  }
}

// 导出明细
function exportDetail() {
  getFormExportDetails({ formId: searchForm.formId }).then((res: any) => {
    if (res) {
      // TODO: 实现导出功能
      message.info('导出功能开发中');
    } else {
      message.error(res.message || '导出失败');
    }
  });
}

// 历史列表
function getHistoryList() {
  const params = {
    formId: searchForm.formId,
    pageNo: pagination.page,
    pageSize: pagination.pageSize
  };
  getFormWarningHistory(params).then((res: any) => {
    if (res.code === 200 || res.code === 0) {
      historyData.value = res.data || [];
      if (pagination) {
        (pagination as any).itemCount = res.totalCount || 0;
      }
      showHistoryFlag.value = true;
    }
  });
}

// 分页变更
function onTableChange(page: number) {
  pagination.page = page;
  getHistoryList();
}

// 头像加载失败
function onAvatarError(e: Event) {
  const img = e.target as HTMLImageElement;
  img.src = '/api/images/default-avatar.png';
}

// 20260822-性能优化：resize 监听从匿名箭头函数改为具名函数。
// 原写法无法 removeEventListener，页面反复进出会在 window 上累积回调（内存泄漏），
// 且多个残留回调会重复触发 autoHeightFlag 的翻转。
function handleWindowResize() {
  autoHeightFlag.value = false;
  setTimeout(() => {
    autoHeightFlag.value = true;
  }, 100);
}

// 生命周期
onMounted(() => {
  getFormDataAuthority();
  getCompanyList();

  window.addEventListener('resize', handleWindowResize);
});

// 20260822-性能优化：卸载时成对移除 resize 监听
onUnmounted(() => {
  window.removeEventListener('resize', handleWindowResize);
});

// 获取公司列表（模拟）
function getCompanyList() {
  companyList.value = [];
}
</script>

<style scoped>
.target-chart-container {
  width: 1440px;
  margin: 0 auto;
  overflow-x: hidden !important;
}

.form-title {
  display: flex;
  align-items: center;
}

.header-form-items {
  display: flex;
  align-items: center;
  justify-content: flex-end;
}

.chart-header {
  background: #fff;
  border-radius: 12px 12px 0px 0px;
  padding: 13px 26px;
  line-height: 21px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.header-title {
  font-size: 18px;
  font-weight: 500;
}

.header-right {
  color: #333333;
  cursor: pointer;
}

.chart-content {
  background: #fff;
  border-radius: 0px 0px 12px 12px;
  padding: 16px;
  height: 250px;
  overflow: auto;
}

.chart-unitAnalysis {
  background: #fff;
  padding: 20px 25px;
  border-radius: 0px 0px 12px 12px;
  height: 250px;
  position: relative;
  overflow: auto;
}

.chart-item {
  margin-bottom: 16px;
}

.unitAnalysis-num {
  color: #1890ff;
}

:deep(.n-form-item) {
  margin-bottom: 0;
}
</style>
