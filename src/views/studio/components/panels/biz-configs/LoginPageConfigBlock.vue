<!--
  20261008-chenweihua
  LoginPageConfigBlock — 登录页面设置块（顶栏工具条「设置」弹窗内）。

  意图：把「登录页面设置」（/svc/login-settings）里**登录框范围内**能改的东西搬过来，一屏改完。
  按 20261008 的需求收窄，刻意不做：
    整页背景图 / 装饰插画 —— 归画布背景层；
    主题色 —— 跟随画布与全局主题；
    左侧品牌区（logo / 系统名 / 它们的链接）与卡片下方页脚（版权 + 页脚链接）—— 本组件只做登录框。

  依赖：types/business/loginPage（字段与默认值）
  被依赖：components/panels/BizSpecificPanel.vue（bizType === 'loginPage' 分支）

  约束：
    1. 只提交差异字段（emit('commit', patch)），整包合并交给 BizSpecificPanel。
       字段值一律落回默认值回显，拖进来没配过的组件也能显示真实文案。
    2. 根节点必须是 .bcfg-block：BizConfigDialog 的三列网格只认这个类。
    3. 控件用原生 input + .bcfg-* 类（与同级 ConfigBlock 一致），不引 naive-ui ——
       弹窗内的设置块统一走 config-block.css 这套，混入 NaiveUI 会出现两套间距与字号。
    4. 输入框全部用本地 ref + input 事件提交，赋值写在模板里 ——
       `<script setup>` 的 ref 在模板里会自动解包，把 ref 当参数传给辅助函数拿到的已是字符串，
       回写本地态会静默失效（开发指南 §6.5 坑 1）。
-->
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import LoginPageViewer from '../../biz/loginPage/LoginPageViewer.vue';
import {
  DEFAULT_LOGIN_PAGE_CONFIG,
  LOGIN_PAGE_FORM_GAP_DEFAULT,
  LOGIN_PAGE_FORM_GAP_MAX,
  LOGIN_PAGE_FORM_GAP_MIN,
  type LoginPageConfig,
  type LoginPageStyle
} from '../../../types/business/loginPage';
import type { BusinessComponentConfig } from '../../../types/business';

const props = defineProps<{ config: BusinessComponentConfig }>();
const emit = defineEmits<{ (e: 'commit', patch: Record<string, unknown>): void }>();

/** 回显源：配置缺项一律落默认值，避免面板出现空输入框 */
function cfg(): LoginPageConfig {
  return { ...DEFAULT_LOGIN_PAGE_CONFIG, ...(props.config as LoginPageConfig) };
}

/**
 * 登录框样式选项。
 * 与「登录页面设置」（/svc/login-settings）的 7 套模板同名同序，方便两边对照；
 * 描述写的是**登录框内**的差异（那边模板还含左侧品牌区与整页背景，本组件没有）。
 */
const STYLE_OPTIONS: { value: LoginPageStyle; label: string; hint: string }[] = [
  { value: 'system', label: '系统当前版', hint: '方角输入框 + 实心主色按钮' },
  { value: 'default', label: '经典版', hint: '顶部彩色条 + 下划线输入框' },
  { value: 'feishu', label: '飞书风', hint: '灰底标题栏 + 圆角输入框' },
  { value: 'modern', label: '现代版', hint: '浅灰底 + 白底圆角输入框' },
  { value: 'darktech', label: '京东风格版', hint: '红色页签条 + 小圆角 + 红按钮' },
  { value: 'minimal', label: '极简白色版', hint: '纯白 + 只有下边线 + 近黑按钮' },
  { value: 'gradient', label: '渐变玻璃版', hint: '浅紫渐变底 + 大圆角 + 紫按钮' }
];

// ---------- 样式选择 ----------
const loginStyle = ref<LoginPageStyle>('system');

function onStyleChange(value: LoginPageStyle) {
  loginStyle.value = value;
  commit({ loginStyle: value });
}

// ---------- 输入框间距 ----------
const formGap = ref(LOGIN_PAGE_FORM_GAP_DEFAULT);

