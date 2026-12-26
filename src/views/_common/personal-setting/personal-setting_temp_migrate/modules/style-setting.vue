<script setup lang="ts">
/**
 * 样式设置组件
 * 功能完全对齐j前端Style.vue
 * - 用户统一的肤色设置（名称、生效用户、生效部门）
 * - 新建流程样式（列表样式、图标应用/块应用）
 * - 工作应用样式（列表样式、长方形样式、块应用）
 * - 菜单折叠样式（自带上边框、列表模式/图标应用/块应用 + 折叠图标上传 + 菜单位置配置）
 * @performance shallowRef/shallowReactive优化、loading骨架屏、防重复提交
 */
import { onMounted, reactive, ref, shallowRef } from 'vue';
import {
  NAvatar,
  NButton,
  NCard,
  NDivider,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NImage,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NTag,
  NUpload,
  useDialog,
  useMessage
} from 'naive-ui';
import {
  fetchDeleteSkinConfig,
  fetchGetStyleConfig,
  fetchSaveSkinConfig,
  fetchSaveStyleConfig
} from '@/service/api/system/personal-setting';
import { $t } from '@/locales';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import DeptSelectorModal from '@/components/DeptSelectorModal.vue';
import type { DeptItem as ModalDeptItem } from '@/components/DeptSelectorModal.vue';
import { getSessionToken } from '@/utils/auth/tokenStore';

// design 版 UserSelector 确认回调的用户项契约
type SelectorUser = NonNullable<Parameters<InstanceType<typeof UserSelector>['show']>[0]>[number];

defineOptions({
  name: 'StyleSetting'
});

const message = useMessage();

// 加载状态
const loading = ref(false);
const saving = ref(false);

// 样式配置数据
interface StyleConfig {
  id?: string | number;
  flowCss?: string;
  workCss?: string;
  menuCss?: string;
  menuWidth?: number;
  collapseIcon?: string;
  menuAddress?: string;
  menuAddressMargin?: string;
  menuAddressValue?: number;
  menuAddressSuffix?: string;
}

interface UserItem {
  id: number;
  name: string;
  userId?: number;
  photo?: string;
  nickName?: string;
  userName?: string;
  deptName?: string;
}

interface DeptItem {
  id: number;
  key: number;
  title: string;
  name?: string;
  deptId?: number;
  deptName?: string;
}

interface SkinItem {
  id?: string | number;
  name: string;
  useMemberList: UserItem[];
  departmentList: DeptItem[];
}

// 样式配置
const styleConfig = reactive<StyleConfig>({
  flowCss: '1',
  workCss: '1',
  menuCss: '1',
  menuWidth: 200,
  collapseIcon: '',
  menuAddress: '1',
  menuAddressMargin: '1',
  menuAddressValue: 0,
  menuAddressSuffix: '1'
});

// 用户统一的肤色列表
const skinList = shallowRef<SkinItem[]>([]);

// 新建流程样式选项
const flowCssOptions = [
  { label: () => $t('page.personalSetting.style.flowCssList'), value: '1' },
  { label: () => $t('page.personalSetting.style.flowCssIcon'), value: '2' },
  { label: () => $t('page.personalSetting.style.flowCssBlock'), value: '3' }
];

// 工作应用样式选项
const workCssOptions = [
  { label: () => $t('page.personalSetting.style.workCssList'), value: '1' },
  { label: () => $t('page.personalSetting.style.workCssRect'), value: '2' },
  { label: () => $t('page.personalSetting.style.workCssBlock'), value: '3' }
];

// 菜单折叠样式选项
const menuCssOptions = [
  { label: () => $t('page.personalSetting.style.menuCssDropdown'), value: '1' },
  { label: () => $t('page.personalSetting.style.menuCssList'), value: '2' },
  { label: () => $t('page.personalSetting.style.menuCssIcon'), value: '3' },
  { label: () => $t('page.personalSetting.style.menuCssBlock'), value: '4' }
];

// 菜单位置选项
const menuAddressOptions = [
  { label: () => $t('page.personalSetting.style.menuAlignLeft'), value: '1' },
  { label: () => $t('page.personalSetting.style.menuAlignRight'), value: '2' }
];

