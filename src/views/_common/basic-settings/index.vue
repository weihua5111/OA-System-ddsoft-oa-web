<script setup lang="ts">
import { type Component, computed, defineAsyncComponent, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useMessage } from 'naive-ui';
import { ConfigType, fetchUserConfig, saveUserConfig } from '@/service/api/system/user-config';
import { fetchUpdateUserPassword, fetchUpdateUserProfile } from '@/service/api/system/user';
import { fetchGetOnlineDeviceList, fetchKickOutCurrentDevice } from '@/service/api/monitor/online';
// 20261127-chenweihua-账号与安全：登录与退出日志自助查询
import { fetchGetSelfLoginInforList } from '@/service/api/monitor/login-infor';
import { useUserStore } from '@/store';
import { useSiteSettingsStore } from '@/store/modules/site-settings';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import { getLoginUser } from '@/utils/sso';
import FloatWidgetTable from '@/views/_common/float-widget/modules/float-widget-table.vue';
import FloatWidgetForm from '@/views/_common/float-widget/modules/float-widget-form.vue';
import { initFloatWidgetConfig, saveConfig } from '@/views/_common/float-widget/modules/float-widget-storage';
import type { FloatWidgetConfig } from '@/views/_common/float-widget/modules/float-widget-types';
// 20260818-右键菜单：独立模块（由悬浮组件复制而来），配置端接入
import ContextMenuTable from '@/views/_common/context-menu/modules/context-menu-table.vue';
import ContextMenuForm from '@/views/_common/context-menu/modules/context-menu-form.vue';
import {
  initContextMenuConfig,
  saveConfig as saveContextMenuConfig
} from '@/views/_common/context-menu/modules/context-menu-storage';
import type { ContextMenuConfig } from '@/views/_common/context-menu/modules/context-menu-types';
import ImSettings from './components/im-settings.vue';
import WorkbenchSettings from './components/workbench-settings.vue';
// 20260819-基础：站点设置复用同一 site-settings store，与"综合服务-站点设置"成为同一设置的两个入口
// 20260819-账号与安全：使用登录用户真实数据（昵称/账号/手机号/邮箱）
// SSO 登录用户源，与 userInfo.user 字段互补（RuoYi: nickName/userName/phonenumber/email；SSO: name/username/avatar/phone）
// 20260821-通知设置：通过后端 API 持久化，不再使用 localStorage
// 20260822-账号与安全：修改密码/资料/设备管理通过后端 API 持久化

// 站点基础设置 store（系统标题 / 加载文字 / Logo），修改即时持久化并全局生效
const siteStore = useSiteSettingsStore();

// 当前登录用户信息：合并 RuoYi userInfo.user 与 SSO sso_user，两者互补取真
const userStore = useUserStore();
const currentUserInfo = computed<Record<string, any>>(() => {
  const u = userStore.userInfo?.user || {};
  return { ...(getLoginUser() || {}), ...u };
});
const accName = computed(
  () =>
    currentUserInfo.value.nickName ||
    currentUserInfo.value.name ||
    currentUserInfo.value.userName ||
    currentUserInfo.value.username ||
    '用户'
);
const accUserName = computed(() => currentUserInfo.value.userName || currentUserInfo.value.username || accName.value);
const accPhone = computed(() => currentUserInfo.value.phonenumber || currentUserInfo.value.phone || '');
const accEmail = computed(() => currentUserInfo.value.email || '');
/** 手机号脱敏：138****8888 */
const maskedPhone = computed(() => (accPhone.value ? accPhone.value.replace(/^(\d{3})\d+(\d{4})$/, '$1****$2') : ''));
/** 邮箱脱敏：l***m@tencent.com */
const maskedEmail = computed(() => {
  if (!accEmail.value) return '';
  const [name, domain] = accEmail.value.split('@');
  if (!name || !domain) return accEmail.value;
  return `${name.charAt(0)}***${name.slice(-1)}@${domain}`;
});

// 左侧菜单激活项（默认基础设置分组；支持 ?menu=xxx 直达指定菜单，如 /svc/basic?menu=workbench）
const route = useRoute();
const router = useRouter();
const activeMenu = ref(typeof route.query.menu === 'string' && route.query.menu ? String(route.query.menu) : 'basic');

// 20261108-chenweihua-信息平台配置页自带系统导航，内嵌到本页右侧会叠出两套导航，只能整页跳转
const INFO_SYSTEM_MENU_KEY = 'infoSystem';
const INFO_SYSTEM_CONFIG_PATH = '/info/system/config';

/** 点击左侧菜单：信息平台设置整页跳转，其余按原逻辑切换右侧内容 */
function onMenuClick(key: string) {
  if (key === INFO_SYSTEM_MENU_KEY) {
    router.push(INFO_SYSTEM_CONFIG_PATH);
    return;
  }
  activeMenu.value = key;
}

// 20260817-悬浮组件 CRUD：表单弹窗控制
const floatFormVisible = ref(false);
const floatEditingConfig = ref<FloatWidgetConfig | null>(null);
const floatIsCreating = ref(false);
// 20260818-右键菜单 CRUD：表单弹窗控制
const contextFormVisible = ref(false);
const contextEditingConfig = ref<ContextMenuConfig | null>(null);
const contextIsCreating = ref(false);
const message = useMessage();

/** 打开新建 */
function openFloatCreate() {
  floatEditingConfig.value = null;
  floatIsCreating.value = true;
  floatFormVisible.value = true;
}

/** 打开编辑 */
function openFloatEdit(cfg: FloatWidgetConfig) {
  floatEditingConfig.value = cfg;
  floatIsCreating.value = false;
  floatFormVisible.value = true;
}

/** 提交 */
async function onFloatSubmit(cfg: FloatWidgetConfig) {
  await saveConfig(cfg);
  message.success(floatIsCreating.value ? '已新建' : '已保存');
}

/** 打开右键菜单新建 */
function openContextCreate() {
  contextEditingConfig.value = null;
  contextIsCreating.value = true;
  contextFormVisible.value = true;
}

/** 打开右键菜单编辑 */
function openContextEdit(cfg: ContextMenuConfig) {
  contextEditingConfig.value = cfg;
  contextIsCreating.value = false;
  contextFormVisible.value = true;
}

/** 右键菜单提交 */
async function onContextSubmit(cfg: ContextMenuConfig) {
  await saveContextMenuConfig(cfg);
  message.success(contextIsCreating.value ? '已新建' : '已保存');
}

/* ================= 【基础】站点设置处理 ================= */

/** 系统标题失焦保存（空值回退默认）；仅影响侧栏/顶栏标题，不再改写浏览器标签标题 */
function onBasicTitleBlur() {
  siteStore.setTitle(siteStore.title.trim() || '思软OA办公系统');
}

/** 加载文字失焦保存（空值回退默认），并即时应用到 Loading 屏 */
function onBasicLoadingBlur() {
  siteStore.setLoadingText(siteStore.loadingText.trim() || '正在加载应用');
}

/** 选择 Logo 图片：读取为 DataURL 立即设置并持久化，全局顶部 Logo 即时替换 */
function onBasicLogoChange(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    siteStore.setLogoUrl(String(reader.result || ''));
  };
  reader.readAsDataURL(file);
}

/* ================= 【账号与安全】处理 ================= */

/** 修改密码表单（原密码 / 新密码 / 确认密码） */
const account = reactive({ oldPwd: '', newPwd: '', confirmPwd: '' });
/** 各密码输入框明文/密文显示开关 */
const accShow = reactive({ old: false, newPwd: false, confirm: false });

/** 密码强度计算：按长度 + 字母数字混合分级，返回 0-3 */
const pwdStrength = computed(() => {
  const v = account.newPwd;
  let level = 0;
  if (/[A-Za-z]/.test(v) && /\d/.test(v)) level++;
  if (v.length >= 8) level++;
  if (v.length >= 12 && /[^A-Za-z0-9]/.test(v)) level++;
  const label = ['密码较弱', '密码一般', '密码良好', '密码很强'][level];
  return { level, label };
});

/** 在线设备记录 */
interface LoginDevice {
  tokenId: string;
  device: string;
  browser: string;
  os: string;
  location: string;
  ip: string;
  time: string;
  current: boolean;
}
const loginRecords = ref<LoginDevice[]>([]);

/** 账号保护开关（默认关闭，使用后端持久化） */
const twoFactor = ref(false);
const loginNotify = ref(true);
const newDeviceGuard = ref(true);
/** 账号保护配置是否已加载 */
let accountProtectLoaded = false;

