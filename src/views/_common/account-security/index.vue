<script setup lang="ts">
/**
 * 账号与安全：/svc/basic 与 /user-center 共用的唯一实现
 *
 * 依赖：system/user-config、system/user、monitor/online、monitor/login-infor、user store、SSO 用户
 * 被依赖：src/views/_common/basic-settings/index.vue、src/views/_builtin/user-center/index.vue
 * 约束：数据只从后端取；组件内不缓存用户资料，避免与基本信息 tab 形成两份口径
 */
import { computed, onMounted, reactive, ref } from 'vue';
import { useMessage } from 'naive-ui';
import { ConfigType, fetchUserConfig, saveUserConfig } from '@/service/api/system/user-config';
import { fetchUpdateUserPassword, fetchUpdateUserProfile } from '@/service/api/system/user';
import type { UserProfilePayload } from '@/service/api/system/user';
import { fetchGetOnlineDeviceList, fetchKickOutCurrentDevice } from '@/service/api/monitor/online';
import { fetchGetSelfLoginInforList } from '@/service/api/monitor/login-infor';
import { useUserStore } from '@/store';
import { getLoginUser } from '@/utils/sso';
type CurrentUser = Record<string, string | undefined>;
const message = useMessage();
const userStore = useUserStore();
// RuoYi 与 SSO 两套登录源字段互补，合并后才能拿到真实昵称/账号/手机/邮箱
const currentUser = computed<CurrentUser>(
  () =>
    ({
      ...(getLoginUser() || {}),
      ...((userStore.userInfo as unknown as { user?: CurrentUser } | undefined)?.user || {})
    }) as CurrentUser
);
const accName = computed(() => {
  const user = currentUser.value;
  return user.nickName || user.name || user.userName || user.username || '用户';
});
const accUserName = computed(() => currentUser.value.userName || currentUser.value.username || accName.value);
const accPhone = computed(() => currentUser.value.phonenumber || currentUser.value.phone || '');
const accEmail = computed(() => currentUser.value.email || '');
const maskedPhone = computed(() => (accPhone.value ? accPhone.value.replace(/^(\d{3})\d+(\d{4})$/, '$1****$2') : ''));
const maskedEmail = computed(() => {
  if (!accEmail.value) return '';
  const [name, domain] = accEmail.value.split('@');
  if (!name || !domain) return accEmail.value;
  return `${name.charAt(0)}***${name.slice(-1)}@${domain}`;
});
const account = reactive({ oldPwd: '', newPwd: '', confirmPwd: '' });
const pwdStrength = computed(() => {
  const value = account.newPwd;
  let level = 0;
  if (/[A-Za-z]/.test(value) && /\d/.test(value)) level += 1;
  if (value.length >= 8) level += 1;
  if (value.length >= 12 && /[^A-Za-z0-9]/.test(value)) level += 1;
  return { level, label: ['密码较弱', '密码一般', '密码良好', '密码很强'][level] };
});
type LoginDevice = { tokenId: string; device: string; location: string; ip: string; time: string; current: boolean };
const loginRecords = ref<LoginDevice[]>([]);
type ProtectKey = 'twoFactor' | 'loginNotify' | 'newDeviceGuard';
const protectState = reactive({ twoFactor: false, loginNotify: true, newDeviceGuard: true });
const protectItems: Array<{ key: ProtectKey; label: string }> = [
  { key: 'twoFactor', label: '两步验证' },
  { key: 'loginNotify', label: '登录通知' },
  { key: 'newDeviceGuard', label: '登录保护' }
];
let protectLoaded = false;
type LoginLogItem = Pick<Api.Monitor.LoginInfor, 'infoId' | 'msg'> & {
  time: string;
  env: string;
  ip: string;
  location: string;
  ok: boolean;
  logout: boolean;
};
const loginLogs = ref<LoginLogItem[]>([]);
const loginLogTotal = ref(0);
const loginLogLoading = ref(false);
let loginLogPage = 0;
const LOGIN_LOG_PAGE_SIZE = 10;
const modifier = reactive({ type: 'phone' as 'phone' | 'email', visible: false, value: '' });
async function changePassword() {
  if (!account.oldPwd) {
    message.warning('请输入原密码');
    return;
  }
  if (!/^(?=.*[A-Za-z])(?=.*\d)[\S]{8,20}$/.test(account.newPwd)) {
    message.warning('新密码须为 8-20 位且同时包含字母和数字');
    return;
  }
  if (account.newPwd !== account.confirmPwd) {
    message.warning('两次输入的新密码不一致');
    return;
  }
  try {
    const { error } = await fetchUpdateUserPassword({ oldPassword: account.oldPwd, newPassword: account.newPwd });
    if (error) throw error;
    message.success('登录密码已更新');
    account.oldPwd = '';
    account.newPwd = '';
    account.confirmPwd = '';
  } catch (err) {
    message.error((err as { msg?: string })?.msg || '密码修改失败，请重试');
  }
}
function openModifier(type: 'phone' | 'email') {
  modifier.type = type;
  modifier.value = type === 'phone' ? accPhone.value : accEmail.value;
  modifier.visible = true;
}
async function submitModifier() {
  const label = modifier.type === 'phone' ? '安全手机' : '安全邮箱';
  if (!modifier.value.trim()) {
    message.warning(`请输入新的${label}`);
    return;
  }
  try {
    const payload: UserProfilePayload =
      modifier.type === 'phone' ? { phonenumber: modifier.value.trim() } : { email: modifier.value.trim() };
    const { error } = await fetchUpdateUserProfile(payload);
    if (error) throw error;
    message.success(`${label}已更新`);
    modifier.visible = false;
    message.info('部分信息需要在下次登录后刷新');
  } catch (err) {
    message.error((err as { msg?: string })?.msg || `${label}修改失败，请重试`);
  }
}
async function loadOnlineDevices() {
  try {
    const { data, error } = await fetchGetOnlineDeviceList();
    if (error) throw error;
    // 后端分页包裹在 rows 中；isCurrent 由后端比对当前会话 token 得出，前端不再读本地 token
    const rows = (data?.rows || []) as Array<Api.Monitor.OnlineUser & { isCurrent?: boolean }>;
    loginRecords.value = rows.map(item => ({
      tokenId: item.tokenId || '',
      device: `${item.browser || ''} · ${item.os || ''}`,
      location: item.loginLocation || '',
      ip: item.ipaddr || '',
      time: String(item.loginTime || ''),
      current: Boolean(item.isCurrent)
    }));
  } catch {
    loginRecords.value = [];
  }
}
async function logoutDevice(tokenId: string) {
  try {
    const { error } = await fetchKickOutCurrentDevice(tokenId);
    if (error) throw error;
    loginRecords.value = loginRecords.value.filter(rec => rec.tokenId !== tokenId);
    message.success('该设备已下线');
    await loadLoginLogs(true);
  } catch (err) {
    message.error((err as { msg?: string })?.msg || '设备下线失败');
  }
}
async function logoutOthers() {
  const others = loginRecords.value.filter(rec => !rec.current);
  if (others.length === 0) {
    message.info('没有其他在线设备');
    return;
  }
  try {
    await Promise.all(
      others.map(async rec => {
        const { error } = await fetchKickOutCurrentDevice(rec.tokenId);
        if (error) throw error;
      })
    );
    loginRecords.value = loginRecords.value.filter(rec => rec.current);
    message.success('已退出其他所有设备');
    await loadLoginLogs(true);
  } catch (err) {
    message.error((err as { msg?: string })?.msg || '退出设备失败');
  }
}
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
      // 退出/被踢/被顶替的提示语都含"退出/下线"，其余按登录展示
      logout: /退出|下线/.test(item.msg || '')
    }));
    loginLogs.value = reset ? rows : [...loginLogs.value, ...rows];
    loginLogTotal.value = data?.total || 0;
    loginLogPage = page;
  } catch {
    // 日志加载失败时保留已有列表，不覆盖用户已翻到的页
  } finally {
    loginLogLoading.value = false;
  }
}
async function loadProtectSettings() {
  if (protectLoaded) return;
  protectLoaded = true;
  try {
    const json = await fetchUserConfig(ConfigType.ACCOUNT);
    if (!json) return;
    const data = JSON.parse(json) as Partial<typeof protectState>;
    for (const key of protectItems.map(item => item.key)) {
      if (typeof data[key] === 'boolean') protectState[key] = data[key] as boolean;
    }
  } catch {
    // 配置缺失或解析失败时沿用默认值
  }
}
async function persistProtectSettings() {
  try {
    await saveUserConfig(ConfigType.ACCOUNT, JSON.stringify(protectState));
  } catch (err) {
    message.error((err as { msg?: string })?.msg || '账号保护设置保存失败');
  }
}
function toggleProtect(key: ProtectKey) {
  protectState[key] = !protectState[key];
  persistProtectSettings();
}
onMounted(() => {
  loadOnlineDevices();
  loadProtectSettings();
  loadLoginLogs(true);
});
</script>

