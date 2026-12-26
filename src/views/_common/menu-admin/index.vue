<script setup lang="ts">
import { h, onMounted, reactive, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NColorPicker,
  NDataTable,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NTabPane,
  NTabs,
  NText,
  NTree,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, TreeOption } from 'naive-ui';
import {
  type MenuExtendConfig,
  type MenuType,
  VerifyType,
  fetchAddMenuType,
  fetchCopyMenuType,
  fetchDeleteMenu,
  fetchDeleteMenuType,
  fetchGetMenu,
  fetchGetMenuByMenuType,
  fetchGetMenuExtendConfig,
  fetchGetMenuTypeList,
  fetchSaveMenuExtendConfig,
  fetchSaveMenuNode,
  fetchUpdateSort
} from '@/service/api/system/menu-admin';
import { $t } from '@/locales';

defineOptions({
  name: 'MenuAdmin'
});

const message = useMessage();
const loading = ref(false);
const saving = ref(false);
const tableLoading = ref(false);

// 表格数据（字段与 service MenuType 对齐，均为可选；行内操作处再做非空兜底）
interface MenuItem {
  id?: string | number;
  name?: string;
  subNameOne?: string;
  level?: number;
  more?: string;
  createDate?: string;
  sortOrder?: number;
  choose?: string | number;
}

/**
 * 验证/样式弹窗的本地表单视图模型。
 * service 的 MenuExtendConfig 只声明了部分字段（verifyUsers 数字数组、selectedFontSize 数字等），
 * 而本页表单实际使用逗号分隔 ID 串、字体/图标/微缩配置等字段，故在视图层显式声明完整形状，
 * 与 service 边界处用精确断言转换，运行时提交对象保持不变。
 */
interface VerifyFormState {
  menuId: string | number;
  verifyType?: number | null;
  verifyPassword?: string;
  verifyCacheMinutes?: number | null;
  verifyUserIds?: string;
  verifyDeptIds?: string;
  verifyRoleIds?: string;
  selectedColor?: string;
  selectedFontSize?: string;
  selectedFontWeight?: string;
  backgroundColor?: string;
  fontSize?: string;
  iconType?: string;
  microscale?: string;
  microscaleUrl?: string;
  microscaleMethod?: string;
  microscaleInterval?: number | null;
}

const tableData = ref<MenuItem[]>([]);

// 分页配置
const pagination = reactive({
  page: 1,
  pageSize: 30,
  showSizePicker: true,
  pageSizes: [20, 30, 40, 50],
  showQuickJumper: true
});

// 表格列定义
const columns: DataTableColumns<MenuItem> = [
  {
    title: '菜单名称',
    key: 'name',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '创建时间',
    key: 'createDate',
    width: 180
  },
  {
    title: '副标题',
    key: 'subNameOne',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '展开级别',
    key: 'level',
    width: 100
  },
  {
    title: '更多设置',
    key: 'more',
    width: 100
  },
  {
    title: '操作',
    key: 'actions',
    width: 280,
    fixed: 'right',
    render(row) {
      return h(NSpace, { size: 'small' }, () => [
        h(
          NButton,
          {
            size: 'small',
            type: 'primary',
            onClick: () => handleCopy(row)
          },
          { default: () => '复制' }
        ),
        h(
          NButton,
          {
            size: 'small',
            type: 'primary',
            onClick: () => handleEdit(row)
          },
          { default: () => '编辑' }
        ),
        h(
          NButton,
          {
            size: 'small',
            type: 'info',
            onClick: () => handleNodeMenu(row)
          },
          { default: () => '节点菜单' }
        ),
        h(
          NPopconfirm,
          {
            onPositiveClick: () => handleDelete(row)
          },
          {
            trigger: () => h(NButton, { size: 'small', type: 'error' }, { default: () => '删除' }),
            default: () => '确认删除此菜单类型？'
          }
        )
      ]);
    }
  }
];

