<script setup lang="ts">
/**
 * IM配置组件
 * 功能对齐j前端 ImConfig.vue
 * 8个子功能模块全部实现
 */
import { h, onMounted, reactive, ref } from 'vue';
import {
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
  NP,
  NPopconfirm,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  NText,
  NUpload,
  useMessage
} from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import { AddCircleOutline, EyeOutline, RemoveCircleOutline, TrashOutline } from '@vicons/ionicons5';
import {
  fetchDeleteCustomList,
  fetchDeleteForbiddenSet,
  fetchDeleteImMsgSetting,
  fetchDeleteJinyanSet,
  fetchDeleteLeftCorner,
  fetchDeleteMonitoringSet,
  fetchDeleteMsgSaveTime,
  fetchDeleteRecallSet,
  fetchGetImMsgSettingAll,
  fetchGetSimple,
  fetchSaveCustomList,
  fetchSaveForbiddenSet,
  fetchSaveImMsgSetting,
  fetchSaveJinyanSet,
  fetchSaveLeftCorner,
  fetchSaveMonitoringSet,
  fetchSaveMsgSaveTime,
  fetchSaveRecallSet,
  getFindIndexSetting,
  saveIndexSetting
} from '@/service/api/system/personal-setting';
import { getAuthorization } from '@/service/request/shared';
// 20261126-chenweihua：拦截可执行文件
import { beforeUploadGuard } from '@/utils/upload-guard';
import { $t } from '@/locales';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import DeptSelectorModal from '@/components/DeptSelectorModal.vue';
import RoleSelectorModal from '@/components/RoleSelectorModal.vue';
import AppSelector from '@/views/_business/workflow/workflow/components/Selector/AppSelector.vue';
import MenuSelectorModal from '@/components/MenuSelectorModal.vue';
import type { DeptItem, RoleItem } from '@/components/selector';

/** 角色选择器回传 RoleItem；旧 IM 配置提交体额外使用 cloumId 字段，二者兼容 */
type ImRoleItem = RoleItem & { cloumId?: string | number };

defineOptions({ name: 'ImConfig' });

const message = useMessage();

// 状态定义

const loading = ref(false);
const saving = ref(false);

// 上传配置
const uploadHeaders = {
  Authorization: getAuthorization() || ''
};

// 8.1 窗体右边显示配置（与旧版旧tr对齐：部门用title/key，角色用roleName/cloumId）
const imMsgSetting = ref<
  Array<{
    id?: string | number;
    xianshi: string;
    authorityManagement: {
      userList: Array<{ id?: string | number; userId?: string | number; name: string; photo?: string }>;
      deptList: DeptItem[];
      roleList: ImRoleItem[];
    };
  }>
>([
  {
    xianshi: 'userInfo',
    authorityManagement: {
      userList: [],
      deptList: [],
      roleList: []
    }
  }
]);

// 8.2 消息存储时长配置（与旧版旧tr对齐：包含msgSaveId用于删除操作）
const msgSaveTime = ref<
  Array<{
    id?: string | number;
    msgSaveId?: string | number;
    msgSaveType: number;
    msgSaveTypeId: string;
    msgSaveTypeName: string;
    msgSaveLongTime: string;
    msgSaveUnit: number;
  }>
>([
  {
    msgSaveType: 1,
    msgSaveTypeId: '',
    msgSaveTypeName: '',
    msgSaveLongTime: '',
    msgSaveUnit: 1
  }
]);

// 8.3 可撤回设置（与旧版旧tr对齐：使用msgRecallId用于删除操作）
const recallSet = ref<
  Array<{
    id?: string | number;
    msgRecallId?: string | number;
    msgRecallType: number;
    msgRecallTypeId: string;
    msgRecallTypeName: string;
    msgRecallLongTime: string;
    msgRecallIfTrace: string;
  }>
>([
  {
    msgRecallType: 2,
    msgRecallTypeId: '',
    msgRecallTypeName: '',
    msgRecallLongTime: '',
    msgRecallIfTrace: '1'
  }
]);

// 8.4 聊天监控用户配置（与旧版旧tr对齐：msgMonitoringIsDalete使用数字0/1类型）
const monitoringSet = ref<
  Array<{
    id?: string | number;
    msgMonitoringId?: string | number;
    msgMonitoringType: number;
    msgMonitoringTypeId: string;
    msgMonitoringTypeName: string;
    msgQuiltMonitoringType: number;
    msgQuiltMonitoringTypeId: string;
    msgQuiltMonitoringTypeName: string;
    msgMonitoringIsDalete: number | string;
  }>
>([
  {
    msgMonitoringType: 2,
    msgMonitoringTypeId: '',
    msgMonitoringTypeName: '',
    msgQuiltMonitoringType: 2,
    msgQuiltMonitoringTypeId: '',
    msgQuiltMonitoringTypeName: '',
    msgMonitoringIsDalete: 0
  }
]);

// 8.5 全局禁言配置
const msgjinYanSet = ref<
  Array<{
    id?: string | number;
    msgJinyanId?: string | number;
    msgJinyanType: number;
    msgJinyanTypeId: string;
    msgJinyanTypeName: string;
  }>
>([
  {
    msgJinyanType: 2,
    msgJinyanTypeId: '',
    msgJinyanTypeName: ''
  }
]);

// 8.6 禁用IM配置
const forbiddenSet = ref<
  Array<{
    id?: string | number;
    msgForbiddenId?: string | number;
    msgForbiddenType: number;
    msgForbiddenTypeId: string;
    msgForbiddenTypeName: string;
  }>
>([
  {
    msgForbiddenType: 2,
    msgForbiddenTypeId: '',
    msgForbiddenTypeName: ''
  }
]);

// 8.7 列表自定义配置（与旧版旧tr对齐：部门用title/key，角色用roleName/cloumId）
const imCustomList = ref<
  Array<{
    id?: string | number;
    customListId?: string | number;
    listName: string;
    photo: string;
    customListUrl: string;
    urlType: number;
    urlName: string;
    urlContent: any;
    authorityManagement: {
      userList: Array<{ id?: string | number; userId?: string | number; name: string; photo?: string }>;
      deptList: DeptItem[];
      roleList: ImRoleItem[];
    };
  }>
>([]);

// 8.8 左上角自定义配置（与旧版旧tr对齐：部门用title/key，角色用roleName/cloumId）
const imTopLeftList = ref<
  Array<{
    id?: string | number;
    leftCornerId?: string | number;
    photo: string;
    leftCornerUrl: string;
    urlType: number;
    urlName: string;
    urlContent: any;
    leftCornerLeftCorner: string;
    overallArrangement: string;
    authorityManagement: {
      userList: Array<{ id?: string | number; userId?: string | number; name: string; photo?: string }>;
      deptList: DeptItem[];
      roleList: ImRoleItem[];
    };
  }>
>([]);

// 8.9 IM默认尺寸
const imSize = reactive({
  width: '',
  height: ''
});

// 徽标接口列表（业务配置）
const simpleList = ref<Array<{ id: string | number; name: string }>>([]);

// 图片预览
const previewVisible = ref(false);
const previewImage = ref('');

// 选择器相关状态
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const userSelectorData = ref<Array<{ id?: string | number; userId?: string | number; name: string; photo?: string }>>(
  []
);
const deptSelectorVisible = ref(false);
const deptSelectorData = ref<DeptItem[]>([]);
const roleSelectorVisible = ref(false);
const roleSelectorData = ref<RoleItem[]>([]);
const appSelectorVisible = ref(false);
const appSelectorData = ref<Array<{ id?: string | number; name: string; webIcon?: string }>>([]);
const menuSelectorVisible = ref(false);
const menuSelectorData = ref<Array<{ id: string | number; name: string }>>([]);

const currentSelectType = ref('');
const currentSelectIndex = ref(0);
const currentSelectField = ref('');

// 首页设置ID（用于IM尺寸保存，与旧版对齐）
const indexSettingId = ref<string | number>('');

// 选项定义

// 人员类型选项
const personTypeOptions = [
  { label: $t('page.personalSetting.im.text26'), value: 1 },
  { label: $t('page.personalSetting.im.text27'), value: 2 },
  { label: $t('page.personalSetting.im.text28'), value: 3 },
  { label: $t('page.personalSetting.im.text29'), value: 4 }
];

// 保存时间单位选项
const saveUnitOptions = [
  { label: $t('page.personalSetting.im.text30'), value: 1 },
  { label: $t('page.personalSetting.im.text31'), value: 2 }
];

// 链接类型选项
const urlTypeOptions = [
  { label: $t('page.personalSetting.im.text32'), value: 1 },
  { label: $t('page.personalSetting.basics.application'), value: 2 },
  { label: 'URL', value: 3 }
];

// 位置选项
const positionOptions = [
  { label: $t('page.personalSetting.im.text33'), value: '1' },
  { label: $t('page.personalSetting.im.text34'), value: '2' }
];

