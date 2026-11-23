<script setup lang="ts">
/**
 * FlowEngine IM 创建群聊弹窗组件
 *
 * 【2026-08-08 重构】左侧成员选择区从「手写 NTree + fetchOrgTree」替换为
 *   复用 OrgCollapse 组件（与 AddGroupMemberDialog 完全一致），
 *   解决「按部门不显示」的问题：
 *   - 老版本 orgTree 永远是空数组（fetchOrgTree 从未被调用）
 *   - 老版本 deptUsers 不区分部门，全局扁平展示，无法按部门展开
 *
 * 新版行为：
 *   - 部门按 OrgCollapse 懒加载（点部门时调 /admin/userselector/list?deptId=xxx）
 *   - 选中事件由 OrgCollapse 通过 @select 触发，父组件 sync selectedMembers
 *   - 右侧"群聊人员"实时同步已选人员，支持单个移除
 *
 * @author chenweihua（重构 2026-08-08 by FlowEngine）
 */
import { computed, ref, watch } from 'vue';
import { NButton, NImage, NInput, NModal, NScrollbar, NSpin, NTree, useMessage } from 'naive-ui';
import { request } from '@/service/request';
import { fetchGetAppList } from '@/service/api/system/app-admin';
import { fileFolders } from '@/service/api/filemanager';
import { isOk } from '@/utils/response';
import type { FolderItem } from '@/types/api/filemanager';
// IM模块样式 - 与j前端 createGroup.vue 100% 对齐
import '../styles/im-module.scss';
import { resolveImAvatarUrl } from '../utils/media-url';
import { getCurrentUserId, getCurrentUserName, getCurrentUserPhoto } from '../utils/user-cache';
import OrgCollapse from './OrgCollapse.vue';
import ImEmpty from './ImEmpty.vue';

interface Props {
  visible: boolean;
  show?: boolean;
}

/** 群文件夹选择器使用的目录树节点（naive-ui NTree 结构） */
interface FolderTreeOption {
  key: string;
  label: string;
  children?: FolderTreeOption[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'update:show', value: boolean): void;
  (e: 'success', group: any): void;
}>();

const message = useMessage();

// ========== 响应式数据 ==========

/** 弹窗显示状态 */
const show = computed({
  get: () => props.show ?? props.visible,
  set: val => {
    emit('update:visible', val);
    emit('update:show', val);
  }
});

/** 群聊名称 */
const groupName = ref('');

/** 提交中状态 */
const submitLoading = ref(false);

/** 群应用名称 */
const groupAppName = ref('');

/** 顶部群应用名称 */
const topAppName = ref('');

/** 已选择的成员列表 */
const selectedMembers = ref<any[]>([]);

/** 已选 ID 集合（用于传给 OrgCollapse 同步回显勾选状态） */
const selectedIds = computed(() => selectedMembers.value.map(m => String(m.id)));

/** 当前用户 */
const currentUser = ref<{ id: string; name: string; avatar: string }>({
  id: getCurrentUserId(),
  name: getCurrentUserName(),
  avatar: getCurrentUserPhoto()
});

/** 群名占位符 */
const namePlaceholder = computed(() => {
  if (selectedMembers.value.length < 2) return '请输入群名';
  const names = selectedMembers.value.map(m => m.name).slice(0, 3);
  if (names.length <= 3) return `${names.join('、')}的群聊`;
  return `${names.join('、')}等${selectedMembers.value.length}人的群聊`;
});

/** 应用选择弹窗类型: 0-中部应用, 1-顶部应用 */
const appSelectType = ref(0);

/** 应用选择弹窗显示 */
const appSelectVisible = ref(false);

/** 应用搜索关键字 */
const appSearchKeyword = ref('');

/** 应用列表 */
const appList = ref<any[]>([]);

/** 应用列表加载状态 */
const appLoading = ref(false);

/** 已选中部应用列表 */
const selectedAppList = ref<any[]>([]);

/** 已选顶部应用列表 */
const selectedTopAppList = ref<any[]>([]);

/** 已选应用ID集合 */
const selectedAppIds = computed(() => new Set(selectedAppList.value.map(a => a.id)));

/** 已选顶部应用ID集合 */
const selectedTopAppIds = computed(() => new Set(selectedTopAppList.value.map(a => a.id)));

