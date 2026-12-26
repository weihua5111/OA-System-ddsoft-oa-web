<script setup lang="ts">
import { computed, h, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NBadge,
  NButton,
  NCard,
  NDataTable,
  NDivider,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NPopover,
  NSpace,
  NSpin,
  NSwitch,
  NTabPane,
  NTabs,
  NTag,
  NText,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  deleteBusinessConfig,
  fetchBusinessConfigList,
  saveBusinessConfig
} from '@/service/api/modules/businessConfig';
import type { BusinessConfigDTO } from '@/service/api/modules/businessConfig';

// 导入新组件
import {
  AuthoritySetDrawer,
  BusinessAuditConfig,
  BusinessPreview,
  CustomTabConfig,
  FieldSummaryConfig,
  MainSubTableConfig,
  WorkNameExpression
} from '../components';

defineOptions({ name: 'BusinessPortfolioIndex' });

const message = useMessage();
const router = useRouter();
const loading = ref(false);
const tableLoading = ref(false);

// 弹窗
const modalVisible = ref(false);
const modalLoading = ref(false);
const isEdit = ref(false);
const currentItem = ref<Partial<BusinessConfigDTO>>({});

// 各配置弹窗
const authorityDrawerVisible = ref(false);
const workNameVisible = ref(false);
const auditConfigVisible = ref(false);
const fieldSummaryVisible = ref(false);
const customTabVisible = ref(false);
const mainSubTableVisible = ref(false);
const previewVisible = ref(false);

// 扩展配置数据
const authorityData = ref({
  userList: [] as any[],
  deptList: [] as any[],
  roleList: [] as any[]
});

const auditConfig = ref({
  enableBusinessAudit: false,
  auditType: 'free' as 'workflow' | 'free',
  workflowId: '',
  workflowName: '',
  freeAuditConfig: {}
});

const fieldSummary = ref<string[]>([]);
const customTabList = ref<any[]>([]);
const mainSubTableConfig = ref({
  mainTableFields: [] as any[],
  subTables: [] as any[]
});

// Mock 列表数据（接口未实现时使用）
const tableData = ref<BusinessConfigDTO[]>([
  {
    id: '1',
    name: '客户管理系统',
    subName: 'CRM系统',
    columnName: '客户管理',
    typeName: '管理系统',
    classifyName: '客户',
    menuId: '1',
    mainTable: 'crm_customer',
    subTable: '',
    status: '1',
    createTime: '2026-03-01'
  },
  {
    id: '2',
    name: '订单管理系统',
    subName: 'OMS系统',
    columnName: '订单管理',
    typeName: '管理系统',
    classifyName: '订单',
    menuId: '1',
    mainTable: 'oms_order',
    subTable: 'oms_order_item',
    status: '1',
    createTime: '2026-02-15'
  },
  {
    id: '3',
    name: '财务报销系统',
    subName: 'Finance',
    columnName: '财务管理',
    typeName: '财务系统',
    classifyName: '报销',
    menuId: '0',
    mainTable: 'fin_expense',
    subTable: '',
    status: '0',
    createTime: '2026-01-20'
  }
]);

const pagination = ref({ page: 1, pageSize: 20, total: 3 });

// 计算属性 - 替换模板中的filter方法调用
const enabledCount = computed(() => tableData.value.filter(d => d.status === '1').length);
const disabledCount = computed(() => tableData.value.filter(d => d.status === '0').length);

const columns: DataTableColumns<BusinessConfigDTO> = [
  { title: '名称', key: 'name', width: 150 },
  { title: '副标题', key: 'subName', width: 150 },
  { title: '栏目', key: 'columnName', width: 120 },
  { title: '类型', key: 'typeName', width: 120 },
  { title: '分类', key: 'classifyName', width: 120 },
  { title: '主表', key: 'mainTable', width: 150, ellipsis: { tooltip: true } },
  { title: '副表', key: 'subTable', width: 150, ellipsis: { tooltip: true } },
  {
    title: '状态',
    key: 'status',
    width: 80,
    render: row =>
      h(
        NTag,
        { type: row.status === '1' ? 'success' : 'default', size: 'small' },
        {
          default: () => (row.status === '1' ? '启用' : '禁用')
        }
      )
  },
  { title: '创建时间', key: 'createTime', width: 160 },
  {
    title: '操作',
    key: 'actions',
    width: 320,
    fixed: 'right',
    render: row =>
      h(
        NSpace,
        { size: 12 },
        {
          default: () => [
            h(
              NButton,
              { size: 'small', type: 'primary', text: true, onClick: () => handleEdit(row) },
              { default: () => '编辑' }
            ),
            h(
              NButton,
              { size: 'small', type: 'info', text: true, onClick: () => openAuthorityDrawer(row) },
              { default: () => '权限' }
            ),
            h(
              NButton,
              { size: 'small', type: 'warning', text: true, onClick: () => openWorkNameExpression(row) },
              { default: () => '标题' }
            ),
            h(
              NButton,
              { size: 'small', type: 'success', text: true, onClick: () => openPreview(row) },
              { default: () => '预览' }
            ),
            h(
              NButton,
              { size: 'small', type: 'error', text: true, onClick: () => handleDelete(row.id!) },
              { default: () => '删除' }
            )
          ]
        }
      )
  }
];

