<!--
  2026-10-08 chenweihua
  LoginPageConfigBlock — 登录页面设置块（顶栏工具条「设置」弹窗内）。

  意图：把「登录页面设置」（/svc/login-settings）里能改的东西原样搬过来，一屏改完。
  刻意不做（综合设计工具本身已经能做，做进来会和画布能力打架）：
    背景图 / 装饰插画 —— 归画布背景层；主题色 —— 跟随画布与全局主题。

  依赖：types/business/loginPage（字段与默认值）、core/specific/imageUpload（logo 走统一附件口径）
  被依赖：components/panels/BizSpecificPanel.vue（bizType === 'loginPage' 分支）

  约束：
    1. 只提交差异字段（emit('commit', patch)），整包合并交给 BizSpecificPanel。
      字段值一律 `?? 默认值` 回显，拖进来没配过的组件也能显示真实文案。
    2. 输入框全部用本地 ref + input 事件提交，不用 v-model 直绑 props：
      props.config 是 store 里被整体替换的对象，直绑会在连击输入时丢字符。
    3. 布局：config-row 行式（label 左 70px 右对齐），控件全部替换为 naive-ui
      （NInput/NCheckbox/NButton）；根节点 .title-config（弹窗已改 display:block）。
-->
<script setup lang="ts">
import { ref, watch } from 'vue';
import { NButton, NCheckbox, NInput } from 'naive-ui';
import { StudioImageUploadFailure, uploadStudioImage } from '../../../core/specific/imageUpload';
import {
  DEFAULT_LOGIN_PAGE_CONFIG,
  type LoginPageConfig,
  type LoginPageFooterLink
} from '../../../types/business/loginPage';
import type { BusinessComponentConfig } from '../../../types/business';

const props = defineProps<{ config: BusinessComponentConfig }>();
const emit = defineEmits<{ (e: 'commit', patch: Record<string, unknown>): void }>();

/** 回显源：配置缺项一律落默认值，避免面板出现空输入框 */
function cfg(): LoginPageConfig {
  return { ...DEFAULT_LOGIN_PAGE_CONFIG, ...(props.config as LoginPageConfig) };
}

// ---------- 文本类字段：本地态 + 外部变化同步 ----------
const systemName = ref('');
const logoLink = ref('');
const systemNameLink = ref('');
const welcomeText = ref('');
const usernamePlaceholder = ref('');
const passwordPlaceholder = ref('');
const loginButtonText = ref('');
const rememberMeText = ref('');
const forgetPasswordText = ref('');
const forgetPasswordLink = ref('');
const registerText = ref('');
const registerLink = ref('');
const thirdPartyTitle = ref('');
const wechatLink = ref('');
const qqLink = ref('');
const weiboLink = ref('');
const footerText = ref('');
const logoUrl = ref('');
const footerLinks = ref<LoginPageFooterLink[]>([]);
// 开关也走本地态：模板里不能现算 cfg()，那样每次渲染都新建对象，响应式追踪不到
const wechatEnabled = ref(false);
const qqEnabled = ref(false);
const weiboEnabled = ref(false);

/**
 * 回显源整体同步。
 *
 * 写值只能显式逐条写出：`STATE_REFS[key].value = val[key]` 这种表驱动写法 TS 不收
 * （各个 ref 是独立的 Ref<string> / Ref<boolean>，联合赋值通不过）；
 * 而纯手写 21 行 `?? 默认值` 又会把 ESLint complexity 顶到 24（上限 20）。
 * 折中：取默认值的分支收进 `read`，赋值各归各位。
 */
type LoginPageTextKey = Exclude<
  keyof LoginPageConfig,
  'type' | 'wechatEnabled' | 'qqEnabled' | 'weiboEnabled' | 'footerLinks'
>;