/** 已选择的群文件夹（来自文件管理目录树，只存 id + 名称） */
const selectedFolder = ref<{ id: string; name: string } | null>(null);

/** 群文件夹选择弹窗显示 */
const folderPickerVisible = ref(false);

/** 群文件夹目录树数据 */
const folderTreeData = ref<FolderTreeOption[]>([]);

/** 目录树加载状态 */
const folderLoading = ref(false);

/** 目录树当前选中的节点 key */
const folderSelectedKeys = ref<string[]>([]);

/** 目录树展开的节点 key（打开时默认展开一级目录） */
const folderExpandedKeys = ref<string[]>([]);

/** 过滤后的应用列表 */
const filteredAppList = computed(() => {
  if (!appSearchKeyword.value.trim()) return appList.value;
  const kw = appSearchKeyword.value.toLowerCase();
  return appList.value.filter(a => a.name?.toLowerCase().includes(kw));
});

// ========== API 请求 ==========

/**
 * 获取应用列表
 * 20261109 修复：原 /system/appinfo/list 后端不存在（应用管理页用的是
 * /sys/form/app/findSubscriptAppList），改为复用 app-admin 的服务方法，
 * 并把 appName/webIcon 归一化为选择器使用的 name/icon。
 */
async function fetchAppList() {
  appLoading.value = true;
  try {
    const res: any = await fetchGetAppList({ pageSize: 9999 });
    appList.value = normalizeAppList(res);
  } catch {
    appList.value = [];
  } finally {
    appLoading.value = false;
  }
}

/** 归一化应用数据，兼容数组 / { data: [] } / { data: { data: [] } } 三种解包形态 */
function normalizeAppList(res: any): any[] {
  let raw: any[] = [];
  if (Array.isArray(res)) {
    raw = res;
  } else if (Array.isArray(res?.data)) {
    raw = res.data;
  } else if (Array.isArray(res?.data?.data)) {
    raw = res.data.data;
  }
  return raw
    .filter((a: any) => a && a.id !== undefined && a.id !== null)
    .map((a: any) => ({
      id: a.id,
      name: a.appName || a.name || '',
      icon: a.webIcon || a.appIcon || a.icon || ''
    }));
}

// ========== 事件处理 ==========

/**
 * 切换成员选择（OrgCollapse @select 事件）
 * - 同样的 user 多次触发会切换"已选/未选"
 * - 不允许选中自己
 */
function toggleMember(user: any) {
  if (String(user.id) === String(currentUser.value.id)) return; // 不能选自己

  const index = selectedMembers.value.findIndex(m => String(m.id) === String(user.id));
  if (index === -1) {
    selectedMembers.value.push(user);
  } else {
    selectedMembers.value.splice(index, 1);
  }
}

/** 删除成员（右侧"群聊人员"列表里的 X） */
function removeMember(user: any) {
  const index = selectedMembers.value.findIndex(m => String(m.id) === String(user.id));
  if (index !== -1) {
    selectedMembers.value.splice(index, 1);
  }
}

/** 确认创建 */
async function handleSubmit() {
  if (selectedMembers.value.length < 2) {
    message.warning('群聊必须选择两位以上人员');
    return;
  }

  submitLoading.value = true;
  try {
    // 参数修复：V2 用 memberIds/memberNames 逗号分隔字符串（非 ids），并去掉 V2 不需要的 userName/userAvatar。
    const params: Record<string, any> = {
      groupName: groupName.value.trim() || namePlaceholder.value,
      memberIds: selectedMembers.value.map(m => m.id).join(','),
      memberNames: selectedMembers.value.map(m => m.name).join(',')
    };

    // 添加群应用参数（中部应用）：appListJson 存 id+name，群信息面板可直接渲染，无需再查应用列表
    if (selectedAppList.value.length > 0) {
      params.appListJson = JSON.stringify(selectedAppList.value.map(a => ({ id: a.id, name: a.name })));
      params.apps = selectedAppList.value.map(a => a.id).join(',');
    }

    // 添加顶部应用参数
    if (selectedTopAppList.value.length > 0) {
      params.topApps = selectedTopAppList.value.map(a => a.id).join(',');
    }

    // 群文件夹（文件管理目录）；后端建群接口未声明该参数时会忽略，不影响建群
    if (selectedFolder.value) {
      params.folderId = selectedFolder.value.id;
      params.folderName = selectedFolder.value.name;
    }

    // 20261109 修复：后端 /fe/im/group/create 使用 @RequestParam 接收参数，
    // 必须作为 query 参数提交，原 data(JSON body) 会导致 400 参数缺失、无法建群。
    const res = await request({
      url: '/fe/im/group/create',
      method: 'post',
      params
    });

    if (isOk(res)) {
      message.success('成功创建群聊');
      show.value = false;
      resetForm();
      // 归一化创建结果：后端通常返回 data.groupId，把 groupName 一并带上，
      // 方便调用方立即打开新群并让群出现在聊天列表（无需等待列表接口刷新）。
      const created = (res as any)?.data;
      const createdObj = created && typeof created === 'object' ? created : {};
      emit('success', {
        ...createdObj,
        id: createdObj.id ?? createdObj.groupId,
        groupId: createdObj.groupId ?? createdObj.id,
        name: params.groupName,
        groupName: params.groupName
      });

      // 刷新群聊列表
      const store = (window as any).$store;
      store?.dispatch?.('systemDesign/getGroupChatList');
    } else {
      message.error(res?.msg || res?.message || '创建群聊失败');
    }
  } catch (err: any) {
    message.error(err?.message || '创建群聊失败');
  } finally {
    submitLoading.value = false;
  }
}