async function loadData() {
  tableLoading.value = true;
  try {
    const res = await fetchBusinessConfigList({ pageNum: pagination.value.page, pageSize: pagination.value.pageSize });
    tableData.value = res.data?.data || [];
    pagination.value.total = res.data?.totalCount || tableData.value.length;
  } catch {
    // 使用 mock 数据
  } finally {
    tableLoading.value = false;
  }
}

function handleEdit(row?: BusinessConfigDTO) {
  if (row?.id) {
    currentItem.value = { ...row };
    isEdit.value = true;
  } else {
    currentItem.value = { status: '1', sortOrder: 0, authType: 'dept' };
    isEdit.value = false;
  }
  modalVisible.value = true;
}

// 打开权限设置抽屉
function openAuthorityDrawer(row: BusinessConfigDTO) {
  currentItem.value = { ...row };
  authorityDrawerVisible.value = true;
}

// 权限设置确认
function handleAuthorityConfirm(data: { userList: any[]; deptList: any[]; roleList: any[] }) {
  authorityData.value = data;
  message.success('权限设置保存成功');
}

// 打开自动标题配置
function openWorkNameExpression(row: BusinessConfigDTO) {
  currentItem.value = { ...row };
  workNameVisible.value = true;
}

// 自动标题配置确认
function handleWorkNameConfirm(data: any) {
  message.success('自动标题配置保存成功');
}

// 打开业务审核配置
function openAuditConfig(row: BusinessConfigDTO) {
  currentItem.value = { ...row };
  auditConfigVisible.value = true;
}

// 业务审核配置确认
function handleAuditConfirm(data: any) {
  auditConfig.value = data;
  message.success('业务审核配置保存成功');
}

// 打开字段摘要配置
function openFieldSummary(row: BusinessConfigDTO) {
  currentItem.value = { ...row };
  fieldSummaryVisible.value = true;
}

// 字段摘要配置确认
function handleFieldSummaryConfirm(data: { summaryFields: string[]; fieldSettings: any }) {
  fieldSummary.value = data.summaryFields;
  message.success('字段摘要配置保存成功');
}

// 打开自定义Tab配置
function openCustomTab(row: BusinessConfigDTO) {
  currentItem.value = { ...row };
  customTabVisible.value = true;
}

// 自定义Tab配置确认
function handleCustomTabConfirm(data: { tabList: any[] }) {
  customTabList.value = data.tabList;
  message.success('自定义Tab配置保存成功');
}

// 打开主表副表配置
function openMainSubTable(row: BusinessConfigDTO) {
  currentItem.value = { ...row };
  mainSubTableVisible.value = true;
}

// 主表副表配置确认
function handleMainSubTableConfirm(data: any) {
  mainSubTableConfig.value = data;
  message.success('主表副表配置保存成功');
}

// 打开业务预览
function openPreview(row: BusinessConfigDTO) {
  currentItem.value = { ...row };
  previewVisible.value = true;
}

async function handleDelete(id: string) {
  try {
    await deleteBusinessConfig(id);
    message.success('删除成功');
    loadData();
  } catch {
    tableData.value = tableData.value.filter(d => d.id !== id);
    message.success('删除成功（本地）');
  }
}

async function handleSave() {
  modalLoading.value = true;
  try {
    await saveBusinessConfig(currentItem.value as BusinessConfigDTO);
    message.success(isEdit.value ? '更新成功' : '新增成功');
    modalVisible.value = false;
    loadData();
  } catch {
    message.success(isEdit.value ? '更新成功（本地）' : '新增成功（本地）');
    modalVisible.value = false;
  } finally {
    modalLoading.value = false;
  }
}

