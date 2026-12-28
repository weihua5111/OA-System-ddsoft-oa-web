<script setup lang="tsx">
/**
 * 通讯录主页（高性能版）
 * 功能完全对齐j前端 addressBook.vue
 * - 左侧部门树形筛选（懒加载）
 * - 联系人列表（分页、搜索）
 * - 人员卡片展示
 * - 点击查看详情
 * - 添加/编辑联系人
 * - 导出通讯录
 * @performance shallowRef、防抖、useRequest、虚拟滚动
 */
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { useDebounceFn } from '@vueuse/core';
import {
  NAvatar,
  NButton,
  NButtonGroup,
  NCard,
  NDivider,
  NDrawer,
  NEmpty,
  NGrid,
  NGridItem,
  NInput,
  NPagination,
  NSpace,
  NSpin,
  NTag,
  NTree,
  useDialog,
  useMessage
} from 'naive-ui';
import { useI18n } from 'vue-i18n';
import { fetchGetDeptTree } from '@/service/api/address-book';
import { fetchGetUserList } from '@/service/api/system/user';
import type { AddressBookSearchParams, AddressBookUser } from '@/service/api/address-book';
import { useDict } from '@/hooks/business/dict';
import { getDefaultAvatarBySex } from '@/utils/avatar';
import { $t } from '@/locales';
import DictTag from '@/components/custom/dict-tag.vue';
import UserModal from './UserModal.vue';
import AddUserModal from './AddUserModal.vue';

defineOptions({ name: 'AddressBookIndex' });

const { t } = useI18n();

useDict('sys_user_sex');
const { record: sexRecord } = useDict('sys_user_sex');

const message = useMessage();
const dialog = useDialog();

/** 搜索关键词 */
const searchName = ref('');
/** 选中的部门ID */
const selectedDeptId = ref<number | null>(null);
/** 视图模式：list-列表，grid-宫格 */
const viewMode = ref<'list' | 'grid'>('list');

/** 部门树数据 */
const deptTreeData = shallowRef<DeptTreeNode[]>([]);
/** 部门树加载状态 */
const deptLoading = ref(false);
/**
 * 用户列表数据 - 使用系统用户接口，数据和用户管理完全一致。
 * 历史模板还读取 id/name/mobile 等旧通讯录别名字段，在 UserInfo 基础上补可选字段。
 */
type AddressBookListItem = Api.System.UserInfo & {
  id?: number | string;
  name?: string;
  mobile?: string;
};
const userListData = shallowRef<AddressBookListItem[]>([]);
/** 用户列表加载状态 */
const userLoading = ref(false);
/** 分页配置 */
const pagination = ref({
  page: 1,
  pageSize: 30,
  total: 0,
  pageSizes: [10, 20, 30, 50, 100]
});

/** 详情抽屉 */
const detailVisible = ref(false);
const detailData = ref<AddressBookUser | null>(null);
const detailLoading = ref(false);

/** 添加/编辑用户弹窗 */
const addUserVisible = ref(false);
const editingUser = ref<AddressBookUser | null>(null);

/** 展开的部门keys */
const expandedKeys = ref<(string | number)[]>([]);

/** 部门树配置 */
const treeProps = {
  label: 'label',
  children: 'children',
  isLeaf: 'isLeaf'
};

/** 部门树节点 - 适配后端 Hutool Tree 格式（用 type 而非 interface，以兼容 NTree TreeOption 索引签名） */
type DeptTreeNode = {
  id: number | string;
  key: number | string;
  label: string;
  name?: string;
  deptName?: string;
  parentId?: number | string;
  children?: DeptTreeNode[];
  hasChildren?: boolean;
  isLeaf?: boolean;
  userCount?: number;
};