/** 修改密码校验并提交到后端 */
async function changePassword() {
  if (!account.oldPwd) return message.warning('请输入原密码');
  if (!/^(?=.*[A-Za-z])(?=.*\d)[\S]{8,20}$/.test(account.newPwd))
    return message.warning('新密码须为 8-20 位且同时包含字母和数字');
  if (account.newPwd !== account.confirmPwd) return message.warning('两次输入的新密码不一致');
  try {
    const { error } = await fetchUpdateUserPassword({ oldPassword: account.oldPwd, newPassword: account.newPwd });
    if (error) throw error;
    message.success('登录密码已更新');
    account.oldPwd = account.newPwd = account.confirmPwd = '';
  } catch (err: any) {
    message.error(err?.msg || '密码修改失败，请重试');
  }
}

/** 安全手机 / 邮箱修改弹窗（type: 'phone' | 'email'） */
const modifier = reactive({ type: 'phone' as 'phone' | 'email', visible: false, value: '' });
function openModifier(type: 'phone' | 'email') {
  modifier.type = type;
  modifier.value = type === 'phone' ? accPhone.value : accEmail.value;
  modifier.visible = true;
}
/** 提交修改手机/邮箱到后端 */
async function submitModifier() {
  if (!modifier.value.trim()) return message.warning(`请输入新的${modifier.type === 'phone' ? '手机号' : '邮箱'}`);
  try {
    const payload: Record<string, string> = {};
    if (modifier.type === 'phone') {
      payload.phonenumber = modifier.value.trim();
    } else {
      payload.email = modifier.value.trim();
    }
    const { error } = await fetchUpdateUserProfile(payload as any);
    if (error) throw error;
    message.success(`${modifier.type === 'phone' ? '安全手机' : '安全邮箱'}已更新`);
    modifier.visible = false;
    message.info('部分信息需要在下次登录后刷新');
  } catch (err: any) {
    message.error(err?.msg || `${modifier.type === 'phone' ? '手机号' : '邮箱'}修改失败，请重试`);
  }
}

/** 下线单台设备 */
async function logoutDevice(tokenId: string) {
  try {
    const { error } = await fetchKickOutCurrentDevice(tokenId);
    if (error) throw error;
    loginRecords.value = loginRecords.value.filter(r => r.tokenId !== tokenId);
    message.success('该设备已下线');
    // 20261127-chenweihua-下线会写一条退出日志，刷新日志列表即时可见
    loadLoginLogs(true);
  } catch (err: any) {
    message.error(err?.msg || '设备下线失败');
  }
}

/** 退出其他所有设备（保留当前设备） */
async function logoutOthers() {
  const others = loginRecords.value.filter(r => !r.current);
  if (others.length === 0) {
    message.info('没有其他在线设备');
    return;
  }
  try {
    for (const rec of others) {
      await fetchKickOutCurrentDevice(rec.tokenId);
    }
    loginRecords.value = loginRecords.value.filter(r => r.current);
    message.success('已退出其他所有设备');
    // 20261127-chenweihua-批量下线同样刷新退出日志
    loadLoginLogs(true);
  } catch (err: any) {
    message.error(err?.msg || '退出设备失败');
  }
}

/* ================= 【账号与安全】加载设备列表 & 账号保护持久化 ================= */

/** 从后端加载在线设备列表 */
async function loadOnlineDevices() {
  try {
    const { data, error } = await fetchGetOnlineDeviceList();
    if (error) throw error;
    // 后端返回分页结构 { rows, total }，实际设备列表在 rows 中
    const rows = data?.rows || data;
    if (Array.isArray(rows)) {
      // 20261002-改造：不再从 localStorage 读 token 判断当前设备，
      // 改由后端在 /monitor/online/list 中返回当前会话标记（后端对比当前 token 与行 token）
      loginRecords.value = rows.map((item: any) => ({
        tokenId: item.tokenId || '',
        device: `${item.browser || ''} · ${item.os || ''}`,
        browser: item.browser || '',
        os: item.os || '',
        location: item.loginLocation || '',
        ip: item.ipaddr || '',
        time: item.loginTime || '',
        current: Boolean(item.isCurrent)
      }));
    }
  } catch {
    // 加载失败，使用空列表
    loginRecords.value = [];
  }
}

/* ================= 【账号与安全】登录与退出日志 ================= */

/** 单条登录/退出日志（后端 sys_logininfor，按当前登录人过滤） */
interface LoginLogItem {
  infoId: string | number;
  time: string;
  env: string;
  ip: string;
  location: string;
  msg: string;
  ok: boolean;
  logout: boolean;
}
const loginLogs = ref<LoginLogItem[]>([]);
const loginLogTotal = ref(0);
const loginLogLoading = ref(false);
/** 已加载页码；每页 10 条，"加载更多"翻页追加 */
let loginLogPage = 0;
const LOGIN_LOG_PAGE_SIZE = 10;

/** 加载当前账号的登录与退出日志；reset=true 从第一页重新拉取（设备下线后刷新用） */
async function loadLoginLogs(reset = false) {
  if (loginLogLoading.value) return;
  loginLogLoading.value = true;
  try {
    const page = reset ? 1 : loginLogPage + 1;
    const { data, error } = await fetchGetSelfLoginInforList({ pageNum: page, pageSize: LOGIN_LOG_PAGE_SIZE });
    if (error) throw error;
    const rows: LoginLogItem[] = (data?.rows || []).map(item => ({
      infoId: item.infoId,
      time: item.loginTime || '',
      env: `${item.browser || ''} · ${item.os || ''}`,
      ip: item.ipaddr || '',
      location: item.loginLocation || '',
      msg: item.msg || '',
      ok: item.status === '0',
      // 退出/被踢/被顶替的提示语均含"退出/下线"，其余为登录（含失败）
      logout: /退出|下线/.test(item.msg || '')
    }));
    loginLogs.value = reset ? rows : [...loginLogs.value, ...rows];
    loginLogTotal.value = data?.total || 0;
    loginLogPage = page;
  } catch {
    // 加载失败保持现有列表
  } finally {
    loginLogLoading.value = false;
  }
}

/** 从后端加载账号保护设置 */
async function loadAccountProtectSettings() {
  if (accountProtectLoaded) return;
  accountProtectLoaded = true;
  try {
    const json = await fetchUserConfig(ConfigType.ACCOUNT);
    if (json) {
      const data = JSON.parse(json);
      if (typeof data.twoFactor === 'boolean') twoFactor.value = data.twoFactor;
      if (typeof data.loginNotify === 'boolean') loginNotify.value = data.loginNotify;
      if (typeof data.newDeviceGuard === 'boolean') newDeviceGuard.value = data.newDeviceGuard;
    }
  } catch {
    // 加载失败使用默认值
  }
}

/** 持久化账号保护设置到后端 */
async function persistAccountProtectSettings() {
  try {
    await saveUserConfig(
      ConfigType.ACCOUNT,
      JSON.stringify({
        twoFactor: twoFactor.value,
        loginNotify: loginNotify.value,
        newDeviceGuard: newDeviceGuard.value
      })
    );
  } catch {
    // 静默
  }
}

/** 切换账号保护开关并持久化 */
function toggleAccountProtect(key: 'twoFactor' | 'loginNotify' | 'newDeviceGuard') {
  const target = { twoFactor, loginNotify, newDeviceGuard }[key];
  target.value = !target.value;
  persistAccountProtectSettings();
}

/* ================= 【通知】渠道开关 ================= */

/** 通知渠道（IM通知 / 短信通知 / 内部消息），默认全部开启 */
const notifyChannels = reactive({ im: true, sms: true, msg: true });
/** 渠道中文名，用于操作反馈 */
const CHANNEL_NAMES = { im: 'IM通知', sms: '短信通知', msg: '内部消息' } as const;

/** 通知设置是否已加载 */
let notifLoaded = false;

/** 从后端加载通知设置 */
async function loadNotificationSettings() {
  if (notifLoaded) return;
  notifLoaded = true;
  try {
    const json = await fetchUserConfig(ConfigType.NOTIFICATION);
    if (json) {
      const data = JSON.parse(json);
      if (typeof data.im === 'boolean') notifyChannels.im = data.im;
      if (typeof data.sms === 'boolean') notifyChannels.sms = data.sms;
      if (typeof data.msg === 'boolean') notifyChannels.msg = data.msg;
    }
  } catch {
    // 加载失败使用默认值
  }
}

/** 持久化通知设置到后端 */
async function persistNotificationSettings() {
  try {
    await saveUserConfig(ConfigType.NOTIFICATION, JSON.stringify({ ...notifyChannels }));
  } catch {
    // 静默
  }
}

