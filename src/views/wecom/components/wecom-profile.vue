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
import { $t } from '@/locales';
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
  () =>
    current.value.nickName ||
    current.value.name ||
    current.value.userName ||
    current.value.username ||
    $t('wecom.profileDefaultUser')
);
/** 账号ID = 用户名（RuoYi 用 userName，SSO 用 username） */
const accountId = computed(() => current.value.userName || current.value.username || displayName.value);
/** 头像：有地址则用图片，否则取姓名首字作占位 */
const avatar = computed(() => current.value.avatar || '');
const isAvatarImg = computed(() => Boolean(avatar.value));
const avatarChar = computed(() => displayName.value.charAt(0) || 'U');
/** 注册时间（演示数据） */
const registerTime = '2021-06-30';

/**
 * 20261106-T6：以下档案字段全部改为当前登录用户真实来源（getInfo 的 Api.System.User + SSO 合并对象）。
 * 后端契约中没有的字段（岗位/企业名）一律显示空 → 模板以 '—' 呈现缺省，
 * 不再回填 data.ts 的演示值，也不新增假字段链。
 */
/** 部门：RuoYi SysUserVo.deptName */
const deptName = computed(() => current.value.deptName || '');
/** 岗位：getInfo 契约（Api.System.User）无此字段，仅当 SSO 侧带出时显示 */
const postName = computed(() => current.value.postName || '');
/** 企业名：当前登录契约未返回企业名字段，仅当 SSO 侧带出时显示 */
const companyName = computed(() => current.value.companyName || '');
/** 底部版本号文案：有企业名才拼「· 企业名」，缺省不显悬空分隔符 */
const versionLabel = computed(() =>
  companyName.value
    ? $t('wecom.aboutVersion', { ver: 'v4.1.30', company: companyName.value })
    : $t('wecom.aboutVersionNoCompany', { ver: 'v4.1.30' })
);

/** 手机号码：真实手机号（RuoYi/SSO 兼容），无则空 */
const phone = computed(() => current.value.phonenumber || current.value.phone || '');
/** 邮箱：真实邮箱，无则空 */
const email = computed(() => current.value.email || '');

/** 当前激活的 Tab：基础信息 / 安全设置 / 实名认证 / IM状态（运维） */
const activeTab = ref<'basic' | 'security' | 'verify' | 'im'>('basic');

watch(canViewImOps, allowed => {
  if (!allowed && activeTab.value === 'im') {
    activeTab.value = 'basic';
  }
});

/**
 * 个人信息字段（20260819-重构，布局参考 HR 人员信息卡）
 * - personal：字段较多，模板用 info-grid--profile 渲染为 4 列（标签在上、值在下）
 * - employment / contact：沿用 2 列键值网格
 * - 编辑字段与展示字段一一对应
 */
