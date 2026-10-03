<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { NButton, NCard, NCol, NEmpty, NInput, NRow, NScrollbar, NSpace, NSplit, NTree } from 'naive-ui';
import type { TreeOption } from 'naive-ui';
import { useLoading } from '@sa/hooks';
import { fetchGetOfficePartyTree, fetchGetPartyMemberPage } from '@/service/api/cms';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import MemberTable from './components/MemberTable.vue';
import MemberFilters from './components/MemberFilters.vue';

const { hasAuth } = useAuth();
const { loading, startLoading, endLoading } = useLoading();

const selectedOfficeId = ref<CommonType.IdType | null>(null);
const officeTreeData = ref<TreeOption[]>([]);

// 搜索参数
const searchParams = reactive({
  name: '',
  loginName: ''
});

// 分页参数
const pagination = reactive({
  page: 1,
  pageSize: 20,
  total: 0
});

// 列表数据
const tableData = ref<Api.Cms.PartyMember[]>([]);

// 转换为树形组件需要的格式
function transformTreeData(nodes: Api.Cms.OfficeTreeNode[]): TreeOption[] {
  return nodes.map(node => ({
    key: node.id,
    label: `${node.name} (${node.userCount || 0})`,
    children: node.children ? transformTreeData(node.children) : undefined
  }));
}

// 获取部门树数据
async function fetchOfficeTree() {
  try {
    const { data } = await fetchGetOfficePartyTree({ isAll: true });
    if (data) {
      officeTreeData.value = transformTreeData(data);
    }
  } catch (error) {
    console.error('Failed to fetch office tree:', error);
  }
}

// 获取列表数据
async function fetchData() {
  startLoading();
  try {
    const params: Api.Cms.PartyMemberSearchParams = {
      name: searchParams.name || undefined,
      loginName: searchParams.loginName || undefined,
      officeId: selectedOfficeId.value || undefined,
      isUserPartyMember: '0',
      pageNo: pagination.page,
      pageSize: pagination.pageSize
    };
    const { data, error } = await fetchGetPartyMemberPage(params);
    if (error) return;
    tableData.value = data?.list || [];
    pagination.total = data?.total || 0;
  } finally {
    endLoading();
  }
}

// 部门树选择
function handleTreeSelect(keys: Array<string | number>, option: TreeOption[]) {
  selectedOfficeId.value = (keys[0] as CommonType.IdType) || null;
  pagination.page = 1;
  fetchData();
}

// 搜索
function handleSearch() {
  pagination.page = 1;
  fetchData();
}

// 重置
function handleReset() {
  searchParams.name = '';
  searchParams.loginName = '';
  selectedOfficeId.value = null;
  pagination.page = 1;
  handleSearch();
}

// 分页变化
function handlePageChange(page: number) {
  pagination.page = page;
  fetchData();
}

function handlePageSizeChange(pageSize: number) {
  pagination.pageSize = pageSize;
  pagination.page = 1;
  fetchData();
}

// 查看档案
function handleViewArchive(id: CommonType.IdType) {
  window.open(`/cms/person-archive?id=${id}`, '_blank');
}

// 初始化
onMounted(() => {
  fetchOfficeTree();
  fetchData();
});
</script>

<template>
  <div class="party-member-container">
    <NSplit direction="vertical" :default-size="0.25" :min="0.15" :max="0.4">
      <template #1>
        <NCard :bordered="false" size="small" class="header-card">
          <template #header>
            <span class="text-14px font-medium">党员管理</span>
          </template>
          <template #header-extra>
            <NTag type="info" size="small">{{ pagination.total }} 人</NTag>
          </template>
          <MemberFilters
            v-model:name="searchParams.name"
            v-model:login-name="searchParams.loginName"
            @search="handleSearch"
            @reset="handleReset"
          />
        </NCard>
      </template>
      <template #2>
        <div class="main-content">
          <NRow :gutter="16" class="h-full">
            <!-- 左侧部门树 -->
            <NCol :span="5" class="h-full">
              <NCard :bordered="false" size="small" class="tree-card h-full">
                <template #header>
                  <span class="text-14px font-medium">部门组织</span>
                </template>
                <NScrollbar style="max-height: calc(100vh - 320px)">
                  <NTree
                    v-if="officeTreeData.length > 0"
                    :data="officeTreeData"
                    :selected-keys="selectedOfficeId ? [selectedOfficeId] : []"
                    block-line
                    expand-on-click
                    selectable
                    @update:selected-keys="handleTreeSelect"
                  />
                  <NEmpty v-else description="暂无部门数据" />
                </NScrollbar>
              </NCard>
            </NCol>
            <!-- 右侧表格 -->
            <NCol :span="19" class="h-full">
              <MemberTable
                :loading="loading"
                :data="tableData"
                :pagination="pagination"
                @page-change="handlePageChange"
                @page-size-change="handlePageSizeChange"
                @view-archive="handleViewArchive"
              />
            </NCol>
          </NRow>
        </div>
      </template>
    </NSplit>
  </div>
</template>

<style scoped lang="scss">
.party-member-container {
  height: 100%;
  padding: 16px;
  background: var(--n-color);
}

.header-card {
  :deep(.n-card-header) {
    padding-bottom: 8px;
  }
}

.tree-card {
  :deep(.n-card-header) {
    padding-bottom: 8px;
  }
}

.main-content {
  height: 100%;
  padding-top: 8px;
}
</style>
