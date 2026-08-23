<script setup lang="ts">
import { shallowRef, shallowReactive, ref, onMounted } from 'vue';
import {
  NCard,
  NGrid,
  NGi,
  NForm,
  NFormItem,
  NInput,
  NSelect,
  NSwitch,
  NButton,
  NSpace,
  NSpin,
  NAlert,
  NDataTable,
  NTag,
  NPopconfirm,
  NInputNumber,
  NImage,
  NModal,
  NUpload,
  useMessage,
  NBadge,
  NEmpty,
  NSkeleton,
  NDivider
} from 'naive-ui';
import type { DataTableColumns, UploadFileInfo } from 'naive-ui';
import { $t } from '@/locales';
import { request } from '@/service/request';
import { uploadFile } from '@/service/api/system/personal-setting';
import UserSelector from '@/views/design/components/UserSelector/index.vue';

defineOptions({
  name: 'QuicklyAppSetting'
});

const message = useMessage();
const loading = ref(false);
const saving = ref(false);

// ========== 接口定义 ==========
interface QuicklyApp {
  id?: string | number;
  name?: string;
  type?: 'left_right' | 'carousel';
  searchSwitch?: boolean;
  permissionType?: 'all' | 'custom';
  permissionUserList?: PermissionUser[];
  permissionUserNames?: string;
  permissionDeptList?: PermissionDept[];
  permissionDeptNames?: string;
  permissionRoleList?: PermissionRole[];
  permissionRoleNames?: string;
  icon?: string;
  iconPreview?: string;
  url?: string;
  sort?: number;
  status?: string;
  createTime?: string;
}

/** 后端 MarketQuicklyApp 行结构（用于列表展示与提交） */
interface MarketQuicklyRow {
  id?: string | number;
  name?: string;
  appName?: string;
  type?: string;
  img?: string;
  sort?: number;
  enabled?: string;
  isShow?: number;
  userIds?: string;
  deptIds?: string;
  roleIds?: string;
  classifyId?: string | number;
  remark?: string;
}

interface PermissionUser {
  userId?: string | number;
  nickName?: string;
  userName?: string;
}

interface PermissionDept {
  deptId?: string | number;
  deptName?: string;
}

interface PermissionRole {
  roleId?: string | number;
  roleName?: string;
}

// ========== 数据 ==========
const quicklyAppList = shallowRef<QuicklyApp[]>([]);
const editModalVisible = ref(false);
const currentEditItem = shallowReactive<QuicklyApp>({});
const isEditing = ref(false);

const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const userSelectorType = ref<'user' | 'dept' | 'role'>('user');

// ========== 表格列定义 ==========
const columns: DataTableColumns<QuicklyApp> = [
  { title: 'ID', key: 'id', align: 'center', width: 80 },
  {
    title: () => $t('page.personalSetting.quicklyApp.icon'),
    key: 'iconPreview',
    align: 'center',
    width: 80,
    render: (row) =>
      row.iconPreview
        ? h(NImage, { src: row.iconPreview, width: 32, height: 32, previewDisabled: true })
        : h('span', null, '-')
  },
  { title: () => $t('page.personalSetting.quicklyApp.name'), key: 'name', align: 'center' },
  {
    title: () => $t('page.personalSetting.quicklyApp.type'),
    key: 'type',
    align: 'center',
    width: 100,
    render: (row) =>
      h(
        NTag,
        { type: row.type === 'carousel' ? 'info' : 'success', size: 'small' },
        { default: () => (row.type === 'carousel' ? '轮播' : '左右') }
      )
  },
  {
    title: () => $t('page.personalSetting.quicklyApp.searchSwitch'),
    key: 'searchSwitch',
    align: 'center',
    width: 100,
    render: (row) => h(NSwitch, { value: row.searchSwitch, disabled: true })
  },
  {
    title: () => $t('page.personalSetting.quicklyApp.permission'),
    key: 'permissionType',
    align: 'center',
    width: 100,
    render: (row) =>
      h(NTag, { type: row.permissionType === 'custom' ? 'warning' : 'default', size: 'small' }, {
        default: () => (row.permissionType === 'custom' ? '自定义' : '全部用户')
      })
  },
  { title: () => $t('page.personalSetting.quicklyApp.sort'), key: 'sort', align: 'center', width: 80 },
  {
    title: () => $t('common.operate'),
    key: 'actions',
    align: 'center',
    width: 180,
    render: (row) =>
      h(NSpace, { size: 'small' }, () => [
        h(
          NButton,
          { size: 'small', type: 'primary', onClick: () => openEditModal(row) },
          { default: () => $t('common.edit') }
        ),
        h(
          NButton,
          { size: 'small', type: 'info', onClick: () => copyUrl(row) },
          { default: () => '复制URL' }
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
                { size: 'small', type: 'error' },
                { default: () => $t('common.delete') }
              ),
            default: () => $t('common.confirmDelete')
          }
        )
      ])
  }
];