/** 切换指定通知渠道开关并给出响应 */
function toggleChannel(key: keyof typeof notifyChannels) {
  const nextValue = !notifyChannels[key];
  const next = { ...notifyChannels, [key]: nextValue };
  // 20261109-chenweihua：IM 通知与内部消息至少要开启一个。
  // 两个都关掉后，用户既收不到站内信、也收不到 IM 实时提醒，
  // 消息功能整体失效（后端也不会再往任何通道投递），所以这里直接拦下。
  if (!next.im && !next.msg) {
    message.warning('IM通知和内部消息至少需要开启一个');
    return;
  }
  notifyChannels[key] = nextValue;
  message.success(`${CHANNEL_NAMES[key]}已${notifyChannels[key] ? '开启' : '关闭'}`);
  persistNotificationSettings();
}

onMounted(() => {
  // 20261108-chenweihua-?menu=infoSystem 直达时右侧没有对应内容，用 replace 落到目标页；
  // 不用 push 是为了避免浏览器后退回本页后再次跳转，形成退不出去的循环
  if (activeMenu.value === INFO_SYSTEM_MENU_KEY) {
    router.replace(INFO_SYSTEM_CONFIG_PATH);
    return;
  }
  loadNotificationSettings();
  initFloatWidgetConfig();
  initContextMenuConfig();
  // 20260822-账号与安全：从后端加载在线设备列表和账号保护设置
  loadOnlineDevices();
  loadAccountProtectSettings();
  // 20261127-chenweihua-账号与安全：加载当前账号的登录与退出日志
  loadLoginLogs(true);
});

// ============================================================
// 20260820-迁移 /personal/setting 的配置到本页（保留原页不变，与其共用模块组件，单源维护）。
// 为避免与 /svc/basic 已有菜单 key 冲突（如“通知”），统一给迁移菜单加 "ps:" 前缀。
// ============================================================
const PS_ICON =
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 21v-7"/><path d="M4 10V3"/><path d="M12 21v-9"/><path d="M12 8V3"/><path d="M20 21v-5"/><path d="M20 12V3"/><path d="M1 14h6"/><path d="M9 8h6"/><path d="M17 16h6"/></svg>';

/** /personal/setting 的菜单项（key 为模块组件键，name 为展示名） */
const PS_MENUS = [
  { key: 'system', name: '系统设置' },
  { key: 'process', name: '流程相关' },
  { key: 'flowSetting', name: '个人流程设置' },
  { key: 'style', name: '样式相关' },
  { key: 'business', name: '业务配置' },
  { key: 'appClassify', name: '应用分类设置' },
  { key: 'addBusiness', name: '业务新建入口设置' },
  { key: 'deviceLicense', name: '设备使用许可' },
  { key: 'addressConfig', name: '通讯录权限' },
  { key: 'imSettings', name: 'IM配置' },
  { key: 'serviceConfig', name: '业务配置服务' },
  { key: 'faApp', name: 'FaApp设置' },
  { key: 'departmentSetting', name: '部门配置' },
  { key: 'helperConfig', name: '小助手配置' },
  { key: 'prologue', name: '开场白设置' },
  { key: 'chatReply', name: '聊天回复设置' },
  { key: 'chatLog', name: '聊天记录设置' }
] as const;

/** /personal/setting 各模块组件懒加载（key → 组件），与 /personal/setting 共用同一份源码 */
const psModuleMap: Record<string, Component> = {
  system: defineAsyncComponent(() => import('@/views/_business/personal_setting/modules/system-setting.vue')),
  process: defineAsyncComponent(() => import('@/views/_business/personal_setting/modules/process-setting.vue')),
  flowSetting: defineAsyncComponent(() => import('@/views/_business/personal_setting/modules/flow-setting.vue')),
  style: defineAsyncComponent(() => import('@/views/_business/personal_setting/modules/style-setting.vue')),
  business: defineAsyncComponent(() => import('@/views/_business/personal_setting/modules/business-setting.vue')),
  appClassify: defineAsyncComponent(
    () => import('@/views/_business/personal_setting/modules/app-classify-setting.vue')
  ),
  addBusiness: defineAsyncComponent(
    () => import('@/views/_business/personal_setting/modules/add-business-setting.vue')
  ),
  deviceLicense: defineAsyncComponent(
    () => import('@/views/_business/personal_setting/modules/device-license-setting.vue')
  ),
  addressConfig: defineAsyncComponent(
    () => import('@/views/_business/personal_setting/modules/address-config-setting.vue')
  ),
  imSettings: defineAsyncComponent(() => import('@/views/_business/personal_setting/modules/im-settings-setting.vue')),
  serviceConfig: defineAsyncComponent(
    () => import('@/views/_business/personal_setting/modules/service-config-setting.vue')
  ),
  faApp: defineAsyncComponent(() => import('@/views/_business/personal_setting/modules/fa-app-setting.vue')),
  departmentSetting: defineAsyncComponent(
    () => import('@/views/_business/personal_setting/modules/department-setting.vue')
  ),
  helperConfig: defineAsyncComponent(
    () => import('@/views/_business/personal_setting/modules/helper-config-setting.vue')
  ),
  prologue: defineAsyncComponent(() => import('@/views/_business/personal_setting/modules/prologue-setting.vue')),
  chatReply: defineAsyncComponent(() => import('@/views/_business/personal_setting/modules/chat-reply-setting.vue')),
  chatLog: defineAsyncComponent(() => import('@/views/_business/personal_setting/modules/chat-log-setting.vue'))
};

/** 判断当前是否处于 /personal/setting 迁移菜单 */
const isPsMenu = computed(() => activeMenu.value.startsWith('ps:'));
/** 当前迁移菜单的展示标题 */
const psActiveTitle = computed(() => {
  const key = activeMenu.value.slice(3);
  return PS_MENUS.find(item => item.key === key)?.name || '';
});

// 菜单列表
const menuList = [
  // 20260819-基础：站点基础设置（系统Logo / 浏览器标题 / 加载中的文字），与“综合服务-站点设置”共用同一份数据
  {
    key: 'basic',
    name: '基础',
    icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2 2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>'
  },
  {
    key: 'account',
    name: '账号与安全',
    icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>'
  },
  // 20260819-IM设置：原 /im/settings 页面功能迁移至此（组件 im-settings.vue 复用，单源维护）
  {
    key: 'im',
    name: 'IM设置',
    icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>'
  },
  {
    key: 'notification',
    name: '通知',
    icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>'
  },
  // 20260817-悬浮组件：在左侧菜单中新增"悬浮"菜单项，点击后右侧显示增删改查表格
  {
    key: 'float',
    name: '悬浮',
    icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 9h6v6H9z"/><path d="M9 1v3"/><path d="M15 1v3"/><path d="M9 20v3"/><path d="M15 20v3"/><path d="M20 9h3"/><path d="M20 14h3"/><path d="M1 9h3"/><path d="M1 14h3"/></svg>'
  },
  // 20260818-右键菜单：在左侧菜单中新增"右键菜单"菜单项（独立模块，由悬浮组件复制而来）
  {
    key: 'contextMenu',
    name: '右键菜单',
    icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/><path d="M9 9h12"/></svg>'
  },
  // 20260819-工作台设置：控制 /wecom/workbench 各卡片是否显示
  {
    key: 'workbench',
    name: '工作台设置',
    icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>'
  },
  // 20261108-chenweihua-信息平台配置是独立路由而非本页内嵌模块，点击行为见 onMenuClick
  {
    key: 'infoSystem',
    name: '信息系统设置',
    icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="7" y1="8" x2="17" y2="8"/><line x1="7" y1="12" x2="17" y2="12"/><line x1="7" y1="16" x2="13" y2="16"/></svg>'
  },
  {
    key: 'lab',
    name: '实验室',
    icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 2v7.31"/><path d="M14 9.3V2"/><path d="M7 16h10"/><path d="M9 2h6"/><path d="M8.5 16a5.5 5.5 0 0 1-5.5-5.5C3 8.76 7 6.69 9 7v2.19L4.22 17A2 2 0 0 0 6 20h12a2 2 0 0 0 1.78-2.94L15 9.19V7c2 .69 6 2.76 6 3.5a5.5 5.5 0 0 1-5.5 5.5z"/></svg>'
  },
  {
    key: 'about',
    name: '关于系统 1.0.0',
    icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>'
  },
  // 20260820-来自 /personal/setting 的全部配置（key 加 ps: 前缀避免冲突，右侧复用其 modules 组件）
  ...PS_MENUS.map(item => ({ key: `ps:${item.key}`, name: item.name, icon: PS_ICON }))
];
</script>

