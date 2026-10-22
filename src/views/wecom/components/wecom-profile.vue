<script setup lang="ts">
/**
 * 企业微信 - 【我的】个人中心（20260819-重构）
 * 三个 Tab：基础信息 / 安全设置 / 实名认证
 * - 基础信息：头部用户卡片（当前登录用户数据 + 右侧统计数据块）+ 个人信息/任职信息/通讯信息 三组键值网格，均带「编辑」
 * - 安全设置：登录密码 / 密保 / 安全手机 / 安全邮箱（点击进入二级弹窗）
 * - 实名认证：企业认证（可编辑）
 * - 交互：头部及各项修改 → 二级弹窗（保存为演示态）
 */
import { computed, ref, watch } from 'vue';
import { useUserStore } from '@/store';
import { useAuth } from '@/hooks/business/auth';
import { getLoginUser } from '@/utils/sso';
import { currentUser } from '../data';
import WecomImStats from './wecom-im-stats.vue';

const { hasAuth, hasRole } = useAuth();
/** 集群 IM 运维统计：超管 / admin / 显式权限 */
const canViewImOps = computed(
  () => hasAuth(['monitor:im:stats', 'monitor:websocket:list']) || hasRole(['admin', 'superadmin'])
);

/** 当前登录用户 store */
const userStore = useUserStore();
/**
 * 当前登录用户原始数据（合并 RuoYi userInfo.user 与 SSO sso_user，两者字段互补）
 * - RuoYi：nickName / userName / phonenumber / email
 * - SSO：  name / username / avatar
 */
const current = computed<Record<string, any>>(() => {
  const u = userStore.userInfo?.user || {};
  const s = getLoginUser() || {};
  return { ...s, ...u };
});
/** 显示昵称：RuoYi 昵称 > SSO 姓名 > RuoYi 账号名 > SSO 账号名 > 默认 */
const displayName = computed(
  () => current.value.nickName || current.value.name || current.value.userName || current.value.username || '用户'
);
/** 账号ID = 用户名（RuoYi 用 userName，SSO 用 username） */
const accountId = computed(() => current.value.userName || current.value.username || displayName.value);
/** 头像：有地址则用图片，否则取姓名首字作占位 */
const avatar = computed(() => current.value.avatar || '');
const isAvatarImg = computed(() => Boolean(avatar.value));
const avatarChar = computed(() => displayName.value.charAt(0) || 'U');
/** 注册时间（演示数据） */
const registerTime = '2021-06-30';
/** 手机号码：优先取真实手机号（RuoYi/SSO 兼容），回退占位数据 */
const phone = computed(() => current.value.phonenumber || current.value.phone || currentUser.phone);

/** 当前激活的 Tab：基础信息 / 安全设置 / 实名认证 / IM状态（运维） */
const activeTab = ref<'basic' | 'security' | 'verify' | 'im'>('basic');

watch(canViewImOps, allowed => {
  if (!allowed && activeTab.value === 'im') {
    activeTab.value = 'basic';
  }
});

/**
 * 个人信息字段（20260819-重构，布局参考 HR 人员信息卡）
 * 2 列键值网格，编辑字段与之保持一致
 */
const basicSections = {
  personal: [
    { label: '姓名', value: displayName.value },
    { label: '英文名', value: 'LinXiaoMing' },
    { label: '证件类型', value: '居民身份证' },
    { label: '证件号码', value: '440***1234' },
    { label: '性别', value: '男' },
    { label: '民族', value: '汉族' },
    { label: '出生年月', value: '1993-04-12' },
    { label: '婚姻状况', value: '未婚' },
    { label: '国籍', value: '中国' },
    { label: '籍贯', value: '广东省深圳市' },
    { label: '户口性质', value: '城镇户口' },
    { label: '户口所在地', value: '广东省深圳市' }
  ],
  employment: [
    { label: '工号', value: 'EMP-0092' },
    { label: '部门', value: currentUser.dept },
    { label: '岗位', value: currentUser.position },
    { label: '职级', value: 'P7' },
    { label: '人员状态', value: '在职' },
    { label: '工作性质', value: '全职' },
    { label: '工龄', value: '8 年' },
    { label: '司龄', value: '860 天' },
    { label: '入职时间', value: '2021-06-30' },
    { label: '转正周期', value: '3 个月' },
    { label: '转正时间', value: '2021-09-30' },
    { label: '离职时间', value: '' }
  ],
  contact: [
    { label: '手机号码', value: phone.value },
    { label: '个人邮箱', value: current.value.email || currentUser.email },
    { label: '微信', value: 'linxiaoming88' },
    { label: 'QQ', value: '8888888' },
    { label: '现居住址', value: '南山区科技南十二路' },
    { label: '家庭住址', value: '' }
  ]
};