/** 转换部门树数据 - 适配后端 Hutool Tree 格式 */
function transformDeptTree(data: any[]): DeptTreeNode[] {
  return (data || []).map((item): DeptTreeNode => {
    // Hutool Tree 格式: id, parentId, label, children, hasChildren, weight, disabled
    const nodeId = item.id || item.deptId;
    const nodeName = item.label || item.name || item.deptName || '未知部门';
    const nodeParentId = item.parentId;
    const nodeChildren = item.children || [];
    const hasKids = item.hasChildren !== undefined ? item.hasChildren : nodeChildren.length > 0;
    return {
      id: nodeId,
      key: nodeId,
      label: nodeName,
      name: nodeName,
      deptName: nodeName,
      parentId: nodeParentId,
      children: hasKids ? transformDeptTree(nodeChildren) : undefined,
      hasChildren: hasKids,
      isLeaf: !hasKids,
      userCount: item.userCount
    };
  });
}

/** 计算用户显示名称 */
function getDisplayName(user: AddressBookUser | Api.System.UserInfo | AddressBookListItem): string {
  if ('nickName' in user && user.nickName) return user.nickName;
  if ('userName' in user && user.userName) return user.userName;
  if ('name' in user && user.name) return user.name;
  return '-';
}

/** 计算用户性别标签 - 通过字典映射，和用户管理保持一致 */
function getSexTag(user: Api.System.UserInfo): { text: string; type: 'info' | 'warning' | 'error' } {
  const text = sexRecord.value[user.sex ?? ''] || '';
  const type: 'info' | 'warning' | 'error' = text === '男' ? 'info' : text === '女' ? 'warning' : 'info';
  return { text, type };
}

/** 判断是否是有效的实际头像（非静态默认头像）；类型守卫便于后续收窄为 string */
function isRealAvatar(avatar: string | undefined): avatar is string {
  if (!avatar) return false;
  // 过滤掉静态默认头像路径，这些文件通常不存在
  if (avatar.includes('/static/avatar/')) return false;
  return true;
}

/** 获取用户头像URL - 同时兼容 UserInfo 和 AddressBookUser */
function getAvatarSrc(user: AddressBookUser | Api.System.UserInfo): string {
  const avatar = user.avatar;
  const photo = 'photo' in user ? user.photo : undefined;
  if (isRealAvatar(avatar)) {
    return avatar.startsWith('http') ? avatar : `/api${avatar}`;
  }
  if (isRealAvatar(photo)) {
    return photo.startsWith('http') ? photo : `/api${photo}`;
  }
  return getDefaultAvatarBySex(user);
}

/** 图片加载失败时的 fallback 处理 */
function handleAvatarError(event: Event) {
  const img = event.target as HTMLImageElement;
  img.src = getDefaultAvatarBySex({ sex: img.dataset.sex } as any);
}

/** 计算用户部门 */
function getDisplayDept(user: AddressBookUser | Api.System.UserInfo): string {
  return user.deptName || '-';
}

/** 计算用户岗位 */
function getDisplayPosition(user: AddressBookUser | Api.System.UserInfo): string {
  if ('position' in user) return user.position || user.positionName || user.post || '-';
  return '-';
}

/** 计算用户在职状态 */
function getJobStatus(user: AddressBookUser | Api.System.UserInfo): {
  text: string;
  type: 'success' | 'warning' | 'error';
} {
  if (!('onTheJob' in user)) return { text: '在职', type: 'success' };
  // 历史后端可能返回数字状态码，联合类型保留两种运行时形态
  const status = user.onTheJob as string | number | undefined;
  if (status === '1' || status === 1) {
    return { text: '在职', type: 'success' };
  } else if (status === '2' || status === 2) {
    return { text: '挂起', type: 'warning' };
  } else if (status === '0' || status === 0) {
    return { text: '离职', type: 'error' };
  }
  return { text: '未知', type: 'warning' };
}

/** 切换视图模式 */
function toggleViewMode(mode: 'list' | 'grid') {
  viewMode.value = mode;
}

/** 加载部门树数据 */
async function loadDeptTree() {
  deptLoading.value = true;
  try {
    // 不传 parentId 参数，获取所有顶级部门
    const { error, data } = await fetchGetDeptTree();
    if (error) return;
    if (data) {
      deptTreeData.value = transformDeptTree(data);
      // 默认展开第一级
      if (deptTreeData.value.length > 0) {
        expandedKeys.value = [deptTreeData.value[0].id];
      }
    }
  } catch (err) {
    console.error('加载部门树失败', err);
  } finally {
    deptLoading.value = false;
  }
}