// ========== 类型选项 ==========
const typeOptions = [
  { label: '左右布局', value: 'left_right' },
  { label: '轮播布局', value: 'carousel' }
];

// ========== 权限类型选项 ==========
const permissionTypeOptions = [
  { label: '全部用户', value: 'all' },
  { label: '自定义权限', value: 'custom' }
];

// ========== 数据加载 ==========
async function loadData() {
  loading.value = true;
  try {
    // 后端"快捷应用"由 MarketQuicklyApp 承载，挂载于 /fe/business/market-app/quick/list
    // 响应拦截器已解包 R.data，返回数组
    const quicklyRes = await request<MarketQuicklyRow[]>({ url: '/fe/business/market-app/quick/list', method: 'get' });

    if (Array.isArray(quicklyRes)) {
      quicklyAppList.value = quicklyRes.map((item: MarketQuicklyRow) => ({
        id: item.id,
        name: item.name,
        type: item.type || 'left_right',
        icon: item.img,
        iconPreview: item.img ? `/api/file/download?filePath=${item.img}` : undefined,
        sort: item.sort,
        status: item.enabled
      }));
    }
  } catch {
    message.error($t('common.loadFailed'));
  } finally {
    loading.value = false;
  }
}

// ========== CRUD 操作 ==========
function openAddModal() {
  isEditing.value = false;
  Object.assign(currentEditItem, {
    name: '',
    type: 'left_right',
    searchSwitch: true,
    permissionType: 'all',
    permissionUserList: [],
    permissionUserNames: '',
    permissionDeptList: [],
    permissionDeptNames: '',
    permissionRoleList: [],
    permissionRoleNames: '',
    icon: '',
    iconPreview: '',
    url: '',
    sort: quicklyAppList.value.length + 1,
    status: '1'
  });
  editModalVisible.value = true;
}

function openEditModal(row: QuicklyApp) {
  isEditing.value = true;
  Object.assign(currentEditItem, { ...row });
  editModalVisible.value = true;
}

async function handleSave() {
  if (!currentEditItem.name) {
    message.warning('请输入名称');
    return;
  }

  saving.value = true;
  try {
    // 映射到后端 MarketQuicklyApp 字段（保存/更新统一走 POST /fe/business/market-app/quick）
    const submitData: MarketQuicklyRow = {
      id: isEditing.value ? currentEditItem.id : undefined,
      name: currentEditItem.name,
      appName: currentEditItem.name,
      type: currentEditItem.type || 'left_right',
      img: currentEditItem.icon,
      sort: currentEditItem.sort,
      enabled: currentEditItem.status !== '0' ? '1' : '0',
      isShow: currentEditItem.status !== '0' ? 1 : 0,
      // 自定义权限时，将所选用户/部门/角色以 JSON 数组形式提交
      userIds: currentEditItem.permissionType === 'custom'
        ? JSON.stringify((currentEditItem.permissionUserList || []).map((u: PermissionUser) => u.userId))
        : '',
      deptIds: currentEditItem.permissionType === 'custom'
        ? JSON.stringify((currentEditItem.permissionDeptList || []).map((d: PermissionDept) => d.deptId))
        : '',
      roleIds: currentEditItem.permissionType === 'custom'
        ? JSON.stringify((currentEditItem.permissionRoleList || []).map((r: PermissionRole) => r.roleId))
        : ''
    };

    await request({ url: '/fe/business/market-app/quick', method: 'post', data: submitData });
    message.success($t('common.saveSuccess'));
    editModalVisible.value = false;
    await loadData();
  } catch {
    message.error($t('common.saveFailed'));
  } finally {
    saving.value = false;
  }
}

