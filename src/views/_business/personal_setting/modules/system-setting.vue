<script setup lang="ts">
/**
 * 系统设置组件
 * 功能对齐j前端 System.vue
 * - 全局样式设置（宽度、背景、字体）
 * - IM消息通知设置（WebSocket开关）
 * - 消息推送配置（推送类型、key、secret）
 * - 短信通知配置
 * - 引导页设置
 * - 在线预览设置
 * - 表格协同设置
 * - 其他设置（客服名片、logo、标题、icon）
 */
import { computed, onMounted, reactive, ref } from 'vue';
import {
  NAlert,
  NAvatar,
  NButton,
  NCard,
  NCheckbox,
  NCheckboxGroup,
  NCollapse,
  NCollapseItem,
  NColorPicker,
  NDivider,
  NForm,
  NFormItem,
  NFormItemGi,
  NGi,
  NGrid,
  NIcon,
  NImage,
  NImageGroup,
  NInput,
  NInputGroup,
  NInputGroupLabel,
  NInputNumber,
  NModal,
  NRadio,
  NRadioGroup,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NTag,
  NText,
  NTooltip,
  NUpload
} from 'naive-ui';
import type { SelectOption, UploadFileInfo } from 'naive-ui';
import { AddOutline, CloudUploadOutline, EyeOutline, RemoveOutline, TrashOutline } from '@vicons/ionicons5';
import setSystemApi from '@/service/api/system/setSystem';
import { fetchGetAppLogo, fetchSaveAppLogo } from '@/service/api/system/personal-setting';
import { getAuthorization } from '@/service/request/shared';
import { useAuth } from '@/hooks/business/auth';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import { $t } from '@/locales';
import { PERSONAL_SETTING_PERMS } from '../perms';

defineOptions({ name: 'SystemSetting' });

// ========== 状态定义 ==========

const loading = ref(false);
const saving = ref(false);

// 全局样式设置
const globalStyle = reactive({
  systemWidth: '0', // 0-标准居中, 1-横向全屏
  systemWidthValue: 1200, // 标准居中时的像素值
  contentWith: 1200, // 内容区宽度（j前端字段名）
  contentBgType: '0', // 0-颜色, 1-图片
  contentBgColor: '#ffffff',
  contentBgImage: '',
  fontBold: '0', // 0-否, 1-是
  labelMode: '0', // 0-不启用, 1-启用
  indexBgType: '0', // 首页背景类型 0-无, 1-颜色, 2-图片
  indexBgColor: '',
  indexBgImage: ''
});

// IM WebSocket开关
const imWebsocketEnabled = ref(true);

// 消息推送配置
const messagePush = reactive({
  pushType: '0', // 0-个推, 1-极光
  pushKey: '',
  pushSecret: ''
});

// 短信通知配置
const smsConfig = reactive({
  smsSwitch: false,
  smsPlatform: '0', // 0-企业宝, 1-云mas, 2-致晟, 3-阿里云
  smsAccount: '',
  smsPassword: '',
  smsSignature: '',
  smsMemberList: [] as Array<{ userId: string | number; userName: string; photo?: string; name?: string }>
});

// 引导页配置列表
const bootPageList = ref<
  Array<{
    id?: string | number;
    configId?: string;
    bootSwitch: boolean;
    useTerminal: string; // 0-pc, 1-手机
    strategy: string; // 0-每人一次, 1-每人二次
    skip: string; // 0-能, 1-不能
    useMemberList: Array<{ userId: string | number; userName: string; photo?: string; name?: string }>;
  }>
>([
  {
    bootSwitch: false,
    useTerminal: '0',
    strategy: '0',
    skip: '0',
    useMemberList: []
  }
]);

// 在线预览配置
const onlinePreview = reactive({
  previewIp: '',
  previewPort: '',
  previewSource: ''
});

// 20261112-chenweihua：预览源是全站共享配置，普通用户可改等于把任意 URL 交给 kk 服务端
// 拉取（SSRF 面，审计 M6）——仅管理员可见可改，后端 updateInfo 须同步鉴权
// 20261113-chenweihua：口径对齐后端 SystemConfigController 的 @SaCheckPermission("system:config:edit")，
// 用同一权限码而非角色名（角色判定会与后端授权漂移：有码的非 admin 角色被 UI 误挡，
// 无码的 admin 过了 UI 却被后端 403）
const { hasAuth } = useAuth();
const canManagePreviewSource = computed(() => hasAuth(PERSONAL_SETTING_PERMS.systemConfigEdit.code));

// 表格协同配置
const tableCollab = reactive({
  websocketUrl: '',
  autoSaveTime: 3 // 秒
});

// 其他设置
const otherConfig = reactive({
  cardImage: '', // 客服经理名片
  appLogo: '', // app/桌面logo
  browserTitle: '', // 浏览器标题（对应j前端 systemTitle）
  browserIcon: '' // favicon（对应j前端 systemTitleIcon）
});

// 图片预览
const previewVisible = ref(false);
const previewImage = ref('');
const previewImageList = ref<string[]>([]);

// 预定义颜色
const predefineColors = [
  '#ffffff',
  '#f5f5f5',
  '#eeeeee',
  '#e8e8e8',
  '#dddddd',
  '#cccccc',
  '#bbbbbb',
  '#999999',
  '#666666',
  '#333333',
  '#000000',
  '#1e90ff',
  '#ff4500',
  '#ffd700',
  '#90ee90',
  '#ff69b4',
  '#ff4500',
  '#ff8c00',
  '#ffd700',
  '#90ee90',
  '#00ced1',
  '#1e90ff',
  '#c71585',
  'rgba(255, 69, 0, 0.68)',
  'rgb(255, 120, 0)',
  // hsv/hsl formats not supported by naive-ui
  '#e5c100',
  'rgba(120, 180, 100, 0.5)',
  '#008b8b',
  'rgba(80, 130, 220, 0.73)',
  '#c7158577'
];

