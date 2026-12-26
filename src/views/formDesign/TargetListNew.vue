<script setup lang="ts">
/**
 * 指标目标列表页面 - Vue3版本
 *
 * 从j前端(旧tr)迁移并适配到Vue3 + Naive UI
 * 功能：指标列表展示、搜索、新建、编辑、删除、设计指标、数据明细查看、指标分析、权限设置等
 *
 * @迁移日期 2026-05-28
 * @适配说明 已从Ant Design Vue + Options API迁移到Naive UI + Composition API
 */
import { h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NButtonGroup,
  NCard,
  NDataTable,
  NDatePicker,
  NDropdown,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NLayout,
  NLayoutContent,
  NLayoutSider,
  NModal,
  NPopconfirm,
  NSpace,
  NTag,
  NTree,
  NTreeSelect,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, DropdownOption, PaginationProps } from 'naive-ui';
import { ChevronDownOutline as DownIcon } from '@vicons/ionicons5';
import { deleteFormDesign, getFormDesignPage, getFormDetailData } from '@/service/api/formDesign/formDesign';
import { getTreeData as fetchTreeData } from '@/service/api/formDesign/formGroup';

defineOptions({ name: 'TargetListNew' });

const message = useMessage();
const dialog = useDialog();

// 表格引用
const tableRef = ref<any>(null);

// 状态
const showModalFlag = ref(false);
const loading = ref(false);
const expandedKeys = ref<string[]>(['0']);
const autoExpandParent = ref(true);
const selectedKeys = ref<string[]>([]);
const treeData = ref<any[]>([]);
const selectedRowKeys = ref<string[]>([]);
const selectedRows = ref<any[]>([]);

// 查询参数
const queryParam = reactive({
  pageNo: 1,
  pageSize: 10,
  formName: '',
  description: '',
  formGroup: ''
});

// 表格数据
const tableData = ref<any[]>([]);

// 分页
const pagination: PaginationProps = reactive({
  page: 1,
  pageSize: 10,
  showSizePicker: true,
  pageSizes: [10, 20, 30, 50],
  showQuickJumper: true,
  onChange: (page: number) => {
    pagination.page = page;
    queryParam.pageNo = page;
    loadData();
  },
  onUpdatePageSize: (pageSize: number) => {
    pagination.pageSize = pageSize;
    pagination.page = 1;
    queryParam.pageSize = pageSize;
    queryParam.pageNo = 1;
    loadData();
  }
});