// 布局选项
const layoutOptions = [
  { label: $t('page.personalSetting.im.text35'), value: '1' },
  { label: $t('page.personalSetting.im.text36'), value: '2' },
  { label: $t('page.personalSetting.im.text37'), value: '3' }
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
  // 20261126-chenweihua：拦截可执行文件（NUpload 实参为 { file }，兼容取内层文件）
  if (!beforeUploadGuard((file as any).file ?? file)) return false;
  const isImg = file.type === 'image/jpeg' || file.type === 'image/png';
  const isLt250k = file.size / 1024 < 250;
  if (!isImg) {
    message.error($t('page.personalSetting.im.text1'));
    return false;
  }
  if (!isLt250k) {
    message.error($t('page.personalSetting.im.text2'));
    return false;
  }
  return true;
}

// 上传图片成功回调
function handleUpload({ file }: { file: UploadFileInfo }, index: number, field: string) {
  if (file.status === 'finished') {
    const response = file as UploadFileInfo & { response?: { data?: { relativeUrl?: string; url?: string } } };
    const url = response.response?.data?.relativeUrl || response.response?.data?.url;
    if (url) {
      if (field === 'custom') {
        imCustomList.value[index].photo = url;
      } else if (field === 'leftCorner') {
        imTopLeftList.value[index].photo = url;
      }
      message.success($t('page.personalSetting.im.text3'));
    }
  } else if (file.status === 'error') {
    message.error($t('page.personalSetting.im.text4'));
  }
}

// 删除图片（与旧版旧tr对齐：无删除成功提示）
function deleteImage(index: number, field: string) {
  if (field === 'custom') {
    imCustomList.value[index].photo = '';
  } else if (field === 'leftCorner') {
    imTopLeftList.value[index].photo = '';
  }
}

// 打开用户选择器
function openUserSelector(type: string, index: number) {
  currentSelectType.value = type;
  currentSelectIndex.value = index;

  // 获取当前已选用户
  if (type === 'imMsgSetting') {
    userSelectorData.value = imMsgSetting.value[index].authorityManagement.userList.map(u => ({
      ...u,
      id: u.userId || u.id
    }));
  } else if (type === 'custom') {
    userSelectorData.value = imCustomList.value[index].authorityManagement.userList.map(u => ({
      ...u,
      id: u.userId || u.id
    }));
  } else if (type === 'leftCorner') {
    userSelectorData.value = imTopLeftList.value[index].authorityManagement.userList.map(u => ({
      ...u,
      id: u.userId || u.id
    }));
  }
  userSelectorRef.value?.show(
    userSelectorData.value.map(u => ({ ...u, id: (u.id ?? u.userId) as string | number }))
  );
}

// 用户选择确认
function handleUserSelected(
  users: Array<{ id?: string | number; userId?: string | number; name: string; photo?: string }>
) {
  const mappedUsers = users.map(u => ({
    ...u,
    userId: u.id || u.userId,
    id: u.id || u.userId
  }));

  if (currentSelectType.value === 'imMsgSetting') {
    imMsgSetting.value[currentSelectIndex.value].authorityManagement.userList = mappedUsers;
  } else if (currentSelectType.value === 'custom') {
    imCustomList.value[currentSelectIndex.value].authorityManagement.userList = mappedUsers;
  } else if (currentSelectType.value === 'leftCorner') {
    imTopLeftList.value[currentSelectIndex.value].authorityManagement.userList = mappedUsers;
  } else if (currentSelectType.value === 'msgSaveTime') {
    msgSaveTime.value[currentSelectIndex.value].msgSaveTypeId = mappedUsers.map(u => u.id || u.userId).join(',');
    msgSaveTime.value[currentSelectIndex.value].msgSaveTypeName = mappedUsers.map(u => u.name).join('、');
  } else if (currentSelectType.value === 'recall') {
    recallSet.value[currentSelectIndex.value].msgRecallTypeId = mappedUsers.map(u => u.id || u.userId).join(',');
    recallSet.value[currentSelectIndex.value].msgRecallTypeName = mappedUsers.map(u => u.name).join('、');
  } else if (currentSelectType.value === 'monitoring') {
    monitoringSet.value[currentSelectIndex.value].msgMonitoringTypeId = mappedUsers
      .map(u => u.id || u.userId)
      .join(',');
    monitoringSet.value[currentSelectIndex.value].msgMonitoringTypeName = mappedUsers.map(u => u.name).join('、');
  } else if (currentSelectType.value === 'monitoringQuilt') {
    monitoringSet.value[currentSelectIndex.value].msgQuiltMonitoringTypeId = mappedUsers
      .map(u => u.id || u.userId)
      .join(',');
    monitoringSet.value[currentSelectIndex.value].msgQuiltMonitoringTypeName = mappedUsers.map(u => u.name).join('、');
  } else if (currentSelectType.value === 'jinyan') {
    msgjinYanSet.value[currentSelectIndex.value].msgJinyanTypeId = mappedUsers.map(u => u.id || u.userId).join(',');
    msgjinYanSet.value[currentSelectIndex.value].msgJinyanTypeName = mappedUsers.map(u => u.name).join('、');
  } else if (currentSelectType.value === 'forbidden') {
    forbiddenSet.value[currentSelectIndex.value].msgForbiddenTypeId = mappedUsers.map(u => u.id || u.userId).join(',');
    forbiddenSet.value[currentSelectIndex.value].msgForbiddenTypeName = mappedUsers.map(u => u.name).join('、');
  }
}

// 打开部门选择器
function openDeptSelector(type: string, index: number) {
  currentSelectType.value = type;
  currentSelectIndex.value = index;

  if (type === 'imMsgSetting') {
    deptSelectorData.value = imMsgSetting.value[index].authorityManagement.deptList;
  } else if (type === 'custom') {
    deptSelectorData.value = imCustomList.value[index].authorityManagement.deptList;
  } else if (type === 'leftCorner') {
    deptSelectorData.value = imTopLeftList.value[index].authorityManagement.deptList;
  }
  deptSelectorVisible.value = true;
}

// 部门选择确认（与旧版旧tr对齐：使用title/key字段名）
function onDeptConfirm(depts: DeptItem[]) {
  if (currentSelectType.value === 'imMsgSetting') {
    imMsgSetting.value[currentSelectIndex.value].authorityManagement.deptList = depts;
  } else if (currentSelectType.value === 'custom') {
    imCustomList.value[currentSelectIndex.value].authorityManagement.deptList = depts;
  } else if (currentSelectType.value === 'leftCorner') {
    imTopLeftList.value[currentSelectIndex.value].authorityManagement.deptList = depts;
  } else if (currentSelectType.value === 'msgSaveTime') {
    msgSaveTime.value[currentSelectIndex.value].msgSaveTypeId = depts.map(d => d.key).join(',');
    msgSaveTime.value[currentSelectIndex.value].msgSaveTypeName = depts.map(d => d.title).join('、');
  } else if (currentSelectType.value === 'recall') {
    recallSet.value[currentSelectIndex.value].msgRecallTypeId = depts.map(d => d.key).join(',');
    recallSet.value[currentSelectIndex.value].msgRecallTypeName = depts.map(d => d.title).join('、');
  } else if (currentSelectType.value === 'monitoring') {
    monitoringSet.value[currentSelectIndex.value].msgMonitoringTypeId = depts.map(d => d.key).join(',');
    monitoringSet.value[currentSelectIndex.value].msgMonitoringTypeName = depts.map(d => d.title).join('、');
  } else if (currentSelectType.value === 'monitoringQuilt') {
    monitoringSet.value[currentSelectIndex.value].msgQuiltMonitoringTypeId = depts.map(d => d.key).join(',');
    monitoringSet.value[currentSelectIndex.value].msgQuiltMonitoringTypeName = depts.map(d => d.title).join('、');
  } else if (currentSelectType.value === 'jinyan') {
    msgjinYanSet.value[currentSelectIndex.value].msgJinyanTypeId = depts.map(d => d.key).join(',');
    msgjinYanSet.value[currentSelectIndex.value].msgJinyanTypeName = depts.map(d => d.title).join('、');
  } else if (currentSelectType.value === 'forbidden') {
    forbiddenSet.value[currentSelectIndex.value].msgForbiddenTypeId = depts.map(d => d.key).join(',');
    forbiddenSet.value[currentSelectIndex.value].msgForbiddenTypeName = depts.map(d => d.title).join('、');
  }
  deptSelectorVisible.value = false;
}

// 打开角色选择器
function openRoleSelector(type: string, index: number) {
  currentSelectType.value = type;
  currentSelectIndex.value = index;

  if (type === 'imMsgSetting') {
    roleSelectorData.value = imMsgSetting.value[index].authorityManagement.roleList;
  } else if (type === 'custom') {
    roleSelectorData.value = imCustomList.value[index].authorityManagement.roleList;
  } else if (type === 'leftCorner') {
    roleSelectorData.value = imTopLeftList.value[index].authorityManagement.roleList;
  }
  roleSelectorVisible.value = true;
}