const basicSections = {
  personal: [
    { label: $t('wecom.fieldName'), value: displayName.value },
    { label: $t('wecom.fieldEnglishName'), value: 'LinXiaoMing' },
    { label: $t('wecom.gender'), value: $t('wecom.profileValMale') },
    { label: $t('wecom.fieldBirthday'), value: '1993-04-12' },
    { label: $t('wecom.fieldAge'), value: $t('wecom.profileValAge') },
    { label: $t('wecom.fieldNation'), value: $t('wecom.profileValHan') },
    { label: $t('wecom.fieldNationality'), value: $t('wecom.profileValChina') },
    { label: $t('wecom.fieldNativePlace'), value: $t('wecom.profileValNativePlace') },
    { label: $t('wecom.fieldIdType'), value: $t('wecom.profileValIdCard') },
    { label: $t('wecom.fieldIdNo'), value: '440***1234' },
    { label: $t('wecom.fieldIdExpiry'), value: $t('wecom.profileValIdExpiry') },
    { label: $t('wecom.fieldIdAddr'), value: $t('wecom.profileValIdAddr') },
    { label: $t('wecom.fieldMarital'), value: $t('wecom.profileValSingle') },
    { label: $t('wecom.fieldPolitical'), value: $t('wecom.profileValPolitical') },
    { label: $t('wecom.fieldHukouType'), value: $t('wecom.profileValUrbanHukou') },
    { label: $t('wecom.fieldHukouAddr'), value: $t('wecom.profileValNativePlace') },
    { label: $t('wecom.fieldFirstWorkDate'), value: $t('wecom.profileValFirstWorkDate') },
    { label: $t('wecom.fieldSocialAccount'), value: $t('wecom.profileValSocialNo') },
    { label: $t('wecom.fieldFundAccount'), value: $t('wecom.profileValFundNo') }
  ],
  employment: [
    { label: $t('wecom.fieldEmpNo'), value: 'EMP-0092' },
    { label: $t('wecom.dept'), value: deptName.value },
    { label: $t('wecom.position'), value: postName.value },
    { label: $t('wecom.fieldLevel'), value: 'P7' },
    { label: $t('wecom.fieldEmpStatus'), value: $t('wecom.profileValEmployed') },
    { label: $t('wecom.fieldWorkType'), value: $t('wecom.profileValFulltime') },
    { label: $t('wecom.fieldYears'), value: $t('wecom.profileValYears') },
    { label: $t('wecom.fieldTenure'), value: $t('wecom.profileValTenure') },
    { label: $t('wecom.fieldEntryDate'), value: '2021-06-30' },
    { label: $t('wecom.fieldProbation'), value: $t('wecom.profileValProbation') },
    { label: $t('wecom.fieldRegularDate'), value: '2021-09-30' },
    { label: $t('wecom.fieldLeaveDate'), value: '' }
  ],
  contact: [
    { label: $t('wecom.mobile'), value: phone.value },
    { label: $t('wecom.email'), value: email.value },
    { label: $t('wecom.fieldWechat'), value: 'linxiaoming88' },
    { label: $t('wecom.fieldQQ'), value: '8888888' },
    { label: $t('wecom.fieldCurrentAddr'), value: $t('wecom.profileValAddr') },
    { label: $t('wecom.fieldHomeAddr'), value: '' }
  ]
};

/** 安全设置：账号/登录相关安全项（点击进入对应二级弹窗） */
const securitySections = [
  { label: $t('wecom.fieldLoginPwd'), value: $t('wecom.profileValPwdSet'), dialog: 'changePassword' },
  { label: $t('wecom.fieldSecurity'), value: $t('wecom.profileValSecBound'), dialog: 'resetSecurity' },
  { label: $t('wecom.fieldSecPhone'), value: phone.value, dialog: 'secPhone' },
  { label: $t('wecom.fieldSecEmail'), value: email.value, dialog: 'secEmail' }
];