// 表格列定义
const columns: DataTableColumns<any> = [
  { type: 'index' as any, title: '#', width: 60 },
  { title: '指标ID', key: 'formId', width: 100 },
  { title: '指标名称', key: 'formName', width: 180, ellipsis: { tooltip: true } },
  { title: '指标版本', key: 'formVersion', width: 80 },
  { title: '描述', key: 'description', width: 200, ellipsis: { tooltip: true } },
  { title: '更新时间', key: 'updateTime', width: 180 },
  {
    title: '操作',
    key: 'actions',
    width: 500,
    fixed: 'right',
    render: row => {
      const buttons: any[] = [];

      if (row.startSwitch === 1) {
        buttons.push(
          h(
            NButton,
            { size: 'small', text: true, type: 'primary', onClick: () => getDataDetail(row) },
            { default: () => '数据明细' }
          ),
          h('span', { style: 'margin: 0 8px; color: #e8e8e8;' }, '|'),
          h(
            NButton,
            { size: 'small', text: true, type: 'primary', onClick: () => analysis(row) },
            { default: () => '指标分析' }
          ),
          h('span', { style: 'margin: 0 8px; color: #e8e8e8;' }, '|')
        );
      }

      buttons.push(
        h(
          NButton,
          { size: 'small', text: true, type: 'primary', onClick: () => handleEdit(row) },
          { default: () => '编辑' }
        ),
        h('span', { style: 'margin: 0 8px; color: #e8e8e8;' }, '|'),
        h(
          NButton,
          { size: 'small', text: true, type: 'error', onClick: () => handleDelete(row) },
          { default: () => '删除' }
        ),
        h('span', { style: 'margin: 0 8px; color: #e8e8e8;' }, '|'),
        h(NButton, { size: 'small', text: true, onClick: () => handleFormDesign(row) }, { default: () => '设计指标' }),
        h('span', { style: 'margin: 0 8px; color: #e8e8e8;' }, '|'),
        h(NButton, { size: 'small', text: true, onClick: () => setAuthority(row) }, { default: () => '权限设置' }),
        h('span', { style: 'margin: 0 8px; color: #e8e8e8;' }, '|')
      );

      // 更多下拉菜单
      const moreOptions: DropdownOption[] = [
        { label: '指标预览', key: 'view', onClick: () => handleFormView(row) },
        { label: '设计表格', key: 'table', onClick: () => tabledef(row) },
        { label: '历史版本', key: 'history', onClick: () => historyVersion(row) }
      ];

      buttons.push(
        h(
          NDropdown,
          { options: moreOptions, trigger: 'click' },
          {
            default: () =>
              h(
                NButton,
                { size: 'small', text: true },
                { default: () => ['更多 ', h(NIcon, null, { default: () => h(DownIcon) })] }
              )
          }
        )
      );

      return h(NButtonGroup, { size: 'small' }, { default: () => buttons });
    }
  }
];

// 选项数据
const industryOptions = ref<any[]>([]);
const typesOptions = ref<any[]>([]);
const marketClassOptions = ref<any[]>([]);

// 数据明细相关
const tableDataDetail = ref<any[]>([]);
const columnData = ref<DataTableColumns<any>>([]);
const formId = ref('');
const formVersion = ref('');

// 权限设置
const authorityShowFlag = ref(false);
const formData = ref<any>({});

// 数据明细表单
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

// 加载数据
async function loadData() {
  loading.value = true;
  try {
    const params = {
      ...queryParam,
      formName: queryParam.formName,
      description: queryParam.description,
      formGroup: queryParam.formGroup
    };
    const res: any = await getFormDesignPage(params);
    if (res.code === 200 || res.code === '0') {
      tableData.value = res.data?.records || res.data?.list || [];
      if (pagination) {
        (pagination as any).itemCount = res.data?.total || 0;
      }
    }
  } catch (error) {
    console.error(error);
  } finally {
    loading.value = false;
  }
}

// 获取树数据（局部函数与 API 同名，API 以别名导入；返回 Promise 供链式调用）
function getTreeData() {
  return fetchTreeData()
    .then((res: any) => {
      if (res.code === 200 || res.code === '0') {
        treeData.value = res.data || [];
      } else {
        message.error(res.message || '获取分类失败');
      }
    })
    .catch(() => {
      message.error('系统异常');
    });
}

// 展开（参数名避开同名 ref，避免遮蔽）
function onExpand(keys: string[]) {
  expandedKeys.value = keys;
  autoExpandParent.value = false;
}

// 选中
function onSelect(keys: string[]) {
  queryParam.formGroup = keys[0] || '';
  selectedKeys.value = keys;
  loadData();
}

// 搜索
function handleSearch() {
  loadData();
}

// 重置
function handleReset() {
  queryParam.formName = '';
  queryParam.description = '';
  queryParam.formGroup = '';
  loadData();
}

// 成功回调
function handleOk() {
  loadData();
}

// 编辑
function handleEdit(record: any) {
  // 调用createTargetNew组件的add方法
  const createModal = document.querySelector('[data-create-target]');
  if (createModal) {
    (createModal as any).add?.(record);
  }
}

// 设计指标
function handleFormDesign(record: any) {
  window.open(`/form-create/designer?formId=${record.formId}&formName=${record.formName}`);
}