// 角色选择确认（与旧版旧tr对齐：使用roleName/cloumId字段名）
function onRoleConfirm(roles: RoleItem[]) {
  // 选择器回传 RoleItem（id/roleName），旧提交体使用 cloumId；保留运行时可能携带的 cloumId，缺失时回退 id
  const normalized: ImRoleItem[] = roles.map(r => ({
    ...r,
    cloumId: (r as ImRoleItem).cloumId ?? r.id
  }));
  if (currentSelectType.value === 'imMsgSetting') {
    imMsgSetting.value[currentSelectIndex.value].authorityManagement.roleList = normalized;
  } else if (currentSelectType.value === 'custom') {
    imCustomList.value[currentSelectIndex.value].authorityManagement.roleList = normalized;
  } else if (currentSelectType.value === 'leftCorner') {
    imTopLeftList.value[currentSelectIndex.value].authorityManagement.roleList = normalized;
  } else if (currentSelectType.value === 'msgSaveTime') {
    msgSaveTime.value[currentSelectIndex.value].msgSaveTypeId = normalized.map(r => r.cloumId).join(',');
    msgSaveTime.value[currentSelectIndex.value].msgSaveTypeName = normalized.map(r => r.roleName).join('、');
  } else if (currentSelectType.value === 'recall') {
    recallSet.value[currentSelectIndex.value].msgRecallTypeId = normalized.map(r => r.cloumId).join(',');
    recallSet.value[currentSelectIndex.value].msgRecallTypeName = normalized.map(r => r.roleName).join('、');
  } else if (currentSelectType.value === 'monitoring') {
    monitoringSet.value[currentSelectIndex.value].msgMonitoringTypeId = normalized.map(r => r.cloumId).join(',');
    monitoringSet.value[currentSelectIndex.value].msgMonitoringTypeName = normalized.map(r => r.roleName).join('、');
  } else if (currentSelectType.value === 'monitoringQuilt') {
    monitoringSet.value[currentSelectIndex.value].msgQuiltMonitoringTypeId = normalized.map(r => r.cloumId).join(',');
    monitoringSet.value[currentSelectIndex.value].msgQuiltMonitoringTypeName = normalized
      .map(r => r.roleName)
      .join('、');
  } else if (currentSelectType.value === 'jinyan') {
    msgjinYanSet.value[currentSelectIndex.value].msgJinyanTypeId = normalized.map(r => r.cloumId).join(',');
    msgjinYanSet.value[currentSelectIndex.value].msgJinyanTypeName = normalized.map(r => r.roleName).join('、');
  } else if (currentSelectType.value === 'forbidden') {
    forbiddenSet.value[currentSelectIndex.value].msgForbiddenTypeId = normalized.map(r => r.cloumId).join(',');
    forbiddenSet.value[currentSelectIndex.value].msgForbiddenTypeName = normalized.map(r => r.roleName).join('、');
  }
  roleSelectorVisible.value = false;
}

// 打开应用选择器
function openAppSelector(index: number, type: string) {
  currentSelectType.value = type;
  currentSelectIndex.value = index;

  if (type === 'custom') {
    const urlContent = imCustomList.value[index].urlContent;
    appSelectorData.value = Array.isArray(urlContent) ? urlContent : [];
  } else if (type === 'leftCorner') {
    const urlContent = imTopLeftList.value[index].urlContent;
    appSelectorData.value = Array.isArray(urlContent) ? urlContent : [];
  }
  appSelectorVisible.value = true;
}

// 应用选择确认
function onAppConfirm(apps: Array<{ id: string | number; appName?: string; name?: string; webIcon?: string }>) {
  const mappedApps = apps.map(app => ({
    id: app.id,
    name: app.appName || app.name || '',
    webIcon: app.webIcon
  }));

  if (currentSelectType.value === 'custom') {
    imCustomList.value[currentSelectIndex.value].urlContent = mappedApps;
    imCustomList.value[currentSelectIndex.value].urlName = mappedApps[0]?.name || '';
  } else if (currentSelectType.value === 'leftCorner') {
    imTopLeftList.value[currentSelectIndex.value].urlContent = mappedApps;
    imTopLeftList.value[currentSelectIndex.value].urlName = mappedApps[0]?.name || '';
  }
  appSelectorVisible.value = false;
}

// 打开菜单选择器
function openMenuSelector(index: number, type: string) {
  currentSelectType.value = type;
  currentSelectIndex.value = index;

  if (type === 'custom') {
    const urlContent = imCustomList.value[index].urlContent;
    menuSelectorData.value = Array.isArray(urlContent) ? urlContent : [];
  } else if (type === 'leftCorner') {
    const urlContent = imTopLeftList.value[index].urlContent;
    menuSelectorData.value = Array.isArray(urlContent) ? urlContent : [];
  }
  menuSelectorVisible.value = true;
}

// 菜单选择确认
function onMenuConfirm(menus: Array<{ id: string | number; name: string }>) {
  if (currentSelectType.value === 'custom') {
    imCustomList.value[currentSelectIndex.value].urlContent = menus;
    imCustomList.value[currentSelectIndex.value].urlName = menus[0]?.name || '';
  } else if (currentSelectType.value === 'leftCorner') {
    imTopLeftList.value[currentSelectIndex.value].urlContent = menus;
    imTopLeftList.value[currentSelectIndex.value].urlName = menus[0]?.name || '';
  }
  menuSelectorVisible.value = false;
}

// 处理人员类型变化（清除已选数据）
function handlePersonTypeChange(type: number, index: number, configType: string) {
  if (configType === 'msgSaveTime') {
    msgSaveTime.value[index].msgSaveTypeId = '';
    msgSaveTime.value[index].msgSaveTypeName = '';
  } else if (configType === 'recall') {
    recallSet.value[index].msgRecallTypeId = '';
    recallSet.value[index].msgRecallTypeName = '';
  } else if (configType === 'monitoring') {
    monitoringSet.value[index].msgMonitoringTypeId = '';
    monitoringSet.value[index].msgMonitoringTypeName = '';
  } else if (configType === 'monitoringQuilt') {
    monitoringSet.value[index].msgQuiltMonitoringTypeId = '';
    monitoringSet.value[index].msgQuiltMonitoringTypeName = '';
  } else if (configType === 'jinyan') {
    msgjinYanSet.value[index].msgJinyanTypeId = '';
    msgjinYanSet.value[index].msgJinyanTypeName = '';
  } else if (configType === 'forbidden') {
    forbiddenSet.value[index].msgForbiddenTypeId = '';
    forbiddenSet.value[index].msgForbiddenTypeName = '';
  }
}

// 处理链接类型变化（清除已选数据）
function handleUrlTypeChange(type: number, index: number, configType: string) {
  if (configType === 'custom') {
    imCustomList.value[index].urlContent = null;
    imCustomList.value[index].urlName = '';
  } else if (configType === 'leftCorner') {
    imTopLeftList.value[index].urlContent = null;
    imTopLeftList.value[index].urlName = '';
  }
}

// 添加配置项
function addConfig(type: string) {
  if (type === 'imMsgSetting') {
    imMsgSetting.value.push({
      xianshi: 'userInfo',
      authorityManagement: { userList: [], deptList: [], roleList: [] }
    });
  } else if (type === 'msgSaveTime') {
    msgSaveTime.value.push({
      msgSaveType: 1,
      msgSaveTypeId: '',
      msgSaveTypeName: '',
      msgSaveLongTime: '',
      msgSaveUnit: 1
    });
  } else if (type === 'recall') {
    recallSet.value.push({
      msgRecallType: 2,
      msgRecallTypeId: '',
      msgRecallTypeName: '',
      msgRecallLongTime: '',
      msgRecallIfTrace: '1'
    });
  } else if (type === 'monitoring') {
    // 与旧版旧tr对齐：msgMonitoringIsDalete使用数字0
    monitoringSet.value.push({
      msgMonitoringType: 2,
      msgMonitoringTypeId: '',
      msgMonitoringTypeName: '',
      msgQuiltMonitoringType: 2,
      msgQuiltMonitoringTypeId: '',
      msgQuiltMonitoringTypeName: '',
      msgMonitoringIsDalete: 0
    });
  } else if (type === 'jinyan') {
    msgjinYanSet.value.push({
      msgJinyanType: 2,
      msgJinyanTypeId: '',
      msgJinyanTypeName: ''
    });
  } else if (type === 'forbidden') {
    forbiddenSet.value.push({
      msgForbiddenType: 2,
      msgForbiddenTypeId: '',
      msgForbiddenTypeName: ''
    });
  } else if (type === 'custom') {
    // 与旧版旧tr对齐：urlContent初始值为空字符串''
    imCustomList.value.push({
      listName: '',
      photo: '',
      customListUrl: '',
      urlType: 1,
      urlName: '',
      urlContent: '',
      authorityManagement: { userList: [], deptList: [], roleList: [] }
    });
  } else if (type === 'leftCorner') {
    // 与旧版旧tr对齐：urlContent初始值为空字符串''
    imTopLeftList.value.push({
      photo: '',
      leftCornerUrl: '',
      urlType: 1,
      urlName: '',
      urlContent: '',
      leftCornerLeftCorner: '1',
      overallArrangement: '1',
      authorityManagement: { userList: [], deptList: [], roleList: [] }
    });
  }
}