/** 夹紧到合法区间：手填的数字框可能给负数或离谱值 */
function clampFormGap(value: number): number {
  if (!Number.isFinite(value)) return LOGIN_PAGE_FORM_GAP_DEFAULT;
  return Math.min(LOGIN_PAGE_FORM_GAP_MAX, Math.max(LOGIN_PAGE_FORM_GAP_MIN, Math.round(value)));
}

function onFormGapInput(value: number) {
  formGap.value = clampFormGap(value);
  commit({ formGap: formGap.value });
}

/**
 * 数字框只在 change 时提交：input 每次击键都提交会把「1」「12」这种中间态也写进文档，
 * 撤销栈会被灌满无关记录。滑块则走 input，拖动过程就要看到实时效果。
 */
function onFormGapNumberInput(event: Event) {
  const raw = Number((event.target as HTMLInputElement).value);
  // 输入框允许暂时为空/不合法，仅回显，等 change 再落库
  if (Number.isFinite(raw)) formGap.value = clampFormGap(raw);
}

function onFormGapNumberChange(event: Event) {
  onFormGapInput(Number((event.target as HTMLInputElement).value));
}

// ---------- 文本类字段：本地态 + 外部变化同步 ----------
const loginTitle = ref('');
const loginSubtitle = ref('');
const loginButtonColor = ref('');
// 自定义按钮颜色开关：默认关，打开后颜色选择器才生效
const loginButtonColorEnabled = ref(false);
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
// 开关也走本地态：模板里不能现算 cfg()，那样每次渲染都新建对象，响应式追踪不到
const wechatEnabled = ref(false);
const qqEnabled = ref(false);
const weiboEnabled = ref(false);

/**
 * 回显源整体同步。
 *
 * 写值只能显式逐条写出：`STATE_REFS[key].value = val[key]` 这种表驱动写法 TS 不收
 * （各个 ref 是独立的 Ref<string> / Ref<boolean>，联合赋值通不过）；
 * 而纯手写十几行 `?? 默认值` 又会把 ESLint complexity 顶到上限。
 * 折中：取默认值的分支收进 `read`，赋值各归各位。
 */
type LoginPageTextKey = Exclude<
  keyof LoginPageConfig,
  'type' | 'loginStyle' | 'formGap' | 'wechatEnabled' | 'qqEnabled' | 'weiboEnabled'
>;