/** 关闭弹窗 */
function handleClose() {
  show.value = false;
  resetForm();
}

/** 重置表单 */
function resetForm() {
  groupName.value = '';
  groupAppName.value = '';
  topAppName.value = '';
  selectedMembers.value = [];
  selectedAppList.value = [];
  selectedTopAppList.value = [];
  selectedFolder.value = null;
  folderTreeData.value = [];
  folderSelectedKeys.value = [];
}

// ========== 应用选择相关 ==========

/** 打开应用选择弹窗 */
function openAppSelect(type: number) {
  appSelectType.value = type;
  appSelectVisible.value = true;
  appSearchKeyword.value = '';
  fetchAppList();
}

/** 切换应用选择 */
function toggleApp(app: any) {
  if (appSelectType.value === 0) {
    // 中部应用
    const index = selectedAppList.value.findIndex(a => a.id === app.id);
    if (index === -1) {
      selectedAppList.value.push(app);
    } else {
      selectedAppList.value.splice(index, 1);
    }
  } else {
    // 顶部应用
    const index = selectedTopAppList.value.findIndex(a => a.id === app.id);
    if (index === -1) {
      selectedTopAppList.value.push(app);
    } else {
      selectedTopAppList.value.splice(index, 1);
    }
  }
}

/** 检查应用是否已选 */
function isAppSelected(appId: string | number): boolean {
  if (appSelectType.value === 0) {
    return selectedAppIds.value.has(appId);
  }
  return selectedTopAppIds.value.has(appId);
}

/** 移除已选应用 */
function removeApp(app: any, type: number) {
  if (type === 0) {
    const index = selectedAppList.value.findIndex(a => a.id === app.id);
    if (index !== -1) {
      selectedAppList.value.splice(index, 1);
    }
  } else {
    const index = selectedTopAppList.value.findIndex(a => a.id === app.id);
    if (index !== -1) {
      selectedTopAppList.value.splice(index, 1);
    }
  }
}

/** 获取头像 URL（无头像返回空串，由模板 v-if 控制不渲染图片） */
function getAvatarUrl(user: any): string {
  const avatar = user.avatar || user.photo || '';
  return avatar ? resolveImAvatarUrl(avatar) : '';
}

/** 是否存在真实头像（有才显示，没有就不显示图片） */
function hasAvatar(user: any): boolean {
  return Boolean(user.avatar || user.photo);
}

// ========== 群文件夹选择 ==========

/** 打开群文件夹选择器（每次打开重新拉取目录，保证目录是最新的） */
async function openFolderPicker() {
  folderPickerVisible.value = true;
  folderSelectedKeys.value = selectedFolder.value ? [selectedFolder.value.id] : [];
  folderLoading.value = true;
  try {
    const res: any = await fileFolders();
    // 兼容拦截器已解包为数组、或仍包一层 { data: [] } 两种形态
    const list: FolderItem[] = Array.isArray(res) ? res : (res?.data ?? []);
    folderTreeData.value = buildFolderTree(list);
    folderExpandedKeys.value = folderTreeData.value.map(node => node.key);
  } catch {
    folderTreeData.value = [];
  } finally {
    folderLoading.value = false;
  }
}

