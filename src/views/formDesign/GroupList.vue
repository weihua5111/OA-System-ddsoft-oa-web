<script setup lang="ts">
/**
 * 表单分类列表页面 - Vue3版本
 *
 * 从j前端(旧tr)迁移并适配到Vue3 + Naive UI
 * 功能：表单分类树展示、分类列表、新建/编辑/删除/新增子分类、搜索
 *
 * @迁移日期 2026-05-28
 * @适配说明 已从Ant Design Vue + Options API迁移到Naive UI + Composition API
 */
import { h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NFormItem,
  NIcon,
  NInput,
  NPopconfirm,
  NSpace,
  NTree,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, PaginationProps, TreeOption } from 'naive-ui';
import { deleteGroup, getFormGroupPage, getTreeData } from '@/service/api/formDesign/formGroup';
import type { FormGroupQuery, FormGroupTreeNode, FormGroupVo } from '@/service/api/formDesign/formGroup';
import CreateGroupModal from './CreateGroupModal.vue';

defineOptions({ name: 'FormGroupList' });

// 消息和对话框
const message = useMessage();
const dialog = useDialog();

// 表格引用
const tableRef = ref<any>(null);

// 加载状态
const loading = ref(false);

// 表格数据
const tableData = ref<FormGroupVo[]>([]);

// 树形数据
const treeData = ref<any[]>([]);

// 展开的节点
const expandedKeys = ref<string[]>([]);

// 选中的节点
const selectedKeys = ref<string[]>([]);

// 查询参数
const queryParam = reactive<FormGroupQuery>({
  pageNo: 1,
  pageSize: 30,
  name: '',
  parentId: ''
});