function syncState(val: LoginPageConfig) {
  const read = (key: LoginPageTextKey): string => String(val[key] ?? DEFAULT_LOGIN_PAGE_CONFIG[key] ?? '');
  systemName.value = read('systemName');
  logoLink.value = read('logoLink');
  systemNameLink.value = read('systemNameLink');
  welcomeText.value = read('welcomeText');
  usernamePlaceholder.value = read('usernamePlaceholder');
  passwordPlaceholder.value = read('passwordPlaceholder');
  loginButtonText.value = read('loginButtonText');
  rememberMeText.value = read('rememberMeText');
  forgetPasswordText.value = read('forgetPasswordText');
  forgetPasswordLink.value = read('forgetPasswordLink');
  registerText.value = read('registerText');
  registerLink.value = read('registerLink');
  thirdPartyTitle.value = read('thirdPartyTitle');
  wechatLink.value = read('wechatLink');
  qqLink.value = read('qqLink');
  weiboLink.value = read('weiboLink');
  footerText.value = read('footerText');
  logoUrl.value = read('logoUrl');
  wechatEnabled.value = val.wechatEnabled ?? false;
  qqEnabled.value = val.qqEnabled ?? false;
  weiboEnabled.value = val.weiboEnabled ?? false;
  footerLinks.value = val.footerLinks?.map(item => ({ ...item })) ?? [];
}

// 立即同步一次初值，之后跟着配置变化走
syncState(cfg());

/**
 * 选中节点或外部改写配置时同步本地态。
 * 必须整体重取：拖入新节点、撤销重做后 config 会被换成另一个对象，
 * 只 watch 单个字段会漏掉「换了一个同类型节点」这种整体替换。
 */
watch(cfg, syncState);

function commit(patch: Record<string, unknown>) {
  emit('commit', patch);
}

/**
 * 文本字段就地提交：赋值与 commit 写在模板里（与 MenuConfigBlock 一致），
 * 不抽 `onText(ref, key, value)` 这种辅助函数 —— 模板里传 ref 会得到解包后的字符串，
 * 辅助函数拿不到 Ref 就改不了本地态，TS 也会报「string 不能赋给 { value: string }」。
 */

// ---------- 开关 ----------
/**
 * 开关的本地态直接挂在 key→ref 的映射上，不在模板里传 ref 本身：
 * `<script setup>` 的 ref 在模板里是自动解包的，传参时会得到布尔值而不是 Ref，
 * 靠传参回写本地态会静默失效。
 */
const TOGGLE_REFS = {
  wechatEnabled,
  qqEnabled,
  weiboEnabled
} as const;

function onToggle(key: keyof typeof TOGGLE_REFS, value: boolean) {
  TOGGLE_REFS[key].value = value;
  commit({ [key]: value });
}

// ---------- logo ----------
const logoInputRef = ref<HTMLInputElement | null>(null);
const logoHint = ref('');
const logoUploading = ref(false);

function pickLogo() {
  logoInputRef.value?.click();
}

function mapUploadError(err: unknown): string {
  const code = err instanceof StudioImageUploadFailure ? err.code : '';
  if (code === 'size') return '图片过大（≤8MB）';
  if (code === 'type') return '格式不支持，请用 PNG/JPG/GIF/WebP';
  return '上传失败，请稍后重试';
}

async function onLogoFile(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  // 先清空再上传：不清空的话，同一个文件第二次选择不会再触发 change
  input.value = '';
  if (!file) return;
  logoUploading.value = true;
  logoHint.value = '上传中…';
  try {
    const url = await uploadStudioImage(file);
    logoUrl.value = url;
    commit({ logoUrl: url });
    logoHint.value = '';
  } catch (err) {
    logoHint.value = mapUploadError(err);
  } finally {
    logoUploading.value = false;
  }
}

function clearLogo() {
  logoUrl.value = '';
  logoHint.value = '';
  commit({ logoUrl: '' });
}

// ---------- 页脚链接列表 ----------
function onFooterLink(index: number, key: keyof LoginPageFooterLink, value: string) {
  const next = footerLinks.value.map((item, i) => (i === index ? { ...item, [key]: value } : item));
  footerLinks.value = next;
  commit({ footerLinks: next });
}

function addFooterLink() {
  const next = [...footerLinks.value, { text: '', link: '' }];
  footerLinks.value = next;
  commit({ footerLinks: next });
}

function removeFooterLink(index: number) {
  const next = footerLinks.value.filter((_, i) => i !== index);
  footerLinks.value = next;
  commit({ footerLinks: next });
}
</script>

