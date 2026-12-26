<script setup lang="ts">
import type { UploadFileInfo } from 'naive-ui';

/**
 * FlowEngine 用户管理页面
 * 从 旧tr addressBook/userManagement.vue 迁移
 * 支持用户列表、分页、搜索、导入导出、新增编辑删除
 */
import { computed, h, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
// 20261126-chenweihua：拦截可执行文件
import { beforeUploadGuard } from '@/utils/upload-guard';
import {
  NAvatar,
  NButton,
  NCard,
  NCheckbox,
  NDataTable,
  NDataTable as NDataTableComponent,
  NDatePicker,
  NDivider,
  NForm,
  NFormItem,
  NGrid,
  NGridItem,
  NIcon,
  NImagePreview,
  NInput,
  NInputNumber,
  NLayout,
  NLayoutContent,
  NLayoutSider,
  NModal,
  NPagination,
  NPopconfirm,
  NSelect,
  NSpace,
  NSpin,
  NTreeSelect,
  NUpload,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, FormRules, PaginationProps } from 'naive-ui';
import { resolveImStaticUrl } from '../../utils/media-url';
import type { DeptTreeNode, Position, UserEditForm, UserInfo } from '../types';
import * as addressBookApi from '../api';

const message = useMessage();
const dialog = useDialog();

// 状态定义

/** 左侧面板加载状态 */
const leftPanelLoading = ref(false);

/** 表格加载状态 */
const tableLoading = ref(false);

/** 部门树数据 */
const deptTreeData = ref<DeptTreeNode[]>([]);

/** 用户列表数据 */
const userListData = ref<UserInfo[]>([]);

/** 用户总数 */
const userTotal = ref(0);

/** 当前页码 */
const currentPage = ref(1);

/** 每页数量 */
const pageSize = ref(30);

/** 搜索参数 */
const searchParams = reactive({
  loginame: '',
  name: '',
  officeId: null as string | null
});

/** 部门选项（扁平化用于select） */
const deptSelectOptions = computed(() => flattenDeptTree(deptTreeData.value));

/** 岗位选项 */
const positionOptions = ref<Position[]>([]);

/** 角色选项 */
const roleOptions = ref<{ id: string; name: string }[]>([]);

/** 公司选项 */
const companyOptions = ref<DeptTreeNode[]>([]);

/** 岗位级别选项 */
const positionLevelOptions = ref<Position[]>([]);

/** 用户类型选项 */
const userTypeOptions = ref<{ value: string; name: string }[]>([]);

/** 岗位映射 */
const positionMap = computed(() => {
  const map: Record<string, string> = {};
  positionOptions.value.forEach(p => {
    map[p.value] = p.name;
  });
  return map;
});

// 用户编辑弹窗

/** 编辑弹窗显示状态 */
const editModalVisible = ref(false);

/** 编辑模式 */
const editMode = ref<'add' | 'edit'>('add');

/** 待编辑用户信息 */
const editingUser = ref<UserInfo | null>(null);

/** 提交加载状态 */
const submitting = ref(false);

/** 表单引用 */
const formRef = ref();

/** 表单数据 */
const formData = reactive<UserEditForm>({
  id: '',
  name: '',
  loginName: '',
  newPassword: '',
  photo: '',
  autographPhoto: '',
  mobile: '',
  phone: '',
  email: '',
  wechatId: '',
  cardId: '',
  no: '',
  sex: undefined,
  nativePlace: '',
  political: undefined,
  maritalStatus: undefined,
  degree: undefined,
  profession: '',
  currentAddress: '',
  homeAddress: '',
  sortNum: 0,
  loginFlag: '1',
  onTheJob: '1',
  userType: undefined,
  roleList: [],
  grade: 1,
  company: { id: '' },
  office: { id: '' },
  viceOffice: '',
  post: undefined,
  postLevel: undefined,
  isUserPartyMember: '0',
  joinDate: undefined,
  joinAddress: '',
  joinType: undefined,
  workerDate: undefined,
  workerInfo: undefined,
  electronicPhoto: '',
  frontcardImage: '',
  backcardImage: '',
  updateType: 'updateOne'
});

/** 选中角色ID列表 */
const selectedRoleIds = ref<string[]>([]);

/** 头像预览 */
const avatarPreviewUrl = ref('');

/** 签名预览 */
const autographPreviewUrl = ref('');

/** 身份证正面预览 */
const frontcardImageUrl = ref('');

/** 身份证反面预览 */
const backcardImageUrl = ref('');

// 生命周期

onMounted(async () => {
  await Promise.all([loadDeptTree(), loadOptions()]);
  await loadUserList();
});

onBeforeUnmount(() => {
  if (resizeHandler.value) {
    window.removeEventListener('resize', resizeHandler.value);
  }
});

const resizeHandler = ref<(() => void) | null>(null);

onMounted(() => {
  resizeHandler.value = () => {
    // 触发响应式更新
  };
  window.addEventListener('resize', resizeHandler.value);
});

// 数据加载

/** 扁平化部门树为select选项 */
function flattenDeptTree(nodes: DeptTreeNode[], level = 0): { label: string; value: string; level: number }[] {
  const result: { label: string; value: string; level: number }[] = [];
  for (const node of nodes) {
    result.push({
      label: '  '.repeat(level) + node.name,
      value: node.id,
      level
    });
    if (node.children && node.children.length > 0) {
      result.push(...flattenDeptTree(node.children, level + 1));
    }
  }
  return result;
}

/** 加载部门树 */
async function loadDeptTree() {
  leftPanelLoading.value = true;
  try {
    const { data: res, error } = await addressBookApi.fetchLazyDeptChildren({
      parentId: ''
    });
    if (!error && res?.children) {
      deptTreeData.value = res.children;
    }
  } catch (error) {
    console.error('加载部门树失败:', error);
    message.error('加载部门失败');
  } finally {
    leftPanelLoading.value = false;
  }
}

/** 懒加载子部门 */
async function loadDeptChildren(parentId: string): Promise<DeptTreeNode[]> {
  try {
    const { data: res, error } = await addressBookApi.fetchLazyDeptChildren({
      parentId
    });
    if (error) throw error;
    return res?.children || [];
  } catch (error) {
    console.error('加载子部门失败:', error);
    message.error('加载子部门失败');
    return [];
  }
}

/** 加载选项数据 */
async function loadOptions() {
  try {
    const [positionFlat, userTypeFlat] = await Promise.all([
      addressBookApi.fetchPositionList(),
      addressBookApi.fetchUserTypeList()
    ]);
    positionOptions.value = positionFlat.data || [];
    userTypeOptions.value = userTypeFlat.data || [];
  } catch (error) {
    console.error('加载选项失败:', error);
  }
}

/** 加载用户列表 */
async function loadUserList() {
  tableLoading.value = true;
  try {
    const params: {
      pageNo: number;
      pageSize: number;
      loginName?: string;
      name?: string;
      officeId?: string;
    } = {
      pageNo: currentPage.value,
      pageSize: pageSize.value
    };

    if (searchParams.loginame) {
      params.loginName = searchParams.loginame;
    }
    if (searchParams.name) {
      params.name = searchParams.name;
    }
    if (searchParams.officeId) {
      params.officeId = searchParams.officeId;
    }

    const { data: page, error } = await addressBookApi.fetchUserPage(params);
    if (!error && page?.data) {
      userListData.value = page.data;
      userTotal.value = page.totalCount || 0;
    } else {
      userListData.value = [];
      userTotal.value = 0;
    }
  } catch (error) {
    console.error('加载用户列表失败:', error);
    message.error('加载用户列表失败');
    userListData.value = [];
    userTotal.value = 0;
  } finally {
    tableLoading.value = false;
  }
}

// 事件处理

/** 部门树选择事件 */
async function handleDeptSelect(keys: string[]) {
  searchParams.officeId = keys[0] || null;
  currentPage.value = 1;
  await loadUserList();
}

/** 搜索 */
async function handleSearch() {
  currentPage.value = 1;
  await loadUserList();
}

/** 重置搜索 */
async function handleReset() {
  searchParams.loginame = '';
  searchParams.name = '';
  searchParams.officeId = null;
  currentPage.value = 1;
  await loadUserList();
}

/** 分页变化 */
function handlePageChange(page: number) {
  currentPage.value = page;
  loadUserList();
}

/** 每页数量变化 */
function handlePageSizeChange(size: number) {
  pageSize.value = size;
  currentPage.value = 1;
  loadUserList();
}

/** 行点击事件 */
function handleRowClick(row: UserInfo) {
  window.open(`/personnelManagement/personalFiles?id=${row.id}`, '_blank');
}

/** 编辑用户 */
async function handleEdit(row: UserInfo) {
  try {
    const { data: res, error } = await addressBookApi.fetchUserDetail({
      id: row.id
    });
    if (!error && res) {
      editingUser.value = res;
      editMode.value = 'edit';
      editModalVisible.value = true;
    }
  } catch (error) {
    console.error('获取用户详情失败:', error);
    message.error('获取用户详情失败');
  }
}

/** 删除用户 */
function handleDelete(row: UserInfo) {
  dialog.warning({
    title: '确认删除',
    content: `确定要删除用户「${row.name}」吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await addressBookApi.fetchDeleteUser({ id: row.id });
        message.success('删除成功');
        await loadUserList();
      } catch (error) {
        console.error('删除用户失败:', error);
        message.error('删除用户失败');
      }
    }
  });
}

/** 打开新增弹窗 */
function handleAddUser() {
  editingUser.value = null;
  editMode.value = 'add';
  editModalVisible.value = true;
}

/** 初始化编辑表单 */
function initEditForm() {
  if (editMode.value === 'edit' && editingUser.value) {
    Object.assign(formData, {
      id: editingUser.value.id,
      name: editingUser.value.name,
      loginName: editingUser.value.loginName,
      photo: editingUser.value.photo,
      autographPhoto: editingUser.value.autographPhoto,
      mobile: editingUser.value.mobile,
      phone: editingUser.value.phone,
      email: editingUser.value.email,
      wechatId: editingUser.value.wechatId,
      cardId: editingUser.value.cardId,
      no: editingUser.value.no,
      sex: editingUser.value.sex,
      nativePlace: editingUser.value.nativePlace,
      political: editingUser.value.political,
      maritalStatus: editingUser.value.maritalStatus,
      degree: editingUser.value.degree,
      profession: editingUser.value.profession,
      currentAddress: editingUser.value.currentAddress,
      homeAddress: editingUser.value.homeAddress,
      sortNum: editingUser.value.sortNum || 0,
      loginFlag: editingUser.value.loginFlag || '1',
      onTheJob: editingUser.value.onTheJob || '1',
      userType: editingUser.value.userType,
      grade: editingUser.value.grade || 1,
      company: { id: editingUser.value.companyId || '' },
      office: { id: editingUser.value.officeId || '' },
      viceOffice: editingUser.value.viceOffice,
      post: editingUser.value.position?.value,
      postLevel: editingUser.value.postLevel,
      isUserPartyMember: editingUser.value.isUserPartyMember || '0',
      joinDate: editingUser.value.joinDate,
      joinAddress: editingUser.value.joinAddress,
      joinType: editingUser.value.joinType,
      workerDate: editingUser.value.workerDate,
      workerInfo: editingUser.value.workerInfo,
      electronicPhoto: editingUser.value.electronicPhoto,
      frontcardImage: editingUser.value.frontcardImage,
      backcardImage: editingUser.value.backcardImage
    });
    selectedRoleIds.value = editingUser.value.roleIdList || [];
    avatarPreviewUrl.value = editingUser.value.photo ? resolveImStaticUrl(editingUser.value.photo) : '';
    autographPreviewUrl.value = editingUser.value.autographPhoto
      ? resolveImStaticUrl(editingUser.value.autographPhoto)
      : '';
    frontcardImageUrl.value = editingUser.value.frontcardImage
      ? resolveImStaticUrl(editingUser.value.frontcardImage)
      : '';
    backcardImageUrl.value = editingUser.value.backcardImage ? resolveImStaticUrl(editingUser.value.backcardImage) : '';
  } else {
    Object.assign(formData, {
      id: '',
      name: '',
      loginName: '',
      newPassword: '',
      photo: '',
      autographPhoto: '',
      mobile: '',
      phone: '',
      email: '',
      wechatId: '',
      cardId: '',
      no: '',
      sex: undefined,
      nativePlace: '',
      political: undefined,
      maritalStatus: undefined,
      degree: undefined,
      profession: '',
      currentAddress: '',
      homeAddress: '',
      sortNum: 0,
      loginFlag: '1',
      onTheJob: '1',
      userType: undefined,
      grade: 1,
      company: { id: '' },
      office: { id: '' },
      viceOffice: '',
      post: undefined,
      postLevel: undefined,
      isUserPartyMember: '0',
      joinDate: undefined,
      joinAddress: '',
      joinType: undefined,
      workerDate: undefined,
      workerInfo: undefined,
      electronicPhoto: '',
      frontcardImage: '',
      backcardImage: '',
      updateType: 'updateOne'
    });
    selectedRoleIds.value = [];
    avatarPreviewUrl.value = '';
    autographPreviewUrl.value = '';
    frontcardImageUrl.value = '';
    backcardImageUrl.value = '';
  }
}

/** 关闭编辑弹窗 */
function handleCloseEdit() {
  editModalVisible.value = false;
}

/** 提交用户表单 */
async function handleSubmitUser() {
  if (formData.mobile && formData.mobile.length !== 11) {
    message.error('手机号码格式不正确');
    return;
  }
  if (!formData.name) {
    message.error('姓名不能为空');
    return;
  }
  if (!formData.loginName && editMode.value === 'add') {
    message.error('登录账号不能为空');
    return;
  }
  if (!formData.office?.id) {
    message.error('请选择部门');
    return;
  }

  submitting.value = true;

  const submitData: UserEditForm = {
    ...formData,
    roleList: selectedRoleIds.value.map(id => ({ id }))
  };

  try {
    if (editMode.value === 'add') {
      await addressBookApi.fetchSaveUserNew(submitData);
      message.success('新增用户成功');
    } else {
      await addressBookApi.fetchUpdateUser(submitData);
      message.success('更新用户成功');
    }
    await loadUserList();
    handleCloseEdit();
  } catch (error) {
    console.error('保存用户失败:', error);
    message.error('保存用户失败');
  } finally {
    submitting.value = false;
  }
}

/** 头像上传成功 */
function handleAvatarUpload({ file, event }: { file: UploadFileInfo; event?: ProgressEvent }) {
  const response = (event?.target as XMLHttpRequest)?.response;
  if (response) {
    try {
      const res = JSON.parse(response);
      if (res.code === '0') {
        formData.photo = res.data.relativeUrl;
        avatarPreviewUrl.value = resolveImStaticUrl(res.data.relativeUrl);
        message.success('头像上传成功');
      } else {
        message.error(res.message || '上传失败');
      }
    } catch {
      message.error('上传失败');
    }
  }
  return false;
}

/** 删除头像 */
function handleDeleteAvatar() {
  formData.photo = '';
  avatarPreviewUrl.value = '';
}

/** 下载导入模板 */
async function downloadTemplate() {
  try {
    const { data: fileBlob, error } = await addressBookApi.fetchUserTemplate();
    if (error || !fileBlob) throw error ?? new Error('模板下载失败');
    const blob = new Blob([fileBlob], { type: 'application/vnd.ms-excel' });
    const fileName = '用户模板.xlsx';
    const href = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.style.display = 'none';
    a.href = href;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(href);
    message.success('导出成功');
  } catch (error) {
    console.error('下载模板失败:', error);
    message.error('下载模板失败');
  }
}

/** 导入用户 */
function handleImportExcel({ file }: { file: UploadFileInfo }) {
  // naive-ui 2.45 上传成功状态为 'finished'（原 'done' 为无效枚举，成功分支不会执行）
  if (file.status === 'finished') {
    // 该版本 UploadFileInfo 类型未声明 response，运行时由 NUpload 挂载，做精确结构断言
    const response =
      ((file as UploadFileInfo & { response?: unknown }).response as
        | {
            code?: string;
            message?: string;
          }
        | undefined) || {};
    if (response.code === '0') {
      message.success(response.message || '导入成功');
      loadUserList();
    } else {
      message.error(response.message || '导入失败');
    }
  } else if (file.status === 'error') {
    message.error('导入失败');
  }
  return false;
}

/** 导出用户 */
async function handleExport() {
  try {
    const { data: fileBlob, error } = await addressBookApi.fetchExportUsers();
    if (error || !fileBlob) throw error ?? new Error('导出失败');
    const blob = new Blob([fileBlob], { type: 'application/vnd.ms-excel' });
    const fileName = '用户信息表.xlsx';
    const href = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.style.display = 'none';
    a.href = href;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(href);
    message.success('导出成功');
  } catch (error) {
    console.error('导出失败:', error);
    message.error('导出失败');
  }
}

// 计算属性

/** 默认头像 */
const defaultAvatar = '/image/touxiang.svg';

/** 表格列定义 */
const columns: DataTableColumns<UserInfo> = [
  {
    title: 'ID',
    key: 'id',
    width: 280,
    ellipsis: { tooltip: true }
  },
  {
    title: '登录账号',
    key: 'loginName',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '姓名',
    key: 'name',
    width: 180,
    render(row) {
      return h('div', { class: 'user-name-cell' }, [
        h(NAvatar, {
          src: row.photo ? resolveImStaticUrl(row.photo) : defaultAvatar,
          size: 32,
          round: true,
          style: { flexShrink: 0 }
        }),
        h('span', { class: 'user-name-text' }, row.name || '-')
      ]);
    }
  },
  {
    title: '手机',
    key: 'mobile',
    width: 120
  },
  {
    title: '公司',
    key: 'companyName',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '部门',
    key: 'officeName',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '操作',
    key: 'actions',
    width: 140,
    fixed: 'right',
    align: 'center',
    render(row) {
      return h('div', { class: 'action-buttons' }, [
        h(
          NButton,
          {
            text: true,
            type: 'primary',
            size: 'small',
            onClick: (e: Event) => {
              e.stopPropagation();
              handleEdit(row);
            }
          },
          { default: () => '编辑' }
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => handleDelete(row) },
          {
            trigger: () =>
              h(
                NButton,
                {
                  text: true,
                  type: 'error',
                  size: 'small',
                  onClick: (e: Event) => e.stopPropagation()
                },
                { default: () => '删除' }
              )
          }
        )
      ]);
    }
  }
];

/** 分页配置 */
const pagination = computed<PaginationProps>(() => ({
  page: currentPage.value,
  pageSize: pageSize.value,
  pageSizes: [10, 20, 30, 50, 100],
  showSizePicker: true,
  showQuickJumper: true,
  suffix: ({ itemCount }) => `共 ${itemCount} 条`
}));

/** 岗位选择选项 */
const positionSelectOptions = computed(() =>
  positionOptions.value.map(p => ({
    label: p.name,
    value: p.value
  }))
);

/** 是否显示党员信息 */
const showPartyInfo = computed(() => formData.isUserPartyMember === '1');

/** 上传配置 */
const uploadHeaders = {};
const uploadAction = '/api/flow/FileUploadServer/uploadFile';
const uploadData = { direName: 'userAvatar' };
</script>

<template>
  <div class="user-management-container">
    <NLayout has-sider class="user-management-layout">
      <!-- 左侧部门树 -->
      <NLayoutSider :width="280" :collapsed-width="0" collapse-mode="width" bordered class="dept-sider">
        <NCard title="组织架构" :bordered="false" size="small" class="dept-card">
          <NSpin :show="leftPanelLoading">
            <div class="dept-tree-container">
              <div v-if="!leftPanelLoading && deptTreeData.length === 0" class="empty-state">暂无部门数据</div>
              <div v-else class="dept-tree">
                <div
                  v-for="node in deptTreeData"
                  :key="node.id"
                  class="dept-node"
                  role="button"
                  tabindex="0"
                  @click="handleDeptSelect([node.id])"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <span class="dept-name">{{ node.name }}</span>
                  <span v-if="node.userCount" class="dept-count">({{ node.userCount }})</span>
                </div>
              </div>
            </div>
          </NSpin>
        </NCard>
      </NLayoutSider>

      <!-- 右侧用户列表 -->
      <NLayoutContent class="user-content">
        <NCard :bordered="false" size="small" class="user-card">
          <!-- 搜索区域 -->
          <div class="search-bar">
            <NSpace :size="12" wrap>
              <NInput
                v-model:value="searchParams.loginame"
                placeholder="请输入登录账号"
                clearable
                style="width: 140px"
                @keyup.enter="handleSearch"
              />
              <NInput
                v-model:value="searchParams.name"
                placeholder="请输入姓名"
                clearable
                style="width: 140px"
                @keyup.enter="handleSearch"
              />
              <NTreeSelect
                v-model:value="searchParams.officeId"
                :options="deptSelectOptions"
                placeholder="请选择部门"
                clearable
                style="width: 180px"
              />
              <NButton type="primary" @click="handleSearch">搜索</NButton>
              <NButton @click="handleReset">重置</NButton>
            </NSpace>

            <div class="button-group">
              <NButton type="primary" @click="handleAddUser">新增</NButton>
              <NButton type="primary" @click="downloadTemplate">下载模板</NButton>
              <NUpload
                :action="uploadAction"
                :before-upload="({ file }: { file: UploadFileInfo }) => beforeUploadGuard(file)"
                :headers="uploadHeaders"
                :data="uploadData"
                :show-file-list="false"
                accept=".xlsx,.xls"
                :on-success="handleImportExcel"
              >
                <NButton type="primary">导入</NButton>
              </NUpload>
              <NButton type="primary" @click="handleExport">导出</NButton>
            </div>
          </div>

          <!-- 用户列表 -->
          <NDataTable
            :columns="columns"
            :data="userListData"
            :loading="tableLoading"
            :pagination="pagination"
            :row-key="(row: UserInfo) => row.id"
            :scroll-x="1000"
            :row-props="
              (row: UserInfo) => ({
                onClick: () => handleRowClick(row),
                style: 'cursor: pointer'
              })
            "
            striped
          />

          <!-- 分页 -->
          <div class="pagination-wrapper">
            <NPagination
              v-model:page="currentPage"
              v-model:page-size="pageSize"
              :page-sizes="[10, 20, 30, 50, 100]"
              :item-count="userTotal"
              show-size-picker
              show-quick-jumper
              @update:page="handlePageChange"
              @update:page-size="handlePageSizeChange"
            />
          </div>
        </NCard>
      </NLayoutContent>
    </NLayout>

    <!-- 用户编辑弹窗 -->
    <NModal
      v-model:show="editModalVisible"
      :mask-closable="false"
      :style="{ width: '95%', maxWidth: '1200px' }"
      preset="card"
      :title="editMode === 'add' ? '新增用户' : '编辑用户'"
      @update:show="val => !val && handleCloseEdit()"
    >
      <NForm
        ref="formRef"
        :model="formData"
        label-placement="left"
        label-width="100"
        require-mark-placement="right-hanging"
      >
        <NGrid :cols="3" :x-gap="16" :y-gap="16">
          <NGridItem>
            <NFormItem label="登录账号" path="loginName">
              <NInput v-model:value="formData.loginName" placeholder="请输入登录账号" :disabled="editMode === 'edit'" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="姓名" path="name">
              <NInput v-model:value="formData.name" placeholder="请输入姓名" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="工号" path="no">
              <NInput v-model:value="formData.no" placeholder="请输入工号" />
            </NFormItem>
          </NGridItem>

          <NGridItem>
            <NFormItem label="公司" path="company">
              <NSelect
                v-model:value="formData.company!.id"
                :options="companyOptions.map(c => ({ label: c.name, value: c.id }))"
                placeholder="请选择公司"
                clearable
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="部门" path="office">
              <NSelect
                v-model:value="formData.office!.id"
                :options="deptSelectOptions"
                placeholder="请选择部门"
                clearable
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="副部门" path="viceOffice">
              <NInput v-model:value="formData.viceOffice" placeholder="请选择副部门" />
            </NFormItem>
          </NGridItem>

          <NGridItem>
            <NFormItem label="手机号" path="mobile">
              <NInput v-model:value="formData.mobile" placeholder="请输入手机号" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="电话" path="phone">
              <NInput v-model:value="formData.phone" placeholder="请输入电话" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="邮箱" path="email">
              <NInput v-model:value="formData.email" placeholder="请输入邮箱" />
            </NFormItem>
          </NGridItem>

          <NGridItem>
            <NFormItem label="用户角色" path="userRoles">
              <NSelect
                v-model:value="selectedRoleIds"
                :options="roleOptions.map(r => ({ label: r.name, value: r.id }))"
                placeholder="请选择角色"
                multiple
                clearable
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="用户类型" path="userType">
              <NSelect
                v-model:value="formData.userType"
                :options="
                  userTypeOptions.map(t => ({
                    label: t.name,
                    value: t.value
                  }))
                "
                placeholder="请选择用户类型"
                clearable
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="在职状态" path="onTheJob">
              <NSelect
                v-model:value="formData.onTheJob"
                :options="[
                  { label: '离职', value: '0' },
                  { label: '在职', value: '1' },
                  { label: '停职', value: '2' }
                ]"
                placeholder="请选择在职状态"
              />
            </NFormItem>
          </NGridItem>

          <NGridItem>
            <NFormItem label="岗位" path="post">
              <NSelect
                v-model:value="formData.post"
                :options="positionSelectOptions"
                placeholder="请选择岗位"
                clearable
                filterable
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="岗位级别" path="postLevel">
              <NSelect
                v-model:value="formData.postLevel"
                :options="
                  positionLevelOptions.map(p => ({
                    label: p.name,
                    value: p.value
                  }))
                "
                placeholder="请选择岗位级别"
                clearable
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="用户等级" path="grade">
              <NSelect
                v-model:value="formData.grade"
                :options="[
                  { label: '一级', value: 1 },
                  { label: '二级', value: 2 },
                  { label: '三级', value: 3 },
                  { label: '四级', value: 4 }
                ]"
                placeholder="请选择用户等级"
              />
            </NFormItem>
          </NGridItem>

          <NGridItem>
            <NFormItem label="性别" path="sex">
              <NSelect
                v-model:value="formData.sex"
                :options="[
                  { label: '男', value: 1 },
                  { label: '女', value: 2 }
                ]"
                placeholder="请选择性别"
                clearable
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="籍贯" path="nativePlace">
              <NInput v-model:value="formData.nativePlace" placeholder="请输入籍贯" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="民族" path="nation">
              <NInput v-model:value="formData.nation" placeholder="请输入民族" />
            </NFormItem>
          </NGridItem>

          <NGridItem>
            <NFormItem label="政治面貌" path="political">
              <NSelect
                v-model:value="formData.political"
                :options="
                  positionOptions.map(p => ({
                    label: p.name,
                    value: p.value
                  }))
                "
                placeholder="请选择政治面貌"
                clearable
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="婚姻状态" path="maritalStatus">
              <NSelect
                v-model:value="formData.maritalStatus"
                :options="[
                  { label: '未婚', value: '0' },
                  { label: '已婚', value: '1' },
                  { label: '离异', value: '2' },
                  { label: '丧偶', value: '3' }
                ]"
                placeholder="请选择婚姻状态"
                clearable
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="学历" path="degree">
              <NSelect
                v-model:value="formData.degree"
                :options="[
                  { label: '博士', value: '6' },
                  { label: '硕士', value: '5' },
                  { label: '本科', value: '4' },
                  { label: '大专', value: '3' },
                  { label: '高中', value: '2' },
                  { label: '中专', value: '1' },
                  { label: '初中', value: '0' }
                ]"
                placeholder="请选择学历"
                clearable
              />
            </NFormItem>
          </NGridItem>

          <NGridItem>
            <NFormItem label="现居地址" path="currentAddress">
              <NInput v-model:value="formData.currentAddress" placeholder="请输入现居地址" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="家庭地址" path="homeAddress">
              <NInput v-model:value="formData.homeAddress" placeholder="请输入家庭地址" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="微信" path="wechatId">
              <NInput v-model:value="formData.wechatId" placeholder="请输入微信" />
            </NFormItem>
          </NGridItem>

          <NGridItem>
            <NFormItem label="身份证号" path="cardId">
              <NInput v-model:value="formData.cardId" placeholder="请输入身份证号" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="排序号" path="sortNum">
              <NInputNumber v-model:value="formData.sortNum" :min="0" :max="99999" placeholder="请输入排序号" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="专业" path="profession">
              <NInput v-model:value="formData.profession" placeholder="请输入专业" />
            </NFormItem>
          </NGridItem>

          <NGridItem>
            <NFormItem label="头像" path="photo">
              <div class="upload-box">
                <NUpload
                  :action="uploadAction"
                  :before-upload="({ file }: { file: UploadFileInfo }) => beforeUploadGuard(file)"
                  :headers="uploadHeaders"
                  :data="uploadData"
                  :show-file-list="false"
                  :on-success="handleAvatarUpload"
                  accept="image/*"
                >
                  <div v-if="avatarPreviewUrl" class="upload-preview">
                    <img :src="avatarPreviewUrl" alt="头像" />
                    <div class="upload-mask">
                      <NButton size="small" text @click.stop="handleDeleteAvatar">删除</NButton>
                    </div>
                  </div>
                  <NButton v-else>
                    <i class="i-carbon-add" />
                    上传头像
                  </NButton>
                </NUpload>
              </div>
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="签名照片" path="autographPhoto">
              <div class="upload-box">
                <NUpload
                  :action="uploadAction"
                  :before-upload="({ file }: { file: UploadFileInfo }) => beforeUploadGuard(file)"
                  :headers="uploadHeaders"
                  :data="uploadData"
                  :show-file-list="false"
                  accept="image/*"
                >
                  <div v-if="autographPreviewUrl" class="upload-preview">
                    <img :src="autographPreviewUrl" alt="签名" />
                  </div>
                  <NButton v-else>
                    <i class="i-carbon-add" />
                    上传签名
                  </NButton>
                </NUpload>
              </div>
            </NFormItem>
          </NGridItem>

          <NGridItem v-if="editMode === 'add'">
            <NFormItem label="登录密码" path="newPassword">
              <NInput v-model:value="formData.newPassword" type="password" placeholder="请输入登录密码" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="允许登录" path="loginFlag">
              <NSelect
                v-model:value="formData.loginFlag"
                :options="[
                  { label: '是', value: '1' },
                  { label: '否', value: '0' }
                ]"
              />
            </NFormItem>
          </NGridItem>
        </NGrid>

        <NDivider>党员信息</NDivider>
        <NGrid :cols="1">
          <NGridItem>
            <NFormItem label="是否党员">
              <NCheckbox
                :checked="formData.isUserPartyMember === '1'"
                @update:checked="(val: boolean) => (formData.isUserPartyMember = val ? '1' : '0')"
              >
                我是党员
              </NCheckbox>
            </NFormItem>
          </NGridItem>
        </NGrid>

        <template v-if="showPartyInfo">
          <NGrid :cols="3" :x-gap="16" :y-gap="16">
            <NGridItem>
              <NFormItem label="入党时间">
                <NDatePicker
                  v-model:formatted-value="formData.joinDate"
                  type="date"
                  value-format="yyyy-MM-dd"
                  style="width: 100%"
                />
              </NFormItem>
            </NGridItem>
            <NGridItem>
              <NFormItem label="入党地点">
                <NInput v-model:value="formData.joinAddress" placeholder="请输入入党地点" />
              </NFormItem>
            </NGridItem>
            <NGridItem>
              <NFormItem label="入党类型">
                <NSelect
                  v-model:value="formData.joinType"
                  :options="[
                    { label: '积极分子', value: '1' },
                    { label: '预备党员', value: '2' },
                    { label: '正式党员', value: '3' }
                  ]"
                  placeholder="请选择入党类型"
                  clearable
                />
              </NFormItem>
            </NGridItem>
            <NGridItem>
              <NFormItem label="转正时间">
                <NDatePicker
                  v-model:formatted-value="formData.workerDate"
                  type="date"
                  value-format="yyyy-MM-dd"
                  style="width: 100%"
                />
              </NFormItem>
            </NGridItem>
            <NGridItem>
              <NFormItem label="转正情况">
                <NInput v-model:value="formData.workerInfo" placeholder="请输入转正情况" />
              </NFormItem>
            </NGridItem>
          </NGrid>

          <NGrid :cols="2" :x-gap="16" :y-gap="16" style="margin-top: 16px">
            <NGridItem>
              <NFormItem label="身份证正面">
                <NUpload
                  :action="uploadAction"
                  :before-upload="({ file }: { file: UploadFileInfo }) => beforeUploadGuard(file)"
                  :headers="uploadHeaders"
                  :data="uploadData"
                  :show-file-list="false"
                  accept="image/*"
                >
                  <NButton v-if="!frontcardImageUrl">上传身份证正面</NButton>
                  <img v-else :src="frontcardImageUrl" alt="身份证正面" style="max-width: 200px; max-height: 120px" />
                </NUpload>
              </NFormItem>
            </NGridItem>
            <NGridItem>
              <NFormItem label="身份证反面">
                <NUpload
                  :action="uploadAction"
                  :before-upload="({ file }: { file: UploadFileInfo }) => beforeUploadGuard(file)"
                  :headers="uploadHeaders"
                  :data="uploadData"
                  :show-file-list="false"
                  accept="image/*"
                >
                  <NButton v-if="!backcardImageUrl">上传身份证反面</NButton>
                  <img v-else :src="backcardImageUrl" alt="身份证反面" style="max-width: 200px; max-height: 120px" />
                </NUpload>
              </NFormItem>
            </NGridItem>
          </NGrid>
        </template>
      </NForm>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="handleCloseEdit">取消</NButton>
          <NButton type="primary" :loading="submitting" @click="handleSubmitUser">确定</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.user-management-container {
  width: 100%;
  height: 100%;
}

.user-management-layout {
  height: 100%;
}

.dept-sider {
  background: rgb(var(--container-bg-color));
}

.dept-card {
  height: 100%;
  border-radius: 0;
}

.dept-card :deep(.n-card-header) {
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color);
}

.dept-card :deep(.n-card__content) {
  padding: 8px;
}

.dept-tree-container {
  width: 100%;
  height: 100%;
  overflow: auto;
}

.dept-tree {
  padding: 4px 0;
}

.dept-node {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 8px 12px;
  cursor: pointer;
  border-radius: 4px;
  transition: background-color 0.2s;
}

.dept-node:hover {
  background-color: var(--hover-bg-color);
}

.dept-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dept-count {
  color: #f5222d;
  font-size: 12px;
  flex-shrink: 0;
}

.empty-state {
  padding: 24px;
  text-align: center;
  color: var(--text-3);
}

.user-content {
  padding: 16px;
  overflow: auto;
}

.user-card {
  border-radius: 8px;
}

.user-card :deep(.n-card__content) {
  padding: 16px;
}

.search-bar {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 16px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--line-color);
}

.button-group {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.pagination-wrapper {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}

:deep(.user-name-cell) {
  display: flex;
  align-items: center;
  gap: 8px;
}

:deep(.user-name-text) {
  font-weight: 600;
  color: var(--text-1);
}

:deep(.action-buttons) {
  display: flex;
  gap: 8px;
  justify-content: center;
}

.upload-box {
  display: inline-block;
}

.upload-preview {
  position: relative;
  width: 80px;
  height: 80px;
  border-radius: 4px;
  overflow: hidden;
}

.upload-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.upload-mask {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity 0.2s;
}

.upload-preview:hover .upload-mask {
  opacity: 1;
}
</style>