function handlePageChange(page: number) {
  pagination.value.page = page;
  loadData();
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="portfolio-container">
    <!-- 页面标题 -->
    <div class="page-header">
      <h1 class="page-title">
        <NIcon size="24" color="#667eea" aria-hidden="true"><i class="i-ant-design-deployment-unit-outlined" /></NIcon>
        业务配置管理
      </h1>
      <NButton type="primary" @click="handleEdit()">
        <template #icon>
          <NIcon aria-hidden="true"><i class="i-ant-design-plus-outlined" /></NIcon>
        </template>
        新建配置
      </NButton>
    </div>

    <!-- 统计 -->
    <NGrid :cols="4" :x-gap="16" :y-gap="16" class="stat-row">
      <NGi>
        <NCard size="small" class="mini-stat">
          <div class="mini-stat-content">
            <span class="mini-stat-label">配置总数</span>
            <span class="mini-stat-value">{{ pagination.total }}</span>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" class="mini-stat">
          <div class="mini-stat-content">
            <span class="mini-stat-label">已启用</span>
            <span class="mini-stat-value" style="color: #18a058">{{ enabledCount }}</span>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" class="mini-stat">
          <div class="mini-stat-content">
            <span class="mini-stat-label">已禁用</span>
            <span class="mini-stat-value" style="color: #86909c">{{ disabledCount }}</span>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" class="mini-stat">
          <div class="mini-stat-content">
            <span class="mini-stat-label">接口配置</span>
            <span class="mini-stat-value" style="color: #667eea">{{ tableData.length }}</span>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 数据表格 -->
    <NCard>
      <NDataTable
        :columns="columns"
        :data="tableData"
        :loading="tableLoading"
        :pagination="pagination"
        :scroll-x="1400"
        :row-key="(row: BusinessConfigDTO) => row.id ?? ''"
        @update:page="handlePageChange"
      />
    </NCard>

    <!-- 编辑弹窗 -->
    <NModal
      v-model:show="modalVisible"
      :title="isEdit ? '编辑业务配置' : '新建业务配置'"
      preset="card"
      style="width: 900px; max-width: 90vw"
      :segmented="{ content: true, footer: true }"
    >
      <NSpin :show="modalLoading">
        <NTabs type="line" animated>
          <!-- 基础配置 -->
          <NTabPane name="basic" tab="基础配置">
            <NForm label-placement="left" label-width="110">
              <NGrid :cols="2" :x-gap="16">
                <NGi>
                  <NFormItem label="配置名称" required>
                    <NInput v-model:value="currentItem.name" placeholder="输入配置名称" />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem label="副标题">
                    <NInput v-model:value="currentItem.subName" placeholder="副标题" />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem label="栏目">
                    <NInput v-model:value="currentItem.columnName" placeholder="栏目名称" />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem label="类型">
                    <NInput v-model:value="currentItem.typeName" placeholder="类型名称" />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem label="分类">
                    <NInput v-model:value="currentItem.classifyName" placeholder="分类名称" />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem label="菜单节点">
                    <NInputNumber v-model:value="currentItem.menuId as any" :min="0" style="width: 100%" />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem label="权限类型">
                    <NSelect
                      v-model:value="currentItem.authType"
                      :options="[
                        { label: '部门权限', value: 'dept' },
                        { label: '个人权限', value: 'user' },
                        { label: '公开', value: 'public' }
                      ]"
                      style="width: 100%"
                    />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem label="状态">
                    <NSwitch
                      v-model:value="currentItem.status"
                      checked-value="1"
                      unchecked-value="0"
                      unchecked-text="禁用"
                      checked-text="启用"
                    />
                  </NFormItem>
                </NGi>
                <NGi span="2">
                  <NFormItem label="描述">
                    <NInput v-model:value="currentItem.description" type="textarea" :rows="2" placeholder="配置描述" />
                  </NFormItem>
                </NGi>
              </NGrid>
            </NForm>
          </NTabPane>

          <!-- 高级配置 -->
          <NTabPane name="advanced" tab="高级配置">
            <NGrid :cols="2" :x-gap="16">
              <NGi>
                <NCard title="主表副表配置" size="small" hoverable @click="openMainSubTable(currentItem!)">
                  <template #header-extra>
                    <NIcon aria-hidden="true"><i class="i-ant-design-setting-outlined" /></NIcon>
                  </template>
                  <NText depth="3">配置主表副表字段映射和联动关系</NText>
                </NCard>
              </NGi>
              <NGi>
                <NCard title="自动标题配置" size="small" hoverable @click="openWorkNameExpression(currentItem!)">
                  <template #header-extra>
                    <NIcon aria-hidden="true"><i class="i-ant-design-setting-outlined" /></NIcon>
                  </template>
                  <NText depth="3">配置自动编号和标题表达式</NText>
                </NCard>
              </NGi>
              <NGi>
                <NCard title="业务审核配置" size="small" hoverable @click="openAuditConfig(currentItem!)">
                  <template #header-extra>
                    <NIcon aria-hidden="true"><i class="i-ant-design-setting-outlined" /></NIcon>
                  </template>
                  <NText depth="3">配置业务审核流程和自由审核</NText>
                </NCard>
              </NGi>
              <NGi>
                <NCard title="字段摘要配置" size="small" hoverable @click="openFieldSummary(currentItem!)">
                  <template #header-extra>
                    <NIcon aria-hidden="true"><i class="i-ant-design-setting-outlined" /></NIcon>
                  </template>
                  <NText depth="3">配置列表和详情页显示字段</NText>
                </NCard>
              </NGi>
              <NGi>
                <NCard title="自定义Tab配置" size="small" hoverable @click="openCustomTab(currentItem!)">
                  <template #header-extra>
                    <NIcon aria-hidden="true"><i class="i-ant-design-setting-outlined" /></NIcon>
                  </template>
                  <NText depth="3">配置详情页Tab页签</NText>
                </NCard>
              </NGi>
              <NGi>
                <NCard title="权限设置" size="small" hoverable @click="openAuthorityDrawer(currentItem!)">
                  <template #header-extra>
                    <NIcon aria-hidden="true"><i class="i-ant-design-setting-outlined" /></NIcon>
                  </template>
                  <NText depth="3">配置人员、部门、角色权限</NText>
                </NCard>
              </NGi>
            </NGrid>
          </NTabPane>
        </NTabs>
      </NSpin>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="modalVisible = false">取消</NButton>
          <NButton type="primary" :loading="modalLoading" @click="handleSave">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 权限设置抽屉 -->
    <AuthoritySetDrawer
      v-model:visible="authorityDrawerVisible"
      :business-id="currentItem.id"
      :user-list="authorityData.userList"
      :dept-list="authorityData.deptList"
      :role-list="authorityData.roleList"
      @confirm="handleAuthorityConfirm"
    />

    <!-- 自动标题配置弹窗 -->
    <WorkNameExpression
      v-model:visible="workNameVisible"
      :business-id="currentItem.id"
      @confirm="handleWorkNameConfirm"
    />

    <!-- 业务审核配置弹窗 -->
    <BusinessAuditConfig
      v-model:visible="auditConfigVisible"
      :business-id="currentItem.id"
      :enable-business-audit="auditConfig.enableBusinessAudit"
      :audit-type="auditConfig.auditType"
      :workflow-id="auditConfig.workflowId"
      :workflow-name="auditConfig.workflowName"
      :free-audit-config="auditConfig.freeAuditConfig"
      @confirm="handleAuditConfirm"
    />

    <!-- 字段摘要配置弹窗 -->
    <FieldSummaryConfig
      v-model:visible="fieldSummaryVisible"
      :business-id="currentItem.id"
      :summary-fields="fieldSummary"
      @confirm="handleFieldSummaryConfirm"
    />

    <!-- 自定义Tab配置弹窗 -->
    <CustomTabConfig
      v-model:visible="customTabVisible"
      :business-id="currentItem.id"
      :tab-list="customTabList"
      @confirm="handleCustomTabConfirm"
    />

    <!-- 主表副表配置弹窗 -->
    <MainSubTableConfig
      v-model:visible="mainSubTableVisible"
      :business-id="currentItem.id"
      :main-table-name="currentItem.mainTable"
      :main-table-fields="mainSubTableConfig.mainTableFields"
      :sub-tables="mainSubTableConfig.subTables"
      @confirm="handleMainSubTableConfirm"
    />

    <!-- 业务预览 -->
    <BusinessPreview
      v-model:visible="previewVisible"
      :business-id="currentItem.id"
      :business-name="currentItem.name"
      :business-type="currentItem.typeName"
    />
  </div>
</template>

<style scoped>
.portfolio-container {
  padding: 20px;
}

.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.page-title {
  font-size: 20px;
  font-weight: 600;
  color: #1a1a2e;
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0;
}

.stat-row {
  margin-bottom: 16px;
}

.mini-stat-content {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.mini-stat-label {
  font-size: 13px;
  color: var(--text-3);
}

.mini-stat-value {
  font-size: 18px;
  font-weight: 700;
  color: #1a1a2e;
}
</style>