<template>
  <div class="settings-app">
    <div class="settings-window">
      <!-- 窗口顶部栏 -->
      <div class="window-header">
        <span class="title">基础设置</span>
      </div>

      <div class="settings-body">
        <!-- 左侧侧边栏菜单 -->
        <aside class="sidebar">
          <ul class="menu-list">
            <li
              v-for="item in menuList"
              :key="item.key"
              :class="{ active: activeMenu === item.key }"
              @click="onMenuClick(item.key)"
            >
              <span class="menu-icon" v-html="sanitizeRichTextHtml(item.icon)"></span>
              <span class="menu-text">{{ item.name }}</span>
            </li>
          </ul>
        </aside>

        <!-- 右侧内容区 -->
        <main class="content-area">
          <div class="content-inner">
            <!--
 ============================================================
                 【账号与安全】菜单内容（当前账号、登录密码、安全手机/邮箱、账号保护、登录设备管理）
                 ============================================================ 
-->
            <template v-if="activeMenu === 'account'">
              <h2 class="section-title">账号与安全</h2>

              <!-- 当前账号概览 -->
              <div class="setting-group">
                <h3 class="group-title">当前账号</h3>
                <div class="account-card">
                  <div class="acc-avatar">{{ accName.charAt(0) }}</div>
                  <div class="acc-meta">
                    <div class="acc-name">{{ accName }}</div>
                    <div class="acc-id">账号ID：{{ accUserName }} · 手机 {{ maskedPhone }}</div>
                  </div>
                </div>
              </div>

              <!-- 登录密码：三个输入框一行展示，减少纵向高度 -->
              <div class="setting-group acc-group">
                <h3 class="group-title">登录密码</h3>
                <div class="pwd-grid">
                  <div class="pwd-field">
                    <span class="pwd-label">原密码</span>
                    <div class="pwd-input-wrap">
                      <input
                        v-model="account.oldPwd"
                        :type="accShow.old ? 'text' : 'password'"
                        class="site-input"
                        placeholder="当前登录密码"
                      />
                      <button type="button" class="pwd-eye" @click="accShow.old = !accShow.old">
                        {{ accShow.old ? '隐藏' : '显示' }}
                      </button>
                    </div>
                  </div>
                  <div class="pwd-field">
                    <span class="pwd-label">新密码</span>
                    <div class="pwd-input-wrap">
                      <input
                        v-model="account.newPwd"
                        :type="accShow.newPwd ? 'text' : 'password'"
                        class="site-input"
                        placeholder="8-20位，含字母与数字"
                      />
                      <button type="button" class="pwd-eye" @click="accShow.newPwd = !accShow.newPwd">
                        {{ accShow.newPwd ? '隐藏' : '显示' }}
                      </button>
                    </div>
                    <div v-if="account.newPwd" class="pwd-strength">
                      <span :class="[`pwd-bar pwd-bar-${pwdStrength.level}`, { on: pwdStrength.level >= 1 }]"></span>
                      <span :class="[`pwd-bar pwd-bar-${pwdStrength.level}`, { on: pwdStrength.level >= 2 }]"></span>
                      <span :class="[`pwd-bar pwd-bar-${pwdStrength.level}`, { on: pwdStrength.level >= 3 }]"></span>
                      <em class="pwd-tip">{{ pwdStrength.label }}</em>
                    </div>
                  </div>
                  <div class="pwd-field">
                    <span class="pwd-label">确认新密码</span>
                    <div class="pwd-input-wrap">
                      <input
                        v-model="account.confirmPwd"
                        :type="accShow.confirm ? 'text' : 'password'"
                        class="site-input"
                        placeholder="确认新密码"
                      />
                      <button type="button" class="pwd-eye" @click="accShow.confirm = !accShow.confirm">
                        {{ accShow.confirm ? '隐藏' : '显示' }}
                      </button>
                    </div>
                  </div>
                </div>
                <button type="button" class="acc-btn acc-btn--primary acc-save" @click="changePassword">
                  保存新密码
                </button>
              </div>

              <!-- 安全绑定（手机 / 邮箱 合并为一组，减少高度）-->
              <div class="setting-group acc-group">
                <h3 class="group-title">安全绑定</h3>
                <div class="acc-line">
                  <span class="acc-line-label">绑定的手机</span>
                  <span class="acc-line-value">{{ maskedPhone || '未绑定' }}</span>
                  <button type="button" class="acc-link" @click="openModifier('phone')">修改</button>
                </div>
                <div class="acc-line">
                  <span class="acc-line-label">绑定邮箱</span>
                  <span class="acc-line-value">{{ maskedEmail || '未绑定' }}</span>
                  <button type="button" class="acc-link" @click="openModifier('email')">修改</button>
                </div>
              </div>

              <!-- 账号保护：三开关并排一行，减少纵向高度 -->
              <div class="setting-group acc-group">
                <h3 class="group-title">账号保护</h3>
                <div class="acc-protect">
                  <div class="acc-line">
                    <span class="acc-line-label">两步验证</span>
                    <span
                      class="acc-switch"
                      :class="[{ on: twoFactor }]"
                      role="button"
                      tabindex="0"
                      @click="toggleAccountProtect('twoFactor')"
                      @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                      @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                    >
                      <i></i>
                    </span>
                  </div>
                  <div class="acc-line">
                    <span class="acc-line-label">登录通知</span>
                    <span
                      class="acc-switch"
                      :class="[{ on: loginNotify }]"
                      role="button"
                      tabindex="0"
                      @click="toggleAccountProtect('loginNotify')"
                      @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                      @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                    >
                      <i></i>
                    </span>
                  </div>
                  <div class="acc-line">
                    <span class="acc-line-label">登录保护</span>
                    <span
                      class="acc-switch"
                      :class="[{ on: newDeviceGuard }]"
                      role="button"
                      tabindex="0"
                      @click="toggleAccountProtect('newDeviceGuard')"
                      @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                      @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                    >
                      <i></i>
                    </span>
                  </div>
                </div>
              </div>

              <!-- 登录设备管理 -->
              <div class="setting-group acc-group">
                <h3 class="group-title">登录设备管理</h3>
                <ul class="dev-list">
                  <li v-for="rec in loginRecords" :key="rec.tokenId" class="dev-item">
                    <span class="dev-main">
                      <b>{{ rec.device }}</b>
                      <span class="dev-sub">{{ rec.location }} · {{ rec.ip }} · {{ rec.time }}</span>
                    </span>
                    <em v-if="rec.current" class="dev-tag dev-tag--cur">当前设备</em>
                    <button v-else type="button" class="dev-off" @click="logoutDevice(rec.tokenId)">下线</button>
                  </li>
                </ul>
                <button type="button" class="acc-btn acc-btn--ghost" @click="logoutOthers">退出其他设备</button>
              </div>

              <!-- 20261127-chenweihua-登录与退出日志：每次登录/退出/设备下线均留痕（时间+IP+环境详情） -->
              <div class="setting-group acc-group">
                <h3 class="group-title">登录与退出日志</h3>
                <ul class="dev-list log-list">
                  <li v-for="item in loginLogs" :key="item.infoId" class="dev-item">
                    <span class="dev-main">
                      <b>{{ item.time }} · {{ item.env }}</b>
                      <span class="dev-sub">{{ item.location }} · {{ item.ip }} · {{ item.msg }}</span>
                    </span>
                    <em class="dev-tag" :class="item.logout ? 'dev-tag--out' : 'dev-tag--cur'">
                      {{ item.logout ? '退出' : '登录' }}
                    </em>
                    <em v-if="!item.ok" class="dev-tag dev-tag--fail">失败</em>
                  </li>
                </ul>
                <p v-if="!loginLogs.length" class="desc-text">暂无登录与退出记录</p>
                <button
                  v-if="loginLogs.length < loginLogTotal"
                  type="button"
                  class="acc-btn acc-btn--ghost"
                  :disabled="loginLogLoading"
                  @click="loadLoginLogs()"
                >
                  {{ loginLogLoading ? '加载中…' : '加载更多' }}
                </button>
              </div>
            </template>

            <!--
 ============================================================
                 【通知】菜单内容 - 通知渠道开关（IM通知 / 短信通知 / 内部消息）
                 所有渠道默认开启，即启动时就开启通知通道
                 ============================================================ 