/** 安全设置：账号/登录相关安全项（点击进入对应二级弹窗） */
const securitySections = [
  { label: '登录密码', value: '已设置', dialog: 'changePassword' },
  { label: '密保', value: '已绑定', dialog: 'resetSecurity' },
  { label: '安全手机', value: phone.value, dialog: 'secPhone' },
  { label: '安全邮箱', value: current.value.email || currentUser.email, dialog: 'secEmail' }
];

/** 实名认证：企业认证信息 */
const verifySections = [
  { label: '企业名称', value: currentUser.companyName || '广东思软信息科技有限公司' },
  { label: '统一社会信用代码', value: '91***1234' },
  { label: '认证状态', value: '已认证' },
  { label: '认证时间', value: '2023-05-11' }
];

/* ══════ 二级弹窗（编辑/设置/修改）══════ */

/** 弹窗字段类型 */
type FieldType = 'text' | 'password' | 'textarea' | 'info';

interface DialogField {
  key: string;
  label?: string;
  type: FieldType;
  value?: string;
  readonly?: boolean;
}

interface DialogConfig {
  title: string;
  desc?: string;
  fields: DialogField[];
}

/** 二级弹窗配置：key → 对话框（编辑字段与对应卡片展示字段保持一致） */
const DIALOGS: Record<string, DialogConfig> = {
  editAvatar: {
    title: '修改头像',
    desc: '上传新的头像（演示，待接入文件上传）',
    fields: [{ key: 'avatarText', type: 'info', value: '当前：用户首字头像' }]
  },
  phoneChange: {
    title: '修改手机号码',
    fields: [{ key: 'phone', type: 'text', value: '请输入新手机号码', label: '新手机号码' }]
  },
  verifyChange: {
    title: '实名认证',
    fields: [
      { key: 'verifyName', type: 'text', value: '李**', label: '真实姓名' },
      { key: 'verifyId', type: 'text', value: '131****3246', label: '证件号码' }
    ]
  },
  editPersonal: {
    title: '编辑个人信息',
    fields: [
      { key: 'name', type: 'text', label: '姓名' },
      { key: 'englishName', type: 'text', label: '英文名' },
      { key: 'idType', type: 'text', label: '证件类型' },
      { key: 'idNo', type: 'text', label: '证件号码' },
      { key: 'gender', type: 'text', label: '性别' },
      { key: 'nation', type: 'text', label: '民族' },
      { key: 'birthday', type: 'text', label: '出生年月' },
      { key: 'marital', type: 'text', label: '婚姻状况' },
      { key: 'nationality', type: 'text', label: '国籍' },
      { key: 'nativePlace', type: 'text', label: '籍贯' },
      { key: 'hukouType', type: 'text', label: '户口性质' },
      { key: 'hukouAddr', type: 'text', label: '户口所在地' }
    ]
  },
  editEmployment: {
    title: '编辑任职信息',
    fields: [
      { key: 'empNo', type: 'text', label: '工号' },
      { key: 'dept', type: 'text', label: '部门' },
      { key: 'position', type: 'text', label: '岗位' },
      { key: 'level', type: 'text', label: '职级' },
      { key: 'empStatus', type: 'text', label: '人员状态' },
      { key: 'workType', type: 'text', label: '工作性质' },
      { key: 'years', type: 'text', label: '工龄' },
      { key: 'tenure', type: 'text', label: '司龄' },
      { key: 'entryDate', type: 'text', label: '入职时间' },
      { key: 'probation', type: 'text', label: '转正周期' },
      { key: 'regularDate', type: 'text', label: '转正时间' },
      { key: 'leaveDate', type: 'text', label: '离职时间' }
    ]
  },
  editContact: {
    title: '编辑通讯信息',
    fields: [
      { key: 'phone', type: 'text', label: '手机号码' },
      { key: 'email', type: 'text', label: '个人邮箱' },
      { key: 'wechat', type: 'text', label: '微信' },
      { key: 'qq', type: 'text', label: 'QQ' },
      { key: 'currentAddr', type: 'text', label: '现居住址' },
      { key: 'homeAddr', type: 'text', label: '家庭住址' }
    ]
  },
  /* ── 安全设置 ── */
  changePassword: {
    title: '修改登录密码',
    fields: [
      { key: 'oldPwd', type: 'password', label: '原密码' },
      { key: 'newPwd', type: 'password', label: '新密码' },
      { key: 'confirmPwd', type: 'password', label: '确认新密码' }
    ]
  },
  resetSecurity: {
    title: '重置密保',
    fields: [
      { key: 'secQ1', type: 'text', label: '密保问题一' },
      { key: 'secA1', type: 'text', label: '密保答案一' },
      { key: 'secQ2', type: 'text', label: '密保问题二' },
      { key: 'secA2', type: 'text', label: '密保答案二' }
    ]
  },
  secPhone: { title: '修改安全手机', fields: [{ key: 'secPhone', type: 'text', label: '新安全手机' }] },
  secEmail: { title: '修改安全邮箱', fields: [{ key: 'secEmail', type: 'text', label: '新安全邮箱' }] },
  /* ── 实名认证 ── */
  verifyCompany: {
    title: '企业认证',
    fields: [
      { key: 'company', type: 'text', label: '企业名称' },
      { key: 'credit', type: 'text', label: '统一社会信用代码' }
    ]
  }
};