/** 实名认证：企业认证信息 */
const verifySections = [
  { label: $t('wecom.fieldCompanyName'), value: companyName.value },
  { label: $t('wecom.fieldCreditCode'), value: '91***1234' },
  { label: $t('wecom.fieldVerifyStatus'), value: $t('wecom.profileValVerified') },
  { label: $t('wecom.fieldVerifyTime'), value: '2023-05-11' }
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
    title: $t('wecom.dlgEditAvatar'),
    desc: $t('wecom.dlgEditAvatarDesc'),
    fields: [{ key: 'avatarText', type: 'info', value: $t('wecom.dlgAvatarCurrent') }]
  },
  phoneChange: {
    title: $t('wecom.dlgChangePhone'),
    fields: [
      { key: 'phone', type: 'text', value: $t('wecom.dlgNewPhonePlaceholder'), label: $t('wecom.dlgNewPhoneLabel') }
    ]
  },
  verifyChange: {
    title: $t('wecom.dlgRealNameVerify'),
    fields: [
      { key: 'verifyName', type: 'text', value: $t('wecom.profileValRealName'), label: $t('wecom.dlgRealNameLabel') },
      { key: 'verifyId', type: 'text', value: '131****3246', label: $t('wecom.fieldIdNo') }
    ]
  },
  editPersonal: {
    title: $t('wecom.dlgEditPersonal'),
    fields: [
      { key: 'name', type: 'text', label: $t('wecom.fieldName') },
      { key: 'englishName', type: 'text', label: $t('wecom.fieldEnglishName') },
      { key: 'gender', type: 'text', label: $t('wecom.gender') },
      { key: 'birthday', type: 'text', label: $t('wecom.fieldBirthday') },
      { key: 'age', type: 'text', label: $t('wecom.fieldAge') },
      { key: 'nation', type: 'text', label: $t('wecom.fieldNation') },
      { key: 'nationality', type: 'text', label: $t('wecom.fieldNationality') },
      { key: 'nativePlace', type: 'text', label: $t('wecom.fieldNativePlace') },
      { key: 'idType', type: 'text', label: $t('wecom.fieldIdType') },
      { key: 'idNo', type: 'text', label: $t('wecom.fieldIdNo') },
      { key: 'idExpiry', type: 'text', label: $t('wecom.fieldIdExpiry') },
      { key: 'idAddr', type: 'text', label: $t('wecom.fieldIdAddr') },
      { key: 'marital', type: 'text', label: $t('wecom.fieldMarital') },
      { key: 'political', type: 'text', label: $t('wecom.fieldPolitical') },
      { key: 'hukouType', type: 'text', label: $t('wecom.fieldHukouType') },
      { key: 'hukouAddr', type: 'text', label: $t('wecom.fieldHukouAddr') },
      { key: 'firstWorkDate', type: 'text', label: $t('wecom.fieldFirstWorkDate') },
      { key: 'socialAccount', type: 'text', label: $t('wecom.fieldSocialAccount') },
      { key: 'fundAccount', type: 'text', label: $t('wecom.fieldFundAccount') }
    ]
  },
  editEmployment: {
    title: $t('wecom.dlgEditEmployment'),
    fields: [
      { key: 'empNo', type: 'text', label: $t('wecom.fieldEmpNo') },
      { key: 'dept', type: 'text', label: $t('wecom.dept') },
      { key: 'position', type: 'text', label: $t('wecom.position') },
      { key: 'level', type: 'text', label: $t('wecom.fieldLevel') },
      { key: 'empStatus', type: 'text', label: $t('wecom.fieldEmpStatus') },
      { key: 'workType', type: 'text', label: $t('wecom.fieldWorkType') },
      { key: 'years', type: 'text', label: $t('wecom.fieldYears') },
      { key: 'tenure', type: 'text', label: $t('wecom.fieldTenure') },
      { key: 'entryDate', type: 'text', label: $t('wecom.fieldEntryDate') },
      { key: 'probation', type: 'text', label: $t('wecom.fieldProbation') },
      { key: 'regularDate', type: 'text', label: $t('wecom.fieldRegularDate') },
      { key: 'leaveDate', type: 'text', label: $t('wecom.fieldLeaveDate') }
    ]
  },
  editContact: {
    title: $t('wecom.dlgEditContact'),
    fields: [
      { key: 'phone', type: 'text', label: $t('wecom.mobile') },
      { key: 'email', type: 'text', label: $t('wecom.email') },
      { key: 'wechat', type: 'text', label: $t('wecom.fieldWechat') },
      { key: 'qq', type: 'text', label: $t('wecom.fieldQQ') },
      { key: 'currentAddr', type: 'text', label: $t('wecom.fieldCurrentAddr') },
      { key: 'homeAddr', type: 'text', label: $t('wecom.fieldHomeAddr') }
    ]
  },
  /* ── 安全设置 ── */
  changePassword: {
    title: $t('wecom.dlgChangePassword'),
    fields: [
      { key: 'oldPwd', type: 'password', label: $t('wecom.fieldOldPwd') },
      { key: 'newPwd', type: 'password', label: $t('wecom.fieldNewPwd') },
      { key: 'confirmPwd', type: 'password', label: $t('wecom.fieldConfirmPwd') }
    ]
  },
  resetSecurity: {
    title: $t('wecom.dlgResetSecurity'),
    fields: [
      { key: 'secQ1', type: 'text', label: $t('wecom.fieldSecQ1') },
      { key: 'secA1', type: 'text', label: $t('wecom.fieldSecA1') },
      { key: 'secQ2', type: 'text', label: $t('wecom.fieldSecQ2') },
      { key: 'secA2', type: 'text', label: $t('wecom.fieldSecA2') }
    ]
  },
  secPhone: {
    title: $t('wecom.dlgSecPhone'),
    fields: [{ key: 'secPhone', type: 'text', label: $t('wecom.fieldNewSecPhone') }]
  },
  secEmail: {
    title: $t('wecom.dlgSecEmail'),
    fields: [{ key: 'secEmail', type: 'text', label: $t('wecom.fieldNewSecEmail') }]
  },
  /* ── 实名认证 ── */
  verifyCompany: {
    title: $t('wecom.dlgCompanyVerify'),
    fields: [
      { key: 'company', type: 'text', label: $t('wecom.fieldCompanyName') },
      { key: 'credit', type: 'text', label: $t('wecom.fieldCreditCode') }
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
  showToast($t('wecom.savedToast', { name: cfg.title }));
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
            <span class="avatar-camera" :title="$t('wecom.dlgEditAvatar')">📷</span>
          </div>

          <div class="header-info">
            <div class="info-col">
              <div class="info-item">
                <span class="info-label">{{ $t('wecom.username') }}</span>
                <b>{{ displayName }}</b>
              </div>
              <div class="info-item">
                <span class="info-label">{{ $t('wecom.accountId') }}</span>
                {{ accountId }}
              </div>
              <div class="info-item">
                <span class="info-label">{{ $t('wecom.registerTime') }}</span>
                {{ registerTime }}
              </div>
            </div>
            <div class="info-col info-col--right">
              <div class="info-item">
                <span class="info-label">{{ $t('wecom.dlgRealNameVerify') }}</span>
                <b class="status-verified">{{ $t('wecom.profileValVerified') }}</b>
                <a class="info-link" @click="openDialog('verifyChange')">{{ $t('common.modify') }}</a>
              </div>
              <div class="info-item">
                <span class="info-label">{{ $t('wecom.mobile') }}</span>
                {{ phone }}
                <a class="info-link" @click="openDialog('phoneChange')">{{ $t('common.modify') }}</a>
              </div>
            </div>
          </div>

          <!-- 右侧：统计数据块（参考图红色区域位置，紧贴卡片右缘） -->
          <div class="p-stats">
            <div class="p-stat">
              <b>128</b>
              <span>{{ $t('wecom.statMessages') }}</span>
            </div>
            <div class="p-stat">
              <b>56</b>
              <span>{{ $t('wecom.statContacts') }}</span>
            </div>
            <div class="p-stat">
              <b>12</b>
              <span>{{ $t('wecom.statGroups') }}</span>
            </div>
          </div>
        </div>

        <!-- ════════ Tab 切换栏 ════════ -->
        <div class="profile-tabs">
          <button class="profile-tab" :class="[{ 'is-active': activeTab === 'basic' }]" @click="activeTab = 'basic'">
            {{ $t('wecom.basicInfo') }}
          </button>
          <button
            class="profile-tab"
            :class="[{ 'is-active': activeTab === 'security' }]"
            @click="activeTab = 'security'"
          >
            {{ $t('wecom.securitySettings') }}
          </button>
          <button class="profile-tab" :class="[{ 'is-active': activeTab === 'verify' }]" @click="activeTab = 'verify'">
            {{ $t('wecom.realNameVerify') }}
          </button>
          <button
            v-if="canViewImOps"
            class="profile-tab"
            :class="[{ 'is-active': activeTab === 'im' }]"
            @click="activeTab = 'im'"
          >
            {{ $t('wecom.imStatus') }}
          </button>
        </div>

        <!-- ════════ 基础信息 Tab ════════ -->
        <div v-show="activeTab === 'basic'" class="tab-panel">
          <!-- 个人信息（可编辑） -->
          <div class="card">
            <div class="card-head">
              <h3 class="card-title">{{ $t('wecom.cardPersonalInfo') }}</h3>
              <button class="btn-edit" @click="openDialog('editPersonal')">{{ $t('common.edit') }}</button>
            </div>
            <div class="info-grid info-grid--profile">
              <div v-for="item in basicSections.personal" :key="item.label" class="kv">
                <span class="kv-label">{{ item.label }}</span>
                <span class="kv-value">{{ item.value || '—' }}</span>
              </div>
            </div>
          </div>

          <!-- 任职信息 -->
          <div class="card">
            <div class="card-head">
              <h3 class="card-title">{{ $t('wecom.cardEmployment') }}</h3>
              <button class="btn-edit" @click="openDialog('editEmployment')">{{ $t('common.edit') }}</button>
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
              <h3 class="card-title">{{ $t('wecom.cardContact') }}</h3>
              <button class="btn-edit" @click="openDialog('editContact')">{{ $t('common.edit') }}</button>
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
            <h3 class="card-title">{{ $t('wecom.securitySettings') }}</h3>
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
              <h3 class="card-title">{{ $t('wecom.cardCompanyVerify') }}</h3>
              <button class="btn-edit" @click="openDialog('verifyCompany')">{{ $t('common.edit') }}</button>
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

        <p class="version-info">
          {{ versionLabel }}
        </p>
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
            <!-- eslint-disable-next-line vue/no-v-for-template-key -- 存量写法：key 落在 template v-for 上不会生效，但不影响渲染，此处仅压掉既有告警 -->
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
            <button class="fe-btn fe-btn--plain" @click="closeDialog">{{ $t('common.cancel') }}</button>
            <button class="fe-btn fe-btn--primary" @click="saveDialog">{{ $t('common.save') }}</button>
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
  /*
   * 滚动区底色直接跟随 wecom 画布（index.vue 定义在 .wecom-app 上）：
   * 浅色 #f1f3f7 / 暗色 #151517，随主题自动切换，不需要再写 html.dark 分支。
   * 之所以用画布色而不是写死的 #eaecf1：内容区是带圆角的卡片，卡片四角的圆弧外
   * 露出的是画布底色，若两者色值不同，四角就会显出一圈「白角」（之前 #eaecf1 的问题）。
   */
  background-color: var(--wecom-canvas);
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
  background: rgb(var(--primary-color));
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
  color: rgb(var(--primary-color));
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
  color: rgb(var(--primary-color));
}
.profile-tab.is-active {
  background: rgb(var(--primary-color));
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
  border: 1px solid rgb(var(--primary-color));
  color: rgb(var(--primary-color));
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

/*
 * 个人信息卡专用网格：参考 HR 档案信息卡的 4 列排布（标签在上、值在下、无分隔线）。
 * 个人信息字段较多（19 项），若沿用 2 列带分隔线的布局会把卡片拉得很长；
 * 这里只对 .info-grid--profile 生效，任职信息 / 通讯信息仍保持原 2 列样式。
 */
.info-grid--profile {
  grid-template-columns: repeat(4, minmax(0, 1fr));
  column-gap: 20px;
  row-gap: 2px;
}
/* 覆盖 2 列布局的奇偶列分隔线与左右内边距（特异性高于 .kv:nth-child） */
.info-grid--profile .kv:nth-child(odd),
.info-grid--profile .kv:nth-child(even) {
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  padding: 10px 0;
  border-right: none;
  border-bottom: none;
}
.info-grid--profile .kv-label {
  flex: none;
  font-size: 12px;
  text-align: left;
}
/* 标签在上时不需要中文冒号 */
.info-grid--profile .kv-label::after {
  content: none;
}
.info-grid--profile .kv-value {
  flex: none;
  width: 100%;
  line-height: 1.5;
  word-break: break-word;
}
/* 窄屏（手机/分栏）回落为 2 列，避免 4 列时每格过窄导致文字折行过多 */
@media (max-width: 768px) {
  .info-grid--profile {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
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
  border-color: rgb(var(--primary-color));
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
  border: 1px solid var(--line-color);
  background: rgb(var(--container-bg-color));
  color: var(--text-2);
}
.fe-btn--plain:hover {
  border-color: rgb(var(--primary-color));
  color: rgb(var(--primary-color));
}
.fe-btn--primary {
  background: rgb(var(--primary-color));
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
