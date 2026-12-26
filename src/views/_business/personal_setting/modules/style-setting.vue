<script setup lang="ts">
/**
 * 样式设置组件
 * 功能对齐j前端 Style.vue
 * - 用户统一皮肤设置（名称、生效用户、生效部门）
 * - 新建流程样式设置
 * - 工作应用样式设置
 * - 菜单折叠样式设置
 * - 折叠图标上传
 * - 菜单位置设置
 */
import { onMounted, reactive, ref } from 'vue';
import {
  NAlert,
  NAvatar,
  NButton,
  NCard,
  NCollapse,
  NCollapseItem,
  NDivider,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NImage,
  NImageGroup,
  NInput,
  NInputNumber,
  NModal,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NTag,
  NUpload,
  useMessage
} from 'naive-ui';
import type { UploadCustomRequestOptions } from 'naive-ui';
import { AddCircleOutline, CloudUploadOutline, EyeOutline, RemoveCircleOutline, TrashOutline } from '@vicons/ionicons5';
import setSystemApi from '@/service/api/system/setSystem';
import { fetchDeleteFile } from '@/service/api/project';
import { uploadToHref } from '@/service/api/unified-upload';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import DeptSelectorModal from '@/components/DeptSelectorModal.vue';
import { $t } from '@/locales';

defineOptions({ name: 'StyleSetting' });

const message = useMessage();

// 状态定义

const loading = ref(false);
const saving = ref(false);

// 20261123-chenweihua：上传改 custom-request 后不再需要手工拼鉴权头，uploadHeaders 已移除
// 用户统一皮肤列表
interface SkinItem {
  id?: string | number;
  name: string;
  useMemberList: Array<{ userId: string | number; name: string; photo?: string }>;
  departmentList: Array<{
    id?: number;
    deptId?: number;
    name?: string;
    deptName?: string;
    title?: string;
    key?: string | number;
  }>;
}

const skinList = ref<SkinItem[]>([
  {
    name: '',
    useMemberList: [],
    departmentList: []
  }
]);

// 新建流程样式
const flowCss = ref<string | null>(null);

// 工作应用样式
const workCss = ref<string | null>(null);

// 菜单折叠样式
const menuCss = ref<string | null>(null);
const menuWidth = ref(0);

// 折叠图标
const iconLoading = ref(false);
const collapseIcon = ref('');

// 菜单位置
const menuAddress = ref<string | null>(null);
const menuAddressMargin = ref<string | null>(null);
const menuAddressValue = ref<number | null>(null);
const menuAddressSuffix = ref<string | null>(null);

// 图片预览
const previewVisible = ref(false);
const previewImage = ref('');

// 用户选择器
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const userSelectorData = ref<
  Array<{ id?: string | number; userId?: string | number; name?: string; nickName?: string; userName?: string; photo?: string }>
>([]);
const currentSkinIndex = ref(0);

// 部门选择器（结构对齐 @/components/selector 的 DeptItem：id/key/name/title 必填）
type LocalDeptItem = {
  id: string | number;
  key: string | number;
  deptId?: string | number;
  name: string;
  deptName?: string;
  title: string;
};
const deptSelectorVisible = ref(false);
const deptSelectorData = ref<LocalDeptItem[]>([]);
const currentDeptSkinIndex = ref(0);

// 流程样式选项
const flowCssOptions = [
  { label: $t('page.personalSetting.style.text15'), value: '1' },
  { label: $t('page.personalSetting.style.text16'), value: '2' },
  { label: $t('page.personalSetting.style.text17'), value: '3' }
];

// 工作样式选项
const workCssOptions = [
  { label: $t('page.personalSetting.style.text18'), value: '1' },
  { label: $t('page.personalSetting.style.text19'), value: '2' },
  { label: $t('page.personalSetting.style.text20'), value: '3' }
];