/** 当前打开的子级弹窗 key（null 表示关闭） */
const activeDialog = ref<string | null>(null);
/** 子级弹窗表单值（打开时按配置初始化） */
const dialogValues = ref<Record<string, string>>({});

/** 当前弹窗配置 */
const dialogMeta = computed(() => (activeDialog.value ? DIALOGS[activeDialog.value] : null));

/** 打开二级弹窗并初始化表单 */
function openDialog(key: string) {
  const cfg = DIALOGS[key];
  if (!cfg) return;
  const init: Record<string, string> = {};
  cfg.fields.forEach(f => (init[f.key] = f.value ?? ''));
  dialogValues.value = init;
  activeDialog.value = key;
}

/** 关闭二级弹窗 */
function closeDialog() {
  activeDialog.value = null;
}

/** 编辑/设置/修改保存（前端演示态：关闭弹窗并提示） */
function saveDialog() {
  const cfg = dialogMeta.value;
  if (!cfg) return;
  closeDialog();
  showToast(`「${cfg.title}」已保存（演示，待接入后端）`);
}

/** 轻提示 */
const toastText = ref('');
let toastTimer: ReturnType<typeof setTimeout> | undefined;
function showToast(text: string) {
  toastText.value = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toastText.value = ''), 2600);
}
</script>

