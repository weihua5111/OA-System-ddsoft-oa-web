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
import { h, onMounted, onUnmounted, reactive, ref } from 'vue';
import { useRoute } from 'vue-router';
import {
  NAvatar,
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NModal,
  NPopover,
  NRate,
  NSpace,
  NSpin,
  NTag,
  NTooltip,
  NTreeSelect,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, PaginationProps } from 'naive-ui';
import moment from 'dayjs';
import { Icon } from '@iconify/vue';
import { Heart, HeartOutline } from '@vicons/ionicons5';
import {
  addFromFollow,
  deleteByFollow,
  getFormDataAuthority as fetchFormDataAuthority,
  getFormDataCompositionAnalysis,
  getFormDataReport,
  getFormDataTrendAnalysis,
  getFormExportDetails,
  getFormFormdesignChart,
  getFormWarningHistory
} from '@/service/api/formDesign/formDesign';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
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
    render: row => moment(row.creationtime).format('YYYY-MM-DD')
  }
];

// 获取权限（局部函数与 API 同名，API 以别名导入；返回 Promise 供调用方链式处理）
function getFormDataAuthority() {
  return fetchFormDataAuthority({ formId: searchForm.formId }).then((res: any) => {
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

<template>
  <div v-if="autoHeightFlag" class="target-chart-container">
    <NSpin :show="spinning">
      <!-- 头部信息卡片 -->
      <NCard
        v-if="switchAll === 1"
        :bordered="false"
        :content-style="{ padding: '11px 30px' }"
        style="border-radius: 12px; margin-bottom: 16px"
      >
        <NForm inline>
          <NGrid :cols="24" :x-gap="16">
            <NGi :span="4">
              <div class="form-title">
                <span style="font-size: 18px; font-weight: 700; color: #333333; line-height: 38px">
                  {{ chartObj.formName }}
                </span>
                <NTooltip v-if="chartObj.introduce" trigger="hover" placement="right">
                  <template #trigger>
                    <NIcon size="14" style="cursor: pointer; margin-left: 10px" aria-hidden="true">
                      <Icon icon="ion:-info-circle-outline" aria-hidden="true" />
                    </NIcon>
                  </template>
                  <div v-html="sanitizeRichTextHtml(chartObj.introduce)"></div>
                </NTooltip>
                <NIcon
                  :color="ifFollowWithInterest ? 'red' : ''"
                  size="14"
                  style="cursor: pointer; margin-left: 10px"
                  aria-hidden="true"
                  @click="handleLike"
                >
                  <component :is="ifFollowWithInterest ? Heart : HeartOutline" />
                </NIcon>
              </div>
            </NGi>
            <NGi :span="20">
              <div class="header-form-items">
                <NFormItem label="选择用户">
                  <NInput
                    v-model:value="userName"
                    placeholder="选择用户"
                    readonly
                    style="width: 200px"
                    @click="getUser"
                  />
                </NFormItem>
                <NFormItem label="部门">
                  <NTreeSelect
                    v-model:value="searchForm.paramDeptId"
                    :options="companyList"
                    placeholder="选择部门"
                    style="width: 200px; margin-right: 15px"
                    clearable
                    show-path
                    @update:value="handleChangeCompanyId"
                  />
                </NFormItem>
                <NFormItem label="统计时间">
                  <NDatePicker v-model:value="contrachDate" type="daterange" clearable @update:value="onChangeDate" />
                </NFormItem>
                <NFormItem v-if="isShowExportFlag" label="">
                  <NButton text type="primary" @click="exportDetail">导出明细</NButton>
                </NFormItem>
              </div>
            </NGi>
          </NGrid>
        </NForm>
      </NCard>

      <!-- 图表区域 -->
      <div v-if="!spinning">
        <NGrid :cols="24" :x-gap="16">
          <!-- 指标值 -->
          <NGi v-if="showValueType.length > 0" :span="8" style="margin-bottom: 16px">
            <Chart1
              :one-field-data="oneFieldData"
              :chart-obj="chartObj"
              :show-value-type="showValueType"
              :tags="tags"
            />
          </NGi>

          <!-- 监控预警 -->
          <NGi v-if="chartObj.dashboardDataValue" :span="8" style="margin-bottom: 16px">
            <Chart2 :chart-obj="chartObj" :warning-field-value="warningFieldValue" />
          </NGi>

          <!-- 风险提示 -->
          <NGi v-if="chartObj.riskWarning" :span="8" style="margin-bottom: 16px">
            <div class="chart-header">
              <span class="header-title">风险提示</span>
              <span
                class="header-right"
                role="button"
                tabindex="0"
                @click="getHistoryList"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                历史提示
              </span>
            </div>
            <div class="chart-content">
              {{ chartObj.riskWarning }}
            </div>
          </NGi>

          <!-- 关联数据分析 -->
          <NGi v-if="associationData.length > 0" :span="8" style="margin-bottom: 16px">
            <Chart5 :association-data="associationData" :chart-obj="chartObj" />
          </NGi>

          <!-- 单位分析 -->
          <NGi v-if="chartObj.composeUnit == 1" :span="8" style="margin-bottom: 16px">
            <div class="chart-header">
              <span class="header-title">单位分析</span>
              <NTooltip v-if="chartObj.unitPrompt" trigger="hover">
                <template #trigger>
                  <NIcon size="14" aria-hidden="true">
                    <Icon icon="ion:-info-circle-outline" aria-hidden="true" />
                  </NIcon>
                </template>
                {{ chartObj.unitPrompt }}
              </NTooltip>
            </div>
            <div class="chart-unitAnalysis">
              <div v-for="(item, index) in unitAnalysisData" :key="index" class="chart-item">
                <NGrid :cols="24" :x-gap="8">
                  <NGi :span="6">
                    <div class="chart-num" style="overflow: hidden; white-space: nowrap">
                      {{ item.department }}
                    </div>
                  </NGi>
                  <NGi :span="6">
                    <div class="unitAnalysis-num">
                      <span>申请:</span>
                      <span>{{ item.applyForNum }}</span>
                    </div>
                  </NGi>
                  <NGi :span="6">
                    <div class="unitAnalysis-num">
                      <span>办理：</span>
                      <span>{{ item.dealNum }}</span>
                    </div>
                  </NGi>
                  <NGi :span="6">
                    <div class="unitAnalysis-num">
                      <span>效率排名：</span>
                      <span>{{ index }}</span>
                    </div>
                  </NGi>
                </NGrid>
              </div>
            </div>
          </NGi>

          <!-- 个人分析 -->
          <NGi v-if="chartObj.personalAnalysis == 1" :span="8" style="margin-bottom: 16px">
            <div class="chart-header">
              <span class="header-title">个人分析</span>
              <NTooltip v-if="chartObj.personPrompt" trigger="hover">
                <template #trigger>
                  <NIcon size="14" aria-hidden="true">
                    <Icon icon="ion:-info-circle-outline" aria-hidden="true" />
                  </NIcon>
                </template>
                {{ chartObj.personPrompt }}
              </NTooltip>
            </div>
            <div class="chart-unitAnalysis">
              <div v-for="(item, index) in personnelEfficiencyData" :key="index" class="chart-item">
                <NGrid :cols="24" :x-gap="8">
                  <NGi :span="6">
                    <NPopover trigger="hover" placement="bottom">
                      <template #trigger>
                        <NAvatar :size="16" :src="'/api' + item.photo" style="cursor: pointer" @error="onAvatarError" />
                      </template>
                      <UserInfoCard :user-id="item.userId" />
                    </NPopover>
                    <span style="margin-left: 10px; position: relative; top: 2px">{{ item.username }}</span>
                  </NGi>
                  <NGi :span="10">
                    <div class="unitAnalysis-num" style="position: relative; top: 2px">
                      <span>耗时:</span>
                      <span>{{ item.spendTimeTwo }}</span>
                    </div>
                  </NGi>
                  <NGi :span="8">
                    <div class="unitAnalysis-num" style="position: relative; top: -5px">
                      <NRate v-model:value="item.starNum" :size="12" readonly />
                    </div>
                  </NGi>
                </NGrid>
              </div>
            </div>
          </NGi>

          <!-- 动态图表 -->
          <template v-for="(item, index) in compositionList" :key="index">
            <NGi v-if="item.length > 0" :span="8" style="margin-bottom: 16px">
              <ManyChart :chart-data="item" :type="item[0].type" />
            </NGi>
          </template>
        </NGrid>

        <!-- 趋势分析 -->
        <NGrid v-if="mapAccumulate.length > 0" :cols="1" :x-gap="16" style="margin-bottom: 16px">
          <NGi>
            <Chart3 :map-accumulate="mapAccumulate" :chart-obj="chartObj" />
          </NGi>
        </NGrid>

        <!-- 办件分析 -->
        <NGrid v-if="chartObj.documentsAnalysis == 1" :cols="1" :x-gap="16" style="margin-bottom: 16px">
          <NGi>
            <Chart6 :chart-data="processAnalysisData" :chart-obj="chartObj" />
          </NGi>
        </NGrid>
      </div>

      <!-- 历史提示弹窗 -->
      <NModal
        v-model:show="showHistoryFlag"
        preset="card"
        title="历史提示"
        :style="{ width: '800px' }"
        :mask-closable="false"
        :bordered="false"
      >
        <NDataTable
          :columns="columns"
          :data="historyData"
          :row-key="(row: any) => row.id"
          :pagination="pagination"
          @update:page="onTableChange"
        />
      </NModal>

      <!-- 用户选择器 -->
      <UserSelector ref="usrselector" :limit="1" @ok="selectusr" />
    </NSpin>
  </div>
</template>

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