// 菜单样式选项
const menuCssOptions = [
  { label: $t('page.personalSetting.style.text21'), value: '1' },
  { label: $t('page.personalSetting.style.text22'), value: '2' },
  { label: $t('page.personalSetting.style.text23'), value: '3' },
  { label: $t('page.personalSetting.style.text24'), value: '4' }
];

// 菜单位置选项
const menuAddressOptions = [
  { label: $t('page.personalSetting.style.text25'), value: '1' },
  { label: $t('page.personalSetting.style.text26'), value: '2' }
];

// 边距方向选项
const menuAddressMarginOptions = [
  { label: $t('page.personalSetting.style.text27'), value: '1' },
  { label: $t('page.personalSetting.style.text28'), value: '2' }
];

// 单位选项
const menuAddressSuffixOptions = [
  { label: 'px', value: '1' },
  { label: 'rem', value: '2' },
  { label: 'vw', value: '3' }
];

// 方法定义

// 获取完整图片URL
function getImageUrl(path: string) {
  if (!path) return '';
  if (path.startsWith('http')) return path;
  return `/api${path}`;
}

// 打开图片预览
function openImagePreview(src: string) {
  previewImage.value = src;
  previewVisible.value = true;
}

// 文件上传前置校验
function beforeUpload(file: File) {
  const isImg = file.type === 'image/jpeg' || file.type === 'image/png';
  const isLt250k = file.size / 1024 < 250;
  if (!isImg) {
    message.error($t('page.personalSetting.style.text1'));
    return false;
  }
  if (!isLt250k) {
    message.error($t('page.personalSetting.style.text2'));
    return false;
  }
  return true;
}

// 上传折叠图标
// 20261123-chenweihua：上传统一走 /admin/file_upload/direct，
// 存 fileHref 原值（展示侧 getImageUrl 会补 /api 前缀），不再拼双前缀。
async function handleIconUpload(options: UploadCustomRequestOptions) {
  const raw = (options.file as any)?.file as File | undefined;
  iconLoading.value = true;
  if (!raw) {
    options.onError();
    iconLoading.value = false;
    return;
  }
  try {
    const uploaded = await uploadToHref(raw, 'home');
    collapseIcon.value = uploaded.fileHref;
    message.success($t('page.personalSetting.style.text3'));
    options.onFinish();
  } catch (e) {
    console.error('[style-setting] 折叠图标上传失败', e);
    message.error($t('page.personalSetting.style.text4'));
    options.onError();
  } finally {
    iconLoading.value = false;
  }
}

// 删除折叠图标
function deleteIcon() {
  if (collapseIcon.value) {
    fetchDeleteFile({ delFileUrl: collapseIcon.value })
      .then(() => {
        collapseIcon.value = '';
        message.success($t('page.personalSetting.style.text5'));
      })
      .catch(() => {
        collapseIcon.value = '';
      });
  }
}

// 打开用户选择器
function openUserSelector(index: number) {
  currentSkinIndex.value = index;
  // 将现有数据转换为 UserSelector 需要的格式
  userSelectorData.value = skinList.value[index].useMemberList.map(user => ({
    id: user.userId as number,
    userId: user.userId,
    name: user.name,
    nickName: user.name,
    photo: user.photo
  }));
  userSelectorRef.value?.show(
    userSelectorData.value.map(u => ({
      id: u.id ?? u.userId ?? '',
      name: u.name ?? u.nickName ?? u.userName ?? '',
      photo: u.photo
    }))
  );
}

// 用户选择确认
function handleUserSelected(
  users: Array<{ id?: string | number; userId?: string | number; name?: string; nickName?: string; photo?: string }>
) {
  // 转换为组件需要的格式
  skinList.value[currentSkinIndex.value].useMemberList = users.map(user => ({
    userId: user.id || user.userId || 0,
    name: user.nickName || user.name || '',
    photo: user.photo
  }));
}