// 菜单边距选项
const menuAddressMarginOptions = [
  { label: () => $t('page.personalSetting.style.menuMarginLeft'), value: '1' },
  { label: () => $t('page.personalSetting.style.menuMarginRight'), value: '2' }
];

// 菜单边距单位选项
const menuAddressSuffixOptions = [
  { label: 'px', value: '1' },
  { label: 'rem', value: '2' },
  { label: 'vw', value: '3' }
];

// 用户/部门选择器
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const deptSelectorVisible = ref(false);
const currentSkinIndex = ref(0);

// 打开用户选择器
function openUserSelector(index: number) {
  currentSkinIndex.value = index;
  const preselected = (skinList.value[index]?.useMemberList || []).map(u => ({
    id: u.id,
    name: u.nickName || u.userName || u.name || '',
    photo: u.photo
  }));
  userSelectorRef.value?.show(preselected);
}

// 打开部门选择器
function openDeptSelector(index: number) {
  currentSkinIndex.value = index;
  deptSelectorVisible.value = true;
}

// 用户选择确认（本地 SkinItem 契约）
function handleUserConfirm(users: UserItem[]) {
  if (skinList.value[currentSkinIndex.value]) {
    skinList.value[currentSkinIndex.value].useMemberList = users.map(u => ({
      ...u,
      name: u.nickName || u.userName || u.name || '',
      id: u.userId || u.id
    }));
  }
}

// UserSelector 事件载荷为 design 组件用户项，边界适配后复用本地处理
function handleUserSelectorConfirm(users: SelectorUser[]) {
  handleUserConfirm(users as unknown as UserItem[]);
}

// 部门选择器回显值：本地 DeptItem 与组件导出的 DeptItem 主键类型不同，边界转换
function getDeptModelValue(): ModalDeptItem[] {
  return (skinList.value[currentSkinIndex.value]?.departmentList || []) as unknown as ModalDeptItem[];
}

// 部门选择确认（组件契约 -> 本地 SkinItem 契约）
function handleDeptConfirm(depts: ModalDeptItem[]) {
  if (skinList.value[currentSkinIndex.value]) {
    skinList.value[currentSkinIndex.value].departmentList = depts.map(d => ({
      ...d,
      key: d.deptId || d.id,
      title: d.deptName || d.name || ''
    })) as unknown as DeptItem[];
  }
}

// 肤色列表操作
function addSkinItem() {
  skinList.value.push({
    name: '',
    useMemberList: [],
    departmentList: []
  });
}

function removeSkinItem(index: number, id?: string | number) {
  if (id) {
    fetchDeleteSkinConfig(id).then(({ error }) => {
      if (!error) {
        skinList.value.splice(index, 1);
        message.success($t('common.deleteSuccess'));
      }
    });
  } else {
    skinList.value.splice(index, 1);
  }
}

// 加载数据
async function loadData() {
  loading.value = true;
  try {
    const { error, data } = await fetchGetStyleConfig();
    if (error || !data) return;

    // 填充样式配置
    Object.assign(styleConfig, {
      id: (data as any).id,
      flowCss: (data as any).flowCss || '1',
      workCss: (data as any).workCss || '1',
      menuCss: (data as any).menuCss || '1',
      menuWidth: (data as any).menuWidth || 200,
      collapseIcon: (data as any).collapseIcon || '',
      menuAddress: (data as any).menuAddress || '1',
      menuAddressMargin: (data as any).menuAddressMargin || '1',
      menuAddressValue: (data as any).menuAddressValue || 0,
      menuAddressSuffix: (data as any).menuAddressSuffix || '1'
    });

    // 填充肤色列表
    const cssSettinList = (data as any).cssSettinList;
    if (cssSettinList && cssSettinList.length > 0) {
      skinList.value = cssSettinList.map((item: any) => ({
        id: item.id,
        name: item.name || '',
        useMemberList: (item.useMemberList || []).map((u: any) => ({
          id: u.id || u.userId,
          name: u.userName || u.nickName || u.name || '',
          userId: u.userId,
          photo: u.photo,
          nickName: u.nickName,
          userName: u.userName
        })),
        departmentList: (item.departmentList || []).map((d: any) => ({
          id: d.departmentId,
          key: d.departmentId,
          title: d.departmentName || d.title || '',
          deptId: d.departmentId,
          deptName: d.departmentName
        }))
      }));
    } else {
      skinList.value = [{ name: '', useMemberList: [], departmentList: [] }];
    }
  } catch (err) {
    console.error('加载样式配置失败', err);
    skinList.value = [{ name: '', useMemberList: [], departmentList: [] }];
  } finally {
    loading.value = false;
  }
}