/** 把文件管理的扁平目录列表构造成 NTree 需要的树结构 */
function buildFolderTree(list: FolderItem[]): FolderTreeOption[] {
  const nodeMap = new Map<string, FolderTreeOption>();
  list.forEach(item => {
    if (item?.id === undefined || item?.id === null) return;
    nodeMap.set(String(item.id), { key: String(item.id), label: item.fileName || '未命名文件夹', children: [] });
  });

  const roots: FolderTreeOption[] = [];
  list.forEach(item => {
    if (item?.id === undefined || item?.id === null) return;
    const node = nodeMap.get(String(item.id));
    if (!node) return;
    const parent =
      item.fileParentId === undefined || item.fileParentId === null ? null : nodeMap.get(String(item.fileParentId));
    if (parent) parent.children!.push(node);
    else roots.push(node);
  });

  // 同级按名称排序，避免后端返回顺序变化造成节点跳位
  const sortNodes = (nodes: FolderTreeOption[]) => {
    nodes.sort((a, b) => a.label.localeCompare(b.label, 'zh-Hans-CN'));
    nodes.forEach(n => n.children && sortNodes(n.children));
  };
  sortNodes(roots);
  return roots;
}

/** 确认选择当前高亮的文件夹 */
function confirmFolderPick() {
  const key = folderSelectedKeys.value[0];
  if (!key) {
    message.warning('请选择文件夹');
    return;
  }
  const node = findFolderNode(folderTreeData.value, key);
  if (!node) return;
  selectedFolder.value = { id: node.key, name: node.label };
  folderPickerVisible.value = false;
}

/** 在目录树中按 key 查找节点（NTree 选中项只回传 key） */
function findFolderNode(nodes: FolderTreeOption[], key: string): FolderTreeOption | null {
  for (const node of nodes) {
    if (node.key === key) return node;
    if (node.children?.length) {
      const found = findFolderNode(node.children, key);
      if (found) return found;
    }
  }
  return null;
}

/** 清除已选群文件夹 */
function clearFolder() {
  selectedFolder.value = null;
}