// 打开部门选择器
function openDeptSelector(index: number) {
  currentDeptSkinIndex.value = index;
  // 将现有数据转换为 DeptSelectorModal 需要的格式
  deptSelectorData.value = skinList.value[index].departmentList.map(dept => {
    const deptId = dept.deptId || (dept.key ? Number(dept.key) : 0);
    const title = dept.title || dept.name || dept.deptName || '';
    return {
      id: deptId,
      key: deptId,
      deptId,
      name: title,
      title
    };
  });
  deptSelectorVisible.value = true;
}

// 部门选择确认
function onDeptConfirm(depts: LocalDeptItem[]) {
  // 转换为组件需要的格式（部门 id 目标模型为 number，选择器回传可能为字符串，统一数值化）
  skinList.value[currentDeptSkinIndex.value].departmentList = depts.map(dept => {
    const deptId = Number(dept.id || dept.deptId || 0);
    return {
      deptId,
      key: deptId,
      title: dept.title || dept.name || '',
      name: dept.title || dept.name || ''
    };
  });
  deptSelectorVisible.value = false;
}

// 删除生效用户
function removeUser(skinIndex: number, userIndex: number) {
  skinList.value[skinIndex].useMemberList.splice(userIndex, 1);
}

// 删除生效部门
function removeDept(skinIndex: number, deptIndex: number) {
  skinList.value[skinIndex].departmentList.splice(deptIndex, 1);
}

// 添加皮肤配置行
function addSkinRow(index: number) {
  skinList.value.splice(index + 1, 0, {
    name: '',
    useMemberList: [],
    departmentList: []
  });
}

// 删除皮肤配置行
function deleteSkinRow(index: number, id?: string | number) {
  if (skinList.value.length > 1) {
    if (id) {
      // 有ID则调用API删除
      setSystemApi
        .delCssSettin({ id })
        .then((res: any) => {
          if (res?.code === '0' || res?.code === 0) {
            skinList.value.splice(index, 1);
            message.success($t('page.personalSetting.style.text6'));
          }
        })
        .catch(() => {
          skinList.value.splice(index, 1);
        });
    } else {
      skinList.value.splice(index, 1);
    }
  }
}

// 保存单条皮肤配置
async function onSaveSkinRow(index: number) {
  const item = skinList.value[index];
  if (!item.name) {
    message.warning($t('page.personalSetting.style.text7'));
    return;
  }
  saving.value = true;
  try {
    // 构建保存数据
    const data: Record<string, any> = {
      configId: 'css_setting',
      name: item.name
    };
    if (item.id) {
      data.id = item.id;
    }

    // 处理用户列表
    const userArr = item.useMemberList.map(user => ({
      userId: user.userId,
      userName: user.name,
      photo: user.photo
    }));

    // 处理部门列表
    const deptArr = item.departmentList.map(dept => ({
      departmentId: dept.key || dept.deptId || dept.id,
      departmentName: dept.title || dept.name || dept.deptName || ''
    }));

    data.useMemberList = userArr;
    data.departmentList = deptArr;

    await setSystemApi.saveCssSettin(data);
    message.success($t('page.personalSetting.style.text8'));
    // 重新加载数据以获取最新ID
    await loadAllData();
  } catch (error) {
    console.error('保存失败', error);
    message.error($t('page.personalSetting.style.text9'));
  } finally {
    saving.value = false;
  }
}

// 保存流程样式和工作样式
async function onSaveAppStyle() {
  saving.value = true;
  try {
    // updateInfo 固定更新系统配置单行（后端按 ID=1 处理），无需也不可传字符串 id
    const data: Record<string, any> = {};
    if (flowCss.value) data.flowCss = flowCss.value;
    if (workCss.value) data.workCss = workCss.value;
    await setSystemApi.updateInfo(data);
    message.success($t('page.personalSetting.style.text10'));
  } catch (error) {
    console.error('保存失败', error);
    message.error($t('page.personalSetting.style.text11'));
  } finally {
    saving.value = false;
  }
}

