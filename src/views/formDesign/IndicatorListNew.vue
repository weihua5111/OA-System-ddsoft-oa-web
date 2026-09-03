<template>
  <n-layout has-sider class="indicator-container">
    <!-- 左侧分类树 -->
    <n-layout-sider
      v-if="autoHeightFlag"
      class="indicator"
      content-style="padding: 12px;"
      :width="250"
    >
      <n-tabs @update:active-tab="handleChangeTab" :active-key="activeTab">
        <n-tab-pane name="1">
          <template #tab>
            指标分类 <n-badge v-if="subscriptNumber && subscriptNumber > 0" :value="subscriptNumber" />
          </template>
          <n-tree
            block-line
            :data="treeCascader"
            :expanded-keys="expandedKeys"
            :selected-keys="selectedKeys"
            :render-suffix="renderSuffix"
            :cancelable="false"
            @update:selected-keys="onSelect"
            @update:expanded-keys="onExpand"
          />
        </n-tab-pane>
        <n-tab-pane name="2">
          <template #tab>
            关注 <n-badge v-if="followStatus && followStatus > 0" :value="followStatus" />
          </template>
          <n-tree
            block-line
            :data="treeCascader"
            :expanded-keys="expandedKeys"
            :selected-keys="selectedKeys"
            :render-suffix="renderSuffix"
            :cancelable="false"
            @update:selected-keys="onSelect"
            @update:expanded-keys="onExpand"
          />
        </n-tab-pane>
      </n-tabs>
    </n-layout-sider>

    <!-- 右侧内容区 -->
    <n-layout-content class="plist">
      <!-- 工具栏 -->
      <div class="toolbar">
        <n-space :size="12" align="center">
          <n-input
            v-model:value="queryParam.formName"
            placeholder="指标名称"
            clearable
            style="width: 150px"
            @keyup.enter="getTableList"
          />
          <n-input
            v-model:value="queryParam.riskWarning"
            placeholder="风险提示"
            clearable
            style="width: 150px"
            @keyup.enter="getTableList"
          />
          <n-input
            :value="queryParam.personResponsibleName"
            placeholder="请选择人员"
            readonly
            style="width: 150px"
            @click="changeUser(1)"
          />
          <n-input
            :value="queryParam.responsibleDepartmentName"
            placeholder="选择部门"
            readonly
            style="width: 150px"
            @click="changeDept(1)"
          />
          <n-button type="primary" @click="getTableList">
            <template #icon>
              <n-icon aria-hidden="true"><search-icon /></n-icon>
            </template>
            查询
          </n-button>
        </n-space>
      </div>

      <!-- 表格 -->
      <n-data-table
        ref="tableRef"
        :columns="columns"
        :data="tableData"
        :loading="loading"
        :pagination="pagination"
        :row-key="(row: any) => row.id"
        :scroll-x="1200"
        striped
      />

      <!-- 数据明细弹窗 -->
      <n-modal
        v-model:show="showModalFlag"
        preset="card"
        title="数据明细"
        :style="{ width: '100vw', top: '0', paddingBottom: '0' }"
        :mask-closable="false"
        :bordered="false"
        class="detail-modal"
      >
        <n-card :bordered="false" :content-style="{ padding: '11px 30px' }" style="border-radius: 12px">
          <n-form inline>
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
                style="width: 200px"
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
          </n-form>
        </n-card>

        <n-data-table
          :columns="columnData"
          :data="detailData"
          :row-key="(row: any) => row.id"
          :scroll-x="1200"
        />
      </n-modal>
    </n-layout-content>

    <!-- 用户选择器 -->
    <user-selector ref="userSelectorModel" :limit="limit" @ok="userSelectorFun" />
    <user-selector ref="usrselector" @ok="selectusr" :limit="1" />
    <!-- 部门选择器 -->
    <dept-selector ref="deptSelector" :limit="limit" @ok="setSelectDept" />
  </n-layout>
</template>

<script setup lang="ts">
/**
 * 指标列表页面 - Vue3版本
 *
 * 从j前端(旧tr)迁移并适配到Vue3 + Naive UI
 * 功能：指标列表展示、搜索、数据明细查看等
 *
 * @迁移日期 2026-05-28
 * @适配说明 已从Ant Design Vue + Options API迁移到Naive UI + Composition API
 */
import { ref, reactive, computed, onMounted, onUnmounted, h, watch } from 'vue';
import {
  NLayout,
  NLayoutSider,
  NLayoutContent,
  NCard,
  NTabs,
  NTabPane,
  NTree,
  NTreeSelect,
  NInput,
  NButton,
  NSpace,
  NIcon,
  NBadge,
  NDataTable,
  NModal,
  NForm,
  NFormItem,
  NDatePicker,
  useMessage,
  NTag,
  NSpace as NButtonGroup,
  Dropdown,
  NDropdown,
  NPopconfirm
} from 'naive-ui';
import type { DataTableColumns, PaginationProps } from 'naive-ui';
;