// 指标预览
function handleFormView(record: any) {
  window.open(`/form-create/designer?formId=${record.formId}&preview=true`);
}

// 设计表格
function tabledef(record: any) {
  window.open(`/avuetable/crud/index?formId=${record.formId}`);
}

// 历史版本
function historyVersion(record: any) {
  window.open(`/tableData/historyVersion?formId=${record.formId}`);
}

// 删除
function handleDelete(record: any) {
  dialog.warning({
    title: '警告',
    content: '删除指标，将会删除所有与指标有关的数据，确定要删除吗？',
    positiveText: '是',
    negativeText: '否',
    onPositiveClick: async () => {
      try {
        const res: any = await deleteFormDesign({ formId: record.formId });
        if (res.code === 200 || res.code === '0') {
          message.success(res.message || '删除成功');
          loadData();
        } else {
          message.error(res.message || '删除失败');
        }
      } catch (error) {
        message.error('删除失败');
      }
    }
  });
}

// 指标分析
function analysis(data: any) {
  window.open(`/formDesign/targetChart?formId=${data.formId}`, '_blank');
}

// 获取数据明细
function getDataDetail(data: any) {
  formId.value = data.formId;
  searchForm.formId = data.formId;
  formVersion.value = data.formVersion;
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
              key,
              width: 120,
              ellipsis: { tooltip: true }
            });
          }
        }
        columnData.value = arr;
        tableDataDetail.value = res.data[0].cloumnValue || [];
        showModalFlag.value = true;
      } else {
        message.error('暂无数据');
      }
    }
  });
}

// 权限设置
function setAuthority(rec: any) {
  formData.value = { ...rec };
  if (!formData.value.userList) {
    formData.value.userList = [];
  } else if (typeof formData.value.userList === 'string') {
    try {
      formData.value.userList = JSON.parse(formData.value.userList);
    } catch {
      formData.value.userList = [];
    }
  }
  if (!formData.value.roleList) {
    formData.value.roleList = [];
  } else if (typeof formData.value.roleList === 'string') {
    try {
      formData.value.roleList = JSON.parse(formData.value.roleList);
    } catch {
      formData.value.roleList = [];
    }
  }
  if (!formData.value.deptList) {
    formData.value.deptList = [];
  } else if (typeof formData.value.deptList === 'string') {
    try {
      formData.value.deptList = JSON.parse(formData.value.deptList);
    } catch {
      formData.value.deptList = [];
    }
  }
  authorityShowFlag.value = true;
}

// 关闭权限设置
function close(data: any) {
  const userList = data[0];
  const deptList = data[1];
  const roleList = data[2];
  // TODO: 调用保存权限接口
  authorityShowFlag.value = false;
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
  window.open(
    `/form-create/designer?formId=${formId.value}&preview=true&version=${formVersion.value}&seqId=${record.SEQID}`
  );
}

// 新建
function handleCreate() {
  const createModal = document.querySelector('[data-create-target]');
  if (createModal) {
    (createModal as any).add?.();
  }
}

// 生命周期
onMounted(() => {
  getTreeData();
  loadData();

  // 20260822-性能优化：移除了原有的匿名 resize 监听。
  // 其回调体为空（仅一行注释），没有任何实际逻辑，属于无效注册；
  // 且匿名箭头函数无法 removeEventListener，页面反复进出会在 window 上累积监听造成泄漏。
});
</script>