<template>
  <div class="wecom-profile">
    <div class="profile-scroll">
      <div class="profile-container">
        <!-- ═══ 头部用户信息卡片（一直显示，不随 Tab 切换） ═══ -->
        <div class="profile-header">
          <div
            class="header-avatar"
            role="button"
            tabindex="0"
            @click="openDialog('editAvatar')"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement)?.click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement)?.click()"
          >
            <span v-if="isAvatarImg" class="avatar-lg avatar-lg--img"><img :src="avatar" :alt="displayName" /></span>
            <span v-else class="avatar-lg" :style="{ backgroundColor: 'var(--primary-color)' }">
              {{ avatarChar }}
            </span>
            <span class="avatar-camera" title="修改头像">📷</span>
          </div>

          <div class="header-info">
            <div class="info-col">
              <div class="info-item">
                <span class="info-label">用户名</span>
                <b>{{ displayName }}</b>
              </div>
              <div class="info-item">
                <span class="info-label">账号ID</span>
                {{ accountId }}
              </div>
              <div class="info-item">
                <span class="info-label">注册时间</span>
                {{ registerTime }}
              </div>
            </div>
            <div class="info-col info-col--right">
              <div class="info-item">
                <span class="info-label">实名认证</span>
                <b class="status-verified">已认证</b>
                <a class="info-link" @click="openDialog('verifyChange')">修改</a>
              </div>
              <div class="info-item">
                <span class="info-label">手机号码</span>
                {{ phone }}
                <a class="info-link" @click="openDialog('phoneChange')">修改</a>
              </div>
            </div>
          </div>

          <!-- 右侧：统计数据块（参考图红色区域位置，紧贴卡片右缘） -->
          <div class="p-stats">
            <div class="p-stat">
              <b>128</b>
              <span>消息</span>
            </div>
            <div class="p-stat">
              <b>56</b>
              <span>联系人</span>
            </div>
            <div class="p-stat">
              <b>12</b>
              <span>群聊</span>
            </div>
          </div>
        </div>

        <!-- ════════ Tab 切换栏 ════════ -->
        <div class="profile-tabs">
          <button class="profile-tab" :class="[{ 'is-active': activeTab === 'basic' }]" @click="activeTab = 'basic'">
            基础信息
          </button>
          <button
            class="profile-tab"
            :class="[{ 'is-active': activeTab === 'security' }]"
            @click="activeTab = 'security'"
          >
            安全设置
          </button>
          <button class="profile-tab" :class="[{ 'is-active': activeTab === 'verify' }]" @click="activeTab = 'verify'">
            实名认证
          </button>
          <button
            v-if="canViewImOps"
            class="profile-tab"
            :class="[{ 'is-active': activeTab === 'im' }]"
            @click="activeTab = 'im'"
          >
            IM状态
          </button>
        </div>

        <!-- ════════ 基础信息 Tab ════════ -->
        <div v-show="activeTab === 'basic'" class="tab-panel">
          <!-- 个人信息（可编辑） -->
          <div class="card">
            <div class="card-head">
              <h3 class="card-title">个人信息</h3>
              <button class="btn-edit" @click="openDialog('editPersonal')">编辑</button>
            </div>
            <div class="info-grid">
              <div v-for="item in basicSections.personal" :key="item.label" class="kv">
                <span class="kv-label">{{ item.label }}</span>
                <span class="kv-value">{{ item.value || '—' }}</span>
              </div>
            </div>
          </div>

          <!-- 任职信息 -->
          <div class="card">
            <div class="card-head">
              <h3 class="card-title">任职信息</h3>
              <button class="btn-edit" @click="openDialog('editEmployment')">编辑</button>
            </div>
            <div class="info-grid">
              <div v-for="item in basicSections.employment" :key="item.label" class="kv">
                <span class="kv-label">{{ item.label }}</span>
                <span class="kv-value">{{ item.value || '—' }}</span>
              </div>
            </div>
          </div>

          <!-- 通讯信息 -->
          <div class="card">
            <div class="card-head">
              <h3 class="card-title">通讯信息</h3>
              <button class="btn-edit" @click="openDialog('editContact')">编辑</button>
            </div>
            <div class="info-grid">
              <div v-for="item in basicSections.contact" :key="item.label" class="kv">
                <span class="kv-label">{{ item.label }}</span>
                <span class="kv-value">{{ item.value || '—' }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- ════════ 安全设置 Tab ════════ -->
        <div v-show="activeTab === 'security'" class="tab-panel">
          <div class="card">
            <h3 class="card-title">安全设置</h3>
            <div class="settings-list">
              <div
                v-for="s in securitySections"
                :key="s.label"
                class="setting-item"
                role="button"
                tabindex="0"
                @click="openDialog(s.dialog)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement)?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
              >
                <span class="setting-label">{{ s.label }}</span>
                <span class="setting-value">{{ s.value }}</span>
                <span class="setting-arrow">›</span>
              </div>
            </div>
          </div>
        </div>

        <!-- ════════ 实名认证 Tab ════════ -->
        <div v-show="activeTab === 'verify'" class="tab-panel">
          <div class="card">
            <div class="card-head">
              <h3 class="card-title">企业认证</h3>
              <button class="btn-edit" @click="openDialog('verifyCompany')">编辑</button>
            </div>
            <div class="info-grid">
              <div v-for="item in verifySections" :key="item.label" class="kv">
                <span class="kv-label">{{ item.label }}</span>
                <span class="kv-value">{{ item.value || '—' }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- ════════ IM 运行状态 Tab（运维权限） ════════ -->
        <div v-if="canViewImOps" v-show="activeTab === 'im'" class="tab-panel">
          <div class="card">
            <WecomImStats :active="activeTab === 'im'" />
          </div>
        </div>

        <p class="version-info">智能办公 v4.1.30 · 广东思软信息科技有限公司</p>
      </div>
    </div>

    <!-- ═══ 二级弹窗（编辑/设置/修改） ═══ -->
    <Teleport to="body">
      <div
        v-if="dialogMeta"
        class="fe-mask"
        role="button"
        tabindex="0"
        @click.self="closeDialog"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement)?.click()"
        @keydown.space.prevent="$event.currentTarget?.click()"
      >
        <div class="fe-dialog">
          <div class="fe-dialog__head">
            <h3>{{ dialogMeta.title }}</h3>
            <button class="fe-close" @click="closeDialog">✕</button>
          </div>
          <div class="fe-dialog__body">
            <p v-if="dialogMeta.desc" class="fe-desc">{{ dialogMeta.desc }}</p>
            <template v-for="field in dialogMeta.fields" :key="field.key">
              <label v-if="field.type !== 'info'" class="fe-field">
                <span class="fe-field__label">{{ field.label }}</span>
                <textarea
                  v-if="field.type === 'textarea'"
                  v-model="dialogValues[field.key]"
                  class="fe-input fe-textarea"
                  rows="3"
                ></textarea>
                <input v-else v-model="dialogValues[field.key]" :type="field.type" class="fe-input" />
              </label>
              <div v-else class="fe-info">{{ field.value }}</div>
            </template>
          </div>
          <div class="fe-dialog__foot">
            <button class="fe-btn fe-btn--plain" @click="closeDialog">取消</button>
            <button class="fe-btn fe-btn--primary" @click="saveDialog">保存</button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- 轻提示 -->
    <Teleport to="body">
      <Transition name="fe-toast">
        <div v-if="toastText" class="fe-toast">{{ toastText }}</div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
/* ─── 容器 ─── */
.wecom-profile {
  height: 100%;
  border-radius: 12px;
  overflow: hidden;
}
.profile-scroll {
  height: 100%;
  overflow-y: auto;
  padding: 20px;
}
.profile-scroll::-webkit-scrollbar {
  width: 5px;
}
.profile-scroll::-webkit-scrollbar-thumb {
  background: var(--fill-3);
  border-radius: 4px;
}
.profile-container {
  max-width: 900px;
  margin: 0 auto;
}

/* ═══ 头部用户信息卡片 ═══ */
.profile-header {
  display: flex;
  align-items: center;
  gap: 24px;
  background: rgb(var(--container-bg-color));
  border-radius: 10px;
  padding: 24px 28px;
  margin-bottom: 16px;
}
.header-avatar {
  position: relative;
  flex-shrink: 0;
  cursor: pointer;
}
.avatar-lg {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 26px;
  font-weight: 600;
  /* 20261022：头像加一圈 1px 实线描边，让圆形边缘在浅色卡片底上与背景分开。
     颜色走主题变量而不是写死色值：--line-color 是半透明黑（浅色 rgba(0,0,0,.08) /
     暗色 rgba(255,255,255,.12)），叠在任何底色上等效于「同色压暗一档」的环，
     主题切换时深浅自动受控；若写死 #3d524a 这类具体色值，换主题就会失配。
     尺寸不受影响：全局 reset 已设 box-sizing: border-box，1px 由 64px 内部吸收，
     圆形头像与相邻 .header-info 的间距、右下角 .avatar-camera 的定位基准均不位移。 */
  border: 1px solid var(--line-color);
}
.avatar-lg--img {
  overflow: hidden;
}
.avatar-lg--img img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.avatar-camera {
  position: absolute;
  right: -2px;
  bottom: -2px;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--n-primary-color, #1890ff);
  border: 2px solid #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
}
.header-info {
  flex: 1;
  display: flex;
  gap: 48px;
}
.info-col {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.info-col--right {
  min-width: 240px;
}
.info-item {
  font-size: 13px;
  color: var(--text-1);
  display: flex;
  align-items: center;
  gap: 6px;
}
.info-label {
  color: var(--text-3);
  margin-right: 4px;
}
.status-verified {
  color: #52c41a;
  font-weight: 600;
}
.info-link {
  color: #1890ff;
  text-decoration: none;
  font-size: 12px;
  margin-left: 6px;
  cursor: pointer;
}
.info-link:hover {
  text-decoration: underline;
}

/* ═══ 卡片与面板 ═══ */
.tab-panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* ─── Tab 切换栏 ─── */
.profile-tabs {
  display: flex;
  gap: 4px;
  margin-bottom: 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 10px;
  padding: 6px;
}
.profile-tab {
  flex: 1;
  padding: 9px 0;
  border: none;
  background: transparent;
  font-size: 14px;
  color: var(--text-2);
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.18s,
    opacity 0.18s,
    background-color 0.18s,
    border-color 0.18s,
    color 0.18s,
    box-shadow 0.18s;
}
.profile-tab:hover {
  color: var(--n-primary-color, #1890ff);
}
.profile-tab.is-active {
  background: var(--n-primary-color, #1890ff);
  color: #fff;
  font-weight: 600;
}

.card {
  background: rgb(var(--container-bg-color));
  border-radius: 10px;
  padding: 22px 28px;
}
.card-title {
  margin: 0 0 4px;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
}
.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.card-head .card-title {
  margin-bottom: 0;
}
.btn-edit {
  border: 1px solid var(--n-primary-color, #1890ff);
  color: var(--n-primary-color, #1890ff);
  background: rgb(var(--container-bg-color));
  font-size: 12px;
  padding: 3px 14px;
  border-radius: 5px;
  cursor: pointer;
}
.btn-edit:hover {
  background: rgba(24, 144, 255, 0.08);
}

/* ═══ 安全设置：条目列表 ═══ */
.settings-list {
  margin-top: 10px;
}
.setting-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 4px;
  border-bottom: 1px solid var(--line-color);
  cursor: pointer;
}
.setting-item:last-child {
  border-bottom: none;
}
.setting-item:hover {
  background: var(--fill-2);
}
.setting-label {
  font-size: 14px;
  color: var(--text-1);
  flex: 0 0 120px;
}
.setting-value {
  font-size: 13px;
  color: var(--text-3);
  flex: 1;
  text-align: right;
}
.setting-arrow {
  color: var(--text-4);
  font-size: 16px;
}

/* ═══ 基础信息：分组键值网格（键右对齐、值左对齐） ═══ */
.info-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  margin-top: 14px;
}
.kv {
  display: flex;
  align-items: baseline;
  padding: 12px 4px;
  border-bottom: 1px solid var(--line-color);
}
.kv:nth-child(odd) {
  border-right: 1px solid var(--line-color);
  padding-right: 20px;
}
.kv:nth-child(even) {
  padding-left: 20px;
}
.kv-label {
  font-size: 13px;
  color: var(--text-3);
  flex: 0 0 88px;
  text-align: right;
}
.kv-label::after {
  content: '：';
  color: var(--text-3);
}
.kv-value {
  font-size: 13px;
  color: var(--text-1);
  flex: 1;
  text-align: left;
}

/* ═══ 头部右侧统计数据块（参考图红色区域） ═══ */
.p-stats {
  display: flex;
  gap: 28px;
  margin-left: auto;
  flex-shrink: 0;
}
.p-stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  font-size: 12px;
  color: var(--text-3);
}
.p-stat b {
  font-size: 18px;
  color: var(--text-1);
}

.version-info {
  text-align: center;
  font-size: 11px;
  color: var(--text-4);
  padding: 10px 0;
  margin: 0;
}

/* ═══ 二级弹窗 ═══ */
.fe-mask {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 3000;
}
.fe-dialog {
  width: 540px;
  max-width: calc(100vw - 40px);
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.2);
  overflow: hidden;
}
.fe-dialog__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid var(--line-color);
}
.fe-dialog__head h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}
.fe-close {
  border: none;
  background: none;
  font-size: 16px;
  color: var(--text-3);
  cursor: pointer;
}
.fe-close:hover {
  color: var(--text-1);
}
.fe-dialog__body {
  padding: 20px;
  max-height: 60vh;
  overflow-y: auto;
  display: grid;
  grid-template-columns: 1fr 1fr;
  column-gap: 16px;
  row-gap: 14px;
}
.fe-desc {
  grid-column: 1 / -1;
  margin: 0;
  font-size: 12px;
  color: var(--text-3);
  line-height: 1.6;
}
.fe-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.fe-field__label {
  font-size: 13px;
  color: var(--text-1);
}
.fe-input {
  border: 1px solid var(--line-color);
  border-radius: 6px;
  padding: 8px 12px;
  font-size: 13px;
  color: var(--text-1);
  background: var(--hover-bg-color);
}
.fe-input:focus {
  outline: none;
  border-color: var(--n-primary-color, #1890ff);
  background: rgb(var(--container-bg-color));
}
.fe-textarea {
  resize: vertical;
  grid-column: 1 / -1;
}
.fe-info {
  grid-column: 1 / -1;
  padding: 10px 12px;
  background: var(--hover-bg-color);
  border-radius: 6px;
  font-size: 13px;
  color: var(--text-2);
}
.fe-dialog__foot {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 20px;
  border-top: 1px solid var(--line-color);
}
.fe-btn {
  border: none;
  border-radius: 6px;
  padding: 8px 22px;
  font-size: 14px;
  cursor: pointer;
  transition:
    transform 0.15s,
    opacity 0.15s,
    background-color 0.15s,
    border-color 0.15s,
    color 0.15s,
    box-shadow 0.15s;
}
.fe-btn--plain {
  border: 1px solid #d9d9d9;
  background: rgb(var(--container-bg-color));
  color: var(--text-2);
}
.fe-btn--plain:hover {
  border-color: var(--n-primary-color, #1890ff);
  color: var(--n-primary-color, #1890ff);
}
.fe-btn--primary {
  background: var(--n-primary-color, #1890ff);
  color: #fff;
}
.fe-btn--primary:hover {
  opacity: 0.9;
}

/* ═══ 轻提示 ═══ */
.fe-toast {
  position: fixed;
  top: 60px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(0, 0, 0, 0.75);
  color: #fff;
  padding: 10px 20px;
  border-radius: 8px;
  font-size: 13px;
  z-index: 3001;
}
.fe-toast-enter-active,
.fe-toast-leave-active {
  transition: opacity 0.25s;
}
.fe-toast-enter-from,
.fe-toast-leave-to {
  opacity: 0;
}
</style>