// 删除配置项（与旧版旧tr对齐：先splice再调用删除API）
async function deleteConfig(type: string, index: number) {
  if (type === 'imMsgSetting') {
    const id = imMsgSetting.value[index].id;
    imMsgSetting.value.splice(index, 1);
    if (id) {
      try {
        await fetchDeleteImMsgSetting(id);
      } catch (error) {
        console.error('删除窗体右边显示配置失败', error);
      }
    }
  } else if (type === 'msgSaveTime') {
    // 与旧版旧tr对齐：使用msgSaveId进行删除判断，先splice再调用删除API
    const id = msgSaveTime.value[index].msgSaveId;
    msgSaveTime.value.splice(index, 1);
    if (id) {
      try {
        await fetchDeleteMsgSaveTime(id);
      } catch (error) {
        console.error('删除消息存储时长配置失败', error);
      }
    }
  } else if (type === 'recall') {
    // 与旧版旧tr对齐：使用msgRecallId进行删除判断，先splice再调用删除API
    const id = recallSet.value[index].msgRecallId;
    recallSet.value.splice(index, 1);
    if (id) {
      try {
        await fetchDeleteRecallSet(id);
      } catch (error) {
        console.error('删除可撤回配置失败', error);
      }
    }
  } else if (type === 'monitoring') {
    // 与旧版旧tr对齐：使用msgMonitoringId进行删除判断，先splice再调用删除API
    const id = monitoringSet.value[index].msgMonitoringId;
    monitoringSet.value.splice(index, 1);
    if (id) {
      try {
        await fetchDeleteMonitoringSet(id);
      } catch (error) {
        console.error('删除聊天监控配置失败', error);
      }
    }
  } else if (type === 'jinyan') {
    // 与旧版旧tr对齐：使用msgJinyanId进行删除判断，先splice再调用删除API
    const id = msgjinYanSet.value[index].msgJinyanId;
    msgjinYanSet.value.splice(index, 1);
    if (id) {
      try {
        await fetchDeleteJinyanSet(id);
      } catch (error) {
        console.error('删除禁言配置失败', error);
      }
    }
  } else if (type === 'forbidden') {
    // 与旧版旧tr对齐：使用msgForbiddenId进行删除判断，先splice再调用删除API
    const id = forbiddenSet.value[index].msgForbiddenId;
    forbiddenSet.value.splice(index, 1);
    if (id) {
      try {
        await fetchDeleteForbiddenSet(id);
      } catch (error) {
        console.error('删除禁用IM配置失败', error);
      }
    }
  } else if (type === 'custom') {
    // 与旧版旧tr对齐：使用customListId进行删除判断，先splice再调用删除API
    const id = imCustomList.value[index].customListId;
    imCustomList.value.splice(index, 1);
    if (id) {
      try {
        await fetchDeleteCustomList(id);
      } catch (error) {
        console.error('删除自定义列表配置失败', error);
      }
    }
  } else if (type === 'leftCorner') {
    // 与旧版旧tr对齐：使用leftCornerId进行删除判断，先splice再调用删除API
    const id = imTopLeftList.value[index].leftCornerId;
    imTopLeftList.value.splice(index, 1);
    if (id) {
      try {
        await fetchDeleteLeftCorner(id);
      } catch (error) {
        console.error('删除左上角自定义配置失败', error);
      }
    }
  }
  // 与旧版旧tr对齐：删除成功后显示提示
  message.success($t('page.personalSetting.im.text5'));
}

// 渲染选中人员标签
function renderSelectedTags(type: string, index: number) {
  if (type === 'msgSaveTime') {
    const item = msgSaveTime.value[index];
    if (item.msgSaveType === 2 && item.msgSaveTypeName) {
      return item.msgSaveTypeName.split('、').map((name, i) =>
        h(
          NTag,
          {
            key: i,
            size: 'small',
            type: 'info',
            closable: true,
            onClose: () => {
              const names = item.msgSaveTypeName.split('、');
              const ids = item.msgSaveTypeId.split(',');
              names.splice(i, 1);
              ids.splice(i, 1);
              item.msgSaveTypeName = names.join('、');
              item.msgSaveTypeId = ids.join(',');
            }
          },
          { default: () => name }
        )
      );
    }
  } else if (type === 'recall') {
    const item = recallSet.value[index];
    if (item.msgRecallType === 2 && item.msgRecallTypeName) {
      return item.msgRecallTypeName.split('、').map((name, i) =>
        h(
          NTag,
          {
            key: i,
            size: 'small',
            type: 'info',
            closable: true,
            onClose: () => {
              const names = item.msgRecallTypeName.split('、');
              const ids = item.msgRecallTypeId.split(',');
              names.splice(i, 1);
              ids.splice(i, 1);
              item.msgRecallTypeName = names.join('、');
              item.msgRecallTypeId = ids.join(',');
            }
          },
          { default: () => name }
        )
      );
    }
  }
  return null;
}

// 保存窗体右边显示配置
async function onSaveImMsgSetting(index: number) {
  saving.value = true;
  try {
    const params = {
      id: imMsgSetting.value[index].id,
      xianshi: imMsgSetting.value[index].xianshi,
      authorityManagement: JSON.stringify(imMsgSetting.value[index].authorityManagement)
    };
    await fetchSaveImMsgSetting(params);
    message.success($t('page.personalSetting.im.text6'));
    await loadAllData();
  } catch (error) {
    console.error('保存窗体右边显示配置失败', error);
    message.error($t('page.personalSetting.im.text7'));
  } finally {
    saving.value = false;
  }
}

// 保存消息存储时长
async function onSaveMsgSaveTime(index: number) {
  saving.value = true;
  try {
    await fetchSaveMsgSaveTime(msgSaveTime.value[index]);
    message.success($t('page.personalSetting.im.text8'));
    await loadAllData();
  } catch (error) {
    console.error('保存消息存储时长失败', error);
    message.error($t('page.personalSetting.im.text9'));
  } finally {
    saving.value = false;
  }
}

// 保存可撤回设置
async function onSaveRecall(index: number) {
  saving.value = true;
  try {
    await fetchSaveRecallSet(recallSet.value[index]);
    message.success($t('page.personalSetting.im.text10'));
    await loadAllData();
  } catch (error) {
    console.error('保存可撤回设置失败', error);
    message.error($t('page.personalSetting.im.text11'));
  } finally {
    saving.value = false;
  }
}

// 保存聊天监控设置
async function onSaveMonitoring(index: number) {
  saving.value = true;
  try {
    await fetchSaveMonitoringSet(monitoringSet.value[index]);
    message.success($t('page.personalSetting.im.text12'));
    await loadAllData();
  } catch (error) {
    console.error('保存聊天监控设置失败', error);
    message.error($t('page.personalSetting.im.text13'));
  } finally {
    saving.value = false;
  }
}

// 保存全局禁言设置
async function onSaveJinyan(index: number) {
  saving.value = true;
  try {
    await fetchSaveJinyanSet(msgjinYanSet.value[index]);
    message.success($t('page.personalSetting.im.text14'));
    await loadAllData();
  } catch (error) {
    console.error('保存全局禁言设置失败', error);
    message.error($t('page.personalSetting.im.text15'));
  } finally {
    saving.value = false;
  }
}

// 保存禁用IM设置
async function onSaveForbidden(index: number) {
  saving.value = true;
  try {
    await fetchSaveForbiddenSet(forbiddenSet.value[index]);
    message.success($t('page.personalSetting.im.text16'));
    await loadAllData();
  } catch (error) {
    console.error('保存禁用IM设置失败', error);
    message.error($t('page.personalSetting.im.text17'));
  } finally {
    saving.value = false;
  }
}

// 保存列表自定义
async function onSaveCustomList(index: number) {
  saving.value = true;
  try {
    const params = {
      customListId: imCustomList.value[index].customListId,
      photo: imCustomList.value[index].photo,
      listName: imCustomList.value[index].listName,
      customListUrl: imCustomList.value[index].customListUrl,
      urlType: imCustomList.value[index].urlType,
      urlContent: JSON.stringify(imCustomList.value[index].urlContent),
      authorityManagement: JSON.stringify(imCustomList.value[index].authorityManagement)
    };
    await fetchSaveCustomList(params);
    message.success($t('page.personalSetting.im.text18'));
    await loadAllData();
  } catch (error) {
    console.error('保存列表自定义失败', error);
    message.error($t('page.personalSetting.im.text19'));
  } finally {
    saving.value = false;
  }
}

// 保存左上角自定义
async function onSaveLeftCorner(index: number) {
  saving.value = true;
  try {
    const params = {
      leftCornerId: imTopLeftList.value[index].leftCornerId,
      photo: imTopLeftList.value[index].photo,
      leftCornerUrl: imTopLeftList.value[index].leftCornerUrl,
      urlType: imTopLeftList.value[index].urlType,
      leftCornerLeftCorner: imTopLeftList.value[index].leftCornerLeftCorner,
      overallArrangement: imTopLeftList.value[index].overallArrangement,
      urlContent: JSON.stringify(imTopLeftList.value[index].urlContent),
      authorityManagement: JSON.stringify(imTopLeftList.value[index].authorityManagement)
    };
    await fetchSaveLeftCorner(params);
    message.success($t('page.personalSetting.im.text20'));
    await loadAllData();
  } catch (error) {
    console.error('保存左上角自定义失败', error);
    message.error($t('page.personalSetting.im.text21'));
  } finally {
    saving.value = false;
  }
}