import { getTargetTreeData } from '@/service/api/formDesign/formGroup';
import {
  getTreeDataMyInterest,
  getFormDataReportList,
  getFormReportListByFormId,
  getFormDetailData
} from '@/service/api/formDesign/formDesign';

defineOptions({ name: 'IndicatorListNew' });

const message = useMessage();

// 自动高度
const autoHeightFlag = ref(true);

// 表格引用
const tableRef = ref<any>(null);

// 状态
const loading = ref(false);
const treeData = ref<any[]>([]);
const expandedKeys = ref<string[]>(['0']);
const autoExpandParent = ref(true);
const selectedKeys = ref<string[]>([]);
const formGroupTree = ref<string[]>([]);
const followStatus = ref<number>(0);
const subscriptNumber = ref<number>(0);
const activeTab = ref('1');

// 查询参数
const queryParam = reactive({
  pageNo: 1,
  pageSize: 15,
  formName: '',
  formGroupId: '',
  type: 1,
  riskWarning: '',
  personResponsibleName: '',
  personResponsible: '',
  responsibleDepartment: '',
  responsibleDepartmentName: ''
});

// 分页
const totalCount = ref(0);
const pagination: PaginationProps = reactive({
  page: 1,
  pageSize: 15,
  showSizePicker: true,
  pageSizes: [10, 15, 30, 50],
  showQuickJumper: true,
  onChange: (page: number) => {
    pagination.page = page;
    queryParam.pageNo = page;
    getTableList();
  },
  onUpdatePageSize: (pageSize: number) => {
    pagination.pageSize = pageSize;
    pagination.page = 1;
    queryParam.pageSize = pageSize;
    queryParam.pageNo = 1;
    getTableList();
  }
});

// 表格数据
const tableData = ref<any[]>([]);

// 数据周期列表
const periodList = [
  { key: 'year', label: '年' },
  { key: 'season', label: '季' },
  { key: 'month', label: '月' },
  { key: 'week', label: '周' },
  { key: 'day', label: '日' }
];

// 选择器相关
const limit = ref(1);
const detailData = ref<any[]>([]);
const searchForm = reactive({
  userId: '',
  formId: '',
  paramDeptId: null as string | null,
  startTime: '',
  endTime: ''
});
const userName = ref('');
const contrachDate = ref<[number, number] | null>(null);
const companyList = ref<any[]>([]);
const showModalFlag = ref(false);
const columnData = ref<DataTableColumns<any>>([]);

// 树形数据转换
const treeCascader = computed(() => {
  function getPair(p: any) {
    return {
      key: String(p.key),
      label: () => h('div', { class: 'treeUnit' }, [
        h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '180px' } }, p.title),
        p.num > 0 ? h('span', { style: { color: '#f5222d', marginLeft: '5px' } }, `(${p.num})`) : null
      ]),
      num: p.num,
      children: p.children ? p.children.map((child: any) => getPair(child)) : undefined
    };
  }
  return treeData.value.map((p: any) => getPair(p));
});

// 表格列定义
const columns: DataTableColumns<any> = [
  { title: '指标名称', key: 'formName', width: 120, ellipsis: { tooltip: true } },
  {
    title: '预警',
    key: 'warningFieldValueList',
    width: 60,
    render: (row) => {
      if (row.warningFieldValueList) {
        return h('span', {
          class: 'warningFieldColor',
          style: { background: row.warningFieldValueList }
        });
      }
      return null;
    }
  },
  { title: '连续预警周期', key: 'warningCycle', width: 120 },
  { title: '完成度', key: 'percentageComplianceValue', width: 70 },
  { title: '当期值', key: 'dangQI', width: 70 },
  { title: '累计值', key: 'leiJi', width: 70 },
  { title: '同比', key: 'tongBi', width: 60 },
  { title: '环比', key: 'huanBi', width: 60 },
  {
    title: '数据周期',
    key: 'dataPeriod',
    width: 80,
    render: (row) => {
      const item = periodList.find(p => p.key === row.dataPeriod);
      return item ? item.label : '';
    }
  },
  { title: '计量单位', key: 'oneUnit', width: 80 },
  { title: '风险提示', key: 'riskWarning', width: 180, ellipsis: { tooltip: true } },
  { title: '责任人', key: 'personResponsibleName', width: 80 },
  { title: '责任单位', key: 'responsibleDepartmentName', width: 180, ellipsis: { tooltip: true } },
  {
    title: '操作',
    key: 'actions',
    width: 150,
    fixed: 'right',
    render: (row) => {
      return h(NButtonGroup, { size: 'small' }, () => [
        h(NButton, { text: true, type: 'primary', onClick: () => analysis(row) }, { default: () => '指标报表' }),
        h(NButton, { text: true, type: 'primary', onClick: () => getDataDetail(row) }, { default: () => '数据明细' })
      ]);
    }
  }
];

// 树节点渲染
function renderSuffix({ option }: { option: any }) {
  if (option.num > 0) {
    return h(NBadge, { value: option.num, type: 'error' });
  }
  return null;
}