// 保存菜单样式
async function onSaveMenuStyle() {
  saving.value = true;
  try {
    // 同上：updateInfo 不传字符串 id，避免后端将菜单样式的 String id 反序列化到 Long 报错
    const data: Record<string, any> = {};
    if (menuCss.value) data.menuCss = menuCss.value;
    data.menuWidth = menuWidth.value;
    if (collapseIcon.value) data.collapseIcon = collapseIcon.value;
    if (menuAddress.value) data.menuAddress = menuAddress.value;
    if (menuAddressMargin.value) data.menuAddressMargin = menuAddressMargin.value;
    if (menuAddressValue.value !== null) data.menuAddressValue = menuAddressValue.value;
    if (menuAddressSuffix.value) data.menuAddressSuffix = menuAddressSuffix.value;
    await setSystemApi.updateInfo(data);
    message.success($t('page.personalSetting.style.text12'));
  } catch (error) {
    console.error('保存失败', error);
    message.error($t('page.personalSetting.style.text13'));
  } finally {
    saving.value = false;
  }
}

// 转换皮肤列表数据
function transformSkinList(cssSettinList: any[]): SkinItem[] {
  if (!cssSettinList || cssSettinList.length === 0) {
    return [{ name: '', useMemberList: [], departmentList: [] }];
  }

  return cssSettinList.map((item: any) => {
    const userArr = (item.useMemberList || []).map((user: any) => ({
      userId: user.userId || user.id || 0,
      name: user.userName || user.nickName || user.name || '',
      photo: user.photo
    }));

    const deptArr = (item.departmentList || []).map((dept: any) => ({
      deptId: dept.departmentId || dept.deptId || dept.id || 0,
      key: dept.departmentId || dept.deptId || dept.id || 0,
      title: dept.departmentName || dept.deptName || dept.name || '',
      name: dept.departmentName || dept.deptName || dept.name || ''
    }));

    return {
      id: item.id,
      name: item.name || '',
      useMemberList: userArr,
      departmentList: deptArr
    };
  });
}

// 加载所有数据
async function loadAllData() {
  loading.value = true;
  try {
    const res = await setSystemApi.findData();
    if (res?.data) {
      const data = res.data;

      // 流程样式
      if (data.flowCss) flowCss.value = data.flowCss;

      // 工作样式
      if (data.workCss) workCss.value = data.workCss;

      // 菜单样式
      if (data.menuCss) menuCss.value = data.menuCss;
      if (data.menuWidth) menuWidth.value = data.menuWidth;

      // 折叠图标
      if (data.collapseIcon) collapseIcon.value = data.collapseIcon;

      // 菜单位置
      if (data.menuAddress) menuAddress.value = data.menuAddress;
      if (data.menuAddressMargin) menuAddressMargin.value = data.menuAddressMargin;
      if (data.menuAddressValue) menuAddressValue.value = data.menuAddressValue;
      if (data.menuAddressSuffix) menuAddressSuffix.value = data.menuAddressSuffix;

      // 皮肤列表
      if (data.cssSettinList && data.cssSettinList.length > 0) {
        skinList.value = transformSkinList(data.cssSettinList);
      } else {
        skinList.value = [{ name: '', useMemberList: [], departmentList: [] }];
      }
    }
  } catch (error) {
    console.error('加载数据失败', error);
    message.error($t('page.personalSetting.style.text14'));
  } finally {
    loading.value = false;
  }
}

// 初始化
onMounted(() => {
  loadAllData();
});
</script>