-->
            <template v-if="activeMenu === 'notification'">
              <h2 class="section-title">通知</h2>
              <div class="setting-group acc-group notify-group">
                <h3 class="group-title">通知渠道</h3>
                <p class="desc-text">控制各通知渠道的开启状态；系统启动时如上图各渠道默认开启通知通道。</p>
                <div class="acc-line">
                  <span class="acc-line-label">IM 通知</span>
                  <span class="acc-line-value">站内即时通讯消息推送</span>
                  <span
                    class="acc-switch"
                    :class="[{ on: notifyChannels.im }]"
                    role="button"
                    tabindex="0"
                    @click="toggleChannel('im')"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    <i></i>
                  </span>
                </div>
                <div class="acc-line">
                  <span class="acc-line-label">短信通知</span>
                  <span class="acc-line-value">重要动态短信提醒</span>
                  <span
                    class="acc-switch"
                    :class="[{ on: notifyChannels.sms }]"
                    role="button"
                    tabindex="0"
                    @click="toggleChannel('sms')"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    <i></i>
                  </span>
                </div>
                <div class="acc-line">
                  <span class="acc-line-label">内部消息</span>
                  <span class="acc-line-value">系统内部消息中心通知</span>
                  <span
                    class="acc-switch"
                    :class="[{ on: notifyChannels.msg }]"
                    role="button"
                    tabindex="0"
                    @click="toggleChannel('msg')"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    <i></i>
                  </span>
                </div>
              </div>
            </template>

            <!--
 ============================================================
                 【IM设置】菜单内容 - 原 /im/settings 页面功能（迁移复用 im-settings.vue）
                 ============================================================ 
-->
            <template v-if="activeMenu === 'im'">
              <h2 class="section-title">IM 设置</h2>
              <ImSettings />
            </template>

            <!--
 ============================================================
                 【工作台设置】菜单内容 - 控制 /wecom/workbench 各卡片是否显示
                 ============================================================ 
-->
            <template v-if="activeMenu === 'workbench'">
              <h2 class="section-title">工作台设置</h2>
              <WorkbenchSettings />
            </template>

            <!--
 ============================================================
                 【基础】菜单内容 - 站点基础设置（系统Logo / 浏览器标题 / 加载中的文字）
                 数据与“综合服务-站点设置”共用同一 site-settings store，两处为同一设置的入口，实时同步
                 ============================================================ 
-->
            <template v-if="activeMenu === 'basic'">
              <h2 class="section-title">基础</h2>

              <div class="setting-group">
                <h3 class="group-title">系统 Logo</h3>
                <div class="basic-upload">
                  <img v-if="siteStore.logoUrl" :src="siteStore.logoUrl" class="basic-logo-preview" alt="logo" />
                  <span v-else class="basic-logo-placeholder">＋</span>
                  <input type="file" accept="image/*" class="basic-logo-file" @change="onBasicLogoChange" />
                </div>
                <p class="desc-text">
                  上传的 Logo 将替换系统全局左上角图标；该设置与“综合服务-站点设置”共用同一份数据，两处实时同步。
                </p>
              </div>

              <div class="setting-group">
                <h3 class="group-title">浏览器标题</h3>
                <div class="site-input-wrap">
                  <input
                    v-model="siteStore.title"
                    type="text"
                    class="site-input"
                    placeholder="请输入系统标题（浏览器标签页与页面标题）"
                    @blur="onBasicTitleBlur"
                  />
                  <!-- 提示图标：悬停显示用途说明 -->
                  <span
                    class="site-tip"
                    data-tip="定义整个系统的浏览器标题（标签页标题）与页面主标题，失焦后自动保存并全局即时生效。"
                  ></span>
                </div>
                <p class="desc-text">用于浏览器标签页标题与侧栏 / 顶栏页面标题。</p>
              </div>

              <div class="setting-group">
                <h3 class="group-title">加载中的文字</h3>
                <div class="site-input-wrap">
                  <input
                    v-model="siteStore.loadingText"
                    type="text"
                    class="site-input"
                    placeholder="请输入刷新 / 加载页显示的文字"
                    @blur="onBasicLoadingBlur"
                  />
                  <span
                    class="site-tip"
                    data-tip="定义刷新 / 加载页面时显示的主文字，保存后即时生效，仅展示你配置的文字，无切换闪烁。"
                  ></span>
                </div>
                <p class="desc-text">刷新 / 首屏加载页的主文字，保存后即时生效，无切换闪烁。</p>
              </div>
            </template>

            <!--
 ============================================================
                 【悬浮】菜单内容 - 增删改查表格 + 新建/编辑表单弹窗
                 ============================================================ 
-->
            <template v-if="activeMenu === 'float'">
              <h2 class="section-title">悬浮</h2>
              <div class="float-page">
                <div class="float-tip">
                  在此处可创建多条悬浮组件配置，每条配置决定一组浮动按钮的样式、位置、生效页面与内容来源。
                  启用的配置会实时在对应页面渲染，支持移动、隐藏、点击跳转。
                </div>
                <FloatWidgetTable @create="openFloatCreate" @edit="openFloatEdit" />
                <FloatWidgetForm
                  v-model:visible="floatFormVisible"
                  :config="floatEditingConfig"
                  @submit="onFloatSubmit"
                />
              </div>
            </template>

            <!--
 ============================================================
                 【右键菜单】菜单内容 - 增删改查表格 + 新建/编辑表单弹窗
                 ============================================================ 
-->
            <template v-if="activeMenu === 'contextMenu'">
              <h2 class="section-title">右键菜单</h2>
              <div class="float-page">
                <div class="float-tip">
                  在此处可创建多条右键菜单配置，每条配置决定一组右键菜单的生效页面与内容来源。
                  启用的配置会实时在对应页面右键时渲染，支持默认功能项（主页/刷新/前进等）与自定义跳转。
                </div>
                <ContextMenuTable @create="openContextCreate" @edit="openContextEdit" />
                <ContextMenuForm
                  v-model:visible="contextFormVisible"
                  :config="contextEditingConfig"
                  @submit="onContextSubmit"
                />
              </div>
            </template>

            <!--
 ============================================================
                 /personal/setting 迁移菜单：复用 personal_setting/modules 现成组件（单源维护，原页保留）
                 ============================================================ 