// 保存IM尺寸（与旧版旧tr对齐，使用getFindIndexSetting和saveIndexSetting）
async function onSaveImSize() {
  saving.value = true;
  try {
    // 使用与旧版一致的API
    const params = {
      id: indexSettingId.value,
      imSize: JSON.stringify(imSize)
    };
    await saveIndexSetting(params);
    message.success($t('page.personalSetting.im.text22'));
    await loadAllData();
  } catch (error) {
    console.error('保存IM尺寸失败', error);
    message.error($t('page.personalSetting.im.text23'));
  } finally {
    saving.value = false;
  }
}

// 加载徽标接口列表
async function loadSimpleList() {
  try {
    const res = await fetchGetSimple();
    if (res.data) {
      simpleList.value = res.data;
    }
  } catch (error) {
    console.error('加载徽标接口列表失败', error);
    message.error($t('page.personalSetting.im.text24'));
  }
}

// 加载所有数据（与旧版旧tr对齐）
async function loadAllData() {
  loading.value = true;
  try {
    // 1. 获取首页设置ID（与旧版对齐，使用getFindIndexSetting获取indexSettingId）
    const indexRes = await getFindIndexSetting({ origin: window.location.origin });
    // 服务层泛型为 { data?: Array<...> }：拦截器解包 R.data 后，业务体仍含一层 data 数组
    const indexPayload = indexRes.data;
    const firstIndexSetting = indexPayload?.data?.[0];
    if (firstIndexSetting) {
      indexSettingId.value = firstIndexSetting.id ?? '';
      // 解析并设置IM尺寸（与旧版旧tr对齐：无try-catch，直接解析）
      if (firstIndexSetting.imSize) {
        const sizeObj =
          typeof firstIndexSetting.imSize === 'string'
            ? JSON.parse(firstIndexSetting.imSize)
            : firstIndexSetting.imSize;
        imSize.width = sizeObj.width || '';
        imSize.height = sizeObj.height || '';
      }
    }

    // 2. 获取全部IM配置
    const res = await fetchGetImMsgSettingAll();
    const data = res.data;
    if (data) {
      // 窗体右边显示
      if (data.imMsgSetting && data.imMsgSetting.length > 0) {
        imMsgSetting.value = data.imMsgSetting.map((item: any) => ({
          ...item,
          authorityManagement: item.authorityManagement
            ? typeof item.authorityManagement === 'string'
              ? JSON.parse(item.authorityManagement)
              : item.authorityManagement
            : { userList: [], deptList: [], roleList: [] }
        }));
      }
      // 消息存储时长
      if (data.imMsgSaveSettings && data.imMsgSaveSettings.length > 0) {
        msgSaveTime.value = data.imMsgSaveSettings as typeof msgSaveTime.value;
      }
      // 可撤回设置
      if (data.imMsgRecallSettings && data.imMsgRecallSettings.length > 0) {
        recallSet.value = data.imMsgRecallSettings as typeof recallSet.value;
      }
      // 聊天监控（与旧版旧tr对齐：msgMonitoringIsDalete转换为数字类型）
      if (data.imMsgMonitoringSettings && data.imMsgMonitoringSettings.length > 0) {
        monitoringSet.value = data.imMsgMonitoringSettings.map((item: any) => ({
          ...item,
          msgMonitoringIsDalete: Number(item.msgMonitoringIsDalete)
        }));
      }
      // 全局禁言
      if (data.imMsgJinyanSettings && data.imMsgJinyanSettings.length > 0) {
        msgjinYanSet.value = data.imMsgJinyanSettings as typeof msgjinYanSet.value;
      }
      // 禁用IM
      if (data.imMsgForbiddeSettings && data.imMsgForbiddeSettings.length > 0) {
        forbiddenSet.value = data.imMsgForbiddeSettings as typeof forbiddenSet.value;
      }
      // 自定义列表（与旧版旧tr对齐：urlType!=3时从urlContent[0]取urlName）
      if (data.imCustomLists && data.imCustomLists.length > 0) {
        imCustomList.value = data.imCustomLists.map((item: any) => {
          // 解析urlContent（可能是JSON字符串）
          let parsedUrlContent = null;
          if (item.urlContent) {
            parsedUrlContent = typeof item.urlContent === 'string' ? JSON.parse(item.urlContent) : item.urlContent;
          }
          // 解析authorityManagement（可能是JSON字符串）
          const parsedAuth = item.authorityManagement
            ? typeof item.authorityManagement === 'string'
              ? JSON.parse(item.authorityManagement)
              : item.authorityManagement
            : { userList: [], deptList: [], roleList: [] };
          // 当urlType不为3（菜单或应用）且urlContent数组有元素时，取第一个元素的name作为urlName
          let urlName = '';
          if (item.urlType != 3 && parsedUrlContent && parsedUrlContent[0]) {
            urlName = parsedUrlContent[0].name || '';
          }
          return {
            ...item,
            urlContent: parsedUrlContent,
            authorityManagement: parsedAuth,
            urlName
          };
        });
      }
      // 左上角自定义（与旧版旧tr对齐：urlType!=3时从urlContent[0]取urlName）
      if (data.imTopLeftCornerCustoms && data.imTopLeftCornerCustoms.length > 0) {
        imTopLeftList.value = data.imTopLeftCornerCustoms.map((item: any) => {
          // 解析urlContent（可能是JSON字符串）
          let parsedUrlContent = null;
          if (item.urlContent) {
            parsedUrlContent = typeof item.urlContent === 'string' ? JSON.parse(item.urlContent) : item.urlContent;
          }
          // 解析authorityManagement（可能是JSON字符串）
          const parsedAuth = item.authorityManagement
            ? typeof item.authorityManagement === 'string'
              ? JSON.parse(item.authorityManagement)
              : item.authorityManagement
            : { userList: [], deptList: [], roleList: [] };
          // 当urlType不为3（菜单或应用）且urlContent数组有元素时，取第一个元素的name作为urlName
          let urlName = '';
          if (item.urlType != 3 && parsedUrlContent && parsedUrlContent[0]) {
            urlName = parsedUrlContent[0].name || '';
          }
          return {
            ...item,
            urlContent: parsedUrlContent,
            authorityManagement: parsedAuth,
            urlName
          };
        });
      }
    }
  } catch (error) {
    console.error('加载IM配置数据失败', error);
    message.error($t('page.personalSetting.im.text25'));
  } finally {
    loading.value = false;
  }
}

// 初始化
onMounted(() => {
  loadAllData();
  loadSimpleList();
});
</script>