// 主菜单类型弹窗
const mainModalVisible = ref(false);
const mainModalTitle = ref('新增菜单类型');
const mainForm = reactive({
  id: '' as string | number | undefined,
  name: '',
  subNameOne: '',
  level: 1,
  more: '',
  sortOrder: 1,
  choose: '0'
});

// 节点菜单类型弹窗
const nodeModalVisible = ref(false);
const nodeModalTitle = ref('节点菜单');
const currentMenuId = ref<string | number>('');
const nodeTreeData = ref<TreeOption[]>([]);
const expandedKeys = ref<string[]>([]);

// 验证配置弹窗
const verifyModalVisible = ref(false);
const verifyModalTitle = ref('验证配置');
const verifyForm = reactive<VerifyFormState>({
  menuId: '',
  verifyType: VerifyType.NONE,
  verifyPassword: '',
  verifyCacheMinutes: 30,
  verifyUserIds: '',
  verifyDeptIds: '',
  verifyRoleIds: '',
  selectedColor: '',
  selectedFontSize: '',
  selectedFontWeight: '',
  backgroundColor: '',
  fontSize: '',
  iconType: '1'
});

// 当前选中的节点
const currentNode = ref<any>(null);

// 新增/编辑节点弹窗
const nodeFormModalVisible = ref(false);
const nodeFormTitle = ref('新增节点');
const nodeForm = reactive({
  id: '' as string | number | undefined,
  parentId: '' as string | number | undefined,
  name: '',
  url: '',
  icon: '',
  iconType: '1',
  sortOrder: 1,
  menuType: '',
  level: 1,
  urlType: '1',
  linkType: '1',
  urlOpen: '1',
  openMode: '1'
});

// 复制弹窗
const copyModalVisible = ref(false);
const copyForm = reactive({
  id: '' as string | number,
  name: ''
});

// 删除密码验证弹窗
const deleteModalVisible = ref(false);
const deletePassword = ref('');

// 加载数据
async function loadData() {
  tableLoading.value = true;
  try {
    const res = await fetchGetMenuTypeList();
    if (res.data) {
      tableData.value = res.data;
    }
  } finally {
    tableLoading.value = false;
  }
}

// 打开新增菜单类型弹窗
function handleAdd() {
  mainModalTitle.value = '新增菜单类型';
  Object.assign(mainForm, {
    id: undefined,
    name: '',
    subNameOne: '',
    level: 1,
    more: '',
    sortOrder: 1,
    choose: '0'
  });
  mainModalVisible.value = true;
}

// 编辑菜单类型
async function handleEdit(row: MenuItem) {
  mainModalTitle.value = '编辑菜单类型';
  try {
    const res = await fetchGetMenu(row.id ?? '');
    if (res.data) {
      Object.assign(mainForm, res.data);
      mainModalVisible.value = true;
    }
  } catch (error) {
    message.error('获取菜单类型详情失败');
  }
}

// 保存菜单类型
async function handleSaveMain() {
  if (!mainForm.name) {
    message.warning('请输入菜单类型名称');
    return;
  }
  saving.value = true;
  try {
    // mainForm.choose 以字符串 '0'/'1' 绑定开关，service 类型声明为 number；边界精确断言，运行时请求体不变
    const res = await fetchAddMenuType(mainForm as unknown as MenuType);
    if (res.data) {
      message.success('保存成功');
      mainModalVisible.value = false;
      loadData();
    }
  } finally {
    saving.value = false;
  }
}

// 复制菜单类型
function handleCopy(row: MenuItem) {
  copyForm.id = row.id ?? '';
  copyForm.name = '';
  copyModalVisible.value = true;
}

// 确认复制
async function handleConfirmCopy() {
  if (!copyForm.name) {
    message.warning('请输入新菜单类型名称');
    return;
  }
  saving.value = true;
  try {
    const res = await fetchCopyMenuType(copyForm.id, copyForm.name);
    if (res.data) {
      message.success('复制成功');
      copyModalVisible.value = false;
      loadData();
    }
  } finally {
    saving.value = false;
  }
}