-->
            <template v-if="isPsMenu">
              <h2 class="section-title">{{ psActiveTitle }}</h2>
              <component :is="psModuleMap[activeMenu.slice(3)]" :key="activeMenu" />
            </template>
          </div>
        </main>
      </div>

      <!-- 安全手机 / 安全邮箱 修改弹窗 -->
      <div
        v-if="modifier.visible"
        class="acc-modal-mask"
        role="button"
        tabindex="0"
        @click.self="modifier.visible = false"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <div class="acc-modal">
          <div class="acc-modal__head">
            <h3>修改{{ modifier.type === 'phone' ? '安全手机' : '安全邮箱' }}</h3>
            <button type="button" class="acc-modal__close" @click="modifier.visible = false">✕</button>
          </div>
          <div class="acc-modal__body">
            <div class="pwd-field">
              <span class="pwd-label">新{{ modifier.type === 'phone' ? '手机号' : '邮箱' }}</span>
              <div class="pwd-input-wrap">
                <input
                  v-model="modifier.value"
                  :type="modifier.type === 'email' ? 'email' : 'tel'"
                  class="site-input"
                  :placeholder="modifier.type === 'phone' ? '请输入新手机号' : '请输入新邮箱'"
                />
              </div>
            </div>
            <p class="desc-text">
              {{
                modifier.type === 'phone'
                  ? '修改后需通过新手机号验证（前端演示）'
                  : '修改后需通过新邮箱验证（前端演示）'
              }}
            </p>
          </div>
          <div class="acc-modal__foot">
            <button type="button" class="acc-btn acc-btn--ghost" @click="modifier.visible = false">取消</button>
            <button type="button" class="acc-btn acc-btn--primary" @click="submitModifier">保存</button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.settings-app {
  /*
   * 20261022-chenweihua-暗色主题令牌
   *
   * 这一页原先整页写死浅色字面量（顶栏/侧栏 #f7f7fa、标题 #1d1d1f、描边 #e5e5ea、品牌蓝 #0066ff …），
   * 切到系统暗色后是「白底 + 深色字」的反色板：卡片变深，标题/标签却还是深灰，几乎看不见。
   *
   * 令牌挂在根类 .settings-app 上：子组件（im-settings / workbench-settings）渲染的 DOM 在这棵子树里，
   * CSS 自定义属性会继承过去，直接 var(--bs-*) 就能拿到，不用每个组件各立一份。
   *
   * 浅色取值与原字面量**逐字一致** ⇒ 浅色主题零回归；
   * 暗色取系统自己的黑（container 28,28,28 / layout 18,18,18），文字用系统 --text-1..4 的档位。
   */
  --bs-canvas: #f7f7fa; /* 顶栏 / 左侧栏底 */
  --bs-input-bg: #f6f8fa; /* 输入框底 */
  --bs-fill: #f2f3f5; /* 次级填充 */
  --bs-nav-active: #ececf1; /* 左侧菜单选中底 */
  --bs-active-bg: #e8eaf0; /* 次级选中底 */
  --bs-line: #e5e5ea; /* 描边 */
  --bs-line-2: #d2d2d7; /* 强描边（单选框 / 虚线框） */
  --bs-line-3: #f0f0f5; /* 行分隔 */
  --bs-line-4: #f2f3f5; /* 面板分隔 */
  --bs-line-5: #e5e9f0; /* 输入框描边 */
  --bs-line-6: #e3e5e8; /* 弹窗描边 */
  --bs-line-7: #f0f1f3; /* 卡片描边 */
  --bs-line-8: #eef0f3; /* 卡片内描边 */
  --bs-text-1: #1d1d1f; /* 主文字 */
  --bs-text-2: #666666; /* 次级文字 */
  --bs-text-2b: #4a5568; /* 表格/说明文字 */
  --bs-text-3: #86868b; /* 辅助文字 */
  --bs-text-3b: #8a8f99; /* 标签文字 */
  --bs-text-4: #a0a4ab; /* 弱化文字 */
  --bs-text-5: #c0c4cc; /* 占位文字 */
  --bs-text-6: #333333; /* 弹窗标题 */
  --bs-brand: #0066ff; /* 主品牌蓝 */
  --bs-brand-soft: #e8f0ff; /* 品牌浅底 */
  --bs-brand-tint: #f5f9ff; /* 品牌极浅底 */
  --bs-brand-ring: rgba(0, 102, 255, 0.1); /* 聚焦光晕 */
  --bs-brand-deep: #0e42d2; /* 次级品牌蓝（渐变/深色按钮） */
  --bs-brand-deep-press: #1636a6; /* 深色按钮按下态 */
  --bs-brand-gradient: linear-gradient(135deg, #0e42d2, #3b6fe0);
  --bs-danger: #fa5151;
  --bs-danger-soft: #fff3f3;
  --bs-danger-soft-strong: #ffe4e4;
  --bs-danger-gradient: linear-gradient(135deg, #ffb199, #ff6a88);
  --bs-warning: #fa9d3b;
  --bs-success: #07c160;
  --bs-success-soft: #e8f5ee;
  --bs-switch-off: #1d1d1f; /* 开关关闭轨道 */
  --bs-switch-track: #d2d2d7; /* 开关/滑块底 */
  --bs-scrollbar: #d2d2d7;
  --bs-scrollbar-hover: #86868b;
  --bs-on-brand: #ffffff; /* 品牌实心底上的文字 */
  /* 适配 base 布局内容壳：宽度/高度受父容器约束，使四边 padding（上/左/下/右）都能生效；
     原先的 100vw/100vh 会撑破 base 内容壳的右 padding（左/上/下仍受父 padding 约束），
     表现为"上左下间距都有、唯独右间距没有"，故改为 100% 由父壳框定 */
  width: 100%;
  height: 100%;
  display: flex;
  background: rgb(var(--container-bg-color));
  margin: 0;
  padding: 0;
  box-sizing: border-box;
  font-family: var(--font-sans);
  overflow: hidden;

  /* 20260812-主题色联动：把根 --primary-color（空格分隔的 rgb 三元组，如 "22 93 255"）派发给整个设置页子树。
     当前 --primary-color 默认蓝 → 选中菜单项显示 #e8f0ff 浅蓝底 + #0066ff 蓝字；
     当用户在主题抽屉换品牌色时（如绿/紫/橙），theme store 会把 :root 的 --primary-color 更新，
     页面内所有 var(--app-primary*) 会自动继承新颜色，从而 li.active 背景/文字/图标都会同步改变。
     为避免"写 rgba(var(--pc), 0.10)"造成语法错（项目里 --pc 是空格分隔，须用 level4 斜杠语法），
     这里同时给 color-mix 回退 + rgb( / 10% ) 双层，保证浅底永不消失。 */
  --app-primary: rgb(var(--primary-color, 22 93 255));
  --app-primary-soft: color-mix(in srgb, rgb(var(--primary-color, 22 93 255)) 10%, var(--mix-base)); /* fb */
  --app-primary-soft-alpha: rgb(var(--primary-color, 22 93 255) / 10%); /* 覆盖写 */
}

/*
 * 暗色覆盖用 html.dark .settings-app（不写 :global）：
 * Vue 编译 scoped 样式时 :global() 是「整条选择器替换」，写成 :global(html.dark) .settings-app
 * 会被编译成裸 html.dark（后半段整段丢弃），暗色值就挂到了 <html> 上。
 * 直接写 html.dark .settings-app 时，scoped 只把 data-v-xxx 挂到最后一个复合选择器上。
 */
html.dark .settings-app {
  --bs-canvas: rgb(var(--layout-bg-color, 18 18 18)); /* = 系统 layout，比内容卡片暗一档 */
  --bs-input-bg: #242424;
  --bs-fill: #242424;
  --bs-nav-active: #2c2c2e;
  --bs-active-bg: #2c2c2e;
  --bs-line: rgba(255, 255, 255, 0.1);
  --bs-line-2: rgba(255, 255, 255, 0.18);
  --bs-line-3: rgba(255, 255, 255, 0.08);
  --bs-line-4: rgba(255, 255, 255, 0.08);
  --bs-line-5: rgba(255, 255, 255, 0.12);
  --bs-line-6: rgba(255, 255, 255, 0.12);
  --bs-line-7: rgba(255, 255, 255, 0.08);
  --bs-line-8: rgba(255, 255, 255, 0.1);
  --bs-text-1: #e0e0e0; /* = 系统 base-text */
  --bs-text-2: #a3a3a3;
  --bs-text-2b: #a3a3a3;
  --bs-text-3: #8a8a8a;
  --bs-text-3b: #8a8a8a;
  --bs-text-4: #6b6b6b;
  --bs-text-5: #555555;
  --bs-text-6: #e0e0e0;
  --bs-brand: #5b93ff;
  --bs-brand-soft: rgba(91, 147, 255, 0.14);
  --bs-brand-tint: rgba(91, 147, 255, 0.08);
  --bs-brand-ring: rgba(91, 147, 255, 0.22);
  --bs-brand-deep: #5b93ff;
  --bs-brand-deep-press: #3f7ce8;
  --bs-brand-gradient: linear-gradient(135deg, #2f7dff, #5b93ff);
  --bs-danger: #ff7079;
  --bs-danger-soft: rgba(255, 112, 121, 0.12);
  --bs-danger-soft-strong: rgba(255, 112, 121, 0.2);
  --bs-danger-gradient: linear-gradient(135deg, #ff8a65, #ff7079);
  --bs-warning: #ffa94d;
  --bs-success: #4ec97f;
  --bs-success-soft: rgba(78, 201, 127, 0.12);
  --bs-switch-off: #555555;
  --bs-switch-track: #3a3a3c;
  --bs-scrollbar: rgba(255, 255, 255, 0.16);
  --bs-scrollbar-hover: rgba(255, 255, 255, 0.28);
  --bs-on-brand: #ffffff;
}

/* 窗口容器 — 全屏版：取消圆角/阴影/最大宽高限制，直接撑满 .settings-app */
.settings-window {
  width: 100%;
  height: 100%;
  background: rgb(var(--container-bg-color));
  border-radius: 0;
  box-shadow: none;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

/* 顶部标题栏 — 全屏版：加高、加粗字重，左侧对齐（更贴合 macOS 系统偏好设置/企业微信设置风格）*/
.window-header {
  height: 60px;
  padding: 0 28px;
  display: flex;
  align-items: center;
  justify-content: flex-start;
  position: relative;
  background: var(--bs-canvas);
  border-bottom: 1px solid var(--bs-line);
  flex-shrink: 0;
}
.window-header .title {
  font-size: 18px;
  font-weight: 600;
  color: var(--bs-text-1);
  letter-spacing: 0.2px;
}

/* 主体内容 */
.settings-body {
  flex: 1;
  display: flex;
  overflow: hidden;
  min-height: 0;
}

/* 侧边栏 — 全屏版：加宽到 248px，菜单行高加大，视觉密度更舒展 */
.sidebar {
  width: 248px;
  background: var(--bs-canvas);
  border-right: 1px solid var(--bs-line);
  padding: 16px 0;
  overflow-y: auto;
  flex-shrink: 0;
}
.menu-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.menu-list li {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 10px 18px;
  margin: 3px 14px;
  border-radius: 10px;
  cursor: pointer;
  font-size: 14.5px;
  color: var(--bs-text-1);
  transition:
    transform 0.2s ease,
    opacity 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease,
    box-shadow 0.2s ease;
  /* SVG 用 stroke="currentColor"，这里把 color 继承到 .menu-icon → .menu-text → svg，
     主题色一改，图标和文字立即同步变色，无需给 svg 单独写样式。 */
}
.menu-list li:hover {
  background: var(--bs-nav-active);
}
.menu-list li.active {
  /* 20260812-主题色联动：选中态 浅底 + 文字/图标 都跟随主题。
     color-mix 兜底 + level4 斜杠透明写法双层保证，避免旧 rgba 语法被浏览器丢弃导致"浅底消失" */
  background: var(--app-primary-soft);
  background: var(--app-primary-soft-alpha);
  color: var(--app-primary);
  font-weight: 500;
}
/* 专门让 menu-icon 的 currentColor 也继承 li 的 color（svg stroke=currentColor 就用父 span.color）*/
.menu-list li.active .menu-icon,
.menu-list li.active .menu-text {
  color: inherit;
}
.menu-icon {
  width: 22px;
  height: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
  /* 显式继承父级 color（默认已继承，这里写死确保 svg currentColor 拿到正确值） */
  color: inherit;
}
.menu-icon svg {
  display: block;
  /* stroke=currentColor 已在内联 SVG 上，只要父级 color 是主题色，svg 就同步 */
  color: inherit;
}

/* 右侧内容区 — 全屏版：内容最大宽度拉宽，左右留白均匀，适配 2K/4K 大屏 */
.content-area {
  flex: 1;
  overflow-y: auto;
  background: rgb(var(--container-bg-color));
  min-width: 0;
}
.content-inner {
  padding: 32px 56px 56px;
  max-width: 960px;
  margin: 0 auto;
}
.section-title {
  font-size: 26px;
  font-weight: 700;
  color: var(--bs-text-1);
  margin: 0 0 28px;
  letter-spacing: 0.2px;
}

/* =============================================================
 * 20260817-悬浮组件菜单页（增删改查表格容器）
 * ============================================================= */
.float-page {
  display: flex;
  flex-direction: column;
}
.float-tip {
  background: var(--bs-input-bg);
  border: 1px solid var(--bs-line-5);
  border-radius: 8px;
  padding: 12px 16px;
  font-size: 13px;
  color: var(--bs-text-2b);
  line-height: 1.6;
  margin-bottom: 18px;
}

/* 设置分组 */
.setting-group {
  margin-bottom: 36px;
  padding-bottom: 28px;
  border-bottom: 1px solid var(--bs-line-3);
}
.setting-group:last-child {
  border-bottom: none;
  margin-bottom: 0;
  padding-bottom: 0;
}
.group-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--bs-text-1);
  margin: 0 0 18px;
  letter-spacing: 0.2px;
}

/* 复选框行 */
.checkbox-row {
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  margin-bottom: 6px;
}
.label-text {
  font-size: 14px;
  color: var(--bs-text-1);
}
.info-icon {
  font-size: 14px;
  color: var(--bs-text-3);
  margin-left: 4px;
}
.desc-text {
  font-size: 12px;
  color: var(--bs-text-3);
  margin-left: 26px;
  margin-bottom: 16px;
  line-height: 1.5;
}

/* 自定义复选框 */
.custom-checkbox {
  appearance: none;
  -webkit-appearance: none;
  width: 18px;
  height: 18px;
  border: 1.5px solid var(--bs-line-2);
  border-radius: 4px;
  background: rgb(var(--container-bg-color));
  cursor: pointer;
  position: relative;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}
.custom-checkbox:checked {
  background: var(--bs-brand);
  border-color: var(--bs-brand);
}
.custom-checkbox:checked::after {
  content: '';
  position: absolute;
  left: 5px;
  top: 2px;
  width: 5px;
  height: 9px;
  border: solid var(--bs-on-brand);
  border-width: 0 2px 2px 0;
  transform: rotate(45deg);
}

/* 自定义单选框 */
.custom-radio {
  appearance: none;
  -webkit-appearance: none;
  width: 16px;
  height: 16px;
  border: 1.5px solid var(--bs-line-2);
  border-radius: 50%;
  background: rgb(var(--container-bg-color));
  cursor: pointer;
  position: relative;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}
.custom-radio:checked {
  border-color: var(--bs-brand);
}
.custom-radio:checked::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--bs-brand);
}

/* 主题选择卡片 */
.theme-select-row {
  display: flex;
  gap: 16px;
  margin-bottom: 16px;
  margin-left: 26px;
}
.theme-card {
  flex: 1;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 8px;
  align-items: flex-start;
}
.theme-preview {
  width: 100%;
  height: 80px;
  border-radius: 8px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  border: 2px solid transparent;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}
.theme-card input:checked + .theme-preview {
  border-color: var(--bs-brand);
}
.theme-preview.light {
  background: var(--bs-fill);
}
.theme-preview.dark {
  background: var(--bs-switch-off);
}
.preview-dot {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: var(--bs-switch-track);
}
.preview-line {
  height: 10px;
  border-radius: 5px;
  background: var(--bs-line);
}
.preview-line.long {
  width: 70%;
}
.preview-bar {
  height: 20px;
  border-radius: 6px;
  background: var(--bs-brand);
  margin-top: auto;
}
.theme-name {
  font-size: 13px;
  color: var(--bs-text-1);
  margin-left: 4px;
}

/* 主题色选择器 */
.color-picker {
  display: flex;
  gap: 16px;
  margin-bottom: 8px;
}
.color-dot {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  cursor: pointer;
  border: 3px solid transparent;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  position: relative;
}
.color-dot.active {
  border-color: var(--bs-on-brand);
  box-shadow: 0 0 0 2px var(--bs-brand);
}
.color-name {
  font-size: 12px;
  color: var(--bs-text-3);
  margin-left: 4px;
}

/* 布局选择 */
.layout-select-row {
  display: flex;
  gap: 20px;
}
.layout-card {
  flex: 1;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.layout-preview {
  width: 100%;
  height: 90px;
  border-radius: 8px;
  border: 1px solid var(--bs-line);
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}
.layout-card input:checked + .layout-preview {
  border-color: var(--bs-brand);
  background: var(--bs-brand-tint);
}
.chat-dot {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: var(--bs-line);
}
.chat-line {
  height: 12px;
  border-radius: 6px;
  background: var(--bs-brand-soft);
}
.chat-line.short {
  width: 40%;
}
.chat-line.long {
  width: 70%;
}
.chat-line.long.right {
  align-self: flex-end;
}
.layout-name {
  font-size: 13px;
  color: var(--bs-text-1);
  margin-left: 4px;
}

/* 下拉选择器 */
.native-select {
  width: 100%;
  max-width: 320px;
  height: 40px;
  padding: 0 14px;
  border: 1px solid var(--bs-line-2);
  border-radius: 8px;
  font-size: 14px;
  color: var(--bs-text-1);
  background: rgb(var(--container-bg-color));
  cursor: pointer;
  outline: none;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  appearance: none;
  -webkit-appearance: none;
  background-image: url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2386868b' stroke-width='2'%3e%3cpolyline points='6 9 12 15 18 9'%3e%3c/polyline%3e%3c/svg%3e");
  background-repeat: no-repeat;
  background-position: right 12px center;
  background-size: 16px;
  padding-right: 36px;
}
.native-select:focus {
  border-color: var(--bs-brand);
  box-shadow: 0 0 0 4px var(--bs-brand-ring);
}

/* 名片预览 */
.card-preview-row {
  display: flex;
  gap: 20px;
}
.card-item {
  flex: 1;
  max-width: 200px;
  padding: 16px;
  border: 1px solid var(--bs-line);
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}
.card-avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: var(--bs-danger-gradient);
}
.card-line {
  height: 10px;
  border-radius: 5px;
  background: var(--bs-line);
}
.card-line.name {
  width: 60%;
  background: var(--bs-switch-track);
}
.card-line.desc {
  width: 80%;
}

/* 【基础】菜单：Logo 上传 + 文本输入框 */
.basic-upload {
  position: relative;
  width: 96px;
  height: 96px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px dashed var(--bs-line-2);
  border-radius: 12px;
  overflow: hidden;
  cursor: pointer;
  background: var(--hover-bg-color);
  transition: border-color 0.2s;
}
.basic-upload:hover {
  border-color: var(--bs-brand);
}
.basic-logo-preview {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}
.basic-logo-placeholder {
  font-size: 34px;
  line-height: 1;
  color: var(--bs-text-5);
}
.basic-logo-file {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
}
.site-input {
  width: 100%;
  max-width: 420px;
  height: 40px;
  padding: 0 14px;
  border: 1px solid var(--bs-line-2);
  border-radius: 8px;
  font-size: 14px;
  color: var(--bs-text-1);
  background: rgb(var(--container-bg-color));
  outline: none;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}
.site-input:focus {
  border-color: var(--bs-brand);
  box-shadow: 0 0 0 4px var(--bs-brand-ring);
}

/* 输入行：输入框 + 右侧提示图标 */
.site-input-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: 460px;
}
.site-input-wrap .site-input {
  flex: 1;
  max-width: 100%;
}
/* 感叹号提示图标 */
.site-tip {
  position: relative;
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--bs-brand);
  cursor: help;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.site-tip::before {
  content: '?';
  font-size: 13px;
  font-weight: 700;
  line-height: 1;
  color: var(--bs-on-brand);
}
/* 气泡：宽度放大、相对图标水平居中 */
.site-tip::after {
  content: attr(data-tip);
  position: absolute;
  bottom: calc(100% + 10px);
  left: 50%;
  transform: translateX(-50%);
  width: 300px;
  padding: 10px 12px;
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--bs-line-6);
  border-radius: 8px;
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.1);
  font-size: 13px;
  line-height: 1.7;
  color: var(--bs-text-6);
  text-align: left;
  white-space: normal;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition:
    opacity 0.18s ease,
    visibility 0.18s ease;
  z-index: 20;
}
.site-tip:hover::after {
  opacity: 1;
  visibility: visible;
}