/** 获取应用图标（相对路径补 / 前缀，绝对地址直接使用） */
function getAppIcon(app: any): string {
  const icon = app.icon || app.appIcon || '';
  if (!icon) return '/image/touxiang.svg';
  if (/^https?:\/\//i.test(icon)) return icon;
  return `/${icon.replace(/^\//, '')}`;
}

// ========== 监听器 ==========

/** 监听弹窗打开 */
watch(
  () => props.visible,
  val => {
    if (val) {
      resetForm();
      // 添加自己到已选列表（创建群必须包含自己）
      if (currentUser.value.id) {
        selectedMembers.value = [
          {
            id: currentUser.value.id,
            name: currentUser.value.name,
            avatar: currentUser.value.avatar,
            photo: currentUser.value.avatar
          }
        ];
      }
    }
  }
);
</script>

<template>
  <NModal
    v-model:show="show"
    preset="card"
    title="新建群聊"
    :width="930"
    :mask-closable="false"
    style="max-width: 930px"
    @close="handleClose"
  >
    <div class="create-group-container">
      <!-- 左侧：成员选择区（OrgCollapse，与 AddGroupMemberDialog 同源） -->
      <div class="left-sider">
        <OrgCollapse is-select :disabled-me="true" :selected-ids="selectedIds" @select="toggleMember" />
      </div>

      <!-- 右侧：群信息填写区 -->
      <div class="right-sider">
        <!-- 群名称 -->
        <div class="form-item">
          <NInput v-model:value="groupName" :placeholder="namePlaceholder" clearable />
        </div>

        <!-- 群聊成员（实时显示已选人员） -->
        <div class="selected-section">
          <div class="selected-header">
            <span>群聊人员</span>
            <span class="selected-count">
              已选
              <strong>{{ selectedMembers.length }}</strong>
              个联系人
            </span>
          </div>
          <NScrollbar style="max-height: 220px">
            <div class="selected-list">
              <div v-for="user in selectedMembers" :key="user.id" class="selected-item">
                <NImage
                  v-if="hasAvatar(user)"
                  :src="getAvatarUrl(user)"
                  width="28"
                  height="28"
                  :img-props="{ style: 'border-radius: 4px;' }"
                />
                <span class="selected-name">
                  {{ user.name }}
                  <span v-if="String(user.id) === String(currentUser.id)" class="self-tag">（我）</span>
                </span>
                <i
                  v-if="String(user.id) !== String(currentUser.id)"
                  class="remove-btn i-carbon-close"
                  @click="removeMember(user)"
                />
              </div>
              <ImEmpty v-if="selectedMembers.length === 0" text="请从左侧选择成员" size="small" />
            </div>
          </NScrollbar>
        </div>

        <!-- 群应用配置 -->
        <div class="app-section">
          <!-- 中部应用 -->
          <div class="app-item">
            <div class="app-label">
              <span>中部应用</span>
              <NButton text type="primary" size="small" @click="openAppSelect(0)">+ 添加应用</NButton>
            </div>
            <div class="selected-apps">
              <div v-for="app in selectedAppList" :key="app.id" class="app-tag">
                <img v-if="app.icon" :src="getAppIcon(app)" class="app-icon" alt="" />
                <span>{{ app.name }}</span>
                <i class="i-carbon-close" @click="removeApp(app, 0)" />
              </div>
              <span v-if="selectedAppList.length === 0" class="app-placeholder">未选择应用</span>
            </div>
          </div>

          <!-- 顶部应用 -->
          <div class="app-item">
            <div class="app-label">
              <span>顶部应用</span>
              <NButton text type="primary" size="small" @click="openAppSelect(1)">+ 添加应用</NButton>
            </div>
            <div class="selected-apps">
              <div v-for="app in selectedTopAppList" :key="app.id" class="app-tag top-app">
                <img v-if="app.icon" :src="getAppIcon(app)" class="app-icon" alt="" />
                <span>{{ app.name }}</span>
                <i class="i-carbon-close" @click="removeApp(app, 1)" />
              </div>
              <span v-if="selectedTopAppList.length === 0" class="app-placeholder">未选择应用</span>
            </div>
          </div>

          <!-- 群文件夹：从文件管理目录树中选一个文件夹作为群共享目录 -->
          <div class="app-item">
            <div class="app-label">
              <span>群文件夹</span>
              <NButton text type="primary" size="small" @click="openFolderPicker">+ 选择文件夹</NButton>
            </div>
            <div class="selected-apps">
              <div v-if="selectedFolder" class="app-tag folder-tag">
                <i class="app-icon i-carbon-folder" />
                <span>{{ selectedFolder.name }}</span>
                <i class="i-carbon-close" @click="clearFolder" />
              </div>
              <span v-else class="app-placeholder">未选择文件夹</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 应用选择弹窗 -->
      <NModal
        v-model:show="appSelectVisible"
        preset="card"
        :title="appSelectType === 0 ? '选择中部应用' : '选择顶部应用'"
        :width="400"
        style="max-width: 400px"
      >
        <div class="app-select-modal">
          <div class="app-search-box">
            <NInput v-model:value="appSearchKeyword" placeholder="搜索应用" clearable size="small">
              <template #prefix>
                <i class="i-carbon-search" />
              </template>
            </NInput>
          </div>
          <NSpin :show="appLoading">
            <div class="app-list">
              <div
                v-for="app in filteredAppList"
                :key="app.id"
                class="app-select-item"
                :class="{ 'is-selected': isAppSelected(app.id) }"
                role="button"
                tabindex="0"
                @click="toggleApp(app)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <img v-if="app.icon" :src="getAppIcon(app)" class="app-select-icon" alt="" />
                <span class="app-select-name">{{ app.name }}</span>
                <i v-if="isAppSelected(app.id)" class="check-icon i-carbon-checkmark" />
              </div>
              <ImEmpty v-if="filteredAppList.length === 0" text="未找到应用" size="small" />
            </div>
          </NSpin>
        </div>
      </NModal>

      <!-- 群文件夹选择弹窗：只列文件管理中的目录，选中后回填到「群文件夹」 -->
      <NModal
        v-model:show="folderPickerVisible"
        preset="card"
        title="选择群文件夹"
        :width="440"
        style="max-width: 440px"
      >
        <NSpin :show="folderLoading">
          <NScrollbar style="max-height: 320px">
            <div class="folder-tree">
              <NTree
                v-if="folderTreeData.length > 0"
                v-model:selected-keys="folderSelectedKeys"
                v-model:expanded-keys="folderExpandedKeys"
                block-line
                selectable
                :data="folderTreeData"
              />
              <ImEmpty v-else text="暂无可选文件夹" size="small" />
            </div>
          </NScrollbar>
        </NSpin>
        <template #footer>
          <div class="dialog-footer">
            <NButton @click="folderPickerVisible = false">取消</NButton>
            <NButton type="primary" :disabled="folderSelectedKeys.length === 0" @click="confirmFolderPick">
              确定
            </NButton>
          </div>
        </template>
      </NModal>
    </div>

    <!-- 底部操作区：确定即创建群聊 -->
    <template #footer>
      <div class="dialog-footer">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" :loading="submitLoading" @click="handleSubmit">确定</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.create-group-container {
  display: grid;
  grid-template-columns: 290px 1fr;
  gap: 20px;
  min-height: 500px;
  max-height: 600px;
}

