<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NFormItem,
  NInput,
  NLayout,
  NLayoutContent,
  NLayoutSider,
  NModal,
  NPagination,
  NSpace,
  NTabPane,
  NTabs,
  NTree,
  useMessage
} from 'naive-ui';
import formDesignApi from '@/service/api/formDesign';
import formDesignGroupApi from '@/service/api/formDesign/formGroup';

defineOptions({ name: 'IndicatorList' });

const message = useMessage();
// 原 @/composables/useAutoHeight 在仓库中不存在（全仓无此模块、git 历史也无），
// 该变量仅用于侧栏 v-if；此处内联本地兜底，默认启用，保持模板分支可见。
const autoHeightEnabled = ref(true);

const activeTab = ref('1');
const treeData = ref<any[]>([]);
const expandedKeys = ref<string[]>(['0']);
const selectedKeys = ref<string[]>([]);
const followStatus = ref(0);
const subscriptNumber = ref(0);
const loading = ref(false);
const tableData = ref<any[]>([]);
const totalCount = ref(0);

const xTableRef = ref();

const queryParam = reactive({
  pageNo: 1,
  pageSize: 15,
  formName: '',
  formGroupId: '',
  type: 1,
  riskWarning: ''
});

const periodList = [
  { key: 'year', label: '年' },
  { key: 'season', label: '季' },
  { key: 'month', label: '月' },
  { key: 'week', label: '周' },
  { key: 'day', label: '日' }
];

const detailModalVisible = ref(false);
const dateRange = ref<[number, number] | null>(null);
const columnData = ref<any[]>([]);
const detailData = ref<any[]>([]);

const treeCascader = computed(() => {
  return treeData.value.map(item => convertTreeNode(item));
});

function convertTreeNode(node: any): any {
  return {
    key: node.key,
    label: node.title || node.name,
    num: node.num,
    children: node.children ? node.children.map((child: any) => convertTreeNode(child)) : undefined
  };
}

async function loadTreeData() {
  try {
    // 分类树接口在标准 R 信封外额外返回 followStatus/subscriptNumber，调用边界放宽
    const res = (await formDesignGroupApi.getTargetTreeData()) as any;
    if (res.code === 200) {
      treeData.value = res.data || [];
      followStatus.value = res.followStatus || 0;
      subscriptNumber.value = res.subscriptNumber || 0;
    }
  } catch (error) {
    message.error('加载分类树失败');
  }
}

async function loadTableData() {
  loading.value = true;
  try {
    // 报表接口在标准信封外额外返回 totalCount，调用边界放宽
    const res = (await formDesignApi.getFormDataReportList(queryParam as any)) as any;
    if (res.code === 200) {
      tableData.value = res.data || [];
      totalCount.value = res.totalCount || 0;
    }
  } catch (error) {
    message.error('加载列表失败');
  } finally {
    loading.value = false;
  }
}

function handleTabChange(tab: string) {
  queryParam.type = Number(tab);
  queryParam.pageNo = 1;
  selectedKeys.value = [];
  queryParam.formGroupId = '';
  loadTableData();
}

function handleTreeSelect(keys: string[]) {
  selectedKeys.value = keys;
  queryParam.formGroupId = keys[0] || '';
  queryParam.pageNo = 1;
  loadTableData();
}

function handleExpand(keys: string[]) {
  expandedKeys.value = keys;
}

function handleSearch() {
  queryParam.pageNo = 1;
  loadTableData();
}

function handlePageChange(page: number) {
  queryParam.pageNo = page;
  loadTableData();
}

function handlePageSizeChange(pageSize: number) {
  queryParam.pageSize = pageSize;
  queryParam.pageNo = 1;
  loadTableData();
}

function formatterPeriod({ cellValue }: { cellValue: string }) {
  const item = periodList.find(p => p.key === cellValue);
  return item ? item.label : '';
}

function handleAnalysis(row: any) {
  window.open(`/formDesign/targetChart?formId=${row.formId}`, '_blank');
}

function handleDataDetail(row: any) {
  columnData.value = [];
  detailData.value = [];
  detailModalVisible.value = true;
}

function handleDateChange() {
  loadDetailData();
}

async function loadDetailData() {
  try {
    const res = await formDesignApi.getFormDetailData({ formId: queryParam.formGroupId });
    if (res.code === 200) {
      if (res.data && res.data.length > 0) {
        const column = res.data[0].cloumn;
        const columns: any[] = [];
        for (const col of column) {
          for (const key in col) {
            columns.push({
              title: col[key],
              key,
              width: 120
            });
          }
        }
        columnData.value = columns;
        detailData.value = res.data[0].cloumnValue;
      }
    }
  } catch (error) {
    message.error('加载明细数据失败');
  }
}

onMounted(() => {
  loadTreeData();
  loadTableData();
});
</script>