/* ================= 【账号与安全】样式 ================= */

/* 账户区整体压缩间距，尽量一屏展示、减少滚动 */
.acc-group {
  margin-bottom: 18px;
}
.acc-group .group-title {
  margin-bottom: 12px;
}

/* 三密码输入框一行展示 */
.pwd-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px;
  max-width: 720px;
}
.pwd-grid .pwd-field {
  margin-bottom: 0;
}
.pwd-grid .site-input {
  width: 100%;
  max-width: none;
}
.acc-save {
  margin-top: 12px;
}

/* 账号保护：三开关一行并排 */
.acc-protect {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 30px;
  max-width: 720px;
}
.acc-protect .acc-line {
  border-bottom: none;
  padding: 0;
  justify-content: space-between;
}
.acc-protect .acc-line-label {
  width: auto;
}
.acc-group .acc-line {
  max-width: 720px;
}

/* 当前账号卡片 */
.account-card {
  display: flex;
  align-items: center;
  gap: 14px;
}
.acc-avatar {
  width: 56px;
  height: 56px;
  border-radius: 14px;
  background: var(--bs-brand-gradient);
  color: var(--bs-on-brand);
  font-size: 24px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.acc-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.acc-name {
  font-size: 17px;
  font-weight: 600;
  color: var(--bs-text-1);
}
.acc-id {
  font-size: 13px;
  color: var(--bs-text-3b);
}

/* 密码 / 常规输入行 */
.pwd-field {
  margin-bottom: 12px;
  max-width: 460px;
}
.pwd-label {
  display: block;
  font-size: 13px;
  color: var(--bs-text-2);
  margin-bottom: 6px;
}
.pwd-input-wrap {
  position: relative;
  display: flex;
  align-items: center;
}
.pwd-input-wrap .site-input {
  padding-right: 64px;
}
.pwd-eye {
  position: absolute;
  right: 10px;
  padding: 4px 8px;
  border: none;
  background: var(--bs-fill);
  border-radius: 6px;
  font-size: 12px;
  color: var(--bs-brand-deep);
  cursor: pointer;
}
.pwd-eye:hover {
  background: var(--bs-active-bg);
}

/* 密码强度条 */
.pwd-strength {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-top: 6px;
}
.pwd-bar {
  width: 26px;
  height: 4px;
  border-radius: 2px;
  background: var(--bs-line-6);
  transition: background 0.2s;
}
.pwd-bar-1.on {
  background: var(--bs-danger);
}
.pwd-bar-2.on {
  background: var(--bs-warning);
}
.pwd-bar-3.on {
  background: var(--bs-success);
}
.pwd-tip {
  font-style: normal;
  font-size: 12px;
  color: var(--bs-text-3b);
  margin-left: 4px;
}

/* 行式条目（手机/邮箱/账号保护开关） */
.acc-line {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px solid var(--bs-line-4);
  max-width: 460px;
}
.acc-line:last-child {
  border-bottom: none;
}
.acc-line-label {
  width: 90px;
  font-size: 14px;
  color: var(--bs-text-1);
  flex-shrink: 0;
}
.acc-line-value {
  flex: 1;
  font-size: 14px;
  color: var(--bs-text-2);
}
.acc-line-tip {
  flex: 1;
  font-size: 12px;
  color: var(--bs-text-4);
}

/* 开关 */
.acc-switch {
  position: relative;
  width: 40px;
  height: 22px;
  border-radius: 11px;
  background: var(--bs-switch-track);
  transition: background 0.2s;
  cursor: pointer;
  flex-shrink: 0;
}
.acc-switch i {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: rgb(var(--container-bg-color));
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
  transition: left 0.2s;
}
.acc-switch.on {
  background: var(--bs-success);
}
.acc-switch.on i {
  left: 20px;
}

/* 通知菜单的通知渠道开关使用主题色（区别于账号保护的绿色开关） */
.notify-group .acc-switch.on {
  background: var(--bs-brand-deep);
}

/* 链接 / 按钮 */
.acc-link {
  border: none;
  background: none;
  color: var(--bs-brand-deep);
  font-size: 13px;
  cursor: pointer;
  padding: 2px 4px;
  flex-shrink: 0;
}
.acc-link:hover {
  text-decoration: underline;
}
.acc-btn {
  height: 36px;
  padding: 0 18px;
  border-radius: 8px;
  font-size: 14px;
  cursor: pointer;
  border: 1px solid var(--bs-line-2);
  background: rgb(var(--container-bg-color));
  color: var(--bs-text-1);
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}
.acc-btn--primary {
  background: var(--bs-brand-deep);
  border-color: var(--bs-brand-deep);
  color: var(--bs-on-brand);
}
.acc-btn--primary:hover {
  background: var(--bs-brand-deep-press);
}
.acc-btn--ghost:hover {
  border-color: var(--bs-brand-deep);
  color: var(--bs-brand-deep);
}

/* 设备列表 */
.dev-list {
  list-style: none;
  margin: 0 0 14px;
  padding: 0;
  max-width: 460px;
}
.dev-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid var(--bs-line-7);
  border-radius: 10px;
  margin-bottom: 8px;
  background: rgb(var(--container-bg-color));
}
.dev-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.dev-main b {
  font-size: 14px;
  color: var(--bs-text-1);
}
.dev-sub {
  font-size: 12px;
  color: var(--bs-text-3b);
}
.dev-tag {
  font-style: normal;
  font-size: 12px;
  padding: 2px 8px;
  border-radius: 10px;
}
.dev-tag--cur {
  background: var(--bs-success-soft);
  color: var(--bs-success);
}
.dev-off {
  border: none;
  background: var(--bs-danger-soft);
  color: var(--bs-danger);
  font-size: 12px;
  padding: 4px 10px;
  border-radius: 8px;
  cursor: pointer;
}
.dev-off:hover {
  background: var(--bs-danger-soft-strong);
}