// 保存方法
async function handleSaveSkin(item: SkinItem, index: number) {
  if (!item.name) {
    message.warning($t('page.personalSetting.style.skinNameRequired'));
    return;
  }
  saving.value = true;
  try {
    const userList = item.useMemberList.map(u => ({
      userId: u.id,
      userName: u.name || u.nickName || u.userName || ''
    }));
    const deptList = item.departmentList.map(d => ({
      departmentId: d.key || d.id
    }));

    const { error } = await fetchSaveSkinConfig({
      id: item.id,
      name: item.name,
      useMemberList: userList,
      departmentList: deptList
    });

    if (!error) {
      message.success($t('common.saveSuccess'));
      loadData();
    }
  } finally {
    saving.value = false;
  }
}

async function handleSaveStyle() {
  saving.value = true;
  try {
    const { error } = await fetchSaveStyleConfig({
      id: styleConfig.id,
      flowCss: styleConfig.flowCss,
      workCss: styleConfig.workCss
    });
    if (!error) {
      message.success($t('common.saveSuccess'));
    }
  } finally {
    saving.value = false;
  }
}

async function handleSaveMenu() {
  saving.value = true;
  try {
    const { error } = await fetchSaveStyleConfig({
      id: styleConfig.id,
      menuCss: styleConfig.menuCss,
      menuWidth: styleConfig.menuWidth,
      collapseIcon: styleConfig.collapseIcon,
      menuAddress: styleConfig.menuAddress,
      menuAddressMargin: styleConfig.menuAddressMargin,
      menuAddressValue: styleConfig.menuAddressValue,
      menuAddressSuffix: styleConfig.menuAddressSuffix
    });
    if (!error) {
      message.success($t('common.saveSuccess'));
    }
  } finally {
    saving.value = false;
  }
}

// 折叠图标上传
function handleIconUpload({ file }: { file: any }) {
  if (file.status === 'uploading') return;

  if (file.status === 'finished') {
    if (file.response?.code === 0) {
      styleConfig.collapseIcon = file.response.data.url;
      message.success($t('common.saveSuccess'));
    } else {
      message.error(file.response?.message || $t('common.error'));
    }
  }
  return false;
}

function handleIconPreview() {
  if (styleConfig.collapseIcon) {
    window.open(styleConfig.collapseIcon, '_blank');
  }
}

function handleDeleteIcon() {
  styleConfig.collapseIcon = '';
}

// 移除用户/部门
function removeUser(index: number, userIndex: number) {
  skinList.value[index].useMemberList.splice(userIndex, 1);
}

function removeDept(index: number, deptIndex: number) {
  skinList.value[index].departmentList.splice(deptIndex, 1);
}

// 生命同期
onMounted(() => {
  loadData();
});
</script>