function syncState(val: LoginPageConfig) {
  const read = (key: LoginPageTextKey): string => String(val[key] ?? DEFAULT_LOGIN_PAGE_CONFIG[key] ?? '');
  loginStyle.value = val.loginStyle ?? DEFAULT_LOGIN_PAGE_CONFIG.loginStyle ?? 'system';
  formGap.value = clampFormGap(Number(val.formGap ?? DEFAULT_LOGIN_PAGE_CONFIG.formGap));
  loginTitle.value = read('loginTitle');
  loginSubtitle.value = read('loginSubtitle');
  loginButtonColor.value = read('loginButtonColor');
  loginButtonColorEnabled.value = Boolean(val.loginButtonColor) && String(val.loginButtonColor).trim() !== '';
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
  wechatEnabled.value = val.wechatEnabled ?? false;
  qqEnabled.value = val.qqEnabled ?? false;
  weiboEnabled.value = val.weiboEnabled ?? false;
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
 * 红框预览用的实时配置：把面板本地态与存量配置合并后交给 Viewer，
 * 保证标题/副标题/按钮颜色在输入过程中立即反映到预览。
 */
const previewConfig = computed(() => ({
  ...cfg(),
  loginStyle: loginStyle.value,
  formGap: formGap.value,
  loginTitle: loginTitle.value,
  loginSubtitle: loginSubtitle.value,
  loginButtonColor: loginButtonColorEnabled.value ? loginButtonColor.value : ''
}));

function onButtonColorToggle(enabled: boolean) {
  loginButtonColorEnabled.value = enabled;
  commit({ loginButtonColor: enabled ? loginButtonColor.value : '' });
}

// ---------- 开关 ----------
/**
 * 开关的本地态挂在 key→ref 的映射上，不在模板里传 ref 本身：
 * `<script setup>` 的 ref 在模板里是自动解包的，传参时会得到布尔值而不是 Ref。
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
</script>

<template>
  <div class="bcfg-block">
    <h4 class="bcfg-block__title">登录页面</h4>

    <div class="lpc-grid">
      <!--
        20261102-chenweihua：样式列表与预览合成一排（左选样式、右看效果）。
        原先两个字段各自独占一行：样式列只有 220px 宽却占满整行，右侧留下大片空白，
        预览还被顶到下一行，选完样式要往下滚才能看到效果。
        这里用 .lpc-top 单独起一层 flex，不再依赖栅格分列 —— 栅格是 auto-fill 等宽列，
        排不出「固定窄列 + 剩余宽度」这种不等宽的两栏。
      -->
      <div class="lpc-top">
        <!-- 样式选择放最前：它决定整块观感，先选样式再改文案 -->
        <div class="bcfg-field lpc-styles-field">
          <label class="bcfg-label">登录框样式</label>
          <div class="lpc-styles">
            <button
              v-for="opt in STYLE_OPTIONS"
              :key="opt.value"
              type="button"
              class="lpc-style"
              :class="{ 'is-active': loginStyle === opt.value }"
              :title="opt.hint"
              @click="onStyleChange(opt.value)"
            >
              <span class="lpc-style__name">{{ opt.label }}</span>
              <span class="lpc-style__hint">{{ opt.hint }}</span>
            </button>
          </div>
        </div>

        <!-- 登录样式红框预览：选择样式后在此实时预览登录框效果 -->
        <div class="bcfg-field lpc-preview-field">
          <label class="bcfg-label">样式预览</label>
          <div class="lpc-preview">
            <LoginPageViewer :config="previewConfig" :interactive="false" class="lpc-preview__viewer" />
          </div>
        </div>
      </div>

      <!-- 登录标题 / 副标题：即「登录到您的账户 / 请输入您的账户信息」两行文案 -->
      <div class="bcfg-field">
        <label class="bcfg-label">登录标题</label>
        <input
          type="text"
          class="bcfg-input"
          :value="loginTitle"
          placeholder="登录到您的账户"
          @input="
            loginTitle = ($event.target as HTMLInputElement).value;
            commit({ loginTitle });
          "
        />
      </div>

      <div class="bcfg-field">
        <label class="bcfg-label">登录副标题</label>
        <input
          type="text"
          class="bcfg-input"
          :value="loginSubtitle"
          placeholder="请输入您的账户信息"
          @input="
            loginSubtitle = ($event.target as HTMLInputElement).value;
            commit({ loginSubtitle });
          "
        />
      </div>

      <!-- 登录按钮颜色：开关 + 颜色选择器，配置后覆盖按钮主色 -->
      <div class="bcfg-field">
        <label class="bcfg-check">
          <input
            type="checkbox"
            :checked="loginButtonColorEnabled"
            @change="onButtonColorToggle(($event.target as HTMLInputElement).checked)"
          />
          <span>自定义登录按钮颜色</span>
        </label>
        <input
          v-if="loginButtonColorEnabled"
          type="color"
          class="bcfg-color"
          :value="loginButtonColor || '#0e42d2'"
          @input="
            loginButtonColor = ($event.target as HTMLInputElement).value;
            commit({ loginButtonColor });
          "
        />
      </div>

      <!-- 输入框间距：滑块拖动即预览，数字框精确输入 -->
      <div class="bcfg-field">
        <label class="bcfg-label">输入框上下间距</label>
        <div class="lpc-gap">
          <input
            type="range"
            class="lpc-gap__range"
            :min="LOGIN_PAGE_FORM_GAP_MIN"
            :max="LOGIN_PAGE_FORM_GAP_MAX"
            :value="formGap"
            @input="onFormGapInput(Number(($event.target as HTMLInputElement).value))"
          />
          <input
            type="number"
            class="bcfg-input lpc-gap__num"
            :min="LOGIN_PAGE_FORM_GAP_MIN"
            :max="LOGIN_PAGE_FORM_GAP_MAX"
            :value="formGap"
            @input="onFormGapNumberInput($event)"
            @change="onFormGapNumberChange($event)"
          />
          <span class="bcfg-hint lpc-gap__unit">px</span>
        </div>
      </div>

      <div class="bcfg-field">
        <label class="bcfg-label">欢迎语</label>
        <input
          type="text"
          class="bcfg-input"
          :value="welcomeText"
          placeholder="欢迎回来"
          @input="
            welcomeText = ($event.target as HTMLInputElement).value;
            commit({ welcomeText });
          "
        />
      </div>

      <div class="bcfg-field">
        <label class="bcfg-label">用户名占位文字</label>
        <input
          type="text"
          class="bcfg-input"
          :value="usernamePlaceholder"
          placeholder="请输入用户名"
          @input="
            usernamePlaceholder = ($event.target as HTMLInputElement).value;
            commit({ usernamePlaceholder });
          "
        />
      </div>

      <div class="bcfg-field">
        <label class="bcfg-label">密码占位文字</label>
        <input
          type="text"
          class="bcfg-input"
          :value="passwordPlaceholder"
          placeholder="请输入密码"
          @input="
            passwordPlaceholder = ($event.target as HTMLInputElement).value;
            commit({ passwordPlaceholder });
          "
        />
      </div>

      <div class="bcfg-field">
        <label class="bcfg-label">登录按钮文字</label>
        <input
          type="text"
          class="bcfg-input"
          :value="loginButtonText"
          placeholder="登 录"
          @input="
            loginButtonText = ($event.target as HTMLInputElement).value;
            commit({ loginButtonText });
          "
        />
      </div>

      <div class="bcfg-field">
        <label class="bcfg-label">记住我文字</label>
        <input
          type="text"
          class="bcfg-input"
          :value="rememberMeText"
          placeholder="记住我"
          @input="
            rememberMeText = ($event.target as HTMLInputElement).value;
            commit({ rememberMeText });
          "
        />
      </div>

      <div class="bcfg-field">
        <label class="bcfg-label">忘记密码文字</label>
        <input
          type="text"
          class="bcfg-input"
          :value="forgetPasswordText"
          placeholder="忘记密码？"
          @input="
            forgetPasswordText = ($event.target as HTMLInputElement).value;
            commit({ forgetPasswordText });
          "
        />
      </div>

      <div class="bcfg-field">
        <label class="bcfg-label">忘记密码链接</label>
        <input
          type="text"
          class="bcfg-input"
          :value="forgetPasswordLink"
          placeholder="留空则打开站内重置密码"
          @input="
            forgetPasswordLink = ($event.target as HTMLInputElement).value;
            commit({ forgetPasswordLink });
          "
        />
      </div>

      <div class="bcfg-field">
        <label class="bcfg-label">注册文字</label>
        <input
          type="text"
          class="bcfg-input"
          :value="registerText"
          placeholder="注册账号"
          @input="
            registerText = ($event.target as HTMLInputElement).value;
            commit({ registerText });
          "
        />
      </div>

      <div class="bcfg-field">
        <label class="bcfg-label">注册链接</label>
        <input
          type="text"
          class="bcfg-input"
          :value="registerLink"
          placeholder="/register"
          @input="
            registerLink = ($event.target as HTMLInputElement).value;
            commit({ registerLink });
          "
        />
      </div>

      <div class="bcfg-field">
        <label class="bcfg-label">其他登录方式标题</label>
        <input
          type="text"
          class="bcfg-input"
          :value="thirdPartyTitle"
          placeholder="其他登录方式"
          @input="
            thirdPartyTitle = ($event.target as HTMLInputElement).value;
            commit({ thirdPartyTitle });
          "
        />
      </div>

      <div class="bcfg-field">
        <label class="bcfg-check">
          <input
            type="checkbox"
            :checked="wechatEnabled"
            @change="onToggle('wechatEnabled', ($event.target as HTMLInputElement).checked)"
          />
          <span>微信登录</span>
        </label>
        <input
          type="text"
          class="bcfg-input"
          :value="wechatLink"
          placeholder="微信登录链接"
          :disabled="!wechatEnabled"
          @input="
            wechatLink = ($event.target as HTMLInputElement).value;
            commit({ wechatLink });
          "
        />
      </div>

      <div class="bcfg-field">
        <label class="bcfg-check">
          <input
            type="checkbox"
            :checked="qqEnabled"
            @change="onToggle('qqEnabled', ($event.target as HTMLInputElement).checked)"
          />
          <span>QQ 登录</span>
        </label>
        <input
          type="text"
          class="bcfg-input"
          :value="qqLink"
          placeholder="QQ 登录链接"
          :disabled="!qqEnabled"
          @input="
            qqLink = ($event.target as HTMLInputElement).value;
            commit({ qqLink });
          "
        />
      </div>

      <div class="bcfg-field">
        <label class="bcfg-check">
          <input
            type="checkbox"
            :checked="weiboEnabled"
            @change="onToggle('weiboEnabled', ($event.target as HTMLInputElement).checked)"
          />
          <span>微博登录</span>
        </label>
        <input
          type="text"
          class="bcfg-input"
          :value="weiboLink"
          placeholder="微博登录链接"
          :disabled="!weiboEnabled"
          @input="
            weiboLink = ($event.target as HTMLInputElement).value;
            commit({ weiboLink });
          "
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
/*
  block 自身的栅格：外层 .biz-dialog--grid 只把整个 .bcfg-block 当成 grid 容器（不是 grid item），
  所以块内不会自动分列 —— 必须自己再起一层栅格，否则十几个字段会一条直线排下来。
*/
.lpc-grid {
  display: grid;
  grid-column: 1 / -1;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 12px;
  align-content: start;
}

.lpc-grid :deep(.bcfg-field) {
  margin-bottom: 0;
  min-width: 0;
}

/*
  首行两栏（20261102-chenweihua）：样式列表固定窄列，预览吃满剩余宽度。
  flex-wrap 是弹窗被压窄（94vw）时的兜底：窄到放不下预览最小宽度就自动回落成上下排。
  align-items 用 flex-start —— 预览盒是定高 300px，不能跟着 7 个样式的列高被拉伸，
  否则卡片里的表单项会被拉开变形。
*/
.lpc-top {
  grid-column: 1 / -1;
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: flex-start;
}

.lpc-styles-field {
  flex: 0 0 220px;
}

.lpc-preview-field {
  flex: 1 1 320px;
  min-width: 0;
}

/* 样式选择器：窄列里竖排 7 个卡片，选中态用主色描边 */
.lpc-styles {
  display: grid;
  grid-template-columns: 1fr;
  gap: 8px;
}

.lpc-style {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  text-align: left;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  cursor: pointer;
  outline: none;
  transition:
    border-color 0.15s,
    background-color 0.15s;
}

.lpc-style:hover {
  border-color: #93c5fd;
}

.lpc-style.is-active {
  background: #eff6ff;
  border-color: #2563eb;
}

.lpc-style__name {
  font-size: 13px;
  font-weight: 500;
  color: #1f2937;
}

.lpc-style.is-active .lpc-style__name {
  color: #2563eb;
}

.lpc-style__hint {
  font-size: 11px;
  line-height: 1.3;
  color: #9ca3af;
}

/* 间距控件：滑块吃满剩余宽度，数字框固定窄宽 */
.lpc-gap {
  display: flex;
  align-items: center;
  gap: 8px;
}

.lpc-gap__range {
  flex: 1;
  min-width: 0;
  height: 20px;
  cursor: pointer;
  accent-color: #2563eb;
}

.lpc-gap__num {
  flex: none;
  width: 68px;
  margin-top: 0;
  text-align: center;
}

.lpc-gap__unit {
  flex: none;
  margin-top: 0;
}

/* 红框样式预览区：登录样式选择后在这里实时预览 */
.lpc-preview {
  position: relative;
  height: 300px;
  margin-top: 4px;
  padding: 14px;
  overflow: hidden;
  background: rgb(var(--container-bg-color, 255 255 255));
  border: 2px dashed #ef4444;
  border-radius: 6px;
}

.lpc-preview__viewer {
  width: 100%;
  height: 100%;
}

/* 颜色选择器：与相邻复选框垂直居中对齐 */
.bcfg-color {
  flex: none;
  width: 44px;
  height: 30px;
  padding: 0;
  border: 1px solid #e5e7eb;
  border-radius: 4px;
  background: rgb(var(--container-bg-color, 255 255 255));
  cursor: pointer;
}
</style>