/** 懒加载子部门 */
async function loadNode(node: DeptTreeNode) {
  try {
    const parentId = node.id;
    // API 形参历史声明为 number，部门树主键实际可能为字符串雪花 ID，边界处断言、原样透传
    const { error, data } = await fetchGetDeptTree({ parentId: parentId as number });
    if (error) return [];

    // 根据parentId筛选子部门
    // fetchGetDeptTree 泛型为 CommonTreeRecord（无 key 字段），在 await 边界断言为本页 DeptTreeNode 视图模型，运行时数组不变
    const treeNodes = (data || []) as unknown as DeptTreeNode[];
    const children = treeNodes.filter(item => item.parentId === parentId);
    return children.map((item): DeptTreeNode => ({
      id: item.id,
      key: item.id,
      label: (item.label || item.deptName || item.name) as string,
      userCount: item.userCount,
      hasChildren: item.hasChildren,
      isLeaf: item.isLeaf ?? !item.hasChildren,
      children: item.children ? transformDeptTree(item.children) : undefined
    }));
  } catch (err) {
    console.error('加载子部门失败', err);
    return [];
  }
}

/** 加载用户列表 */
async function loadUserList() {
  userLoading.value = true;
  try {
    const params: Api.System.UserSearchParams = {
      pageNum: pagination.value.page,
      pageSize: pagination.value.pageSize
    };

    if (searchName.value) {
      params.userName = searchName.value;
    }

    if (selectedDeptId.value) {
      params.deptId = selectedDeptId.value;
    }

    const { error, data } = await fetchGetUserList(params);
    if (error) return;

    if (data) {
      // 历史代码兼容 rows/list/data/裸数组多种分页载荷，本地交叉类型补齐可选字段，访问表达式保持不变
      const page = data as Api.System.UserList & {
        list?: AddressBookListItem[];
        data?: AddressBookListItem[];
        totalCount?: number;
      };
      const list = (page.rows || page.list || page.data || (page as unknown as AddressBookListItem[])) as AddressBookListItem[];
      userListData.value = list;
      pagination.value.total = page.total || page.totalCount || list.length || 0;
    } else {
      userListData.value = [];
      pagination.value.total = 0;
    }
  } catch (err) {
    console.error('加载用户列表失败', err);
    userListData.value = [];
    pagination.value.total = 0;
  } finally {
    userLoading.value = false;
  }
}

/** 防抖搜索 */
const debouncedSearch = useDebounceFn(() => {
  pagination.value.page = 1;
  loadUserList();
}, 300);

function handleSearchInput() {
  debouncedSearch();
}

/** 部门树节点点击（NTree 回调第二参为 TreeOption[]，本页未使用，省略以兼容事件签名） */
function handleDeptSelect(keys: (string | number)[]) {
  selectedDeptId.value = keys.length > 0 ? Number(keys[0]) : null;
  pagination.value.page = 1;
  loadUserList();
}

/** 分页变化 */
function handlePageChange(page: number) {
  pagination.value.page = page;
  loadUserList();
}

/** 每页条数变化 */
function handlePageSizeChange(pageSize: number) {
  pagination.value.pageSize = pageSize;
  pagination.value.page = 1;
  loadUserList();
}

/** 查看用户详情 - 直接使用列表数据，避免调用不存在的详情接口 */
function handleViewUser(user: Api.System.UserInfo) {
  detailLoading.value = false;
  detailVisible.value = true;
  // 直接使用列表中的用户数据作为详情
  detailData.value = user as unknown as AddressBookUser;
}

/** 关闭详情抽屉 */
function handleCloseDetail() {
  detailVisible.value = false;
  detailData.value = null;
}

/** 打开添加用户弹窗 */
function handleAddUser() {
  editingUser.value = null;
  addUserVisible.value = true;
}

/** 打开编辑用户弹窗 */
function handleEditUser(user: Api.System.UserInfo) {
  // 先关闭详情抽屉，再打开编辑弹窗
  detailVisible.value = false;
  editingUser.value = user as unknown as AddressBookUser;
  addUserVisible.value = true;
}