<template>
  <div class="account-security">
    <section class="as-section">
      <h3 class="as-title">当前账号</h3>
      <div class="as-account">
        <NAvatar :size="48" round>{{ accName.charAt(0) }}</NAvatar>
        <div>
          <div class="as-account-name">{{ accName }}</div>
          <div class="as-desc">账号ID：{{ accUserName }} · 手机 {{ maskedPhone || '未绑定' }}</div>
        </div>
      </div>
    </section>
    <section class="as-section">
      <h3 class="as-title">登录密码</h3>
      <div class="as-pwd-grid">
        <div class="as-field">
          <span class="as-label">原密码</span>
          <NInput v-model:value="account.oldPwd" type="password" show-password-on="click" placeholder="当前登录密码" />
        </div>
        <div class="as-field">
          <span class="as-label">新密码</span>
          <NInput
            v-model:value="account.newPwd"
            type="password"
            show-password-on="click"
            placeholder="8-20位，含字母与数字"
          />
          <div v-if="account.newPwd" class="as-strength">
            <span
              v-for="n in 3"
              :key="n"
              class="as-bar"
              :class="[`lv-${pwdStrength.level}`, { on: pwdStrength.level >= n }]"
            />
            <em>{{ pwdStrength.label }}</em>
          </div>
        </div>
        <div class="as-field">
          <span class="as-label">确认新密码</span>
          <NInput
            v-model:value="account.confirmPwd"
            type="password"
            show-password-on="click"
            placeholder="确认新密码"
          />
        </div>
      </div>
      <div class="as-actions">
        <NButton type="primary" size="small" @click="changePassword">保存新密码</NButton>
      </div>
    </section>
    <section class="as-section">
      <h3 class="as-title">安全绑定</h3>
      <div class="as-row">
        <span class="as-row-label">绑定的手机</span>
        <span class="as-row-value">{{ maskedPhone || '未绑定' }}</span>
        <NButton size="tiny" quaternary type="primary" @click="openModifier('phone')">修改</NButton>
      </div>
      <div class="as-row">
        <span class="as-row-label">绑定邮箱</span>
        <span class="as-row-value">{{ maskedEmail || '未绑定' }}</span>
        <NButton size="tiny" quaternary type="primary" @click="openModifier('email')">修改</NButton>
      </div>
    </section>
    <section class="as-section">
      <h3 class="as-title">账号保护</h3>
      <div class="as-protect">
        <div v-for="item in protectItems" :key="item.key" class="as-row">
          <span class="as-row-label">{{ item.label }}</span>
          <NSwitch :value="protectState[item.key]" @update:value="toggleProtect(item.key)" />
        </div>
      </div>
    </section>
    <section class="as-section">
      <h3 class="as-title">登录设备管理</h3>
      <NEmpty v-if="!loginRecords.length" description="暂无在线设备" size="small" />
      <div v-else class="as-list">
        <div v-for="rec in loginRecords" :key="rec.tokenId" class="as-list-row">
          <div class="as-list-main">
            <strong>{{ rec.device }}</strong>
            <span>{{ rec.location }} · {{ rec.ip }} · {{ rec.time }}</span>
          </div>
          <NTag v-if="rec.current" size="small" type="success" :bordered="false">当前设备</NTag>
          <NButton v-else size="tiny" quaternary type="error" @click="logoutDevice(rec.tokenId)">下线</NButton>
        </div>
      </div>
      <div class="as-actions">
        <NButton size="small" @click="logoutOthers">退出其他设备</NButton>
      </div>
    </section>
    <section class="as-section">
      <h3 class="as-title">登录与退出日志</h3>
      <NEmpty v-if="!loginLogs.length" description="暂无登录与退出记录" size="small" />
      <div v-else class="as-list">
        <div v-for="item in loginLogs" :key="item.infoId" class="as-list-row">
          <div class="as-list-main">
            <strong>{{ item.time }} · {{ item.env }}</strong>
            <span>{{ item.location }} · {{ item.ip }} · {{ item.msg }}</span>
          </div>
          <NTag size="small" :type="item.logout ? 'warning' : 'success'" :bordered="false">
            {{ item.logout ? '退出' : '登录' }}
          </NTag>
          <NTag v-if="!item.ok" size="small" type="error" :bordered="false">失败</NTag>
        </div>
      </div>
      <div v-if="loginLogs.length < loginLogTotal" class="as-actions">
        <NButton size="small" :loading="loginLogLoading" @click="loadLoginLogs()">
          {{ loginLogLoading ? '加载中…' : '加载更多' }}
        </NButton>
      </div>
    </section>
    <NModal
      v-model:show="modifier.visible"
      preset="card"
      :title="`修改${modifier.type === 'phone' ? '安全手机' : '安全邮箱'}`"
      :bordered="false"
    >
      <NInput v-model:value="modifier.value" placeholder="请输入新的手机号或邮箱" />
      <template #footer>
        <div class="as-actions">
          <NButton size="small" @click="modifier.visible = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitModifier">保存</NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.account-security {
  display: flex;
  flex-direction: column;
  gap: 24px;
  color: var(--text-1);
}
.as-section {
  min-width: 0;
}
.as-title {
  margin: 0 0 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line-color);
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
}
.as-account {
  display: flex;
  align-items: center;
  gap: 12px;
}
.as-account-name {
  font-size: 16px;
  font-weight: 600;
}
.as-desc {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--text-2);
}
.as-pwd-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}
.as-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
.as-label,
.as-row-label {
  font-size: 13px;
  color: var(--text-2);
}
.as-strength {
  display: flex;
  align-items: center;
  gap: 4px;
}
.as-bar {
  width: 24px;
  height: 4px;
  border-radius: 2px;
  background: var(--fill-3);
}
.as-bar.lv-1.on {
  background: rgb(var(--error-color));
}
.as-bar.lv-2.on {
  background: rgb(var(--warning-color));
}
.as-bar.lv-3.on {
  background: rgb(var(--success-color));
}
.as-strength em {
  font-style: normal;
  font-size: 12px;
  color: var(--text-3);
}
.as-row {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 40px;
  border-bottom: 1px solid var(--line-color);
}
.as-row:last-child {
  border-bottom: none;
}
.as-row-label {
  width: 96px;
  flex-shrink: 0;
}
.as-row-value {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  color: var(--text-1);
}
.as-protect {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 24px;
}
.as-protect .as-row {
  justify-content: space-between;
}
.as-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.as-list-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border: 1px solid var(--line-color);
  border-radius: 6px;
}
.as-list-main {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.as-list-main strong {
  font-size: 13px;
  font-weight: 500;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.as-list-main span {
  font-size: 12px;
  color: var(--text-3);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.as-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 12px;
}
</style>