// 用户选择器
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const userSelectorData = ref<Array<{ userId: string | number; userName: string; photo?: string }>>([]);
const currentUserType = ref(''); // 'sms' | 'boot'
const currentUserIndex = ref(0);

// 短信平台选项
const smsPlatformOptions = [
  { label: $t('page.personalSetting.system.text1'), value: '0' },
  { label: $t('page.personalSetting.system.text2'), value: '1' },
  { label: $t('page.personalSetting.system.text3'), value: '2' },
  { label: $t('page.personalSetting.system.text4'), value: '3' }
];

// 推送类型选项
const pushTypeOptions = [
  { label: $t('page.personalSetting.system.text5'), value: '0' },
  { label: $t('page.personalSetting.system.text6'), value: '1' }
];

// 终端选项
const terminalOptions = [
  { label: 'PC', value: '0' },
  { label: $t('page.personalSetting.system.text7'), value: '1' }
];

// 策略选项
const strategyOptions = [
  { label: $t('page.personalSetting.system.text8'), value: '0' },
  { label: $t('page.personalSetting.system.text9'), value: '1' }
];

// 跳过选项
const skipOptions = [
  { label: $t('page.personalSetting.system.text10'), value: '0' },
  { label: $t('page.personalSetting.system.text11'), value: '1' }
];

// ========== 方法定义 ==========

// 打开图片预览
function openImagePreview(src: string) {
  previewImage.value = src;
  previewImageList.value = [src];
  previewVisible.value = true;
}

// 获取完整图片URL
function getImageUrl(path: string) {
  if (!path) return '';
  if (path.startsWith('http')) return path;
  return `/api${path}`;
}

// 文件上传前置校验
function beforeUpload(file: File) {
  const isImg = file.type === 'image/jpeg' || file.type === 'image/png' || file.type === 'image/x-icon';
  const isLt250k = file.size / 1024 < 250;
  if (!isImg) {
    window.$message?.error('只能上传 JPG/PNG/ICO 图片!');
    return false;
  }
  if (!isLt250k) {
    window.$message?.error('图片大小不能超过 250KB!');
    return false;
  }
  return true;
}

// 上传客服名片
function handleCardUpload(options: { file: UploadFileInfo; fileList: UploadFileInfo[] }) {
  if (options.file.status === 'finished') {
    const response = options.file.response as any;
    const url = response?.data?.relativeUrl || response?.data?.url || response?.url;
    if (url) {
      otherConfig.cardImage = url.startsWith('/api') ? url : `/api${url}`;
      window.$message?.success('上传成功');
    }
  } else if (options.file.status === 'error') {
    window.$message?.error('上传失败');
  }
}

// 删除客服名片
function deleteCard() {
  otherConfig.cardImage = '';
  window.$message?.success('删除成功');
}

// 上传AppLogo
function handleAppLogoUpload(options: { file: UploadFileInfo; fileList: UploadFileInfo[] }) {
  if (options.file.status === 'finished') {
    const response = options.file.response as any;
    const url = response?.data?.relativeUrl || response?.data?.url || response?.url;
    if (url) {
      otherConfig.appLogo = url.startsWith('/api') ? url : `/api${url}`;
      window.$message?.success('上传成功');
    }
  } else if (options.file.status === 'error') {
    window.$message?.error('上传失败');
  }
}

// 删除AppLogo
function deleteAppLogo() {
  otherConfig.appLogo = '';
  window.$message?.success('删除成功');
}

// 上传浏览器Icon
function handleIconUpload(options: { file: UploadFileInfo; fileList: UploadFileInfo[] }) {
  if (options.file.status === 'finished') {
    const response = options.file.response as any;
    const url = response?.data?.relativeUrl || response?.data?.url || response?.url;
    if (url) {
      otherConfig.browserIcon = url.startsWith('/api') ? url : `/api${url}`;
      window.$message?.success('上传成功');
    }
  } else if (options.file.status === 'error') {
    window.$message?.error('上传失败');
  }
}

// 删除浏览器Icon
function deleteIcon() {
  otherConfig.browserIcon = '';
  window.$message?.success('删除成功');
}

// 上传内容区背景图
function handleContentBgUpload(options: { file: UploadFileInfo; fileList: UploadFileInfo[] }) {
  if (options.file.status === 'finished') {
    const response = options.file.response as any;
    const url = response?.data?.relativeUrl || response?.data?.url || response?.url;
    if (url) {
      globalStyle.contentBgImage = url.startsWith('/api') ? url : `/api${url}`;
      window.$message?.success('上传成功');
    }
  } else if (options.file.status === 'error') {
    window.$message?.error('上传失败');
  }
}

// 删除内容区背景图
function deleteContentBg() {
  globalStyle.contentBgImage = '';
  window.$message?.success('删除成功');
}

// 上传首页背景图
function handleIndexBgUpload(options: { file: UploadFileInfo; fileList: UploadFileInfo[] }) {
  if (options.file.status === 'finished') {
    const response = options.file.response as any;
    const url = response?.data?.relativeUrl || response?.data?.url || response?.url;
    if (url) {
      globalStyle.indexBgImage = url.startsWith('/api') ? url : `/api${url}`;
      window.$message?.success('上传成功');
    }
  } else if (options.file.status === 'error') {
    window.$message?.error('上传失败');
  }
}

// 删除首页背景图
function deleteIndexBg() {
  globalStyle.indexBgImage = '';
  window.$message?.success('删除成功');
}