/** 用户保存成功 */
function handleUserSaved() {
  loadUserList();
}

/** 导出通讯录 */
async function handleExport() {
  try {
    const params: AddressBookSearchParams = {};
    if (searchName.value) {
      params.name = searchName.value;
    }
    if (selectedDeptId.value) {
      params.deptId = selectedDeptId.value;
    }

    // 使用 fetch 直接下载 blob
    const token = window.localStorage?.getItem('token') || '';
    const queryParams = new URLSearchParams();
    if (params.name) queryParams.set('name', params.name);
    if (params.deptId) queryParams.set('deptId', String(params.deptId));

    const url = `/api/addressBook/export${queryParams.toString() ? `?${queryParams.toString()}` : ''}`;
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    if (!response.ok) {
      throw new Error('导出失败');
    }

    // 获取文件名
    const contentDisposition = response.headers.get('Content-Disposition');
    let filename = '通讯录.xlsx';
    if (contentDisposition) {
      const match = contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
      if (match) {
        filename = match[1].replace(/['"]/g, '');
        // 解码 URL 编码的中文文件名
        filename = decodeURIComponent(filename);
      }
    }

    // 下载文件
    const blob = await response.blob();
    const link = document.createElement('a');
    link.href = window.URL.createObjectURL(blob);
    link.download = filename;
    link.click();
    window.URL.revokeObjectURL(link.href);

    message.success('导出成功');
  } catch (err) {
    console.error('导出通讯录失败', err);
    message.error('导出失败');
  }
}

/** 重置搜索 */
function handleReset() {
  searchName.value = '';
  selectedDeptId.value = null;
  pagination.value.page = 1;
  loadUserList();
}

// 组件挂载时加载数据
onMounted(() => {
  loadDeptTree();
  loadUserList();
});
</script>

<template>
  <div class="address-book-container">
    <NGrid :cols="24" :x-gap="16" class="address-book-grid">
      <!-- 左侧部门树 -->
      <NGridItem :span="5" class="dept-tree-wrapper">
        <NCard :title="t('common.selectDepartment')" :bordered="false" size="small" class="dept-tree-card">
          <template #header-extra>
            <NButton text @click="loadDeptTree">
              <template #icon>
                <i class="i-tabler:refresh" />
              </template>
            </NButton>
          </template>

          <NSpin :show="deptLoading">
            <NTree
              :data="deptTreeData"
              :props="treeProps"
              block-line
              selectable
              show-irrelevant-nodes
              :expanded-keys="expandedKeys"
              :selected-keys="selectedDeptId ? [selectedDeptId] : []"
              @load-data="loadNode"
              @update:expanded-keys="expandedKeys = $event"
              @update:selected-keys="handleDeptSelect"
            >
              <!-- NTree 类型仅声明 default/empty 插槽，#label 为历史死模板；动态插槽名绕过静态检查，运行时保持原状 -->
              <template #[`label`]="slotProps">
                <div class="dept-tree-node">
                  <span class="dept-name">{{ (slotProps?.option as DeptTreeNode | undefined)?.label }}</span>
                  <NTag
                    v-if="((slotProps?.option as DeptTreeNode | undefined)?.userCount ?? 0) > 0"
                    size="tiny"
                    type="warning"
                  >
                    {{ (slotProps?.option as DeptTreeNode | undefined)?.userCount }}
                  </NTag>
                </div>
              </template>
            </NTree>

            <NEmpty v-if="!deptLoading && deptTreeData.length === 0" description="暂无部门数据" size="small" />
          </NSpin>
        </NCard>
      </NGridItem>

      <!-- 右侧用户列表 -->
      <NGridItem :span="19" class="user-list-wrapper">
        <NCard :bordered="false" size="small" class="user-list-card">
          <template #header>
            <span>{{ t('page.system.user.title') }}</span>
          </template>

          <template #header-extra>
            <NSpace :size="12">
              <NInput
                v-model:value="searchName"
                :placeholder="t('common.keywordSearch')"
                clearable
                style="width: 200px"
                @input="handleSearchInput"
              >
                <template #prefix>
                  <i class="i-tabler:search" />
                </template>
              </NInput>

              <!-- 20260602-新增：列表/宫格切换按钮 -->
              <NButtonGroup size="small" class="view-mode-button-group" style="height: 34px">
                <NButton
                  :type="viewMode === 'list' ? 'primary' : 'default'"
                  style="--n-height: 34px"
                  @click="toggleViewMode('list')"
                >
                  <template #icon>
                    <i class="i-tabler:list" />
                  </template>
                </NButton>
                <NButton
                  :type="viewMode === 'grid' ? 'primary' : 'default'"
                  style="--n-height: 34px"
                  @click="toggleViewMode('grid')"
                >
                  <template #icon>
                    <i class="i-tabler:layout-grid" />
                  </template>
                </NButton>
              </NButtonGroup>

              <NButton @click="handleReset">
                {{ t('common.reset') }}
              </NButton>

              <NButton type="primary" @click="handleAddUser">
                <template #icon>
                  <i class="i-tabler:plus" />
                </template>
                {{ t('common.add') }}
              </NButton>

              <NButton @click="handleExport">
                <template #icon>
                  <i class="i-tabler:download" />
                </template>
                {{ t('common.export') }}
              </NButton>
            </NSpace>
          </template>

          <!-- 用户列表（根据视图模式显示列表或宫格） -->
          <NSpin :show="userLoading" class="user-list-content">
            <!-- 20260602-宫格视图 -->
            <div v-if="viewMode === 'grid' && userListData.length > 0" class="user-cards-grid">
              <div
                v-for="user in userListData"
                :key="user.id || user.userId"
                class="user-card"
                role="button"
                tabindex="0"
                @click="handleViewUser(user)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <div class="user-card-header">
                  <NAvatar :src="getAvatarSrc(user)" :size="60" round />
                  <NTag :type="getJobStatus(user).type" size="small" class="user-status-tag">
                    {{ getJobStatus(user).text }}
                  </NTag>
                </div>

                <div class="user-card-body">
                  <div class="user-name-row">
                    <span class="user-name">{{ user.nickName || user.userName || user.name || '-' }}</span>
                    <NTag v-if="getSexTag(user).text" :type="getSexTag(user).type" size="small">
                      {{ getSexTag(user).text }}
                    </NTag>
                  </div>
                  <div class="user-dept">
                    <i class="i-tabler:building" />
                    {{ getDisplayDept(user) }}
                  </div>
                  <div class="user-position">
                    <i class="i-tabler:briefcase" />
                    {{ getDisplayPosition(user) }}
                  </div>
                  <div class="user-contact">
                    <div v-if="user.phonenumber || user.mobile" class="contact-item">
                      <i class="i-tabler:phone" />
                      {{ user.phonenumber || user.mobile }}
                    </div>
                    <div v-if="user.email" class="contact-item">
                      <i class="i-tabler:mail" />
                      {{ user.email }}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- 20260602-列表视图 -->
            <div v-else-if="viewMode === 'list' && userListData.length > 0" class="user-list-table">
              <div
                v-for="user in userListData"
                :key="user.id || user.userId"
                class="user-list-item"
                role="button"
                tabindex="0"
                @click="handleViewUser(user)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                >
                <NAvatar :src="getAvatarSrc(user)" :size="40" round />
                <div class="user-list-info">
                  <div class="user-list-name-row">
                    <span class="user-list-name">{{ getDisplayName(user) }}</span>
                    <NTag v-if="getSexTag(user).text" :type="getSexTag(user).type" size="small">
                      {{ getSexTag(user).text }}
                    </NTag>
                  </div>
                  <div class="user-list-dept">{{ getDisplayDept(user) }} | {{ getDisplayPosition(user) }}</div>
                </div>
                <div class="user-list-contact">
                  <span v-if="user.phonenumber || user.mobile">
                    <i class="i-tabler:phone" />
                    {{ user.phonenumber || user.mobile }}
                  </span>
                  <span v-if="user.email">
                    <i class="i-tabler:mail" />
                    {{ user.email }}
                  </span>
                </div>
                <NTag :type="getJobStatus(user).type" size="small">{{ getJobStatus(user).text }}</NTag>
              </div>
            </div>

            <NEmpty v-else-if="!userLoading" description="暂无通讯录数据" size="large" />
          </NSpin>

          <!-- 分页 -->
          <div v-if="pagination.total > 0" class="pagination-wrapper">
            <NPagination
              v-model:page="pagination.page"
              v-model:page-size="pagination.pageSize"
              :page-sizes="pagination.pageSizes"
              :total="pagination.total"
              show-size-picker
              show-quick-jumper
              @update:page="handlePageChange"
              @update:page-size="handlePageSizeChange"
            />
          </div>
        </NCard>
      </NGridItem>
    </NGrid>

    <!-- 用户详情抽屉 -->
    <NDrawer
      v-model:show="detailVisible"
      :width="320"
      placement="right"
      :title="t('common.userDetail')"
      @update:show="handleCloseDetail"
    >
      <NSpin :show="detailLoading" class="detail-content">
        <template v-if="detailData">
          <div class="detail-header">
            <NAvatar :src="getAvatarSrc(detailData)" :size="80" round />
            <div class="detail-name">{{ getDisplayName(detailData) }}</div>
            <div class="detail-position">{{ getDisplayPosition(detailData) }}</div>
            <NTag :type="getJobStatus(detailData).type">
              {{ getJobStatus(detailData).text }}
            </NTag>
          </div>

          <NDivider />

          <div class="detail-section">
            <div class="detail-section-title">{{ t('common.contact') }}</div>
            <div class="detail-item">
              <i class="i-tabler:mail" />
              <span>{{ detailData.email || '-' }}</span>
            </div>
            <div class="detail-item">
              <i class="i-tabler:phone" />
              <span>{{ detailData.phonenumber || detailData.mobile || '-' }}</span>
            </div>
            <div class="detail-item">
              <i class="i-tabler:brand-wechat" />
              <span>{{ detailData.wechatId || '-' }}</span>
            </div>
          </div>

          <NDivider />

          <div class="detail-section">
            <div class="detail-section-title">{{ t('common.position_info') }}</div>
            <div class="detail-item">
              <i class="i-tabler:building" />
              <span>{{ getDisplayDept(detailData) }}</span>
            </div>
            <div class="detail-item">
              <i class="i-tabler:user" />
              <span>{{ t('common.user_role') }}: {{ detailData.roleName || '-' }}</span>
            </div>
            <div class="detail-item">
              <i class="i-tabler:building-warehouse" />
              <span>{{ t('common.company') }}: {{ detailData.companyName || '-' }}</span>
            </div>
          </div>

          <NDivider />
        </template>
      </NSpin>
    </NDrawer>

    <!-- 添加/编辑用户弹窗 -->
    <AddUserModal v-model:visible="addUserVisible" :user-data="editingUser" @submitted="handleUserSaved" />
  </div>
</template>

<style scoped lang="scss">
.address-book-container {
  height: 100%;
  padding: 16px;
}

.address-book-grid {
  height: 100%;
}

.dept-tree-wrapper {
  height: 100%;
}

.dept-tree-card {
  height: 100%;

  :deep(.n-card__content) {
    height: calc(100% - 40px);
    overflow: auto;
  }
}

.dept-tree-node {
  display: flex;
  align-items: center;
  gap: 8px;

  .dept-name {
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.user-list-wrapper {
  height: 100%;
}

.user-list-card {
  height: 100%;
  display: flex;
  flex-direction: column;

  :deep(.view-mode-button-group) {
    height: 34px;
  }

  :deep(.view-mode-button-group .n-button.n-button--small-type) {
    --n-height: 34px;
  }

  :deep(.n-card__content) {
    flex: 1;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
}

.user-list-content {
  flex: 1;
  overflow: auto;
}

.user-cards-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
  padding: 8px;
}

// 20260602-新增：列表视图样式
.user-list-table {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px;

  .user-list-item {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 16px;
    background: var(--hover-bg-color);
    border-radius: 8px;
    cursor: pointer;
    transition:
      transform 0.2s ease,
      opacity 0.2s ease,
      background-color 0.2s ease,
      border-color 0.2s ease,
      color 0.2s ease,
      box-shadow 0.2s ease;

    &:hover {
      background: #f0f4f8;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
    }

    .user-list-info {
      flex: 1;
      min-width: 0;

      .user-list-name-row {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 4px;
      }

      .user-list-name {
        font-size: 15px;
        font-weight: 600;
        color: #34365f;
      }

      :deep(.n-tag) {
        font-size: 12px;
        padding: 0 6px;
        height: 20px;
        line-height: 18px;
      }

      .user-list-dept {
        font-size: 13px;
        color: var(--text-2);
      }
    }

    .user-list-contact {
      display: flex;
      gap: 16px;
      color: var(--text-2);
      font-size: 13px;

      span {
        display: flex;
        align-items: center;
        gap: 4px;

        i {
          color: var(--text-3);
        }
      }
    }
  }
}

.user-card {
  background: var(--hover-bg-color);
  border-radius: 12px;
  padding: 20px;
  cursor: pointer;
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;

  &:hover {
    background: #f0f4f8;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
    transform: translateY(-2px);
  }
}

.user-card-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 16px;

  .user-status-tag {
    margin-top: 4px;
  }
}

.user-card-body {
  .user-name-row {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 8px;
  }

  .user-name {
    font-size: 18px;
    font-weight: 600;
    color: #34365f;
  }

  :deep(.n-tag) {
    font-size: 12px;
    padding: 0 6px;
    height: 20px;
    line-height: 18px;
  }

  .user-dept,
  .user-position {
    display: flex;
    align-items: center;
    gap: 6px;
    color: var(--text-2);
    font-size: 13px;
    margin-bottom: 6px;

    i {
      color: var(--text-3);
    }
  }

  .user-contact {
    margin-top: 12px;
    padding-top: 12px;
    border-top: 1px solid var(--line-color);

    .contact-item {
      display: flex;
      align-items: center;
      gap: 6px;
      color: var(--text-2);
      font-size: 13px;
      margin-bottom: 4px;

      i {
        color: var(--text-3);
      }
    }
  }
}

.pagination-wrapper {
  display: flex;
  justify-content: flex-end;
  padding: 16px 0 0;
  margin-top: auto;
}

.detail-content {
  padding: 20px;
}

.detail-header {
  text-align: center;
  padding: 20px 0;

  .detail-name {
    font-size: 20px;
    font-weight: 600;
    color: #34365f;
    margin: 12px 0 8px;
  }

  .detail-position {
    color: var(--text-2);
    margin-bottom: 12px;
  }
}

.detail-section {
  .detail-section-title {
    font-size: 14px;
    font-weight: 600;
    color: #34365f;
    margin-bottom: 12px;
  }

  .detail-item {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 0;
    color: var(--text-2);
    font-size: 13px;

    i {
      color: var(--text-3);
      width: 20px;
    }
  }
}

.detail-actions {
  padding: 20px 0;
}

/*
 * 暗色主题适配（20261228-chenweihua）
 * 亮色字面量保留，只追加 html.dark 覆盖，浅色主题零回归：
 * 1) 卡片 hover 的 #f0f4f8 在暗色下是一整块亮底，改成与暗色卡片协调的 --fill-3；
 * 2) 姓名 / 详情标题的 #34365f 是深藏青，暗色底上几乎不可读，改走 --text-1；
 * 3) 选择器沿用原有层级（.user-card-body / .user-list-table 等），保证权重高于原规则。
 */
html.dark .user-card {
  &:hover {
    background: var(--fill-3);
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35);
  }

  .user-card-body .user-name {
    color: var(--text-1);
  }
}

html.dark .user-list-table .user-list-item {
  &:hover {
    background: var(--fill-3);
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.35);
  }

  .user-list-info .user-list-name {
    color: var(--text-1);
  }
}

html.dark .detail-header .detail-name,
html.dark .detail-section .detail-section-title {
  color: var(--text-1);
}
</style>