// 删除菜单类型
function handleDelete(row: MenuItem) {
  deleteForm.id = row.id ?? '';
  deletePassword.value = '';
  deleteModalVisible.value = true;
}

// 确认删除
async function handleConfirmDelete() {
  if (!deletePassword.value) {
    message.warning('请输入密码');
    return;
  }
  saving.value = true;
  try {
    const res = await fetchDeleteMenuType(deleteForm.id as string | number);
    if (res.data) {
      message.success('删除成功');
      deleteModalVisible.value = false;
      loadData();
    }
  } finally {
    saving.value = false;
  }
}

// 节点菜单类型
async function handleNodeMenu(row: MenuItem) {
  currentMenuId.value = row.id ?? '';
  nodeModalTitle.value = `节点菜单类型 - ${row.name ?? ''}`;
  nodeForm.menuType = String(row.id);
  await loadNodeTree();
  nodeModalVisible.value = true;
}

// 加载节点树
async function loadNodeTree() {
  try {
    const res = await fetchGetMenuByMenuType(String(currentMenuId.value));
    if (res.data) {
      nodeTreeData.value = buildTree(res.data.menuList ?? []);
    }
  } catch (error) {
    message.error('加载节点菜单类型失败');
  }
}

// 构建树形结构
function buildTree(data: any[]): TreeOption[] {
  return data.map(item => ({
    key: String(item.id),
    label: item.name,
    children: item.children ? buildTree(item.children) : undefined,
    isLeaf: !item.children || item.children.length === 0,
    data: item
  }));
}

// 新增根节点
function handleAddRootNode() {
  nodeFormTitle.value = '新增根节点';
  Object.assign(nodeForm, {
    id: undefined,
    parentId: '',
    name: '',
    url: '',
    icon: '',
    iconType: '1',
    sortOrder: 1,
    menuType: String(currentMenuId.value),
    level: 1,
    urlType: '1',
    linkType: '1',
    urlOpen: '1',
    openMode: '1'
  });
  nodeFormModalVisible.value = true;
}

// 新增子节点
function handleAddChildNode(node: TreeOption) {
  nodeFormTitle.value = '新增子节点';
  Object.assign(nodeForm, {
    id: undefined,
    parentId: node.key,
    name: '',
    url: '',
    icon: '',
    iconType: '1',
    sortOrder: 1,
    menuType: String(currentMenuId.value),
    level: ((node.data as any)?.level || 0) + 1,
    urlType: '1',
    linkType: '1',
    urlOpen: '1',
    openMode: '1'
  });
  nodeFormModalVisible.value = true;
}

// 编辑节点
function handleEditNode(node: TreeOption) {
  nodeFormTitle.value = '编辑节点';
  Object.assign(nodeForm, {
    id: node.key,
    parentId: (node.data as any)?.parentId || '',
    name: (node.data as any)?.name || '',
    url: (node.data as any)?.url || '',
    icon: (node.data as any)?.icon || '',
    iconType: (node.data as any)?.iconType || '1',
    sortOrder: (node.data as any)?.sortOrder || 1,
    menuType: (node.data as any)?.menuType || String(currentMenuId.value),
    level: (node.data as any)?.level || 1,
    urlType: (node.data as any)?.urlType || '1',
    linkType: (node.data as any)?.linkType || '1',
    urlOpen: (node.data as any)?.urlOpen || '1',
    openMode: (node.data as any)?.openMode || '1'
  });
  nodeFormModalVisible.value = true;
}

// 删除节点
async function handleDeleteNode(node: TreeOption) {
  try {
    const res = await fetchDeleteMenu(node.key as string | number);
    if (res.data) {
      message.success('删除成功');
      loadNodeTree();
    }
  } catch (error) {
    message.error('删除失败');
  }
}