async function handleDelete(row: QuicklyApp) {
  if (!row.id) {
    const idx = quicklyAppList.value.indexOf(row);
    if (idx > -1) {
      quicklyAppList.value = quicklyAppList.value.filter((_, i) => i !== idx);
    }
    message.success($t('common.deleteSuccess'));
    return;
  }

  try {
    await request({ url: `/fe/business/market-app/quick/${row.id}`, method: 'delete' });
    message.success($t('common.deleteSuccess'));
    await loadData();
  } catch {
    message.error($t('common.deleteFailed'));
  }
}

async function copyUrl(row: QuicklyApp) {
  const url = row.url || `/quicklyApp/${row.id}`;
  try {
    await navigator.clipboard.writeText(window.location.origin + url);
    message.success('URL已复制到剪贴板');
  } catch {
    message.warning('复制失败，请手动复制');
  }
}

// ========== 图片上传 ==========
// 统一使用项目标准 uploadFile（POST /admin/file_upload/direct，返回 fileHref 相对路径）
function handleIconUpload(options: { file: UploadFileInfo; fileList: UploadFileInfo[] }) {
  const { file } = options;
  if (file.file) {
    uploadFile(file.file as File, 'home')
      .then((res: unknown) => {
        // 兼容数组或 {data:[...]} 两种返回形态，取出第一条上传结果
        const uploaded = (Array.isArray(res) ? res[0] : (res as { data?: unknown })?.data?.[0] ?? res) as
          | { fileHref?: string; filePath?: string; url?: string }
          | undefined;
        const href = uploaded?.fileHref || uploaded?.filePath || uploaded?.url || '';
        if (href) {
          currentEditItem.icon = href.startsWith('/') ? href : `/${href}`;
          // 图片展示直接使用静态资源 fileHref，不拼鉴权下载 API
          currentEditItem.iconPreview = currentEditItem.icon;
          message.success($t('common.uploadSuccess'));
        }
      })
      .catch(() => {
        message.error($t('common.uploadFailed'));
      });
  }
  return false;
}

// ========== 权限选择 ==========
function openUserSelector(type: 'user' | 'dept' | 'role') {
  if (type === 'user') {
    userSelectorType.value = type;
    const preselected = (currentEditItem.permissionUserList || []).map((u: PermissionUser) => ({
      id: u.userId,
      name: u.nickName || u.userName || '',
      photo: undefined
    }));
    userSelectorRef.value?.show(preselected);
  }
  // Note: 'dept' and 'role' types are not supported by UserSelector, skip for now
}