// 获取树数据
function getTreeData() {
  getTargetTreeData().then((res: any) => {
    if (res.code === 200 || res.code === '0') {
      treeData.value = res.data || [];
      followStatus.value = res.followStatus || 0;
      subscriptNumber.value = res.subscriptNumber || 0;
    } else {
      message.error(res.message || '获取分类失败');
    }
  }).catch(() => {
    message.error('系统异常');
  });
}

// 展开事件
function onExpand(expandedKeys: string[]) {
  expandedKeys.value = expandedKeys;
  autoExpandParent.value = false;
}

// 选中节点
function onSelect(selectedKeys: string[]) {
  queryParam.formGroupId = selectedKeys[0] || '';
  selectedKeys.value = selectedKeys;
  getTableList();
}

// Tab切换
function handleChangeTab(tabName: string) {
  queryParam.type = Number(tabName);
  if (tabName === '2') {
    getTreeDataMyInterest().then((res: any) => {
      if (res.code === 200 || res.code === 0) {
        treeData.value = res.data || [];
      }
    });
  } else {
    getTreeData();
  }
  getTableList();
}

// 获取表格数据
function getTableList() {
  loading.value = true;
  getFormDataReportList(queryParam).then((res: any) => {
    if (res.code === 200 || res.code === 0) {
      tableData.value = res.data || [];
      totalCount.value = res.totalCount || 0;
      if (pagination) {
        (pagination as any).itemCount = res.totalCount || 0;
      }
    }
    loading.value = false;
  }).catch(() => {
    loading.value = false;
  });
}

// 指标分析
function analysis(data: any) {
  window.open(`/formDesign/targetChart?formId=${data.formId}`, '_blank');
}

// 选择人员
function changeUser(type: number) {
  limit.value = type;
  const userSelector = document.querySelector('[data-user-selector]');
  if (userSelector) {
    (userSelector as any).show?.();
  }
}

// 用户选择回调
function userSelectorFun(data: any[]) {
  if (data.length > 0) {
    const userArr: string[] = [];
    let userNameStr = '';
    data.forEach((item: any) => {
      if (userNameStr) userNameStr += '、';
      userNameStr += item.name;
      userArr.push(item.id);
    });
    queryParam.personResponsibleName = userNameStr;
    queryParam.personResponsible = userArr[0];
  } else {
    queryParam.personResponsibleName = '';
    queryParam.personResponsible = '';
  }
}

// 选择部门
function changeDept(type: number) {
  const deptSelector = document.querySelector('[data-dept-selector]');
  if (deptSelector) {
    (deptSelector as any).show?.();
  }
}

// 部门选择回调
function setSelectDept(deptsList: any[]) {
  if (deptsList.length > 0) {
    const title: string[] = [];
    const id: string[] = [];
    deptsList.forEach((item: any) => {
      title.push(item.title);
      id.push(item.key);
    });
    queryParam.responsibleDepartment = id[0];
    queryParam.responsibleDepartmentName = title[0];
  } else {
    queryParam.responsibleDepartment = '';
    queryParam.responsibleDepartmentName = '';
  }
}

// 获取数据明细
function getDataDetail(data: any) {
  searchForm.formId = data.formId;
  getFormData();
}

// 获取表单数据
function getFormData() {
  getFormDetailData(searchForm).then((res: any) => {
    if (res.code === 200 || res.code === 0) {
      if (res.data && res.data.length > 0) {
        const column = res.data[0].cloumn;
        const arr: DataTableColumns<any> = [];
        for (const col of column) {
          for (const key in col) {
            arr.push({
              title: col[key],
              key: key,
              width: 120,
              ellipsis: { tooltip: true }
            });
          }
        }
        columnData.value = arr;
        detailData.value = res.data[0].cloumnValue || [];
        showModalFlag.value = true;
      } else {
        message.error('暂无数据');
      }
    }
  });
}

// 部门变更
function handleChangeCompanyId(value: string) {
  searchForm.paramDeptId = value;
  getFormData();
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
  getFormData();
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
  getFormData();
}

// 跳转到明细
function goToDetail(record: any) {
  window.open(`/form-create/designer?formId=${searchForm.formId}&preview=true&version=1&seqId=${record.SEQID}`);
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
  getTreeData();
  getTableList();

  window.addEventListener('resize', handleWindowResize);
});

// 20260822-性能优化：卸载时成对移除 resize 监听
onUnmounted(() => {
  window.removeEventListener('resize', handleWindowResize);
});
</script>

<style scoped>
.indicator-container {
  height: 100%;
}

.indicator {
  background: #fff;
  border-radius: 12px;
  overflow: hidden;
}

.plist {
  background: #fff;
  overflow: auto;
  margin-left: 16px;
  border-radius: 12px;
  padding: 0 16px;
}

.toolbar {
  padding: 16px 0;
  line-height: 32px;
}

.warningFieldColor {
  height: 15px;
  width: 15px;
  display: block;
  border-radius: 50%;
  margin-left: 10px;
}

:deep(.treeUnit) {
  display: flex;
  align-items: center;
}

:deep(.detail-modal .n-card) {
  margin-bottom: 16px;
}

:deep(.n-form-item) {
  margin-bottom: 0;
}
</style>