<template>
  <NLayout has-sider class="indicator-container">
    <NLayoutSider v-if="autoHeightEnabled" class="indicator-sider" :width="250" :native-scrollbar="false">
      <NTabs v-model:value="activeTab" @update:value="handleTabChange">
        <NTabPane name="1" :tab="`指标分类 ${subscriptNumber > 0 ? `(${subscriptNumber})` : ''}`">
          <NTree
            :data="treeCascader"
            block-line
            expand-on-click
            :selected-keys="selectedKeys"
            :expanded-keys="expandedKeys"
            @update:selected-keys="handleTreeSelect"
            @update:expanded-keys="handleExpand"
          />
        </NTabPane>
        <NTabPane name="2" :tab="`关注 ${followStatus > 0 ? `(${followStatus})` : ''}`">
          <NTree
            :data="treeCascader"
            block-line
            expand-on-click
            :selected-keys="selectedKeys"
            :expanded-keys="expandedKeys"
            @update:selected-keys="handleTreeSelect"
            @update:expanded-keys="handleExpand"
          />
        </NTabPane>
      </NTabs>
    </NLayoutSider>

    <NLayoutContent class="indicator-content">
      <div class="toolbar">
        <NSpace :size="12" align="center">
          <NInput
            v-model:value="queryParam.formName"
            placeholder="指标名称"
            clearable
            style="width: 150px"
            @keyup.enter="handleSearch"
          />
          <NInput
            v-model:value="queryParam.riskWarning"
            placeholder="风险提示"
            clearable
            style="width: 150px"
            @keyup.enter="handleSearch"
          />
          <NButton type="primary" @click="handleSearch">查询</NButton>
        </NSpace>
      </div>

      <VxeTable
        ref="xTableRef"
        :data="tableData"
        :loading="loading"
        :scroll-y="{ enabled: true }"
        show-overflow
        keep-source
        row-id="id"
      >
        <VxeColumn field="formName" title="指标名称" min-width="120" tree-node />
        <VxeColumn field="warningFieldValueList" title="预警" width="60">
          <template #default="{ row }">
            <span
              v-if="row.warningFieldValueList"
              class="warning-indicator"
              :style="{ background: row.warningFieldValueList }"
            ></span>
          </template>
        </VxeColumn>
        <VxeColumn field="warningCycle" title="连续预警周期" width="120" />
        <VxeColumn field="percentageComplianceValue" title="完成度" width="70" />
        <VxeColumn field="dangQI" title="当期值" width="70" />
        <VxeColumn field="leiJi" title="累计值" width="70" />
        <VxeColumn field="tongBi" title="同比" width="60" />
        <VxeColumn field="huanBi" title="环比" width="60" />
        <VxeColumn field="dataPeriod" title="数据周期" width="80" :formatter="formatterPeriod" />
        <VxeColumn field="oneUnit" title="计量单位" width="80" />
        <VxeColumn field="riskWarning" title="风险提示" width="180" show-overflow />
        <VxeColumn field="personResponsibleName" title="责任人" width="80" />
        <VxeColumn field="responsibleDepartmentName" title="责任单位" width="180" show-overflow />
        <VxeColumn title="操作" width="150">
          <template #default="{ row }">
            <NSpace :size="8">
              <NButton size="small" text type="primary" @click="handleAnalysis(row)">指标报表</NButton>
              <NButton size="small" text type="primary" @click="handleDataDetail(row)">数据明细</NButton>
            </NSpace>
          </template>
        </VxeColumn>
      </VxeTable>

      <div class="pagination-wrapper">
        <NPagination
          v-model:page="queryParam.pageNo"
          :page-size="queryParam.pageSize"
          :page-sizes="[10, 15, 20, 50, 100]"
          :total="totalCount"
          show-size-picker
          show-quick-jumper
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        />
      </div>
    </NLayoutContent>

    <!-- 数据明细弹窗 -->
    <NModal
      v-model:show="detailModalVisible"
      preset="card"
      title="数据明细"
      :style="{ width: '100vw', height: '96vh' }"
      :mask-closable="false"
      :closable="true"
    >
      <NCard :bordered="false" size="small" style="margin-bottom: 16px">
        <NSpace align="center">
          <NFormItem label="统计时间" label-placement="left">
            <NDatePicker v-model:value="dateRange" type="daterange" clearable @update:value="handleDateChange" />
          </NFormItem>
        </NSpace>
      </NCard>

      <NDataTable :columns="columnData" :data="detailData" :pagination="false" :bordered="true" />
    </NModal>
  </NLayout>
</template>

<style lang="scss" scoped>
.indicator-container {
  height: 100%;
}

.indicator-sider {
  background: #fff;
  border-radius: 12px;
  padding: 12px;
}

.indicator-content {
  background: #fff;
  border-radius: 12px;
  margin-left: 16px;
  padding: 16px;
}

.toolbar {
  padding: 16px 0;
}

.warning-indicator {
  height: 15px;
  width: 15px;
  display: block;
  border-radius: 50%;
  margin: 0 auto;
}

.pagination-wrapper {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}
</style>