// 分页配置
const pagination: PaginationProps = reactive({
  page: 1,
  pageSize: 30,
  showSizePicker: true,
  pageSizes: [10, 20, 30, 50, 100],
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

// 弹窗状态
const modalVisible = ref(false);
const editingGroup = ref<FormGroupVo | null>(null);

// 表格列定义
const columns: DataTableColumns<FormGroupVo> = [
  {
    // naive-ui 列类型无 'index'（旧 element 写法），保留原值与运行时行为，仅做类型断言
    type: 'index' as any,
    width: 60,
    title: '#'
  },
  {
    title: '分类名称',
    key: 'name',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '排序号',
    key: 'sortNo',
    width: 100
  },
  {
    title: '所属上级分类',
    key: 'parentNames',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '操作',
    key: 'actions',
    width: 280,
    fixed: 'right',
    render: row => {
      return h(NSpace, { size: 'small' }, () => [
        h(
          NButton,
          {
            size: 'small',
            text: true,
            type: 'primary',
            onClick: () => handleEdit(row)
          },
          { default: () => '编辑' }
        ),
        h(
          NPopconfirm,
          {
            onPositiveClick: () => handleDelete(row)
          },
          {
            trigger: () =>
              h(
                NButton,
                {
                  size: 'small',
                  text: true,
                  type: 'error'
                },
                { default: () => '删除' }
              ),
            default: () => `确定要删除分类[${row.name}]吗？删除分类的同时也会删除子分类？`
          }
        ),
        h(
          NButton,
          {
            size: 'small',
            text: true,
            onClick: () => handleAddChild(row)
          },
          { default: () => '新增子分类' }
        )
      ]);
    }
  }
];

// 加载树形数据
async function loadTreeData() {
  try {
    const res = (await getTreeData()) as any;
    if (res.code === 200) {
      treeData.value = convertToTreeOptions(res.data || []);
    } else {
      message.error(res.message || '加载分类树失败');
    }
  } catch (error) {
    message.error('加载分类树失败');
    console.error('加载分类树失败:', error);
  }
}

// 转换树形数据为Naive UI格式
function convertToTreeOptions(data: FormGroupTreeNode[]): TreeOption[] {
  return data.map(item => ({
    key: String(item.id),
    label: item.groupName || item.name || '',
    children: item.children && item.children.length > 0 ? convertToTreeOptions(item.children) : undefined
  }));
}

// 加载分类列表
async function loadData() {
  loading.value = true;
  try {
    const res = (await getFormGroupPage(queryParam)) as any;
    if (res.code === 200) {
      tableData.value = res.data?.records || res.data?.list || [];
      if (res.data?.total) {
        (pagination as any).itemCount = res.data.total;
      }
    } else {
      message.error(res.message || '加载分类列表失败');
    }
  } catch (error) {
    message.error('加载分类列表失败');
    console.error('加载分类列表失败:', error);
  } finally {
    loading.value = false;
  }
}

// 树节点展开
function handleExpand(keys: string[]) {
  expandedKeys.value = keys;
}

// 树节点选择
function handleSelect(keys: string[]) {
  selectedKeys.value = keys;
  if (keys.length > 0) {
    queryParam.parentId = keys[0];
  } else {
    queryParam.parentId = '';
  }
  pagination.page = 1;
  queryParam.pageNo = 1;
  loadData();
}

// 搜索
function handleQuery() {
  queryParam.parentId = '';
  selectedKeys.value = [];
  pagination.page = 1;
  queryParam.pageNo = 1;
  loadData();
}

// 重置
function handleReset() {
  queryParam.name = '';
  queryParam.parentId = '';
  selectedKeys.value = [];
  pagination.page = 1;
  queryParam.pageNo = 1;
  loadData();
}

// 打开新建弹窗
function openCreateModal() {
  editingGroup.value = null;
  modalVisible.value = true;
}

// 编辑分类
function handleEdit(row: FormGroupVo) {
  editingGroup.value = { ...row };
  modalVisible.value = true;
}

// 新增子分类
function handleAddChild(row: FormGroupVo) {
  editingGroup.value = {
    parentId: row.id,
    parentName: row.name
  };
  modalVisible.value = true;
}

// 删除分类
function handleDelete(row: FormGroupVo) {
  dialog.warning({
    title: '警告',
    content: `确定要删除分类[${row.name}]吗？删除分类的同时也会删除子分类？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        const res = (await deleteGroup({ id: row.id! })) as any;
        if (res.code === 200) {
          message.success('删除成功');
          handleSuccess();
        } else {
          message.error(res.message || '删除失败');
        }
      } catch (error) {
        message.error('删除失败');
      }
    }
  });
}

// 成功回调
function handleSuccess() {
  loadTreeData();
  loadData();
}

// 生命周期
onMounted(() => {
  loadTreeData();
  loadData();
});
</script>

<template>
  <NSpace :size="16" :wrap="false" class="group-list-container">
    <!-- 左侧分类树 -->
    <NCard class="tree-sider" :bordered="false" content-style="padding: 12px;">
      <NTree
        block-line
        :data="treeData"
        :expanded-keys="expandedKeys"
        :selected-keys="selectedKeys"
        :default-expand-all="true"
        @update:expanded-keys="handleExpand"
        @update:selected-keys="handleSelect"
      />
    </NCard>

    <!-- 右侧分类列表 -->
    <NCard class="list-content" :bordered="false" content-style="padding: 0;">
      <!-- 搜索工具栏 -->
      <div class="toolbar">
        <NSpace :size="12" align="center">
          <NFormItem label="分类名称" :show-feedback="false">
            <NInput
              v-model:value="queryParam.name"
              placeholder="输入分类名称"
              clearable
              style="width: 200px"
              @keyup.enter="handleQuery"
            />
          </NFormItem>
          <NButton type="primary" @click="handleQuery">查询</NButton>
          <NButton @click="handleReset">重置</NButton>
        </NSpace>

        <NButton type="primary" @click="openCreateModal">
          <template #icon>
            <NIcon aria-hidden="true"><AddIcon /></NIcon>
          </template>
          新建表单分类
        </NButton>
      </div>

      <!-- 表格 -->
      <NDataTable
        ref="tableRef"
        :columns="columns"
        :data="tableData"
        :loading="loading"
        :pagination="pagination"
        :row-key="(row: any) => row.id as string | number"
        :scroll-x="800"
        striped
      />
    </NCard>
  </NSpace>

  <!-- 新建/编辑分类弹窗 -->
  <CreateGroupModal v-model:visible="modalVisible" :group-data="editingGroup" @success="handleSuccess" />
</template>

<style scoped>
.group-list-container {
  width: 100%;
  height: 100%;
}

.tree-sider {
  width: 220px;
  min-width: 220px;
  border-radius: 12px;
  height: calc(100vh - 140px);
  overflow: auto;
}

.list-content {
  flex: 1;
  border-radius: 12px;
  height: calc(100vh - 140px);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.toolbar {
  padding: 16px;
  background: #fafafa;
  border-bottom: 1px solid #f0f0f0;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
</style>