// 保存全局宽度设置
// 对齐j前端：systemWidth直接使用文字值 '横向全屏'/'标准居中'
async function onSaveGlobalWidth() {
  saving.value = true;
  try {
    await setSystemApi.updateInfo({
      systemWidth: globalStyle.systemWidth,
      systemWidthValue: globalStyle.systemWidthValue,
      indexBackground: globalStyle.indexBgType,
      indexBackgroundValue: globalStyle.indexBgType === '1' ? globalStyle.indexBgColor : globalStyle.indexBgImage
    });
    window.$message?.success('保存成功');
  } catch (error) {
    console.error('保存失败', error);
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

// 保存内容区样式
async function onSaveContentStyle() {
  saving.value = true;
  try {
    await setSystemApi.updateInfo({
      contentWith: globalStyle.contentWith,
      contentWithBackground: globalStyle.contentBgType,
      contentWithBackgroundValue:
        globalStyle.contentBgType === '0' ? JSON.stringify(globalStyle.contentBgColor) : globalStyle.contentBgImage,
      fontBold: globalStyle.fontBold
    });
    window.$message?.success('保存成功');
  } catch (error) {
    console.error('保存失败', error);
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

// 保存字体加粗
async function onSaveFontBold() {
  saving.value = true;
  try {
    await setSystemApi.updateInfo({
      isBold: globalStyle.fontBold
    });
    window.$message?.success('保存成功');
  } catch (error) {
    console.error('保存失败', error);
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

// 保存标签页模式
async function onSaveLabelMode() {
  saving.value = true;
  try {
    await setSystemApi.updateInfo({
      labelMode: globalStyle.labelMode
    });
    window.$message?.success('保存成功');
  } catch (error) {
    console.error('保存失败', error);
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

// IM WebSocket开关切换
async function onIMWebSocketChange(checked: boolean) {
  imWebsocketEnabled.value = checked;
  try {
    await setSystemApi.updateInfo({
      imWebsocketEnabled: checked ? '1' : '0'
    });
    window.$message?.success(checked ? '已开启IM功能' : '已关闭IM功能');
  } catch (error) {
    console.error('保存失败', error);
    window.$message?.error('保存失败');
  }
}

// 保存消息推送配置
async function onSaveMessagePush() {
  saving.value = true;
  try {
    await setSystemApi.updateInfo({
      messagPushType: messagePush.pushType,
      messagPushKey: messagePush.pushKey,
      messagPushSecret: messagePush.pushSecret
    });
    window.$message?.success('保存成功');
  } catch (error) {
    console.error('保存失败', error);
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

// 打开短信用户选择器
function openSmsUserSelector() {
  currentUserType.value = 'sms';
  userSelectorData.value = smsConfig.smsMemberList.map(u => ({
    userId: u.userId,
    userName: u.userName || u.name || '',
    photo: u.photo
  }));
  userSelectorRef.value?.show(userSelectorData.value);
}

// 删除短信用户
function deleteSmsUser(index: number) {
  smsConfig.smsMemberList.splice(index, 1);
}

// 保存短信配置
async function onSaveSms() {
  saving.value = true;
  try {
    const memberList = smsConfig.smsMemberList.map(u => ({
      userId: u.userId,
      userName: u.userName || u.name || ''
    }));
    await setSystemApi.updateInfo({
      smsSwitch: smsConfig.smsSwitch ? '1' : '0',
      smsPlatform: smsConfig.smsPlatform,
      smsAccount: smsConfig.smsAccount,
      smsPassword: smsConfig.smsPassword,
      smsSignature: smsConfig.smsSignature,
      useSmsMemberList: memberList
    });
    window.$message?.success('保存成功');
  } catch (error) {
    console.error('保存失败', error);
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

// 添加引导页配置
function addBootPage() {
  bootPageList.value.push({
    bootSwitch: false,
    useTerminal: '0',
    strategy: '0',
    skip: '0',
    useMemberList: []
  });
}

// 删除引导页配置：从列表中移除并整体持久化（后端无独立接口，统一走 updateInfo 保存 bootPageSwitchList）
async function deleteBootPage(index: number) {
  bootPageList.value.splice(index, 1);
  try {
    await persistBootPages();
    window.$message?.success('删除成功');
  } catch (error) {
    console.error('删除失败', error);
    window.$message?.error('删除失败');
  }
}

// 打开引导页用户选择器
function openBootUserSelector(index: number) {
  currentUserType.value = 'boot';
  currentUserIndex.value = index;
  userSelectorData.value = bootPageList.value[index].useMemberList.map(u => ({
    userId: u.userId,
    userName: u.userName || u.name || '',
    photo: u.photo
  }));
  userSelectorRef.value?.show(userSelectorData.value);
}

// 删除引导页用户
function deleteBootUser(pageIndex: number, userIndex: number) {
  bootPageList.value[pageIndex].useMemberList.splice(userIndex, 1);
}

// 保存单条引导页配置：更新列表后整体持久化（对齐j前端：引导页用户列表使用 userId + isChecked 格式）
async function onSaveBootPage(index: number) {
  const item = bootPageList.value[index];
  if (item.id == null) item.id = `boot_${Date.now()}_${index}`;
  saving.value = true;
  try {
    await persistBootPages();
    window.$message?.success('保存成功');
  } catch (error) {
    console.error('保存失败', error);
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

// 将引导页列表整体写入系统配置（bootPageSwitchList 存储为 JSON 文本）
async function persistBootPages() {
  const list = bootPageList.value.map(item => ({
    id: item.id,
    configId: item.configId || '1',
    bootSwitch: item.bootSwitch ? '1' : '0',
    useTerminal: item.useTerminal || '0',
    strategy: item.strategy || '0',
    skip: item.skip || '0',
    useMemberList: (item.useMemberList || []).map(u => ({
      userId: u.userId || u.id,
      userName: u.userName || u.name || ''
    }))
  }));
  await setSystemApi.updateInfo({ bootPageSwitchList: JSON.stringify(list) });
}

// 保存在线预览配置
async function onSaveOnlinePreview() {
  if (!canManagePreviewSource.value) {
    window.$message?.warning('仅管理员可修改在线预览配置');
    return;
  }
  if (!onlinePreview.previewIp) {
    window.$message?.warning('请输入服务器地址');
    return;
  }
  if (!onlinePreview.previewPort) {
    window.$message?.warning('请输入端口号');
    return;
  }
  if (!onlinePreview.previewSource) {
    window.$message?.warning('请输入文件来源地址');
    return;
  }

  saving.value = true;
  try {
    await setSystemApi.updateInfo({
      previewIp: onlinePreview.previewIp,
      previewPost: onlinePreview.previewPort,
      previewSource: onlinePreview.previewSource
    });
    // 20261002-改造：移除 localStorage 写入（onlineSource），配置仅存后端
    window.$message?.success('保存成功');
  } catch (error) {
    console.error('保存失败', error);
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

// 保存表格协同配置
async function onSaveTableCollab() {
  saving.value = true;
  try {
    await setSystemApi.updateInfo({
      websocketUrl: tableCollab.websocketUrl,
      autoSave: tableCollab.autoSaveTime
    });
    window.$message?.success('保存成功');
  } catch (error) {
    console.error('保存失败', error);
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

// 保存客服经理名片
async function onSaveCard() {
  saving.value = true;
  try {
    await setSystemApi.updateInfo({
      card: otherConfig.cardImage
    });
    window.$message?.success('保存成功');
  } catch (error) {
    console.error('保存失败', error);
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

// 保存AppLogo
async function onSaveAppLogo() {
  saving.value = true;
  try {
    await fetchSaveAppLogo({ loginIcon: otherConfig.appLogo.replace('/api', '') });
    window.$message?.success('保存成功');
  } catch (error) {
    console.error('保存失败', error);
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

// 保存浏览器标题和Icon
async function onSaveBrowserTitle() {
  saving.value = true;
  try {
    await setSystemApi.updateInfo({
      systemTitle: otherConfig.browserTitle,
      systemTitleIcon: otherConfig.browserIcon
    });
    // 20261002-改造：移除 localStorage 写入（title/faviconico），浏览器标题与图标由后端配置统一应用
    window.$message?.success('保存成功');
  } catch (error) {
    console.error('保存失败', error);
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

// 用户选择确认（通用）
function handleUserSelected(users: Array<{ userId: string | number; userName: string; photo?: string }>) {
  if (currentUserType.value === 'sms') {
    smsConfig.smsMemberList = users;
  } else if (currentUserType.value === 'boot') {
    bootPageList.value[currentUserIndex.value].useMemberList = users;
  }
}

/** JSON安全解析：兼容后端返回的 JSON 文本或已解析数组，异常时回退空数组 */
function parseJsonArray(value: unknown): any[] {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string' && value) {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

// 加载所有数据
async function loadAllData() {
  loading.value = true;
  try {
    // 获取AppLogo
    fetchGetAppLogo().then(res => {
      if (res?.data) {
        otherConfig.appLogo = res.data.startsWith('/api') ? res.data : `/api${res.data}`;
      }
    });

    // 获取系统配置数据（新增接口 GET /config/findData 返回单个配置对象，而非旧接口的数组）
    const res = await setSystemApi.findData();
    const data = res?.data;
    if (data) {
      // 全局样式 - 系统宽度
      // 对齐j前端：systemWidth使用文字值 '横向全屏'/'标准居中'
      if (data.systemWidth === '横向全屏' || data.systemWidth === '标准居中') {
        globalStyle.systemWidth = data.systemWidth;
      } else {
        // 兼容旧版数字值
        globalStyle.systemWidth = data.systemWidth === '1' ? '横向全屏' : '标准居中';
      }
      if (data.systemWidthValue) globalStyle.systemWidthValue = Number(data.systemWidthValue);

      // 全局样式 - 首页背景
      if (data.indexBackground) {
        globalStyle.indexBgType = data.indexBackground;
        if (data.indexBackground === '1') {
          globalStyle.indexBgColor = data.indexBackgroundValue || '';
        } else if (data.indexBackground === '2') {
          globalStyle.indexBgImage = data.indexBackgroundValue || '';
        }
      }

      // 全局样式 - 内容区
      if (data.contentWith) globalStyle.contentWith = Number(data.contentWith);
      if (data.contentWithBackground) {
        globalStyle.contentBgType = data.contentWithBackground;
      }
      if (data.contentWithBackgroundValue) {
        try {
          const bgValue = data.contentWithBackgroundValue;
          if (data.contentWithBackground === '0') {
            // 可能是JSON字符串或直接的颜色值
            try {
              globalStyle.contentBgColor = JSON.parse(bgValue) || bgValue;
            } catch {
              globalStyle.contentBgColor = bgValue;
            }
          } else {
            globalStyle.contentBgImage = bgValue;
          }
        } catch (e) {
          console.error('解析内容区背景失败', e);
        }
      }
      if (data.fontBold) globalStyle.fontBold = data.fontBold;
      if (data.isBold) globalStyle.fontBold = data.isBold;
      if (data.labelMode) globalStyle.labelMode = data.labelMode;

      // IM WebSocket
      if (data.imWebsocketEnabled !== undefined) {
        imWebsocketEnabled.value = data.imWebsocketEnabled === '1';
      }

      // 消息推送
      if (data.messagPushType) messagePush.pushType = data.messagPushType;
      if (data.messagPushKey) messagePush.pushKey = data.messagPushKey;
      if (data.messagPushSecret) messagePush.pushSecret = data.messagPushSecret;

      // 短信配置
      if (data.smsSwitch) smsConfig.smsSwitch = data.smsSwitch === '1';
      if (data.smsPlatform) smsConfig.smsPlatform = data.smsPlatform;
      if (data.smsAccount) smsConfig.smsAccount = data.smsAccount;
      if (data.smsPassword) smsConfig.smsPassword = data.smsPassword;
      if (data.smsSignature) smsConfig.smsSignature = data.smsSignature;
      const smsMemberList = parseJsonArray(data.useSmsMemberList);
      if (smsMemberList.length > 0) {
        smsConfig.smsMemberList = smsMemberList.map((u: any) => ({
          userId: u.userId || u.id,
          userName: u.userName || u.name || '',
          photo: u.photo
        }));
      }

      // 引导页配置（bootPageSwitchList 在数据库中存储为 JSON 文本）
      const bootPageListData = parseJsonArray(data.bootPageSwitchList);
      if (bootPageListData.length > 0) {
        bootPageList.value = bootPageListData.map((item: any) => ({
          id: item.id,
          configId: item.configId ?? '1',
          bootSwitch: item.bootSwitch === '1',
          useTerminal: item.useTerminal || '0',
          strategy: item.strategy || '0',
          skip: item.skip || '0',
          useMemberList: (item.useMemberList || []).map((u: any) => ({
            userId: u.userId || u.id,
            userName: u.userName || u.name || '',
            photo: u.photo
          }))
        }));
      }

      // 在线预览
      if (data.previewIp) onlinePreview.previewIp = data.previewIp;
      if (data.previewPost) onlinePreview.previewPort = data.previewPost;
      if (data.previewSource) onlinePreview.previewSource = data.previewSource;

      // 表格协同
      if (data.websocketUrl) tableCollab.websocketUrl = data.websocketUrl;
      if (data.autoSave) tableCollab.autoSaveTime = Number(data.autoSave);

      // 其他配置
      if (data.card) {
        otherConfig.cardImage = data.card.startsWith('/api') ? data.card : `/api${data.card}`;
      }
      // browserTitle 对应j前端 systemTitle
      if (data.systemTitle) otherConfig.browserTitle = data.systemTitle;
      // browserIcon 对应j前端 systemTitleIcon
      if (data.systemTitleIcon) {
        otherConfig.browserIcon = data.systemTitleIcon.startsWith('/api')
          ? data.systemTitleIcon
          : `/api${data.systemTitleIcon}`;
      }
    }
  } catch (error) {
    console.error('加载数据失败', error);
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
  <NCard :title="$t('page.personalSetting.basics.systemSettings')" :bordered="false" class="system-card">
    <NSpin :show="loading">
      <NCollapse
        default-expanded-names="['style', 'im', 'push', 'sms', 'guide', 'preview', 'collab', 'other']"
        accordion
      >
        <!-- 全局样式设置 -->
        <NCollapseItem :title="$t('page.personalSetting.system.text1')" name="style">
          <div class="section-content">
            <NGrid :cols="3" :x-gap="24" :y-gap="16">
              <NGi>
                <NFormItem :label="$t('page.personalSetting.system.text2')">
                  <!-- 对齐j前端：使用文字值 '横向全屏'/'标准居中' -->
                  <NSelect
                    v-model:value="globalStyle.systemWidth"
                    :options="[
                      { label: '横向全屏', value: '横向全屏' },
                      { label: '标准居中', value: '标准居中' }
                    ]"
                    style="width: 120px"
                  />
                  <NInputNumber
                    v-if="globalStyle.systemWidth === '标准居中'"
                    v-model:value="globalStyle.systemWidthValue"
                    :min="800"
                    :max="1920"
                    :precision="0"
                    :formatter="(value: number) => `${value}px`"
                    style="width: 100px; margin-left: 8px"
                  />
                  <NButton
                    type="primary"
                    size="small"
                    :loading="saving"
                    style="margin-left: 16px"
                    @click="onSaveGlobalWidth"
                  >
                    {{ $t('page.personalSetting.system.text5') }}
                  </NButton>
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.system.text3')">
                  <NSelect
                    v-model:value="globalStyle.indexBgType"
                    :options="[
                      { label: '无', value: '0' },
                      { label: '颜色', value: '1' },
                      { label: '图片', value: '2' }
                    ]"
                    style="width: 100px"
                  />
                </NFormItem>
              </NGi>
              <NGi v-if="globalStyle.indexBgType === '1'">
                <NFormItem :label="$t('page.personalSetting.login.backgroundColor')">
                  <NColorPicker
                    v-model:value="globalStyle.indexBgColor"
                    :swatches="predefineColors"
                    :show-alpha="true"
                    style="width: 150px"
                  />
                </NFormItem>
              </NGi>
              <NGi v-if="globalStyle.indexBgType === '2'">
                <NFormItem :label="$t('page.personalSetting.system.text4')">
                  <NUpload
                    action="/api/admin/common/upload"
                    :headers="{ Authorization: getAuthorization() || '' }"
                    :data="{ direName: 'bg' }"
                    :show-file-list="false"
                    :before-upload="beforeUpload"
                    accept="image/jpeg,image/png"
                    @change="handleIndexBgUpload"
                  >
                    <NSpace v-if="globalStyle.indexBgImage">
                      <NImage :src="getImageUrl(globalStyle.indexBgImage)" width="60" height="30" object-fit="cover" />
                      <NButton text @click="openImagePreview(getImageUrl(globalStyle.indexBgImage))">
                        <NIcon aria-hidden="true"><EyeOutline /></NIcon>
                      </NButton>
                      <NButton text type="error" @click="deleteIndexBg">
                        <NIcon aria-hidden="true"><TrashOutline /></NIcon>
                      </NButton>
                    </NSpace>
                    <NButton v-else type="primary" size="small">
                      <template #icon>
                        <NIcon aria-hidden="true"><CloudUploadOutline /></NIcon>
                      </template>
                      上传图片
                    </NButton>
                  </NUpload>
                </NFormItem>
              </NGi>
            </NGrid>

            <NDivider />

            <NGrid :cols="3" :x-gap="24" :y-gap="16">
              <NGi>
                <NFormItem label="内容区宽度">
                  <!-- 对齐j前端：数值范围800-1920 -->
                  <NInputNumber
                    v-model:value="globalStyle.contentWith"
                    :min="800"
                    :max="1920"
                    :precision="0"
                    :formatter="(value: number) => `${value}px`"
                    style="width: 120px"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="内容区背景">
                  <NRadioGroup v-model:value="globalStyle.contentBgType">
                    <NRadio value="0">颜色</NRadio>
                    <NRadio value="1">图片</NRadio>
                  </NRadioGroup>
                </NFormItem>
              </NGi>
              <NGi v-if="globalStyle.contentBgType === '0'">
                <NFormItem label="选择颜色">
                  <NColorPicker
                    v-model:value="globalStyle.contentBgColor"
                    :swatches="predefineColors"
                    :show-alpha="true"
                    style="width: 200px"
                  />
                </NFormItem>
              </NGi>
              <NGi v-if="globalStyle.contentBgType === '1'">
                <NFormItem label="上传背景图">
                  <NUpload
                    action="/api/admin/common/upload"
                    :headers="{ Authorization: getAuthorization() || '' }"
                    :data="{ direName: 'bg' }"
                    :show-file-list="false"
                    :before-upload="beforeUpload"
                    accept="image/jpeg,image/png"
                    @change="handleContentBgUpload"
                  >
                    <NSpace v-if="globalStyle.contentBgImage">
                      <NImage
                        :src="getImageUrl(globalStyle.contentBgImage)"
                        width="60"
                        height="30"
                        object-fit="cover"
                      />
                      <NButton text @click="openImagePreview(getImageUrl(globalStyle.contentBgImage))">
                        <NIcon aria-hidden="true"><EyeOutline /></NIcon>
                      </NButton>
                      <NButton text type="error" @click="deleteContentBg">
                        <NIcon aria-hidden="true"><TrashOutline /></NIcon>
                      </NButton>
                    </NSpace>
                    <NButton v-else type="primary" size="small">
                      <template #icon>
                        <NIcon aria-hidden="true"><CloudUploadOutline /></NIcon>
                      </template>
                      上传图片
                    </NButton>
                  </NUpload>
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="字体加粗">
                  <NSelect
                    v-model:value="globalStyle.fontBold"
                    :options="[
                      { label: '否', value: '0' },
                      { label: '是', value: '1' }
                    ]"
                    style="width: 100px"
                  />
                  <NButton
                    type="primary"
                    size="small"
                    :loading="saving"
                    style="margin-left: 16px"
                    @click="onSaveFontBold"
                  >
                    保存
                  </NButton>
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="标签页模式">
                  <NSelect
                    v-model:value="globalStyle.labelMode"
                    :options="[
                      { label: '不启用', value: '0' },
                      { label: '启用', value: '1' }
                    ]"
                    style="width: 100px"
                  />
                  <NButton
                    type="primary"
                    size="small"
                    :loading="saving"
                    style="margin-left: 16px"
                    @click="onSaveLabelMode"
                  >
                    保存
                  </NButton>
                </NFormItem>
              </NGi>
            </NGrid>

            <div class="section-footer">
              <NButton type="primary" :loading="saving" @click="onSaveContentStyle">保存样式设置</NButton>
            </div>
          </div>
        </NCollapseItem>

        <!-- IM消息通知设置 -->
        <NCollapseItem title="IM消息通知设置" name="im">
          <div class="section-content">
            <NAlert :type="imWebsocketEnabled ? 'success' : 'warning'" :show-icon="true" style="margin-bottom: 16px">
              <template #header>IM WebSocket {{ imWebsocketEnabled ? '已启用' : '已关闭' }}</template>
              <NSwitch
                v-model:value="imWebsocketEnabled"
                checked-value="1"
                unchecked-value="0"
                @update:value="onIMWebSocketChange"
              >
                <template #checked>开启</template>
                <template #unchecked>关闭</template>
              </NSwitch>
            </NAlert>
            <p v-if="!imWebsocketEnabled" style="color: #d03050; font-size: 13px; margin-top: 8px">
              IM WebSocket已关闭，IM聊天功能将不可用。系统消息推送不受影响。
            </p>
            <p style="color: #999; font-size: 12px; margin-top: 12px">关闭后，IM聊天功能将不可用</p>
          </div>
        </NCollapseItem>

        <!-- 消息推送 -->
        <NCollapseItem title="消息推送" name="push">
          <div class="section-content">
            <NGrid :cols="3" :x-gap="24" :y-gap="16">
              <NGi>
                <NFormItem label="消息推送类型">
                  <NSelect v-model:value="messagePush.pushType" :options="pushTypeOptions" style="width: 150px" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="Key">
                  <NInput v-model:value="messagePush.pushKey" placeholder="请输入Key" style="width: 200px" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="Secret">
                  <NInput v-model:value="messagePush.pushSecret" placeholder="请输入Secret" style="width: 200px" />
                </NFormItem>
              </NGi>
            </NGrid>
            <div class="section-footer">
              <NButton type="primary" :loading="saving" @click="onSaveMessagePush">保存推送配置</NButton>
            </div>
          </div>
        </NCollapseItem>

        <!-- 短信通知 -->
        <NCollapseItem title="短信通知" name="sms">
          <div class="section-content">
            <NGrid :cols="2" :x-gap="24" :y-gap="16">
              <NGi>
                <NFormItem label="启用短信通知">
                  <NSwitch v-model:value="smsConfig.smsSwitch" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="短信平台">
                  <NSelect v-model:value="smsConfig.smsPlatform" :options="smsPlatformOptions" style="width: 150px" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="短信账号">
                  <NInput v-model:value="smsConfig.smsAccount" placeholder="请输入账号" style="width: 200px" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="短信密码">
                  <NInput
                    v-model:value="smsConfig.smsPassword"
                    placeholder="请输入密码"
                    style="width: 200px"
                    type="password"
                    show-password-on="click"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="短信签名">
                  <NInput v-model:value="smsConfig.smsSignature" placeholder="请输入签名" style="width: 200px" />
                </NFormItem>
              </NGi>
              <NGi :span="2">
                <NFormItem label="生效用户">
                  <NSpace align="center">
                    <template v-for="(user, idx) in smsConfig.smsMemberList" :key="String(user.userId)">
                      <NTooltip>
                        <NAvatar v-if="user.photo" :src="getImageUrl(user.photo)" :size="38" round />
                        <NAvatar v-else :size="38" round>
                          {{ (user.userName || user.name || '').substring(0, 1) }}
                        </NAvatar>
                        {{ user.userName || user.name }}
                      </NTooltip>
                      <NButton text type="error" @click="deleteSmsUser(idx)">
                        <NIcon aria-hidden="true"><TrashOutline /></NIcon>
                      </NButton>
                    </template>
                    <NButton type="primary" size="small" @click="openSmsUserSelector">
                      <template #icon>
                        <NIcon aria-hidden="true"><AddOutline /></NIcon>
                      </template>
                      添加用户
                    </NButton>
                  </NSpace>
                </NFormItem>
              </NGi>
            </NGrid>
            <div class="section-footer">
              <NButton type="primary" :loading="saving" @click="onSaveSms">保存短信配置</NButton>
            </div>
          </div>
        </NCollapseItem>

        <!-- 引导页设置 -->
        <NCollapseItem title="引导页设置" name="guide">
          <div class="section-content">
            <div v-for="(item, index) in bootPageList" :key="index" class="guide-item">
              <NGrid :cols="2" :x-gap="24" :y-gap="16">
                <NGi>
                  <NFormItem label="启用引导页">
                    <NSwitch v-model:value="item.bootSwitch" />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem label="生效终端">
                    <NSelect v-model:value="item.useTerminal" :options="terminalOptions" style="width: 100px" />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem label="策略">
                    <NSelect v-model:value="item.strategy" :options="strategyOptions" style="width: 120px" />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem label="能否跳过">
                    <NSelect v-model:value="item.skip" :options="skipOptions" style="width: 100px" />
                  </NFormItem>
                </NGi>
                <NGi :span="2">
                  <NFormItem label="生效用户">
                    <NSpace align="center">
                      <template v-for="(user, idx) in item.useMemberList" :key="String(user.userId)">
                        <NTooltip>
                          <NAvatar v-if="user.photo" :src="getImageUrl(user.photo)" :size="38" round />
                          <NAvatar v-else :size="38" round>
                            {{ (user.userName || user.name || '').substring(0, 1) }}
                          </NAvatar>
                          {{ user.userName || user.name }}
                        </NTooltip>
                        <NButton text type="error" @click="deleteBootUser(index, idx)">
                          <NIcon aria-hidden="true"><TrashOutline /></NIcon>
                        </NButton>
                      </template>
                      <NButton type="primary" size="small" @click="openBootUserSelector(index)">
                        <template #icon>
                          <NIcon aria-hidden="true"><AddOutline /></NIcon>
                        </template>
                        添加用户
                      </NButton>
                    </NSpace>
                  </NFormItem>
                </NGi>
              </NGrid>
              <NSpace style="margin-top: 8px">
                <NButton size="small" type="primary" :loading="saving" @click="onSaveBootPage(index)">保存</NButton>
                <NButton v-if="bootPageList.length > 1" size="small" type="error" @click="deleteBootPage(index)">
                  <template #icon>
                    <NIcon aria-hidden="true"><RemoveOutline /></NIcon>
                  </template>
                  删除
                </NButton>
                <NButton v-if="index === bootPageList.length - 1" size="small" type="default" @click="addBootPage">
                  <template #icon>
                    <NIcon aria-hidden="true"><AddOutline /></NIcon>
                  </template>
                  添加
                </NButton>
              </NSpace>
              <NDivider v-if="index < bootPageList.length - 1" />
            </div>
          </div>
        </NCollapseItem>

        <!-- 在线预览设置 -->
        <NCollapseItem v-if="canManagePreviewSource" title="在线预览设置" name="preview">
          <div class="section-content">
            <NGrid :cols="2" :x-gap="24" :y-gap="16">
              <NGi>
                <NFormItem label="文件插件地址" show-feedback>
                  <NInput v-model:value="onlinePreview.previewIp" placeholder="请输入服务器地址" style="width: 200px" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="端口号">
                  <NInput v-model:value="onlinePreview.previewPort" placeholder="请输入端口" style="width: 150px" />
                </NFormItem>
              </NGi>
              <NGi :span="2">
                <NFormItem label="文件来源地址" show-feedback>
                  <NInput
                    v-model:value="onlinePreview.previewSource"
                    placeholder="请输入文件来源地址"
                    style="width: 100%"
                  />
                </NFormItem>
              </NGi>
            </NGrid>
            <div class="section-footer">
              <NButton type="primary" :loading="saving" @click="onSaveOnlinePreview">保存预览配置</NButton>
            </div>
          </div>
        </NCollapseItem>

        <!-- 表格协同设置 -->
        <NCollapseItem title="表格协同设置" name="collab">
          <div class="section-content">
            <NGrid :cols="2" :x-gap="24" :y-gap="16">
              <NGi :span="2">
                <NFormItem label="表格协同地址" show-feedback>
                  <NInput
                    v-model:value="tableCollab.websocketUrl"
                    placeholder="请输入WebSocket地址"
                    style="width: 100%"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="自动保存时间">
                  <NInputNumber v-model:value="tableCollab.autoSaveTime" :min="1" :max="300" style="width: 100px" />
                  <span style="margin-left: 8px; color: #999">秒</span>
                </NFormItem>
              </NGi>
            </NGrid>
            <div class="section-footer">
              <NButton type="primary" :loading="saving" @click="onSaveTableCollab">保存协同配置</NButton>
            </div>
          </div>
        </NCollapseItem>

        <!-- 其他设置 -->
        <NCollapseItem title="其他设置" name="other">
          <div class="section-content">
            <NGrid :cols="2" :x-gap="24" :y-gap="16">
              <!-- 客服经理名片 -->
              <NGi>
                <NFormItem label="客服经理名片">
                  <NUpload
                    action="/api/admin/common/upload"
                    :headers="{ Authorization: getAuthorization() || '' }"
                    :data="{ direName: 'card' }"
                    :show-file-list="false"
                    :before-upload="beforeUpload"
                    accept="image/jpeg,image/png"
                    @change="handleCardUpload"
                  >
                    <NSpace v-if="otherConfig.cardImage">
                      <NImage :src="getImageUrl(otherConfig.cardImage)" width="60" height="60" object-fit="cover" />
                      <NButton text @click="openImagePreview(getImageUrl(otherConfig.cardImage))">
                        <NIcon aria-hidden="true"><EyeOutline /></NIcon>
                      </NButton>
                      <NButton text type="error" @click="deleteCard">
                        <NIcon aria-hidden="true"><TrashOutline /></NIcon>
                      </NButton>
                    </NSpace>
                    <NButton v-else type="primary" size="small">
                      <template #icon>
                        <NIcon aria-hidden="true"><CloudUploadOutline /></NIcon>
                      </template>
                      上传名片
                    </NButton>
                  </NUpload>
                  <NButton type="primary" size="small" :loading="saving" style="margin-left: 16px" @click="onSaveCard">
                    保存
                  </NButton>
                </NFormItem>
              </NGi>

              <!-- app/桌面Logo -->
              <NGi>
                <NFormItem label="app/桌面Logo">
                  <NUpload
                    action="/api/admin/common/upload"
                    :headers="{ Authorization: getAuthorization() || '' }"
                    :data="{ direName: 'logo' }"
                    :show-file-list="false"
                    :before-upload="beforeUpload"
                    accept="image/jpeg,image/png"
                    @change="handleAppLogoUpload"
                  >
                    <NSpace v-if="otherConfig.appLogo">
                      <NImage :src="getImageUrl(otherConfig.appLogo)" width="60" height="60" object-fit="cover" />
                      <NButton text @click="openImagePreview(getImageUrl(otherConfig.appLogo))">
                        <NIcon aria-hidden="true"><EyeOutline /></NIcon>
                      </NButton>
                      <NButton text type="error" @click="deleteAppLogo">
                        <NIcon aria-hidden="true"><TrashOutline /></NIcon>
                      </NButton>
                    </NSpace>
                    <NButton v-else type="primary" size="small">
                      <template #icon>
                        <NIcon aria-hidden="true"><CloudUploadOutline /></NIcon>
                      </template>
                      上传Logo
                    </NButton>
                  </NUpload>
                  <NButton
                    type="primary"
                    size="small"
                    :loading="saving"
                    style="margin-left: 16px"
                    @click="onSaveAppLogo"
                  >
                    保存
                  </NButton>
                </NFormItem>
              </NGi>

              <!-- 浏览器标题 -->
              <NGi>
                <NFormItem label="浏览器标题">
                  <NInput
                    v-model:value="otherConfig.browserTitle"
                    placeholder="请输入浏览器标题"
                    style="width: 200px"
                  />
                  <NButton
                    type="primary"
                    size="small"
                    :loading="saving"
                    style="margin-left: 8px"
                    @click="onSaveBrowserTitle"
                  >
                    保存
                  </NButton>
                </NFormItem>
              </NGi>

              <!-- ICON -->
              <NGi>
                <NFormItem label="ICON">
                  <NUpload
                    action="/api/admin/common/upload"
                    :headers="{ Authorization: getAuthorization() || '' }"
                    :data="{ direName: 'icon' }"
                    :show-file-list="false"
                    :before-upload="beforeUpload"
                    accept="image/jpeg,image/png,image/x-icon"
                    @change="handleIconUpload"
                  >
                    <NSpace v-if="otherConfig.browserIcon">
                      <NImage :src="getImageUrl(otherConfig.browserIcon)" width="32" height="32" object-fit="cover" />
                      <NButton text type="error" @click="deleteIcon">
                        <NIcon aria-hidden="true"><TrashOutline /></NIcon>
                      </NButton>
                    </NSpace>
                    <NButton v-else type="default" size="small">
                      <template #icon>
                        <NIcon aria-hidden="true"><CloudUploadOutline /></NIcon>
                      </template>
                      上传Icon
                    </NButton>
                  </NUpload>
                </NFormItem>
              </NGi>
            </NGrid>
          </div>
        </NCollapseItem>
      </NCollapse>
    </NSpin>

    <!-- 图片预览弹窗 -->
    <NModal v-model:show="previewVisible" preset="card" title="图片预览" style="max-width: 800px; width: 90vw">
      <NImageGroup>
        <NImage :src="previewImage" width="100%" />
      </NImageGroup>
    </NModal>

    <!-- 用户选择器 -->
    <UserSelector ref="userSelectorRef" :limit="0" @confirm="handleUserSelected" />
  </NCard>
</template>

<style scoped>
.system-card {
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

.guide-item {
  margin-bottom: 16px;
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}
</style>