// 保存节点
async function handleSaveNode() {
  if (!nodeForm.name) {
    message.warning('请输入节点名称');
    return;
  }
  saving.value = true;
  try {
    const res = await fetchSaveMenuNode(nodeForm);
    if (res.data) {
      message.success('保存成功');
      nodeFormModalVisible.value = false;
      loadNodeTree();
    }
  } finally {
    saving.value = false;
  }
}

// 验证配置相关方法

// 打开验证配置弹窗
async function handleOpenVerifyConfig(node: TreeOption) {
  currentNode.value = node.data;
  verifyForm.menuId = (node.key ?? '') as string | number;
  verifyModalTitle.value = `验证配置 - ${(node.data as any)?.name || '节点'}`;

  // 加载现有配置
  try {
    // service 签名把 menuId 声明为 number，但雪花 ID 运行时为字符串，URL 拼接不受影响，边界精确断言
    const res = await fetchGetMenuExtendConfig(node.key as unknown as number);
    if (res.data) {
      Object.assign(verifyForm, res.data as unknown as Partial<VerifyFormState>);
    } else {
      // 重置为默认值
      verifyForm.verifyType = VerifyType.NONE;
      verifyForm.verifyPassword = '';
      verifyForm.verifyCacheMinutes = 30;
      verifyForm.verifyUserIds = '';
      verifyForm.verifyDeptIds = '';
      verifyForm.verifyRoleIds = '';
      verifyForm.selectedColor = '';
      verifyForm.selectedFontSize = '';
      verifyForm.selectedFontWeight = '';
      verifyForm.backgroundColor = '';
      verifyForm.fontSize = '';
    }
  } catch (error) {
    // 如果获取失败，使用默认值
    verifyForm.verifyType = VerifyType.NONE;
    verifyForm.verifyPassword = '';
    verifyForm.verifyCacheMinutes = 30;
  }

  verifyModalVisible.value = true;
}

// 保存验证配置
async function handleSaveVerifyConfig() {
  saving.value = true;
  try {
    const res = await fetchSaveMenuExtendConfig(verifyForm as unknown as MenuExtendConfig);
    if (res.data) {
      message.success('保存成功');
      verifyModalVisible.value = false;
    }
  } catch (error) {
    message.error('保存失败');
  } finally {
    saving.value = false;
  }
}

// 获取验证类型名称
function getVerifyTypeName(type: VerifyType): string {
  const typeMap: Record<number, string> = {
    [VerifyType.NONE]: '无需验证',
    [VerifyType.PASSWORD]: '密码验证',
    [VerifyType.USER]: '用户验证',
    [VerifyType.DEPT]: '部门验证',
    [VerifyType.ROLE]: '角色验证'
  };
  return typeMap[type] || '未知';
}

// 删除表单
const deleteForm = reactive({
  id: '' as string | number
});

// 分页变化
function handlePageChange(page: number) {
  pagination.page = page;
  loadData();
}

function handlePageSizeChange(pageSize: number) {
  pagination.pageSize = pageSize;
  loadData();
}