<template>
  <NCard :title="$t('page.personalSetting.style.text1')" :bordered="false" class="style-card">
    <NSpin :show="loading">
      <NCollapse default-expanded-names="['skin', 'app', 'menu']" accordion>
        <!-- 用户统一皮肤设置 -->
        <NCollapseItem :title="$t('page.personalSetting.style.text2')" name="skin">
          <div class="section-content">
            <div v-for="(item, index) in skinList" :key="index" class="skin-item">
              <NCard size="small" class="skin-card">
                <NGrid :cols="3" :x-gap="16">
                  <!-- 皮肤名称 -->
                  <NGi>
                    <NFormItem :label="$t('page.personalSetting.style.text3')">
                      <NInput v-model:value="item.name" :placeholder="$t('page.personalSetting.style.text4')" />
                    </NFormItem>
                  </NGi>

                  <!-- 生效用户 -->
                  <NGi :span="2">
                    <NFormItem :label="$t('page.personalSetting.style.text5')">
                      <NSpace>
                        <template v-for="(user, userIdx) in item.useMemberList" :key="user.userId">
                          <NSpace align="center">
                            <NAvatar v-if="user.photo" :src="getImageUrl(user.photo)" :size="32" round />
                            <NTag v-else type="info" round>{{ user.name }}</NTag>
                            <NButton text type="error" size="small" @click="removeUser(index, userIdx)">
                              <template #icon>
                                <NIcon aria-hidden="true"><TrashOutline /></NIcon>
                              </template>
                            </NButton>
                          </NSpace>
                        </template>
                        <NButton type="primary" size="small" @click="openUserSelector(index)">
                          <template #icon>
                            <NIcon aria-hidden="true"><AddCircleOutline /></NIcon>
                          </template>
                          添加用户
                        </NButton>
                      </NSpace>
                    </NFormItem>
                  </NGi>

                  <!-- 生效部门 -->
                  <NGi :span="3">
                    <NFormItem label="生效部门">
                      <NSpace>
                        <template v-for="(dept, deptIdx) in item.departmentList" :key="dept.key || deptIdx">
                          <NSpace align="center">
                            <NTag type="warning">{{ dept.title || dept.name || dept.deptName || '' }}</NTag>
                            <NButton text type="error" size="small" @click="removeDept(index, deptIdx)">
                              <template #icon>
                                <NIcon aria-hidden="true"><TrashOutline /></NIcon>
                              </template>
                            </NButton>
                          </NSpace>
                        </template>
                        <NButton type="default" size="small" @click="openDeptSelector(index)">
                          <template #icon>
                            <NIcon aria-hidden="true"><AddCircleOutline /></NIcon>
                          </template>
                          添加部门
                        </NButton>
                      </NSpace>
                    </NFormItem>
                  </NGi>
                </NGrid>

                <!-- 操作按钮 -->
                <NSpace style="margin-top: 12px">
                  <NButton type="primary" size="small" :loading="saving" @click="onSaveSkinRow(index)">保存</NButton>
                  <NButton type="default" size="small" @click="addSkinRow(index)">
                    <template #icon>
                      <NIcon aria-hidden="true"><AddCircleOutline /></NIcon>
                    </template>
                    添加行
                  </NButton>
                  <NButton v-if="skinList.length > 1" type="error" size="small" @click="deleteSkinRow(index, item.id)">
                    <template #icon>
                      <NIcon aria-hidden="true"><RemoveCircleOutline /></NIcon>
                    </template>
                    删除行
                  </NButton>
                </NSpace>
              </NCard>
              <NDivider v-if="index < skinList.length - 1" />
            </div>
          </div>
        </NCollapseItem>

        <!-- 流程样式与工作应用样式 -->
        <NCollapseItem title="流程样式与工作应用样式" name="app">
          <div class="section-content">
            <NGrid :cols="2" :x-gap="24">
              <NGi>
                <NFormItem label="新建流程样式">
                  <NSelect
                    v-model:value="flowCss"
                    :options="flowCssOptions"
                    placeholder="请选择流程样式"
                    clearable
                    style="width: 200px"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="工作应用样式">
                  <NSelect
                    v-model:value="workCss"
                    :options="workCssOptions"
                    placeholder="请选择工作样式"
                    clearable
                    style="width: 200px"
                  />
                </NFormItem>
              </NGi>
            </NGrid>
            <div class="section-footer">
              <NButton type="primary" :loading="saving" @click="onSaveAppStyle">保存样式设置</NButton>
            </div>
          </div>
        </NCollapseItem>

        <!-- 菜单折叠样式 -->
        <NCollapseItem title="菜单折叠样式" name="menu">
          <div class="section-content">
            <NGrid :cols="2" :x-gap="24">
              <NGi>
                <NFormItem label="菜单折叠样式">
                  <NSelect
                    v-model:value="menuCss"
                    :options="menuCssOptions"
                    placeholder="请选择样式"
                    clearable
                    style="width: 200px"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="菜单宽度">
                  <NInputNumber v-model:value="menuWidth" :min="0" style="width: 120px" />
                  <span style="margin-left: 8px; color: #999">px</span>
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="折叠图标">
                  <NUpload
                    :custom-request="handleIconUpload"
                    :show-file-list="false"
                    :before-upload="beforeUpload"
                    accept="image/jpeg,image/png"
                  >
                    <NSpace v-if="collapseIcon">
                      <NImage :src="getImageUrl(collapseIcon)" width="60" height="60" object-fit="cover" />
                      <NButton text @click="openImagePreview(getImageUrl(collapseIcon))">
                        <template #icon>
                          <NIcon aria-hidden="true"><EyeOutline /></NIcon>
                        </template>
                      </NButton>
                      <NButton text type="error" @click="deleteIcon">
                        <template #icon>
                          <NIcon aria-hidden="true"><TrashOutline /></NIcon>
                        </template>
                      </NButton>
                    </NSpace>
                    <NButton v-else type="primary" size="small">
                      <template #icon>
                        <NIcon aria-hidden="true"><CloudUploadOutline /></NIcon>
                      </template>
                      上传图标
                    </NButton>
                  </NUpload>
                </NFormItem>
              </NGi>
              <NGi :span="2">
                <NFormItem label="菜单位置">
                  <NSpace>
                    <NSelect
                      v-model:value="menuAddress"
                      :options="menuAddressOptions"
                      placeholder="位置"
                      clearable
                      style="width: 100px"
                    />
                    <NSelect
                      v-model:value="menuAddressMargin"
                      :options="menuAddressMarginOptions"
                      placeholder="边距方向"
                      clearable
                      style="width: 100px"
                    />
                    <NInputNumber v-model:value="menuAddressValue" :min="0" placeholder="边距值" style="width: 100px" />
                    <NSelect
                      v-model:value="menuAddressSuffix"
                      :options="menuAddressSuffixOptions"
                      placeholder="单位"
                      clearable
                      style="width: 80px"
                    />
                  </NSpace>
                </NFormItem>
              </NGi>
            </NGrid>
            <div class="section-footer">
              <NButton type="primary" :loading="saving" @click="onSaveMenuStyle">保存菜单样式</NButton>
            </div>
          </div>
        </NCollapseItem>
      </NCollapse>
    </NSpin>

    <!-- 图片预览弹窗 -->
    <NModal v-model:show="previewVisible" preset="card" title="图片预览" style="max-width: 600px; width: 90vw">
      <NImageGroup>
        <NImage :src="previewImage" width="100%" />
      </NImageGroup>
    </NModal>

    <!-- 用户选择器 -->
    <UserSelector ref="userSelectorRef" :limit="0" @confirm="handleUserSelected" />

    <!-- 部门选择器 -->
    <DeptSelectorModal
      v-model:visible="deptSelectorVisible"
      v-model="deptSelectorData"
      :multiple="true"
      @confirm="onDeptConfirm"
    />
  </NCard>
</template>

<style scoped lang="scss">
.style-card {
  max-width: 1200px;
}

.section-content {
  padding: 0;
}

.section-footer {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--n-border-color);
}

.skin-item {
  margin-bottom: 16px;
}

.skin-card {
  background: var(--hover-bg-color);
}
</style>