/* 20261127-chenweihua-登录与退出日志：复用设备列表行样式，列表更宽以容纳时间+环境，补类型徽标配色 */
.log-list {
  max-width: 640px;
}
.dev-tag--out {
  background: rgba(250, 157, 59, 0.12);
  color: var(--bs-warning);
}
.dev-tag--fail {
  background: var(--bs-danger-soft);
  color: var(--bs-danger);
}

/* 修改弹窗 */
.acc-modal-mask {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
}
.acc-modal {
  width: 400px;
  background: rgb(var(--container-bg-color));
  border-radius: 14px;
  overflow: hidden;
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.2);
  animation: accPop 0.18s ease;
}
@keyframes accPop {
  from {
    transform: scale(0.95);
    opacity: 0;
  }
  to {
    transform: scale(1);
    opacity: 1;
  }
}
.acc-modal__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 18px;
  border-bottom: 1px solid var(--bs-line-4);
}
.acc-modal__head h3 {
  margin: 0;
  font-size: 16px;
  color: var(--bs-text-1);
}
.acc-modal__close {
  border: none;
  background: none;
  font-size: 14px;
  color: var(--bs-text-3b);
  cursor: pointer;
}
.acc-modal__body {
  padding: 18px;
}
.acc-modal__body .pwd-field {
  margin-bottom: 0;
}
.acc-modal__foot {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 18px;
  border-top: 1px solid var(--bs-line-4);
}

/* 滚动条美化 */
.content-area::-webkit-scrollbar,
.sidebar::-webkit-scrollbar {
  width: 8px;
}
.content-area::-webkit-scrollbar-track,
.sidebar::-webkit-scrollbar-track {
  background: transparent;
}
.content-area::-webkit-scrollbar-thumb,
.sidebar::-webkit-scrollbar-thumb {
  background: var(--bs-scrollbar);
  border-radius: 4px;
}
.content-area::-webkit-scrollbar-thumb:hover,
.sidebar::-webkit-scrollbar-thumb:hover {
  background: var(--bs-scrollbar-hover);
}
</style>