<template>
  <NCard :title="$t('page.personalSetting.im.text1')" :bordered="false" class="im-config-card">
    <NSpin :show="loading">
      <NCollapse
        default-expanded-names="['msgRight', 'msgSave', 'recall', 'monitor', 'jinyan', 'forbidden', 'custom', 'leftCorner', 'imSize']"
        accordion
      >
        <!-- 8.1 窗体右边显示 -->
        <NCollapseItem :title="$t('page.personalSetting.im.text2')" name="msgRight">
          <div class="section-content">
            <div v-for="(item, index) in imMsgSetting" :key="index" class="config-item">
              <NGrid :cols="3" :x-gap="16" :y-gap="12">
                <NGi>
                  <NFormItem :label="$t('page.personalSetting.im.text3')">
                    <NSelect
                      v-model:value="item.xianshi"
                      :options="[
                        { label: '个人信息', value: 'userInfo' },
                        { label: '应用信息', value: 'app' }
                      ]"
                      style="width: 160px"
                    />
                  </NFormItem>
                </NGi>
                <NGi :span="2">
                  <NFormItem :label="$t('page.personalSetting.im.text4')">
                    <NSpace>
                      <NButton size="small" @click="openUserSelector('imMsgSetting', index)">
                        {{ $t('page.personalSetting.quicklyApp.selectUser') }}
                      </NButton>
                      <NButton size="small" @click="openDeptSelector('imMsgSetting', index)">
                        {{ $t('page.personalSetting.quicklyApp.selectDept') }}
                      </NButton>
                      <NButton size="small" @click="openRoleSelector('imMsgSetting', index)">
                        {{ $t('page.personalSetting.quicklyApp.selectRole') }}
                      </NButton>
                    </NSpace>
                  </NFormItem>
                </NGi>
              </NGrid>
              <NDivider style="margin: 12px 0" />
              <NSpace>
                <NButton type="primary" size="small" :loading="saving" @click="onSaveImMsgSetting(index)">
                  {{ $t('page.personalSetting.im.text5') }}
                </NButton>
                <NButton type="default" size="small" @click="addConfig('imMsgSetting')">
                  <template #icon>
                    <NIcon aria-hidden="true"><AddCircleOutline /></NIcon>
                  </template>
                  新增
                </NButton>
                <NPopconfirm v-if="imMsgSetting.length > 1" @positive-click="deleteConfig('imMsgSetting', index)">
                  <template #trigger>
                    <NButton type="error" size="small">
                      <template #icon>
                        <NIcon aria-hidden="true"><RemoveCircleOutline /></NIcon>
                      </template>
                      删除
                    </NButton>
                  </template>
                  <template #default><span>确定删除此配置项吗？</span></template>
                </NPopconfirm>
              </NSpace>
              <NDivider v-if="index < imMsgSetting.length - 1" />
            </div>
          </div>
        </NCollapseItem>

        <!-- 8.2 消息存储时长 -->
        <NCollapseItem title="8.2 消息存储时长" name="msgSave">
          <div class="section-content">
            <div v-for="(item, index) in msgSaveTime" :key="index" class="config-item">
              <NGrid :cols="4" :x-gap="16" :y-gap="12">
                <NGi>
                  <NFormItem label="人员类型">
                    <NSelect
                      v-model:value="item.msgSaveType"
                      :options="personTypeOptions"
                      style="width: 120px"
                      @update:value="val => handlePersonTypeChange(val, index, 'msgSaveTime')"
                    />
                  </NFormItem>
                </NGi>
                <NGi v-if="item.msgSaveType === 2">
                  <NFormItem label="指定人">
                    <NInput
                      :value="item.msgSaveTypeName"
                      placeholder="点击选择用户"
                      readonly
                      style="width: 200px"
                      @click="openUserSelector('msgSaveTime', index)"
                    />
                  </NFormItem>
                </NGi>
                <NGi v-if="item.msgSaveType === 3">
                  <NFormItem label="指定角色">
                    <NInput
                      :value="item.msgSaveTypeName"
                      placeholder="点击选择角色"
                      readonly
                      style="width: 200px"
                      @click="openRoleSelector('msgSaveTime', index)"
                    />
                  </NFormItem>
                </NGi>
                <NGi v-if="item.msgSaveType === 4">
                  <NFormItem label="指定部门">
                    <NInput
                      :value="item.msgSaveTypeName"
                      placeholder="点击选择部门"
                      readonly
                      style="width: 200px"
                      @click="openDeptSelector('msgSaveTime', index)"
                    />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem label="存储时长">
                    <NInputNumber
                      :value="item.msgSaveLongTime === '' || item.msgSaveLongTime == null ? null : Number(item.msgSaveLongTime)"
                      :min="0"
                      style="width: 100px"
                      @update:value="v => (item.msgSaveLongTime = v == null ? '' : String(v))"
                    />
                    <NSelect
                      v-model:value="item.msgSaveUnit"
                      :options="saveUnitOptions"
                      style="width: 80px; margin-left: 8px"
                    />
                  </NFormItem>
                </NGi>
              </NGrid>
              <NP depth="3" style="margin-top: 4px; font-size: 12px">输入0表示永久存储</NP>
              <NDivider style="margin: 12px 0" />
              <NSpace>
                <NButton type="primary" size="small" :loading="saving" @click="onSaveMsgSaveTime(index)">保存</NButton>
                <NButton type="default" size="small" @click="addConfig('msgSaveTime')">
                  <template #icon>
                    <NIcon aria-hidden="true"><AddCircleOutline /></NIcon>
                  </template>
                  新增
                </NButton>
                <NPopconfirm v-if="msgSaveTime.length > 1" @positive-click="deleteConfig('msgSaveTime', index)">
                  <template #trigger>
                    <NButton type="error" size="small">
                      <template #icon>
                        <NIcon aria-hidden="true"><RemoveCircleOutline /></NIcon>
                      </template>
                      删除
                    </NButton>
                  </template>
                  <template #default><span>确定删除此配置项吗？</span></template>
                </NPopconfirm>
              </NSpace>
              <NDivider v-if="index < msgSaveTime.length - 1" />
            </div>
          </div>
        </NCollapseItem>

        <!-- 8.3 可撤回设置 -->
        <NCollapseItem title="8.3 可撤回设置" name="recall">
          <div class="section-content">
            <div v-for="(item, index) in recallSet" :key="index" class="config-item">
              <NGrid :cols="4" :x-gap="16" :y-gap="12">
                <NGi>
                  <NFormItem label="人员类型">
                    <NSelect
                      v-model:value="item.msgRecallType"
                      :options="personTypeOptions.filter(opt => opt.value !== 1)"
                      style="width: 120px"
                      @update:value="val => handlePersonTypeChange(val, index, 'recall')"
                    />
                  </NFormItem>
                </NGi>
                <NGi v-if="item.msgRecallType === 2">
                  <NFormItem label="指定人">
                    <NInput
                      :value="item.msgRecallTypeName"
                      placeholder="点击选择用户"
                      readonly
                      style="width: 200px"
                      @click="openUserSelector('recall', index)"
                    />
                  </NFormItem>
                </NGi>
                <NGi v-if="item.msgRecallType === 3">
                  <NFormItem label="指定角色">
                    <NInput
                      :value="item.msgRecallTypeName"
                      placeholder="点击选择角色"
                      readonly
                      style="width: 200px"
                      @click="openRoleSelector('recall', index)"
                    />
                  </NFormItem>
                </NGi>
                <NGi v-if="item.msgRecallType === 4">
                  <NFormItem label="指定部门">
                    <NInput
                      :value="item.msgRecallTypeName"
                      placeholder="点击选择部门"
                      readonly
                      style="width: 200px"
                      @click="openDeptSelector('recall', index)"
                    />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem label="可撤回时间">
                    <NInputNumber
                      :value="item.msgRecallLongTime === '' || item.msgRecallLongTime == null ? null : Number(item.msgRecallLongTime)"
                      :min="1"
                      style="width: 100px"
                      @update:value="v => (item.msgRecallLongTime = v == null ? '' : String(v))"
                    />
                    <span style="margin-left: 8px">分钟</span>
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem label="显示撤回痕迹">
                    <NSwitch v-model:value="item.msgRecallIfTrace" checked-value="1" unchecked-value="0" />
                  </NFormItem>
                </NGi>
              </NGrid>
              <NDivider style="margin: 12px 0" />
              <NSpace>
                <NButton type="primary" size="small" :loading="saving" @click="onSaveRecall(index)">保存</NButton>
                <NButton type="default" size="small" @click="addConfig('recall')">
                  <template #icon>
                    <NIcon aria-hidden="true"><AddCircleOutline /></NIcon>
                  </template>
                  新增
                </NButton>
                <NPopconfirm v-if="recallSet.length > 1" @positive-click="deleteConfig('recall', index)">
                  <template #trigger>
                    <NButton type="error" size="small">
                      <template #icon>
                        <NIcon aria-hidden="true"><RemoveCircleOutline /></NIcon>
                      </template>
                      删除
                    </NButton>
                  </template>
                  <template #default><span>确定删除此配置项吗？</span></template>
                </NPopconfirm>
              </NSpace>
              <NDivider v-if="index < recallSet.length - 1" />
            </div>
          </div>
        </NCollapseItem>

        <!-- 8.4 聊天监控用户 -->
        <NCollapseItem title="8.4 聊天监控用户" name="monitor">
          <div class="section-content">
            <div v-for="(item, index) in monitoringSet" :key="index" class="config-item">
              <NGrid :cols="4" :x-gap="16" :y-gap="12">
                <NGi>
                  <NFormItem label="监控人员类型">
                    <NSelect
                      v-model:value="item.msgMonitoringType"
                      :options="personTypeOptions.filter(opt => opt.value !== 1)"
                      style="width: 120px"
                      @update:value="val => handlePersonTypeChange(val, index, 'monitoring')"
                    />
                  </NFormItem>
                </NGi>
                <NGi v-if="item.msgMonitoringType === 2">
                  <NFormItem label="指定人">
                    <NInput
                      :value="item.msgMonitoringTypeName"
                      placeholder="点击选择用户"
                      readonly
                      style="width: 200px"
                      @click="openUserSelector('monitoring', index)"
                    />
                  </NFormItem>
                </NGi>
                <NGi v-if="item.msgMonitoringType === 3">
                  <NFormItem label="指定角色">
                    <NInput
                      :value="item.msgMonitoringTypeName"
                      placeholder="点击选择角色"
                      readonly
                      style="width: 200px"
                      @click="openRoleSelector('monitoring', index)"
                    />
                  </NFormItem>
                </NGi>
                <NGi v-if="item.msgMonitoringType === 4">
                  <NFormItem label="指定部门">
                    <NInput
                      :value="item.msgMonitoringTypeName"
                      placeholder="点击选择部门"
                      readonly
                      style="width: 200px"
                      @click="openDeptSelector('monitoring', index)"
                    />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem label="被监控人员类型">
                    <NSelect
                      v-model:value="item.msgQuiltMonitoringType"
                      :options="personTypeOptions.filter(opt => opt.value !== 1)"
                      style="width: 120px"
                      @update:value="val => handlePersonTypeChange(val, index, 'monitoringQuilt')"
                    />
                  </NFormItem>
                </NGi>
                <NGi v-if="item.msgQuiltMonitoringType === 2">
                  <NFormItem label="指定人">
                    <NInput
                      :value="item.msgQuiltMonitoringTypeName"
                      placeholder="点击选择用户"
                      readonly
                      style="width: 200px"
                      @click="openUserSelector('monitoringQuilt', index)"
                    />
                  </NFormItem>
                </NGi>
                <NGi v-if="item.msgQuiltMonitoringType === 3">
                  <NFormItem label="指定角色">
                    <NInput
                      :value="item.msgQuiltMonitoringTypeName"
                      placeholder="点击选择角色"
                      readonly
                      style="width: 200px"
                      @click="openRoleSelector('monitoringQuilt', index)"
                    />
                  </NFormItem>
                </NGi>
                <NGi v-if="item.msgQuiltMonitoringType === 4">
                  <NFormItem label="指定部门">
                    <NInput
                      :value="item.msgQuiltMonitoringTypeName"
                      placeholder="点击选择部门"
                      readonly
                      style="width: 200px"
                      @click="openDeptSelector('monitoringQuilt', index)"
                    />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem label="可删除消息">
                    <NSwitch v-model:value="item.msgMonitoringIsDalete" checked-value="1" unchecked-value="0" />
                  </NFormItem>
                </NGi>
              </NGrid>
              <NDivider style="margin: 12px 0" />
              <NSpace>
                <NButton type="primary" size="small" :loading="saving" @click="onSaveMonitoring(index)">保存</NButton>
                <NButton type="default" size="small" @click="addConfig('monitoring')">
                  <template #icon>
                    <NIcon aria-hidden="true"><AddCircleOutline /></NIcon>
                  </template>
                  新增
                </NButton>
                <NPopconfirm v-if="monitoringSet.length > 1" @positive-click="deleteConfig('monitoring', index)">
                  <template #trigger>
                    <NButton type="error" size="small">
                      <template #icon>
                        <NIcon aria-hidden="true"><RemoveCircleOutline /></NIcon>
                      </template>
                      删除
                    </NButton>
                  </template>
                  <template #default><span>确定删除此配置项吗？</span></template>
                </NPopconfirm>
              </NSpace>
              <NDivider v-if="index < monitoringSet.length - 1" />
            </div>
          </div>
        </NCollapseItem>

        <!-- 8.5 全局禁言 -->
        <NCollapseItem title="8.5 全局禁言" name="jinyan">
          <div class="section-content">
            <div v-for="(item, index) in msgjinYanSet" :key="index" class="config-item">
              <NGrid :cols="4" :x-gap="16" :y-gap="12">
                <NGi>
                  <NFormItem label="人员类型">
                    <NSelect
                      v-model:value="item.msgJinyanType"
                      :options="personTypeOptions.filter(opt => opt.value !== 1)"
                      style="width: 120px"
                      @update:value="val => handlePersonTypeChange(val, index, 'jinyan')"
                    />
                  </NFormItem>
                </NGi>
                <NGi v-if="item.msgJinyanType === 2">
                  <NFormItem label="指定人">
                    <NInput
                      :value="item.msgJinyanTypeName"
                      placeholder="点击选择用户"
                      readonly
                      style="width: 200px"
                      @click="openUserSelector('jinyan', index)"
                    />
                  </NFormItem>
                </NGi>
                <NGi v-if="item.msgJinyanType === 3">
                  <NFormItem label="指定角色">
                    <NInput
                      :value="item.msgJinyanTypeName"
                      placeholder="点击选择角色"
                      readonly
                      style="width: 200px"
                      @click="openRoleSelector('jinyan', index)"
                    />
                  </NFormItem>
                </NGi>
                <NGi v-if="item.msgJinyanType === 4">
                  <NFormItem label="指定部门">
                    <NInput
                      :value="item.msgJinyanTypeName"
                      placeholder="点击选择部门"
                      readonly
                      style="width: 200px"
                      @click="openDeptSelector('jinyan', index)"
                    />
                  </NFormItem>
                </NGi>
              </NGrid>
              <NDivider style="margin: 12px 0" />
              <NSpace>
                <NButton type="primary" size="small" :loading="saving" @click="onSaveJinyan(index)">保存</NButton>
                <NButton type="default" size="small" @click="addConfig('jinyan')">
                  <template #icon>
                    <NIcon aria-hidden="true"><AddCircleOutline /></NIcon>
                  </template>
                  新增
                </NButton>
                <NPopconfirm v-if="msgjinYanSet.length > 1" @positive-click="deleteConfig('jinyan', index)">
                  <template #trigger>
                    <NButton type="error" size="small">
                      <template #icon>
                        <NIcon aria-hidden="true"><RemoveCircleOutline /></NIcon>
                      </template>
                      删除
                    </NButton>
                  </template>
                  <template #default><span>确定删除此配置项吗？</span></template>
                </NPopconfirm>
              </NSpace>
              <NDivider v-if="index < msgjinYanSet.length - 1" />
            </div>
          </div>
        </NCollapseItem>

        <!-- 8.6 禁用IM -->
        <NCollapseItem title="8.6 禁用IM" name="forbidden">
          <div class="section-content">
            <div v-for="(item, index) in forbiddenSet" :key="index" class="config-item">
              <NGrid :cols="4" :x-gap="16" :y-gap="12">
                <NGi>
                  <NFormItem label="人员类型">
                    <NSelect
                      v-model:value="item.msgForbiddenType"
                      :options="personTypeOptions.filter(opt => opt.value !== 1)"
                      style="width: 120px"
                      @update:value="val => handlePersonTypeChange(val, index, 'forbidden')"
                    />
                  </NFormItem>
                </NGi>
                <NGi v-if="item.msgForbiddenType === 2">
                  <NFormItem label="指定人">
                    <NInput
                      :value="item.msgForbiddenTypeName"
                      placeholder="点击选择用户"
                      readonly
                      style="width: 200px"
                      @click="openUserSelector('forbidden', index)"
                    />
                  </NFormItem>
                </NGi>
                <NGi v-if="item.msgForbiddenType === 3">
                  <NFormItem label="指定角色">
                    <NInput
                      :value="item.msgForbiddenTypeName"
                      placeholder="点击选择角色"
                      readonly
                      style="width: 200px"
                      @click="openRoleSelector('forbidden', index)"
                    />
                  </NFormItem>
                </NGi>
                <NGi v-if="item.msgForbiddenType === 4">
                  <NFormItem label="指定部门">
                    <NInput
                      :value="item.msgForbiddenTypeName"
                      placeholder="点击选择部门"
                      readonly
                      style="width: 200px"
                      @click="openDeptSelector('forbidden', index)"
                    />
                  </NFormItem>
                </NGi>
              </NGrid>
              <NDivider style="margin: 12px 0" />
              <NSpace>
                <NButton type="primary" size="small" :loading="saving" @click="onSaveForbidden(index)">保存</NButton>
                <NButton type="default" size="small" @click="addConfig('forbidden')">
                  <template #icon>
                    <NIcon aria-hidden="true"><AddCircleOutline /></NIcon>
                  </template>
                  新增
                </NButton>
                <NPopconfirm v-if="forbiddenSet.length > 1" @positive-click="deleteConfig('forbidden', index)">
                  <template #trigger>
                    <NButton type="error" size="small">
                      <template #icon>
                        <NIcon aria-hidden="true"><RemoveCircleOutline /></NIcon>
                      </template>
                      删除
                    </NButton>
                  </template>
                  <template #default><span>确定删除此配置项吗？</span></template>
                </NPopconfirm>
              </NSpace>
              <NDivider v-if="index < forbiddenSet.length - 1" />
            </div>
          </div>
        </NCollapseItem>

        <!-- 8.7 列表自定义 -->
        <NCollapseItem title="8.7 列表自定义" name="custom">
          <div class="section-content">
            <div v-for="(item, index) in imCustomList" :key="index" class="config-item">
              <NGrid :cols="3" :x-gap="16" :y-gap="12">
                <NGi>
                  <NFormItem label="列表图标">
                    <NUpload
                      action="/api/admin/FileUploadServer/uploadFile"
                      :headers="uploadHeaders"
                      :show-file-list="false"
                      :before-upload="beforeUpload"
                      @change="(info: any) => handleUpload(info, index, 'custom')"
                    >
                      <NSpace v-if="item.photo">
                        <NImage :src="getImageUrl(item.photo)" width="40" height="40" />
                        <NButton text @click="openImagePreview(getImageUrl(item.photo))">
                          <NIcon aria-hidden="true"><EyeOutline /></NIcon>
                        </NButton>
                        <NButton text type="error" @click="deleteImage(index, 'custom')">
                          <NIcon aria-hidden="true"><TrashOutline /></NIcon>
                        </NButton>
                      </NSpace>
                      <NButton v-else type="primary" size="small">上传图标</NButton>
                    </NUpload>
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem label="业务名称">
                    <NInput v-model:value="item.listName" placeholder="请输入名称" style="width: 140px" />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem label="徽标接口">
                    <NSelect
                      v-model:value="item.customListUrl"
                      :options="simpleList.map(s => ({ label: s.name, value: s.id }))"
                      placeholder="请选择"
                      style="width: 140px"
                      clearable
                    />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem label="链接类型">
                    <NSelect
                      v-model:value="item.urlType"
                      :options="urlTypeOptions"
                      style="width: 120px"
                      @update:value="val => handleUrlTypeChange(val, index, 'custom')"
                    />
                  </NFormItem>
                </NGi>
                <NGi v-if="item.urlType === 1">
                  <NFormItem label="选择菜单">
                    <NInput
                      :value="item.urlName"
                      placeholder="点击选择菜单"
                      readonly
                      style="width: 140px"
                      @click="openMenuSelector(index, 'custom')"
                    />
                  </NFormItem>
                </NGi>
                <NGi v-if="item.urlType === 2">
                  <NFormItem label="选择应用">
                    <NInput
                      :value="item.urlName"
                      placeholder="点击选择应用"
                      readonly
                      style="width: 140px"
                      @click="openAppSelector(index, 'custom')"
                    />
                  </NFormItem>
                </NGi>
                <NGi v-if="item.urlType === 3">
                  <NFormItem label="URL地址">
                    <NInput v-model:value="item.urlContent" placeholder="请输入URL" style="width: 200px" />
                  </NFormItem>
                </NGi>
                <NGi :span="3">
                  <NFormItem label="权限设置">
                    <NSpace>
                      <NButton size="small" @click="openUserSelector('custom', index)">选择用户</NButton>
                      <NButton size="small" @click="openDeptSelector('custom', index)">选择部门</NButton>
                      <NButton size="small" @click="openRoleSelector('custom', index)">选择角色</NButton>
                    </NSpace>
                  </NFormItem>
                </NGi>
              </NGrid>
              <NDivider style="margin: 12px 0" />
              <NSpace>
                <NButton type="primary" size="small" :loading="saving" @click="onSaveCustomList(index)">保存</NButton>
                <NButton type="default" size="small" @click="addConfig('custom')">
                  <template #icon>
                    <NIcon aria-hidden="true"><AddCircleOutline /></NIcon>
                  </template>
                  新增
                </NButton>
                <NPopconfirm v-if="imCustomList.length > 0" @positive-click="deleteConfig('custom', index)">
                  <template #trigger>
                    <NButton type="error" size="small">
                      <template #icon>
                        <NIcon aria-hidden="true"><RemoveCircleOutline /></NIcon>
                      </template>
                      删除
                    </NButton>
                  </template>
                  <template #default><span>确定删除此配置项吗？</span></template>
                </NPopconfirm>
              </NSpace>
              <NDivider v-if="index < imCustomList.length - 1" />
            </div>
            <div v-if="imCustomList.length === 0" style="text-align: center; padding: 20px">
              <NText depth="3">暂无配置，点击下方按钮添加</NText>
              <div style="margin-top: 12px">
                <NButton type="primary" @click="addConfig('custom')">
                  <template #icon>
                    <NIcon aria-hidden="true"><AddCircleOutline /></NIcon>
                  </template>
                  添加配置
                </NButton>
              </div>
            </div>
          </div>
        </NCollapseItem>

        <!-- 8.8 左上角自定义 -->
        <NCollapseItem title="8.8 左上角自定义" name="leftCorner">
          <div class="section-content">
            <div v-for="(item, index) in imTopLeftList" :key="index" class="config-item">
              <NGrid :cols="3" :x-gap="16" :y-gap="12">
                <NGi>
                  <NFormItem label="图标">
                    <NUpload
                      action="/api/admin/FileUploadServer/uploadFile"
                      :headers="uploadHeaders"
                      :show-file-list="false"
                      :before-upload="beforeUpload"
                      @change="(info: any) => handleUpload(info, index, 'leftCorner')"
                    >
                      <NSpace v-if="item.photo">
                        <NImage :src="getImageUrl(item.photo)" width="40" height="40" />
                        <NButton text @click="openImagePreview(getImageUrl(item.photo))">
                          <NIcon aria-hidden="true"><EyeOutline /></NIcon>
                        </NButton>
                        <NButton text type="error" @click="deleteImage(index, 'leftCorner')">
                          <NIcon aria-hidden="true"><TrashOutline /></NIcon>
                        </NButton>
                      </NSpace>
                      <NButton v-else type="primary" size="small">上传图标</NButton>
                    </NUpload>
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem label="徽标接口">
                    <NSelect
                      v-model:value="item.leftCornerUrl"
                      :options="simpleList.map(s => ({ label: s.name, value: s.id }))"
                      placeholder="请选择"
                      style="width: 140px"
                      clearable
                    />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem label="链接类型">
                    <NSelect
                      v-model:value="item.urlType"
                      :options="urlTypeOptions"
                      style="width: 120px"
                      @update:value="val => handleUrlTypeChange(val, index, 'leftCorner')"
                    />
                  </NFormItem>
                </NGi>
                <NGi v-if="item.urlType === 1">
                  <NFormItem label="选择菜单">
                    <NInput
                      :value="item.urlName"
                      placeholder="点击选择菜单"
                      readonly
                      style="width: 140px"
                      @click="openMenuSelector(index, 'leftCorner')"
                    />
                  </NFormItem>
                </NGi>
                <NGi v-if="item.urlType === 2">
                  <NFormItem label="选择应用">
                    <NInput
                      :value="item.urlName"
                      placeholder="点击选择应用"
                      readonly
                      style="width: 140px"
                      @click="openAppSelector(index, 'leftCorner')"
                    />
                  </NFormItem>
                </NGi>
                <NGi v-if="item.urlType === 3">
                  <NFormItem label="URL地址">
                    <NInput v-model:value="item.urlContent" placeholder="请输入URL" style="width: 200px" />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem label="位置">
                    <NSelect
                      v-model:value="item.leftCornerLeftCorner"
                      :options="positionOptions"
                      style="width: 100px"
                    />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem label="布局结构">
                    <NSelect v-model:value="item.overallArrangement" :options="layoutOptions" style="width: 120px" />
                  </NFormItem>
                </NGi>
                <NGi :span="3">
                  <NFormItem label="权限设置">
                    <NSpace>
                      <NButton size="small" @click="openUserSelector('leftCorner', index)">选择用户</NButton>
                      <NButton size="small" @click="openDeptSelector('leftCorner', index)">选择部门</NButton>
                      <NButton size="small" @click="openRoleSelector('leftCorner', index)">选择角色</NButton>
                    </NSpace>
                  </NFormItem>
                </NGi>
              </NGrid>
              <NDivider style="margin: 12px 0" />
              <NSpace>
                <NButton type="primary" size="small" :loading="saving" @click="onSaveLeftCorner(index)">保存</NButton>
                <NButton type="default" size="small" @click="addConfig('leftCorner')">
                  <template #icon>
                    <NIcon aria-hidden="true"><AddCircleOutline /></NIcon>
                  </template>
                  新增
                </NButton>
                <NPopconfirm v-if="imTopLeftList.length > 0" @positive-click="deleteConfig('leftCorner', index)">
                  <template #trigger>
                    <NButton type="error" size="small">
                      <template #icon>
                        <NIcon aria-hidden="true"><RemoveCircleOutline /></NIcon>
                      </template>
                      删除
                    </NButton>
                  </template>
                  <template #default><span>确定删除此配置项吗？</span></template>
                </NPopconfirm>
              </NSpace>
              <NDivider v-if="index < imTopLeftList.length - 1" />
            </div>
            <div v-if="imTopLeftList.length === 0" style="text-align: center; padding: 20px">
              <NText depth="3">暂无配置，点击下方按钮添加</NText>
              <div style="margin-top: 12px">
                <NButton type="primary" @click="addConfig('leftCorner')">
                  <template #icon>
                    <NIcon aria-hidden="true"><AddCircleOutline /></NIcon>
                  </template>
                  添加配置
                </NButton>
              </div>
            </div>
          </div>
        </NCollapseItem>

        <!-- 8.9 IM默认尺寸 -->
        <NCollapseItem title="8.9 IM默认尺寸" name="imSize">
          <div class="section-content">
            <NGrid :cols="4" :x-gap="16">
              <NGi>
                <NFormItem label="高度">
                  <NInputNumber
                    :value="imSize.height === '' ? null : Number(imSize.height)"
                    :min="0"
                    placeholder="高度"
                    style="width: 120px"
                    @update:value="v => (imSize.height = v == null ? '' : String(v))"
                  />
                  <span style="margin-left: 8px">px</span>
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="宽度">
                  <NInputNumber
                    :value="imSize.width === '' ? null : Number(imSize.width)"
                    :min="0"
                    placeholder="宽度"
                    style="width: 120px"
                    @update:value="v => (imSize.width = v == null ? '' : String(v))"
                  />
                  <span style="margin-left: 8px">px</span>
                </NFormItem>
              </NGi>
              <NGi>
                <NButton type="primary" :loading="saving" style="margin-top: 24px" @click="onSaveImSize">保存</NButton>
              </NGi>
            </NGrid>
          </div>
        </NCollapseItem>
      </NCollapse>
    </NSpin>

    <!-- 图片预览 -->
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

    <!-- 角色选择器 -->
    <RoleSelectorModal
      v-model:visible="roleSelectorVisible"
      v-model="roleSelectorData"
      :multiple="true"
      @confirm="onRoleConfirm"
    />

    <!-- 应用选择器 -->
    <AppSelector
      :visible="appSelectorVisible"
      :limit="1"
      @update:visible="(val: boolean) => (appSelectorVisible = val)"
      @confirm="onAppConfirm"
    />

    <!-- 菜单选择器 -->
    <MenuSelectorModal
      v-model:visible="menuSelectorVisible"
      v-model="menuSelectorData"
      :single="true"
      @confirm="onMenuConfirm"
    />
  </NCard>
</template>

<style scoped>
.im-config-card {
  max-width: 1200px;
}

.section-content {
  padding: 0;
}

.config-item {
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  margin-bottom: 8px;
}
</style>