/* 底部操作区 */
.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

/* 左侧成员选择区 */
.left-sider {
  display: flex;
  flex-direction: column;
  border-right: 1px solid var(--line-color);
  padding-right: 16px;
  overflow: hidden;
}

/* 右侧群信息区 */
.right-sider {
  display: flex;
  flex-direction: column;
  padding-left: 4px;
  overflow-y: auto;
}

.form-item {
  padding: 12px 0;
  border-bottom: 1px solid var(--line-color);
}

.selected-section {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 12px 0;
  border-bottom: 1px solid var(--line-color);
}

.selected-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-bottom: 8px;
  font-size: 13px;
}

.selected-count {
  font-size: 12px;
  color: var(--text-3);
}

.selected-count strong {
  color: rgb(var(--primary-color));
}

.selected-list {
  display: flex;
  flex-direction: column;
}

.selected-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 4px;
  border-radius: 4px;
  transition: background-color 0.15s;
}

.selected-item:hover {
  background: var(--hover-bg-color);
}

.selected-name {
  flex: 1;
  font-size: 13px;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.self-tag {
  color: var(--text-3);
  font-size: 12px;
}

.remove-btn {
  font-size: 14px;
  color: var(--text-3);
  cursor: pointer;
  padding: 4px;
  transition: color 0.15s;
}

.remove-btn:hover {
  color: #ff4d4f;
}

/* 群应用配置样式 */
.app-section {
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px dashed var(--line-color);
}

.app-item {
  margin-bottom: 12px;
}

.app-label {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12px;
  color: var(--text-2);
  margin-bottom: 8px;
}

.selected-apps {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  min-height: 32px;
  padding: 8px;
  background: var(--hover-bg-color);
  border-radius: 4px;
}

.app-tag {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--line-color);
  border-radius: 4px;
  font-size: 12px;
  color: var(--text-1);
}

.app-tag.top-app {
  background: #fff7e6;
  border-color: #ffd591;
}

.app-tag .app-icon {
  width: 16px;
  height: 16px;
  border-radius: 2px;
}

.app-tag .i-carbon-close {
  font-size: 10px;
  cursor: pointer;
  color: var(--text-3);
  margin-left: 2px;
}

.app-tag .i-carbon-close:hover {
  color: #ff4d4f;
}

.app-placeholder {
  font-size: 12px;
  color: var(--text-3);
}

/* 群文件夹标签 */
.app-tag.folder-tag {
  background: #e8f4ff;
  border-color: #b7dcff;
}

/* 群文件夹选择树 */
.folder-tree {
  min-height: 120px;
  padding: 4px;
}

/* 应用选择弹窗样式 */
.app-select-modal {
  display: flex;
  flex-direction: column;
  max-height: 400px;
}

.app-search-box {
  margin-bottom: 12px;
}

.app-list {
  max-height: 340px;
  overflow-y: auto;
}

.app-select-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 8px;
  border-radius: 4px;
  cursor: pointer;
  transition: background-color 0.15s;
}

.app-select-item:hover {
  background: var(--hover-bg-color);
}

.app-select-item.is-selected {
  background: rgb(var(--primary-color) / 0.06);
}

.app-select-icon {
  width: 24px;
  height: 24px;
  border-radius: 4px;
}

.app-select-name {
  flex: 1;
  font-size: 13px;
  color: var(--text-1);
}

.check-icon {
  font-size: 16px;
  color: rgb(var(--primary-color));
}
</style>