<template>
  <NSpin :show="loading">
    <!-- 用户统一肤色设置 -->
    <NCard :bordered="false" size="small" class="mb-16px">
      <template #header>
        <span class="text-16px font-500">{{ $t('page.personalSetting.style.userSkinTitle') }}</span>
      </template>

      <div v-for="(item, index) in skinList" :key="index" class="skin-item-card mb-16px">
        <NGrid :cols="3" :x-gap="24" :y-gap="16">
          <NGi>
            <NFormItem :label="$t('page.personalSetting.style.skinName')">
              <NInput v-model:value="item.name" :placeholder="$t('page.personalSetting.style.skinNamePlaceholder')" />
            </NFormItem>
          </NGi>
          <NGi :span="2">
            <NFormItem :label="$t('page.personalSetting.style.effectiveUsers')">
              <NSpace :size="12" align="center" :wrap="true">
                <div v-for="(user, userIndex) in item.useMemberList" :key="user.id" class="user-tag-item">
                  <NAvatar :size="32" :src="user.photo" round />
                  <span class="user-tag-name">{{ user.nickName || user.userName || user.name }}</span>
                  <NButton quaternary circle size="tiny" @click="removeUser(index, userIndex)">
                    <template #icon><span class="i-tabler-x" /></template>
                  </NButton>
                </div>
                <NButton size="small" @click="openUserSelector(index)">
                  <template #icon><span class="i-ant-design-plus-outlined" /></template>
                </NButton>
              </NSpace>
            </NFormItem>
          </NGi>
          <NGi :span="3">
            <NFormItem :label="$t('page.personalSetting.style.effectiveDepts')">
              <NSpace :size="12" align="center" :wrap="true">
                <NTag
                  v-for="(dept, deptIndex) in item.departmentList"
                  :key="dept.key || dept.id"
                  closable
                  @close="removeDept(index, deptIndex)"
                >
                  {{ dept.title || dept.deptName }}
                </NTag>
                <NButton size="small" @click="openDeptSelector(index)">
                  <template #icon><span class="i-ant-design-plus-outlined" /></template>
                </NButton>
              </NSpace>
            </NFormItem>
          </NGi>
        </NGrid>
        <div class="skin-actions">
          <NSpace>
            <NButton type="primary" size="small" :loading="saving" @click="handleSaveSkin(item, index)">
              {{ $t('common.save') }}
            </NButton>
            <NButton size="small" @click="addSkinItem">
              <template #icon><span class="i-ant-design-plus-outlined" /></template>
            </NButton>
            <NButton v-if="skinList.length > 1" size="small" type="error" @click="removeSkinItem(index, item.id)">
              <template #icon><span class="i-ant-design-minus-outlined" /></template>
            </NButton>
          </NSpace>
        </div>
      </div>

      <div v-if="skinList.length === 0" class="p-24px text-center">
        <NButton type="primary" @click="addSkinItem">
          <template #icon><span class="i-ant-design-plus-outlined" /></template>
          {{ $t('page.personalSetting.style.addSkin') }}
        </NButton>
      </div>
    </NCard>

    <!-- 新建流程样式 & 工作应用样式 -->
    <NCard :bordered="false" size="small" class="mb-16px">
      <template #header>
        <span class="text-16px font-500">{{ $t('page.personalSetting.style.appStyleTitle') }}</span>
      </template>
      <NGrid :cols="2" :x-gap="24" :y-gap="16">
        <NGi>
          <NFormItem :label="$t('page.personalSetting.style.flowCss')">
            <NSelect v-model:value="styleConfig.flowCss" :options="flowCssOptions" style="width: 200px" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.style.workCss')">
            <NSelect v-model:value="styleConfig.workCss" :options="workCssOptions" style="width: 200px" />
          </NFormItem>
        </NGi>
      </NGrid>
      <div class="mt-16px">
        <NButton type="primary" :loading="saving" @click="handleSaveStyle">
          {{ $t('common.save') }}
        </NButton>
      </div>
    </NCard>

    <!-- 菜单折叠样式 -->
    <NCard :bordered="false" size="small" class="mb-16px">
      <template #header>
        <span class="text-16px font-500">{{ $t('page.personalSetting.style.menuCollapseTitle') }}</span>
      </template>

      <NGrid :cols="2" :x-gap="24" :y-gap="16">
        <NGi>
          <NFormItem :label="$t('page.personalSetting.style.menuCss')">
            <NSelect v-model:value="styleConfig.menuCss" :options="menuCssOptions" style="width: 200px" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.style.menuWidth')">
            <NInputNumber
              v-model:value="styleConfig.menuWidth"
              :min="0"
              :precision="0"
              :show-button="false"
              class="w-100px"
            >
              <template #suffix>px</template>
            </NInputNumber>
          </NFormItem>
        </NGi>
      </NGrid>

      <NDivider>{{ $t('page.personalSetting.style.collapseIcon') }}</NDivider>

      <NFormItem :label="$t('page.personalSetting.style.collapseIcon')">
        <div class="collapse-icon-upload">
          <NUpload
            action="/api/flow/FileUploadServer/uploadFile"
            :headers="{ userAccessToken: getSessionToken() }"
            :data="{ direName: 'style' }"
            :show-file-list="false"
            accept="image/jpeg,image/png"
            :custom-request="handleIconUpload as any"
            @before-upload="
              (options: any) => {
                const file = options.file;
                const isJpgOrPng = file.type === 'image/jpeg' || file.type === 'image/png';
                if (!isJpgOrPng) {
                  message.warning('只能上传 JPG/PNG 图片');
                  return false;
                }
                const isLt256k = file.size / 1024 < 256;
                if (!isLt256k) {
                  message.warning('图片不能超过 256KB');
                  return false;
                }
                return true;
              }
            "
          >
            <div v-if="styleConfig.collapseIcon" class="icon-preview">
              <img :src="styleConfig.collapseIcon" alt="collapse-icon" />
              <div class="icon-mask">
                <NButton size="tiny" quaternary @click.stop="handleIconPreview">
                  <template #icon><span class="i-tabler-eye" /></template>
                </NButton>
                <NPopconfirm @positive-click="handleDeleteIcon">
                  <template #trigger>
                    <NButton size="tiny" quaternary type="error" :aria-label="$t('common.ariaLabel.delete')">
                      <template #icon><span class="i-tabler-trash" /></template>
                    </NButton>
                  </template>
                  {{ $t('common.confirmDelete') }}
                </NPopconfirm>
              </div>
            </div>
            <div v-else class="icon-placeholder">
              <span class="i-tabler-plus" />
            </div>
          </NUpload>
        </div>
      </NFormItem>

      <NDivider>{{ $t('page.personalSetting.style.menuPosition') }}</NDivider>

      <NGrid :cols="4" :x-gap="16" :y-gap="16">
        <NGi>
          <NFormItem :label="$t('page.personalSetting.style.menuAlign')">
            <NSelect v-model:value="styleConfig.menuAddress" :options="menuAddressOptions" style="width: 120px" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.style.menuMargin')">
            <NSelect
              v-model:value="styleConfig.menuAddressMargin"
              :options="menuAddressMarginOptions"
              style="width: 120px"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.style.menuMarginValue')">
            <NInputNumber
              v-model:value="styleConfig.menuAddressValue"
              :min="0"
              :precision="0"
              :show-button="false"
              class="w-80px"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.style.menuMarginUnit')">
            <NSelect
              v-model:value="styleConfig.menuAddressSuffix"
              :options="menuAddressSuffixOptions"
              style="width: 80px"
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <div class="mt-16px">
        <NButton type="primary" :loading="saving" @click="handleSaveMenu">
          {{ $t('common.save') }}
        </NButton>
      </div>
    </NCard>

    <!-- 用户选择器 -->
    <UserSelector ref="userSelectorRef" :limit="0" @confirm="handleUserSelectorConfirm" />

    <!-- 部门选择器 -->
    <DeptSelectorModal
      v-model:visible="deptSelectorVisible"
      :model-value="getDeptModelValue()"
      :limit="0"
      @confirm="handleDeptConfirm"
    />
  </NSpin>
</template>

<style scoped>
.skin-item-card {
  border: 1px dashed var(--border-color, #d9d9d9);
  background: #f8fcff;
  padding: 20px 16px;
  border-radius: 8px;
}

.skin-actions {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--border-color, #d9d9d9);
}

.user-tag-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 8px;
  background: rgb(var(--primary-color) / 0.06);
  border-radius: 20px;
}

.user-tag-name {
  max-width: 80px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.collapse-icon-upload {
  display: inline-block;
}

.collapse-icon-upload :deep(.n-upload) {
  --n-color: var(--fill-3);
}

.icon-preview {
  position: relative;
  width: 55px;
  height: 55px;
  border-radius: 4px;
  overflow: hidden;
  cursor: pointer;
}

.icon-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.icon-mask {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  opacity: 0;
  transition: opacity 0.2s;
}

.icon-preview:hover .icon-mask {
  opacity: 1;
}

.icon-placeholder {
  width: 55px;
  height: 55px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px dashed var(--border-color, #d9d9d9);
  border-radius: 4px;
  color: var(--text-3);
  font-size: 20px;
  cursor: pointer;
}

.icon-placeholder:hover {
  border-color: var(--primary-color, #1890ff);
  color: var(--primary-color, #1890ff);
}
</style>