function handleUserSelect(users: PermissionUser[] | PermissionDept[] | PermissionRole[]) {
  if (userSelectorType.value === 'user') {
    currentEditItem.permissionUserList = users as PermissionUser[];
    currentEditItem.permissionUserNames = (users as PermissionUser[]).map((u) => u.nickName || u.userName).join(',');
  }
  // Note: 'dept' and 'role' types are handled by other selectors
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <NSpin :show="loading">
    <NCard :bordered="false" size="small">
      <template #header>
        <NSpace align="center" justify="space-between" style="width: 100%">
          <span class="text-16px font-500">{{ $t('page.personalSetting.quicklyApp.title') }}</span>
          <NButton type="primary" @click="openAddModal">
            <template #icon>
              <span class="i-ant-design-plus-outlined" />
            </template>
            {{ $t('common.add') }}
          </NButton>
        </NSpace>
      </template>

      <NAlert type="info" class="mb-16px">
        {{ $t('page.personalSetting.quicklyApp.tip') }}
      </NAlert>

      <NDataTable
        v-if="!loading && quicklyAppList.length > 0"
        :columns="columns"
        :data="quicklyAppList"
        :bordered="true"
        size="small"
        :row-key="(row: QuicklyApp) => row.id || Math.random()"
      />

      <NEmpty v-else-if="!loading" :description="$t('common.noData')" />

      <NSkeleton v-if="loading" :height="200" animated />
    </NCard>

    <!-- 编辑弹窗 -->
    <NModal
      v-model:show="editModalVisible"
      preset="card"
      :title="isEditing ? $t('common.edit') : $t('common.add')"
      style="width: 600px; max-width: 90vw"
      :segmented="{ content: true, footer: true }"
    >
      <NForm label-placement="left" label-width="100">
        <NGrid :cols="2" :x-gap="16" :y-gap="12">
          <NGi>
            <NFormItem :label="$t('page.personalSetting.quicklyApp.name')" required>
              <NInput v-model:value="currentEditItem.name" :placeholder="'请输入名称'" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem :label="$t('page.personalSetting.quicklyApp.type')">
              <NSelect
                v-model:value="currentEditItem.type"
                :options="typeOptions"
                :placeholder="'请选择类型'"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem :label="$t('page.personalSetting.quicklyApp.searchSwitch')">
              <NSwitch v-model:value="currentEditItem.searchSwitch" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem :label="$t('page.personalSetting.quicklyApp.sort')">
              <NInputNumber
                v-model:value="currentEditItem.sort"
                :min="1"
                :max="999"
                class="w-full"
              />
            </NFormItem>
          </NGi>
        </NGrid>

        <NDivider>{{ $t('page.personalSetting.quicklyApp.iconUpload') }}</NDivider>

        <NGrid :cols="2" :x-gap="16" :y-gap="12">
          <NGi>
            <NFormItem :label="$t('page.personalSetting.quicklyApp.icon')">
              <NSpace vertical>
                <NImage
                  v-if="currentEditItem.iconPreview"
                  :src="currentEditItem.iconPreview"
                  width="80"
                  height="80"
                  preview-disabled
                />
                <NUpload
                  :max="1"
                  :show-file-list="false"
                  accept="image/*"
                  @change="handleIconUpload"
                >
                  <NButton size="small">
                    <span class="i-ant-design-upload-outlined" />
                    {{ $t('common.upload') }}
                  </NButton>
                </NUpload>
              </NSpace>
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem :label="$t('page.personalSetting.quicklyApp.url')">
              <NInput
                v-model:value="currentEditItem.url"
                :placeholder="'请输入链接地址'"
              />
            </NFormItem>
          </NGi>
        </NGrid>

        <NDivider>{{ $t('page.personalSetting.quicklyApp.permission') }}</NDivider>

        <NFormItem :label="$t('page.personalSetting.quicklyApp.permissionType')">
          <NSelect
            v-model:value="currentEditItem.permissionType"
            :options="permissionTypeOptions"
            class="w-200px"
          />
        </NFormItem>

        <template v-if="currentEditItem.permissionType === 'custom'">
          <NGrid :cols="1" :y-gap="12">
            <NGi>
              <NFormItem :label="$t('page.personalSetting.quicklyApp.permissionUser')">
                <NSpace vertical align="start">
                  <NInput
                    :value="currentEditItem.permissionUserNames"
                    readonly
                    type="textarea"
                    :rows="1"
                    :placeholder="$t('page.personalSetting.quicklyApp.selectUser')"
                  />
                  <NButton size="small" @click="openUserSelector('user')">
                    <span class="i-ant-design-plus-outlined" />
                    {{ $t('common.select') }}
                  </NButton>
                </NSpace>
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.quicklyApp.permissionDept')">
                <NSpace vertical align="start">
                  <NInput
                    :value="currentEditItem.permissionDeptNames"
                    readonly
                    type="textarea"
                    :rows="1"
                    :placeholder="$t('page.personalSetting.quicklyApp.selectDept')"
                  />
                  <NButton size="small" @click="openUserSelector('dept')">
                    <span class="i-ant-design-plus-outlined" />
                    {{ $t('common.select') }}
                  </NButton>
                </NSpace>
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.quicklyApp.permissionRole')">
                <NSpace vertical align="start">
                  <NInput
                    :value="currentEditItem.permissionRoleNames"
                    readonly
                    type="textarea"
                    :rows="1"
                    :placeholder="$t('page.personalSetting.quicklyApp.selectRole')"
                  />
                  <NButton size="small" @click="openUserSelector('role')">
                    <span class="i-ant-design-plus-outlined" />
                    {{ $t('common.select') }}
                  </NButton>
                </NSpace>
              </NFormItem>
            </NGi>
          </NGrid>
        </template>
      </NForm>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="editModalVisible = false">{{ $t('common.cancel') }}</NButton>
          <NButton type="primary" :loading="saving" @click="handleSave">
            {{ $t('common.save') }}
          </NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 用户选择弹窗 -->
    <UserSelector
      ref="userSelectorRef"
      :limit="0"
      @confirm="handleUserSelect"
    />
  </NSpin>
</template>

<style scoped>
.mb-16px {
  margin-bottom: 16px;
}
.w-full {
  width: 100%;
}
.w-200px {
  width: 200px;
}
</style>