// 渲染树节点
function renderSuffix({ option }: { option: TreeOption }) {
  return h(NSpace, { size: 'small' }, () => [
    h(
      NButton,
      {
        size: 'tiny',
        type: 'warning',
        onClick: (e: MouseEvent) => {
          e.stopPropagation();
          handleOpenVerifyConfig(option);
        }
      },
      { default: () => '验证' }
    ),
    h(
      NButton,
      {
        size: 'tiny',
        onClick: (e: MouseEvent) => {
          e.stopPropagation();
          handleAddChildNode(option);
        }
      },
      { default: () => '添加' }
    ),
    h(
      NButton,
      {
        size: 'tiny',
        type: 'primary',
        onClick: (e: MouseEvent) => {
          e.stopPropagation();
          handleEditNode(option);
        }
      },
      { default: () => '编辑' }
    ),
    h(
      NPopconfirm,
      {
        onPositiveClick: () => handleDeleteNode(option)
      },
      {
        trigger: () =>
          h(
            NButton,
            {
              size: 'tiny',
              type: 'error',
              onClick: (e: MouseEvent) => e.stopPropagation()
            },
            { default: () => '删除' }
          ),
        default: () => '确认删除此节点？'
      }
    )
  ]);
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="h-full">
    <NCard :bordered="false" class="h-full">
      <template #header>
        <div class="flex items-center justify-between">
          <span class="text-18px font-600">{{ $t('page.menuAdmin.title') }}</span>
          <NButton type="primary" @click="handleAdd">
            <template #icon>
              <span class="i-ant-design-plus-outlined" />
            </template>
            {{ $t('common.add') }}
          </NButton>
        </div>
      </template>

      <NDataTable
        :columns="columns"
        :data="tableData"
        :loading="tableLoading"
        :pagination="pagination"
        :row-key="row => row.id ?? ''"
        :scroll-x="1000"
        striped
      />
    </NCard>

    <!-- 主菜单类型新增编辑弹窗 -->
    <NModal
      v-model:show="mainModalVisible"
      :title="mainModalTitle"
      preset="card"
      :style="{ width: '600px' }"
      :mask-closable="false"
    >
      <NForm label-placement="left" label-width="100">
        <NFormItem label="菜单类型名称" required>
          <NInput v-model:value="mainForm.name" placeholder="请输入菜单类型名称" />
        </NFormItem>
        <NFormItem label="副标题">
          <NInput v-model:value="mainForm.subNameOne" placeholder="请输入副标题" />
        </NFormItem>
        <NFormItem label="展开级别">
          <NInputNumber v-model:value="mainForm.level" :min="1" :max="5" />
        </NFormItem>
        <NFormItem label="更多设置">
          <NInput v-model:value="mainForm.more" placeholder="请输入更多设置" />
        </NFormItem>
        <NFormItem label="排序">
          <NInputNumber v-model:value="mainForm.sortOrder" :min="1" />
        </NFormItem>
        <NFormItem label="设为默认">
          <NSwitch v-model:value="mainForm.choose" checked-value="1" unchecked-value="0" />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="mainModalVisible = false">取消</NButton>
          <NButton type="primary" :loading="saving" @click="handleSaveMain">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 节点菜单类型弹窗 -->
    <NModal
      v-model:show="nodeModalVisible"
      :title="nodeModalTitle"
      preset="card"
      :style="{ width: '900px', maxHeight: '80vh' }"
      :mask-closable="false"
    >
      <div class="mb-16px">
        <NButton type="primary" @click="handleAddRootNode">
          <template #icon>
            <span class="i-ant-design-plus-outlined" />
          </template>
          新增根节点
        </NButton>
      </div>
      <NAlert v-if="!nodeTreeData.length" type="info" class="mb-16px">暂无节点菜单类型，请点击上方按钮添加</NAlert>
      <NTree
        v-else
        v-model:expanded-keys="expandedKeys"
        :data="nodeTreeData"
        block-line
        :render-suffix="renderSuffix"
        expand-on-click
      />
    </NModal>

    <!-- 节点类型表单弹窗 -->
    <NModal
      v-model:show="nodeFormModalVisible"
      :title="nodeFormTitle"
      preset="card"
      :style="{ width: '600px' }"
      :mask-closable="false"
    >
      <NForm label-placement="left" label-width="100">
        <NFormItem label="节点名称" required>
          <NInput v-model:value="nodeForm.name" placeholder="请输入节点名称" />
        </NFormItem>
        <NFormItem label="菜单URL">
          <NInput v-model:value="nodeForm.url" placeholder="请输入菜单URL" />
        </NFormItem>
        <NFormItem label="图标">
          <NInput v-model:value="nodeForm.icon" placeholder="请输入图标" />
        </NFormItem>
        <NFormItem label="图标类型">
          <NSelect
            v-model:value="nodeForm.iconType"
            :options="[
              { label: '系统图标', value: '1' },
              { label: '自定义图标', value: '2' },
              { label: '图片', value: '3' }
            ]"
          />
        </NFormItem>
        <NFormItem label="排序">
          <NInputNumber v-model:value="nodeForm.sortOrder" :min="1" />
        </NFormItem>
        <NFormItem label="URL类型">
          <NSelect
            v-model:value="nodeForm.urlType"
            :options="[
              { label: '内部链接', value: '1' },
              { label: '外部链接', value: '2' }
            ]"
          />
        </NFormItem>
        <NFormItem label="链接类型">
          <NSelect
            v-model:value="nodeForm.linkType"
            :options="[
              { label: '当前页', value: '1' },
              { label: '新窗口', value: '2' }
            ]"
          />
        </NFormItem>
        <NFormItem label="打开方式">
          <NSelect
            v-model:value="nodeForm.urlOpen"
            :options="[
              { label: '页面', value: '1' },
              { label: '弹窗', value: '2' },
              { label: '新窗口', value: '3' }
            ]"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="nodeFormModalVisible = false">取消</NButton>
          <NButton type="primary" :loading="saving" @click="handleSaveNode">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 复制菜单类型弹窗 -->
    <NModal
      v-model:show="copyModalVisible"
      title="复制菜单类型"
      preset="card"
      :style="{ width: '400px' }"
      :mask-closable="false"
    >
      <NForm label-placement="left" label-width="80">
        <NFormItem label="新菜单类型名称" required>
          <NInput v-model:value="copyForm.name" placeholder="请输入新菜单类型名称" />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="copyModalVisible = false">取消</NButton>
          <NButton type="primary" :loading="saving" @click="handleConfirmCopy">确认</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 删除密码验证弹窗 -->
    <NModal
      v-model:show="deleteModalVisible"
      title="删除确认"
      preset="card"
      :style="{ width: '400px' }"
      :mask-closable="false"
    >
      <NForm label-placement="left" label-width="80">
        <NFormItem label="验证密码" required>
          <NInput v-model:value="deletePassword" type="password" placeholder="请输入密码" show-password-on="click" />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="deleteModalVisible = false">取消</NButton>
          <NButton type="error" :loading="saving" @click="handleConfirmDelete">删除</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 验证配置弹窗 -->
    <NModal
      v-model:show="verifyModalVisible"
      :title="verifyModalTitle"
      preset="card"
      :style="{ width: '700px', maxHeight: '80vh' }"
      :mask-closable="false"
    >
      <NTabs type="line" animated>
        <!-- 基础配置 -->
        <NTabPane name="basic" tab="基础配置">
          <NForm label-placement="left" label-width="120">
            <NFormItem label="验证类型">
              <NSelect
                v-model:value="verifyForm.verifyType"
                :options="[
                  { label: '无需验证', value: VerifyType.NONE },
                  { label: '密码验证', value: VerifyType.PASSWORD },
                  { label: '用户验证', value: VerifyType.USER },
                  { label: '部门验证', value: VerifyType.DEPT },
                  { label: '角色验证', value: VerifyType.ROLE }
                ]"
              />
            </NFormItem>

            <!-- 密码验证 -->
            <NFormItem v-if="verifyForm.verifyType === VerifyType.PASSWORD" label="访问密码" required>
              <NInput
                v-model:value="verifyForm.verifyPassword"
                type="password"
                placeholder="请输入访问密码"
                show-password-on="click"
              />
            </NFormItem>

            <!-- 用户验证 -->
            <NFormItem v-if="verifyForm.verifyType === VerifyType.USER" label="指定用户ID">
              <NInput v-model:value="verifyForm.verifyUserIds" placeholder="请输入用户ID，多个用逗号分隔，如: 1,2,3" />
            </NFormItem>

            <!-- 部门验证 -->
            <NFormItem v-if="verifyForm.verifyType === VerifyType.DEPT" label="指定部门ID">
              <NInput v-model:value="verifyForm.verifyDeptIds" placeholder="请输入部门ID，多个用逗号分隔，如: 1,2,3" />
            </NFormItem>

            <!-- 角色验证 -->
            <NFormItem v-if="verifyForm.verifyType === VerifyType.ROLE" label="指定角色ID">
              <NInput v-model:value="verifyForm.verifyRoleIds" placeholder="请输入角色ID，多个用逗号分隔，如: 1,2,3" />
            </NFormItem>

            <NFormItem label="缓存时间(分钟)">
              <NInputNumber v-model:value="verifyForm.verifyCacheMinutes" :min="1" :max="1440" />
            </NFormItem>
          </NForm>
        </NTabPane>

        <!-- 样式配置 -->
        <NTabPane name="style" tab="样式配置">
          <NForm label-placement="left" label-width="120">
            <NFormItem label="默认字体颜色">
              <NColorPicker
                v-model:value="verifyForm.selectedColor"
                :show-alpha="true"
                :swatches="['#FFFFFF', '#18A058', '#F4D03F', '#E74C3C', '#3498DB']"
              />
            </NFormItem>

            <NFormItem label="默认字体大小">
              <NInput v-model:value="verifyForm.fontSize" placeholder="如: 14px" />
            </NFormItem>

            <NFormItem label="选中字体颜色">
              <NColorPicker
                v-model:value="verifyForm.selectedColor"
                :show-alpha="true"
                :swatches="['#FFFFFF', '#18A058', '#F4D03F', '#E74C3C', '#3498DB']"
              />
            </NFormItem>

            <NFormItem label="选中字体大小">
              <NInput v-model:value="verifyForm.selectedFontSize" placeholder="如: 16px" />
            </NFormItem>

            <NFormItem label="选中字体粗细">
              <NSelect
                v-model:value="verifyForm.selectedFontWeight"
                :options="[
                  { label: '正常', value: 'normal' },
                  { label: '粗体', value: 'bold' }
                ]"
              />
            </NFormItem>

            <NFormItem label="背景颜色">
              <NColorPicker
                v-model:value="verifyForm.backgroundColor"
                :show-alpha="true"
                :swatches="['#FFFFFF', '#F5F5F5', '#1890FF', '#52C41A']"
              />
            </NFormItem>
          </NForm>
        </NTabPane>

        <!-- 高级配置 -->
        <NTabPane name="advanced" tab="高级配置">
          <NForm label-placement="left" label-width="120">
            <NFormItem label="图标类型">
              <NSelect
                v-model:value="verifyForm.iconType"
                :options="[
                  { label: '系统图标', value: '1' },
                  { label: '自定义图标', value: '2' },
                  { label: '图片', value: '3' }
                ]"
              />
            </NFormItem>

            <NFormItem label="微缩配置">
              <NInput v-model:value="verifyForm.microscale" placeholder="微缩配置" />
            </NFormItem>

            <NFormItem label="微缩URL">
              <NInput v-model:value="verifyForm.microscaleUrl" placeholder="微缩数据URL" />
            </NFormItem>

            <NFormItem label="请求方法">
              <NSelect
                v-model:value="verifyForm.microscaleMethod"
                :options="[
                  { label: 'GET', value: 'GET' },
                  { label: 'POST', value: 'POST' }
                ]"
              />
            </NFormItem>

            <NFormItem label="刷新间隔(秒)">
              <NInputNumber v-model:value="verifyForm.microscaleInterval" :min="0" :max="3600" />
            </NFormItem>
          </NForm>
        </NTabPane>
      </NTabs>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="verifyModalVisible = false">取消</NButton>
          <NButton type="primary" :loading="saving" @click="handleSaveVerifyConfig">保存</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
:deep(.n-tree .n-tree-node) {
  padding: 8px 0;
}
</style>