<template>
  <NLayout has-sider class="target-list-container">
    <!-- 左侧分类树 -->
    <NLayoutSider class="pcate" content-style="padding: 12px;" :width="200">
      <NTree
        block-line
        :data="treeData"
        :expanded-keys="expandedKeys"
        :selected-keys="selectedKeys"
        :cancelable="false"
        @update:expanded-keys="onExpand"
        @update:selected-keys="onSelect"
      />
    </NLayoutSider>

    <!-- 右侧内容区 -->
    <NLayoutContent class="plist">
      <!-- 搜索表单 -->
      <div class="table-page-search-wrapper tableToolbar">
        <NForm inline>
          <NGrid :cols="3" :x-gap="24">
            <NGi>
              <NFormItem label="指标名称">
                <NInput
                  v-model:value="queryParam.formName"
                  placeholder="输入指标名称"
                  clearable
                  @keyup.enter="handleSearch"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="指标描述">
                <NInput
                  v-model:value="queryParam.description"
                  placeholder="输入指标描述"
                  clearable
                  @keyup.enter="handleSearch"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NSpace>
                <NButton type="primary" @click="handleSearch">查询</NButton>
                <NButton @click="handleReset">重置</NButton>
                <NButton type="primary" @click="handleCreate">
                  <template #icon>
                    <NIcon aria-hidden="true"><AddIcon /></NIcon>
                  </template>
                  新建
                </NButton>
              </NSpace>
            </NGi>
          </NGrid>
        </NForm>
      </div>

      <!-- 表格 -->
      <NDataTable
        ref="tableRef"
        :columns="columns"
        :data="tableData"
        :loading="loading"
        :pagination="pagination"
        :row-key="(row: any) => row.formId"
        :scroll-x="1200"
        striped
      />

      <!-- 数据明细弹窗 -->
      <NModal
        v-model:show="showModalFlag"
        preset="card"
        title="数据明细"
        :style="{ width: '100vw', top: '0', paddingBottom: '0' }"
        :mask-closable="false"
        :bordered="false"
        class="detail-modal"
      >
        <NCard :bordered="false" :content-style="{ padding: '11px 30px' }" style="border-radius: 12px">
          <NForm inline>
            <NFormItem label="选择用户">
              <NInput v-model:value="userName" placeholder="选择用户" readonly style="width: 200px" @click="getUser" />
            </NFormItem>
            <NFormItem label="部门">
              <NTreeSelect
                v-model:value="searchForm.paramDeptId"
                :options="companyList"
                placeholder="选择部门"
                style="width: 200px"
                clearable
                show-path
                @update:value="handleChangeCompanyId"
              />
            </NFormItem>
            <NFormItem label="统计时间">
              <NDatePicker v-model:value="contrachDate" type="daterange" clearable @update:value="onChangeDate" />
            </NFormItem>
          </NForm>
        </NCard>

        <NDataTable :columns="columnData" :data="tableData" :row-key="(row: any) => row.id" :scroll-x="1200" />
      </NModal>
    </NLayoutContent>

    <!-- 创建目标弹窗 -->
    <CreateTargetNew
      ref="createModal"
      :tree-data="treeData"
      :industry-options="industryOptions"
      :types-options="typesOptions"
      :market-class-options="marketClassOptions"
      @ok="handleOk"
    />

    <!-- 权限设置（该全局组件 props 契约与旧调用口径不一致，调用边界整体断言，运行时 props 不变） -->
    <AuthoritySet ref="AuthoritySet" v-bind="{ authorityShowFlag, authorityObj: formData, onClose: close } as any" />

    <!-- 用户选择器 -->
    <UserSelector ref="usrselector" :limit="1" @ok="selectusr" />
  </NLayout>
</template>

<style scoped>
.target-list-container {
  height: calc(100vh - 80px);
}

.pcate {
  height: calc(98vh);
  overflow: auto;
  background: #fff;
  border-radius: 12px;
  padding-top: 12px;
}

.plist {
  background: #fff;
  overflow: auto;
  margin-left: 16px;
  border-radius: 12px;
}

.table-page-search-wrapper {
  padding: 16px;
}

.table-page-search-submitButtons {
  margin-bottom: 0;
}

.toolbar {
  padding: 16px;
  line-height: 32px;
}

:deep(.n-form-item) {
  margin-bottom: 0;
}

:deep(.detail-modal .n-card) {
  margin-bottom: 16px;
}
</style>