<template>
  <div class="title-config">
    <!-- Logo -->
    <div class="config-row">
      <span class="config-label">Logo：</span>
      <img v-if="logoUrl" :src="logoUrl" class="lpc-thumb" alt="" />
      <input
        ref="logoInputRef"
        class="studio-sr-only"
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp"
        @change="onLogoFile"
      />
      <NButton size="small" :loading="logoUploading" @click="pickLogo">
        {{ logoUploading ? '上传中' : '上传图片' }}
      </NButton>
      <NButton v-if="logoUrl" size="small" text type="error" @click="clearLogo">清除</NButton>
      <span v-if="logoHint" class="lpc-hint">{{ logoHint }}</span>
    </div>

    <!-- 系统名称 -->
    <div class="config-row">
      <span class="config-label">系统名称：</span>
      <NInput
        :value="systemName"
        size="small"
        placeholder="思软OA办公系统"
        class="flex-1"
        @update:value="
          val => {
            systemName = val;
            commit({ systemName });
          }
        "
      />
    </div>

    <!-- Logo 链接 -->
    <div class="config-row">
      <span class="config-label">Logo 链接：</span>
      <NInput
        :value="logoLink"
        size="small"
        placeholder="/"
        class="flex-1"
        @update:value="
          val => {
            logoLink = val;
            commit({ logoLink });
          }
        "
      />
    </div>

    <!-- 系统名链接 -->
    <div class="config-row">
      <span class="config-label">系统名链接：</span>
      <NInput
        :value="systemNameLink"
        size="small"
        placeholder="/"
        class="flex-1"
        @update:value="
          val => {
            systemNameLink = val;
            commit({ systemNameLink });
          }
        "
      />
    </div>

    <!-- 欢迎语 -->
    <div class="config-row">
      <span class="config-label">欢迎语：</span>
      <NInput
        :value="welcomeText"
        size="small"
        placeholder="欢迎回来"
        class="flex-1"
        @update:value="
          val => {
            welcomeText = val;
            commit({ welcomeText });
          }
        "
      />
    </div>

    <!-- 用户名占位文字 -->
    <div class="config-row">
      <span class="config-label">用户名占位：</span>
      <NInput
        :value="usernamePlaceholder"
        size="small"
        placeholder="请输入用户名"
        class="flex-1"
        @update:value="
          val => {
            usernamePlaceholder = val;
            commit({ usernamePlaceholder });
          }
        "
      />
    </div>

    <!-- 密码占位文字 -->
    <div class="config-row">
      <span class="config-label">密码占位：</span>
      <NInput
        :value="passwordPlaceholder"
        size="small"
        placeholder="请输入密码"
        class="flex-1"
        @update:value="
          val => {
            passwordPlaceholder = val;
            commit({ passwordPlaceholder });
          }
        "
      />
    </div>

    <!-- 登录按钮文字 -->
    <div class="config-row">
      <span class="config-label">登录按钮：</span>
      <NInput
        :value="loginButtonText"
        size="small"
        placeholder="登 录"
        class="flex-1"
        @update:value="
          val => {
            loginButtonText = val;
            commit({ loginButtonText });
          }
        "
      />
    </div>

    <!-- 记住我文字 -->
    <div class="config-row">
      <span class="config-label">记住我：</span>
      <NInput
        :value="rememberMeText"
        size="small"
        placeholder="记住我"
        class="flex-1"
        @update:value="
          val => {
            rememberMeText = val;
            commit({ rememberMeText });
          }
        "
      />
    </div>

    <!-- 忘记密码文字 -->
    <div class="config-row">
      <span class="config-label">忘记密码：</span>
      <NInput
        :value="forgetPasswordText"
        size="small"
        placeholder="忘记密码？"
        class="flex-1"
        @update:value="
          val => {
            forgetPasswordText = val;
            commit({ forgetPasswordText });
          }
        "
      />
    </div>

    <!-- 忘记密码链接 -->
    <div class="config-row">
      <span class="config-label">忘记密码链接：</span>
      <NInput
        :value="forgetPasswordLink"
        size="small"
        placeholder="留空则打开站内重置密码"
        class="flex-1"
        @update:value="
          val => {
            forgetPasswordLink = val;
            commit({ forgetPasswordLink });
          }
        "
      />
    </div>

    <!-- 注册文字 -->
    <div class="config-row">
      <span class="config-label">注册文字：</span>
      <NInput
        :value="registerText"
        size="small"
        placeholder="注册账号"
        class="flex-1"
        @update:value="
          val => {
            registerText = val;
            commit({ registerText });
          }
        "
      />
    </div>

    <!-- 注册链接 -->
    <div class="config-row">
      <span class="config-label">注册链接：</span>
      <NInput
        :value="registerLink"
        size="small"
        placeholder="/register"
        class="flex-1"
        @update:value="
          val => {
            registerLink = val;
            commit({ registerLink });
          }
        "
      />
    </div>

    <!-- 其他登录方式标题 -->
    <div class="config-row">
      <span class="config-label">三方登录标题：</span>
      <NInput
        :value="thirdPartyTitle"
        size="small"
        placeholder="其他登录方式"
        class="flex-1"
        @update:value="
          val => {
            thirdPartyTitle = val;
            commit({ thirdPartyTitle });
          }
        "
      />
    </div>

    <!-- 微信登录 -->
    <div class="config-row">
      <span class="config-label">微信登录：</span>
      <NCheckbox :checked="wechatEnabled" size="small" @update:checked="val => onToggle('wechatEnabled', val)" />
      <NInput
        :value="wechatLink"
        size="small"
        placeholder="微信登录链接"
        :disabled="!wechatEnabled"
        class="flex-1"
        @update:value="
          val => {
            wechatLink = val;
            commit({ wechatLink });
          }
        "
      />
    </div>

    <!-- QQ 登录 -->
    <div class="config-row">
      <span class="config-label">QQ 登录：</span>
      <NCheckbox :checked="qqEnabled" size="small" @update:checked="val => onToggle('qqEnabled', val)" />
      <NInput
        :value="qqLink"
        size="small"
        placeholder="QQ 登录链接"
        :disabled="!qqEnabled"
        class="flex-1"
        @update:value="
          val => {
            qqLink = val;
            commit({ qqLink });
          }
        "
      />
    </div>

    <!-- 微博登录 -->
    <div class="config-row">
      <span class="config-label">微博登录：</span>
      <NCheckbox :checked="weiboEnabled" size="small" @update:checked="val => onToggle('weiboEnabled', val)" />
      <NInput
        :value="weiboLink"
        size="small"
        placeholder="微博登录链接"
        :disabled="!weiboEnabled"
        class="flex-1"
        @update:value="
          val => {
            weiboLink = val;
            commit({ weiboLink });
          }
        "
      />
    </div>

    <!-- 页脚文字 -->
    <div class="config-row">
      <span class="config-label">页脚文字：</span>
      <NInput
        :value="footerText"
        size="small"
        placeholder="© 2026 思软科技"
        class="flex-1"
        @update:value="
          val => {
            footerText = val;
            commit({ footerText });
          }
        "
      />
    </div>

    <!-- 页脚链接 -->
    <div class="config-row">
      <span class="config-label">页脚链接：</span>
      <NButton size="small" @click="addFooterLink">+ 添加链接</NButton>
    </div>
    <div v-for="(link, index) in footerLinks" :key="index" class="config-row indent">
      <span class="config-label"></span>
      <NInput
        :value="link.text"
        size="small"
        placeholder="链接文字"
        class="flex-1"
        @update:value="val => onFooterLink(index, 'text', val)"
      />
      <NInput
        :value="link.link"
        size="small"
        placeholder="链接地址"
        class="flex-1"
        @update:value="val => onFooterLink(index, 'link', val)"
      />
      <NButton size="small" text type="error" @click="removeFooterLink(index)">删除</NButton>
    </div>
  </div>
</template>

<style scoped>
.lpc-thumb {
  width: 40px;
  height: 40px;
  object-fit: contain;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
}

.lpc-hint {
  font-size: 12px;
  color: #9ca3af;
  margin-left: 4px;
}
</style>
