<script setup lang="ts">
/**
 * 登录页面编辑器
 *
 * 20260812-新建：左侧配置表单 + 右侧 iframe 实时预览。
 * 路由：/svc/login-editor/:templateId
 *
 * 工作流程：
 *   1. 从路由参数读取 templateId（system/default/feishu/modern）
 *   2. 从 useLoginSettings 读取该模板的配置
 *   3. 左侧表单编辑配置，右侧 iframe 通过 renderStaticHtml(config) 实时预览
 *   4. 点保存 → 写入 localStorage（后端就绪后改为接口）
 */
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NGi, NGrid } from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import { type FileInfo, LOGIN_SETTINGS_UPLOAD_MODULE, uploadFile } from '@/service/api/system/personal-setting';
import { useLoginSettings } from '../svc-login-settings/composables/useLoginSettings';
import type { LoginTemplateConfig, LoginTemplateId } from '../svc-login-settings/types';
import { renderStaticHtml as renderDefault } from '../svc-login-settings/templates/template-1-default.vue';
import { renderStaticHtml as renderFeishu } from '../svc-login-settings/templates/template-2-feishu.vue';
import { renderStaticHtml as renderModern } from '../svc-login-settings/templates/template-3-modern.vue';
import { renderStaticHtml as renderSystem } from '../svc-login-settings/templates/template-4-system.vue';
import { renderStaticHtml as renderDarktech } from '../svc-login-settings/templates/template-5-darktech.vue';
import { renderStaticHtml as renderMinimal } from '../svc-login-settings/templates/template-6-minimal.vue';
import { renderStaticHtml as renderGradient } from '../svc-login-settings/templates/template-7-gradient.vue';

const route = useRoute();
const router = useRouter();
const templateId = computed(() => route.params.templateId as LoginTemplateId);

const { settings, load, save, resetTemplate, updateTemplateConfig } = useLoginSettings();

// 当前模板的配置（load 完成后再从 settings 同步，避免刷新后仍显示默认值）
const config = ref<LoginTemplateConfig>({ ...settings.value.templates[templateId.value] });
const loading = ref(true);

onMounted(async () => {
  // 20261013-chenweihua：「全自定义」没有可编辑的外观（只有路由输入框，在设置页里填），
  // 直接把本页送回设置页，而不是渲染一个毫无意义的默认模板预览。
  if (templateId.value === 'custom') {
    await router.replace('/svc/login-settings');
    return;
  }
  await load();
  config.value = { ...settings.value.templates[templateId.value] };
  loading.value = false;
});

// 模板元信息
const templateNames: Record<LoginTemplateId, string> = {
  system: '系统当前版',
  default: '经典版',
  feishu: '飞书风',
  modern: '现代分栏版',
  darktech: '京东风格版',
  minimal: '极简白色版',
  gradient: '渐变玻璃版',
  custom: '全自定义'
};

// 模板名称
const templateName = computed(() => templateNames[templateId.value] || '未知模板');

/** 主题色预设（含各模板默认主题色） */
const PRIMARY_COLOR_SWATCHES = [
  '#0e42d2',
  '#1677ff',
  '#2080f0',
  '#18a058',
  '#f0a020',
  '#d03050',
  '#667eea',
  '#722ed1',
  '#0f766e',
  '#334155'
];

/**
 * 颜色选择器变更处理。
 * NColorPicker 清空时回调值为 null，这里统一转回空字符串
 * （空字符串在模板中表示跟随系统主题色）。
 */
function onPrimaryColorChange(value: string | null) {
  config.value.primaryColor = value || '';
}

// 右侧 iframe 预览 HTML
const previewHtml = computed(() => {
  const cfg = config.value;
  switch (templateId.value) {
    case 'system':
      return renderSystem(cfg);
    case 'default':
      return renderDefault(cfg);
    case 'feishu':
      return renderFeishu(cfg);
    case 'modern':
      return renderModern(cfg);
    case 'darktech':
      return renderDarktech(cfg);
    case 'minimal':
      return renderMinimal(cfg);
    case 'gradient':
      return renderGradient(cfg);
    default:
      return renderSystem(cfg);
  }
});

// 上传 loading
const uploadLoading = ref(false);

/** 图片上传大小限制（按字段区分，单位：MB） */
const UPLOAD_SIZE_LIMITS: Record<string, { maxSize: number; label: string }> = {
  logoUrl: { maxSize: 2, label: 'Logo' },
  backgroundImageUrl: { maxSize: 5, label: '背景图' },
  illustrationUrl: { maxSize: 3, label: '插画' },
  qrImageUrl: { maxSize: 2, label: '二维码图片' }
};

/**
 * 通用图片上传处理。
 *
 * 这里不直接让 NUpload 默认上传，而是统一走后台附件接口，便于：
 * - 复用同一套文件存储逻辑
 * - 在登录页配置里直接拿到可访问地址
 * - 后续升级上传组件或后端接口时只需改这一处
 */
type UploadFileLike = { fileHref?: unknown };

function getFilePreviewUrl(fileHref: string): string {
  const normalized = fileHref.replace(/\s/g, '%20');
  return normalized.startsWith('/') ? normalized : `/${normalized}`;
}

function isUploadFileLike(response: unknown): response is UploadFileLike {
  // 显式排除 null：typeof null === 'object'，且 TS 不会因 Boolean(response) 收窄
  return response !== null && typeof response === 'object' && 'fileHref' in response;
}

function getUploadFileHref(response: unknown): string | null {
  const payload = Array.isArray(response) ? response[0] : isUploadFileLike(response) ? response : null;

  const fileHref = payload && typeof payload.fileHref === 'string' ? payload.fileHref : '';
  return fileHref || null;
}

async function handleImageUpload(data: { file: UploadFileInfo }, field: keyof LoginTemplateConfig) {
  const file = data.file.file;
  if (!file) return false;

  if (!file.type.startsWith('image/')) {
    window.$message?.error('请上传图片格式文件');
    return false;
  }

  const limit = UPLOAD_SIZE_LIMITS[field as string];
  if (limit && file.size > limit.maxSize * 1024 * 1024) {
    window.$message?.error(
      `${limit.label}不能超过 ${limit.maxSize}MB，当前文件 ${(file.size / 1024 / 1024).toFixed(2)}MB`
    );
    return false;
  }

  uploadLoading.value = true;
  try {
    const response = await uploadFile(file, LOGIN_SETTINGS_UPLOAD_MODULE);
    const fileHref = getUploadFileHref(response);

    if (!fileHref) {
      window.$message?.error('上传成功但未返回文件地址');
      return false;
    }

    (config.value as Record<string, unknown>)[field] = getFilePreviewUrl(fileHref);
    window.$message?.success('图片上传成功');
  } catch (err: any) {
    console.error('上传失败:', err);
    console.error('错误详情:', err.response?.data);
    window.$message?.error(err.response?.data?.msg || err.response?.data?.message || '图片上传失败');
  } finally {
    uploadLoading.value = false;
  }
  return false;
}

/** 添加页脚链接 */
function addFooterLink() {
  if (!config.value.footerLinks) {
    config.value.footerLinks = [];
  }
  config.value.footerLinks.push({ text: '', link: '' });
}

/** 删除页脚链接 */
function removeFooterLink(idx: number) {
  config.value.footerLinks?.splice(idx, 1);
}

/** 添加品牌区特性条目（现代分栏版 / 渐变玻璃版左侧列表） */
function addFeatureItem() {
  if (!config.value.featureItems) {
    config.value.featureItems = [];
  }
  config.value.featureItems.push('');
}

/** 删除品牌区特性条目 */
function removeFeatureItem(idx: number) {
  config.value.featureItems?.splice(idx, 1);
}

/** 保存配置 */
async function handleSave() {
  updateTemplateConfig(templateId.value, config.value);
  const ok = await save();
  if (ok) {
    window.$message?.success('配置已保存');
  } else {
    window.$message?.warning('已保存到本地（后端接口未连接，刷新后可能丢失）');
  }
}

/** 重置为默认配置 */
function handleReset() {
  resetTemplate(templateId.value);
  config.value = { ...settings.value.templates[templateId.value] };
  window.$message?.success('已重置为默认配置');
}

/** 返回设置页 */
function handleBack() {
  window.close();
}
</script>

<template>
  <div class="editor-shell">
    <!-- 顶部操作栏 -->
    <header class="editor-header">
      <div class="header-left">
        <button class="back-btn" @click="handleBack">← 返回</button>
        <span class="template-name">{{ templateName }}</span>
      </div>
      <div class="header-right">
        <button class="action-btn reset-btn" @click="handleReset">重置默认</button>
        <button class="action-btn save-btn" :disabled="uploadLoading" @click="handleSave">
          {{ uploadLoading ? '上传中...' : '保存配置' }}
        </button>
      </div>
    </header>

    <!-- 主体：左侧表单 + 右侧预览 -->
    <div class="editor-body">
      <!-- 左侧配置表单 -->
      <aside class="config-panel">
        <NForm label-placement="left" label-width="110px" size="small">
          <NGrid :cols="1" :y-gap="4">
            <!-- 品牌区 -->
            <NGi>
              <NDivider title-placement="left">品牌区</NDivider>
            </NGi>
            <NGi>
              <NFormItem label="Logo 图片">
                <div class="upload-row">
                  <img v-if="config.logoUrl" :src="config.logoUrl" class="preview-thumb" alt="" />
                  <NUpload
                    accept=".jpg,.jpeg,.png,.gif,.webp"
                    :max="1"
                    :show-file-list="false"
                    @before-upload="(d: any) => handleImageUpload(d, 'logoUrl')"
                  >
                    <NButton size="small" :loading="uploadLoading">上传 Logo</NButton>
                  </NUpload>
                  <span class="upload-tip">支持 JPG/PNG/GIF/WebP，≤2MB</span>
                  <NButton v-if="config.logoUrl" quaternary size="small" type="warning" @click="config.logoUrl = ''">
                    清除
                  </NButton>
                </div>
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="Logo 链接">
                <NInput v-model:value="config.logoLink" placeholder="logo 点击跳转链接" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="系统名称">
                <NInput v-model:value="config.systemName" placeholder="系统名称" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="系统名链接">
                <NInput v-model:value="config.systemNameLink" placeholder="系统名点击跳转" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="Logo 占位文字">
                <NInput v-model:value="config.logoText" placeholder="未上传 Logo 时占位块显示的文字" />
              </NFormItem>
            </NGi>

            <!-- 背景与配图 -->
            <NGi>
              <NDivider title-placement="left">背景与配图</NDivider>
            </NGi>
            <NGi>
              <NFormItem label="背景图">
                <div class="upload-row">
                  <img v-if="config.backgroundImageUrl" :src="config.backgroundImageUrl" class="preview-thumb" alt="" />
                  <NUpload
                    accept=".jpg,.jpeg,.png"
                    :max="1"
                    :show-file-list="false"
                    @before-upload="(d: any) => handleImageUpload(d, 'backgroundImageUrl')"
                  >
                    <NButton size="small" :loading="uploadLoading">上传背景</NButton>
                  </NUpload>
                  <span class="upload-tip">支持 JPG/PNG，≤5MB</span>
                  <NButton
                    v-if="config.backgroundImageUrl"
                    quaternary
                    size="small"
                    type="warning"
                    @click="config.backgroundImageUrl = ''"
                  >
                    清除
                  </NButton>
                </div>
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="装饰插画">
                <div class="upload-row">
                  <img v-if="config.illustrationUrl" :src="config.illustrationUrl" class="preview-thumb" alt="" />
                  <NUpload
                    accept=".jpg,.jpeg,.png"
                    :max="1"
                    :show-file-list="false"
                    @before-upload="(d: any) => handleImageUpload(d, 'illustrationUrl')"
                  >
                    <NButton size="small" :loading="uploadLoading">上传插画</NButton>
                  </NUpload>
                  <span class="upload-tip">支持 JPG/PNG，≤3MB</span>
                  <NButton
                    v-if="config.illustrationUrl"
                    quaternary
                    size="small"
                    type="warning"
                    @click="config.illustrationUrl = ''"
                  >
                    清除
                  </NButton>
                </div>
                <div class="theme-color-hint">系统当前版左侧插画；不上传则用模板内置默认插画</div>
              </NFormItem>
            </NGi>

            <!-- 文案 -->
            <NGi>
              <NDivider title-placement="left">文案</NDivider>
            </NGi>
            <NGi>
              <NFormItem label="欢迎语">
                <NInput v-model:value="config.welcomeText" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="表单标题">
                <NInput v-model:value="config.formTitle" placeholder="如「登录到您的账户」" />
                <div class="theme-color-hint">系统当前版 / 渐变玻璃版的表单大标题；留空则不显示该行</div>
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="表单副标题">
                <NInput v-model:value="config.formSubtitle" placeholder="如「，请输入您的账户信息」" />
                <div class="theme-color-hint">
                  系统当前版拼在欢迎语之后（欢迎语删掉时自动去掉前导标点）；现代分栏版拼在系统名之后；极简 /
                  渐变版独立成行。留空 = 不显示。
                </div>
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="品牌标语">
                <NInput v-model:value="config.brandTagline" placeholder="如「高效协同 · 智能办公」" />
                <div class="theme-color-hint">系统当前版品牌区，拼在系统名之后（系统名 · 标语）</div>
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="品牌描述">
                <NInput v-model:value="config.heroDesc" type="textarea" :rows="2" placeholder="支持换行" />
                <div class="theme-color-hint">现代分栏版 / 渐变玻璃版左侧描述；留空则不显示</div>
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="特性列表">
                <div class="footer-links-editor">
                  <div v-for="(item, idx) in config.featureItems" :key="idx" class="footer-link-row">
                    <NInput v-model:value="config.featureItems[idx]" placeholder="特性文字" class="footer-link-input" />
                    <NButton size="small" type="error" ghost @click="removeFeatureItem(idx)">删除</NButton>
                  </div>
                  <NButton size="small" style="margin-top: 8px" @click="addFeatureItem">+ 添加特性</NButton>
                </div>
                <div class="theme-color-hint">现代分栏版 / 渐变玻璃版左侧列表；全部删除则不渲染该区块</div>
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="用户名标签">
                <NInput v-model:value="config.usernameLabel" placeholder="如「用户名」/「账号」" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="密码标签">
                <NInput v-model:value="config.passwordLabel" placeholder="如「密码」" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="用户名占位">
                <NInput v-model:value="config.usernamePlaceholder" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="密码占位">
                <NInput v-model:value="config.passwordPlaceholder" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="登录按钮">
                <NInput v-model:value="config.loginButtonText" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="记住我">
                <NInput v-model:value="config.rememberMeText" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="注册行前缀">
                <NInput v-model:value="config.registerPrefix" placeholder="如「还没有账号？」" />
                <div class="theme-color-hint">注册链接前面的提示文字；留空则只显示注册链接</div>
              </NFormItem>
            </NGi>

            <!-- 链接 -->
            <NGi>
              <NDivider title-placement="left">链接</NDivider>
            </NGi>
            <NGi>
              <NFormItem label="忘记密码文字">
                <NInput v-model:value="config.forgetPasswordText" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="忘记密码链接">
                <NInput v-model:value="config.forgetPasswordLink" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="注册文字">
                <NInput v-model:value="config.registerText" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="注册链接">
                <NInput v-model:value="config.registerLink" />
              </NFormItem>
            </NGi>

            <!-- 第三方登录 -->
            <NGi>
              <NDivider title-placement="left">第三方登录</NDivider>
            </NGi>
            <NGi>
              <NFormItem label="区域标题">
                <NInput v-model:value="config.thirdPartyTitle" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="微信文字">
                <NInput v-model:value="config.wechatText" placeholder="如「微信登录」" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="微信登录">
                <NSwitch v-model:value="config.wechatEnabled" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="微信链接">
                <NInput v-model:value="config.wechatLink" :disabled="!config.wechatEnabled" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="QQ 文字">
                <NInput v-model:value="config.qqText" placeholder="如「QQ登录」" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="QQ 登录">
                <NSwitch v-model:value="config.qqEnabled" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="QQ 链接">
                <NInput v-model:value="config.qqLink" :disabled="!config.qqEnabled" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="微博文字">
                <NInput v-model:value="config.weiboText" placeholder="如「微博登录」" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="微博登录">
                <NSwitch v-model:value="config.weiboEnabled" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="微博链接">
                <NInput v-model:value="config.weiboLink" :disabled="!config.weiboEnabled" />
              </NFormItem>
            </NGi>

            <!-- 页脚 -->
            <NGi>
              <NDivider title-placement="left">页脚</NDivider>
            </NGi>
            <NGi>
              <NFormItem label="页脚文字">
                <NInput v-model:value="config.footerText" />
              </NFormItem>
            </NGi>
            <!--
              【许可强制标识 · LICENSE 第 2 条】
              此处曾经有「技术支持文字 / 技术支持链接」两个输入框，它们让管理员可以把
              入口改名（如「联系我们」）、置空（整块不渲染）或改链接，等于官方提供了一个
              绕过许可的开关。现已移除，文案与点击行为在代码中固定，不提供任何配置项。
            -->
            <NGi>
              <NFormItem label="技术支持入口">
                <div class="theme-color-hint">「技术支持」入口为许可强制项，文案与点击已固定，不提供配置项。</div>
                <div class="theme-color-hint">删除、隐藏或改写该入口须事先取得著作权人书面授权（第 2.6 条）。</div>
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="页脚链接列表">
                <div class="footer-links-editor">
                  <div v-for="(link, idx) in config.footerLinks" :key="idx" class="footer-link-row">
                    <NInput v-model:value="link.text" placeholder="链接文字" class="footer-link-input" />
                    <NInput v-model:value="link.link" placeholder="链接地址" class="footer-link-input" />
                    <NButton size="small" type="error" ghost @click="removeFooterLink(idx)">删除</NButton>
                  </div>
                  <NButton size="small" style="margin-top: 8px" @click="addFooterLink">+ 添加链接</NButton>
                </div>
              </NFormItem>
            </NGi>

            <!-- 京东风格版专属（仅 darktech 模板有对应展示位） -->
            <NGi>
              <NDivider title-placement="left">京东风格版专属</NDivider>
            </NGi>
            <NGi>
              <NFormItem label="帮助文字">
                <NInput v-model:value="config.helpText" placeholder="如「登录页，快速建议」" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="密码登录页签">
                <NInput v-model:value="config.tabPasswordText" placeholder="如「密码登录」" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="短信登录页签">
                <NInput v-model:value="config.tabSmsText" placeholder="如「短信登录」" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="扫码标题">
                <NInput v-model:value="config.qrTitle" placeholder="如「{systemName}APP扫码登录」" />
                <div class="theme-color-hint">{systemName} 会自动替换为系统名称</div>
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="扫码描述">
                <NInput v-model:value="config.qrDesc" placeholder="如「打开{systemName}APP，点击右上角扫一扫」" />
                <div class="theme-color-hint">{systemName} 会自动替换为系统名称</div>
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="扫码提示">
                <NInput v-model:value="config.qrTip" placeholder="如「请使用APP扫码登录」" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="二维码图片">
                <div class="upload-row">
                  <img v-if="config.qrImageUrl" :src="config.qrImageUrl" class="preview-thumb" alt="" />
                  <NUpload
                    accept=".jpg,.jpeg,.png,.gif,.webp"
                    :max="1"
                    :show-file-list="false"
                    @before-upload="(d: any) => handleImageUpload(d, 'qrImageUrl')"
                  >
                    <NButton size="small" :loading="uploadLoading">上传二维码</NButton>
                  </NUpload>
                  <span class="upload-tip">支持 JPG/PNG/GIF/WebP，≤2MB</span>
                  <NButton
                    v-if="config.qrImageUrl"
                    quaternary
                    size="small"
                    type="warning"
                    @click="config.qrImageUrl = ''"
                  >
                    清除
                  </NButton>
                </div>
                <div class="theme-color-hint">不上传则用模板内置占位图案</div>
              </NFormItem>
            </NGi>

            <!-- 主题色 -->
            <NGi>
              <NDivider title-placement="left">主题色</NDivider>
            </NGi>
            <NGi>
              <NFormItem label="主题色">
                <NColorPicker
                  :value="config.primaryColor || null"
                  :show-alpha="false"
                  :actions="['confirm', 'clear']"
                  :swatches="PRIMARY_COLOR_SWATCHES"
                  style="width: 100%"
                  @update:value="onPrimaryColorChange"
                />
                <div class="theme-color-hint">清除颜色 = 跟随系统主题色</div>
              </NFormItem>
            </NGi>
          </NGrid>
        </NForm>
      </aside>

      <!-- 右侧 iframe 预览 -->
      <main class="preview-panel">
        <div class="preview-wrapper">
          <!--
            sandbox=""：srcdoc 由表单里的标题 / 文案 / 图片地址拼成，内容可控性弱，
            预览只需要静态样式，这里关掉脚本、表单、弹窗与同源访问作为第二道闸门。
          -->
          <iframe :srcdoc="previewHtml" class="preview-iframe" frameborder="0" sandbox="" />
        </div>
      </main>
    </div>
  </div>
</template>

<style scoped>
/*
 * 20261022-chenweihua-暗色主题：色值全部改读 --svc-* 令牌（见 styles/theme.css）。
 * 令牌定义在全局入口引入的 theme.css 里：写在本文件的 <style scoped> 里，
 * `html.dark` 会被编译成 `html.dark[data-v-xxx]` 而永不生效。
 * 亮色取值与改造前的硬编码字面量逐字一致，浅色主题零回归。
 */
.editor-shell {
  width: 100vw;
  height: 100vh;
  display: flex;
  flex-direction: column;
  background: var(--svc-bg-shell);
  overflow: hidden;
}
.editor-header {
  height: 56px;
  background: rgb(var(--container-bg-color));
  border-bottom: 1px solid var(--svc-line);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px;
  flex-shrink: 0;
}
.header-left {
  display: flex;
  align-items: center;
  gap: 16px;
}
.back-btn {
  border: 1px solid var(--svc-line-btn);
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 6px 14px;
  font-size: 13px;
  cursor: pointer;
  color: var(--svc-text-1);
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}
.back-btn:hover {
  background: var(--svc-bg-btn);
}
.template-name {
  font-size: 15px;
  font-weight: 600;
  color: var(--svc-text-1);
}
.header-right {
  display: flex;
  gap: 10px;
}
.action-btn {
  border: none;
  border-radius: 8px;
  padding: 7px 16px;
  font-size: 13px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}
.reset-btn {
  background: var(--svc-bg-btn);
  color: var(--svc-text-2);
  border: 1px solid var(--svc-line-soft);
}
.reset-btn:hover {
  background: var(--svc-bg-btn-hover);
}
.save-btn {
  background: var(--svc-primary);
  color: #fff;
}
.save-btn:hover {
  background: var(--svc-primary-hover);
}
.save-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.editor-body {
  flex: 1;
  display: flex;
  overflow: hidden;
}
.config-panel {
  width: 420px;
  background: rgb(var(--container-bg-color));
  border-right: 1px solid var(--svc-line);
  overflow-y: auto;
  padding: 16px 20px 40px;
  flex-shrink: 0;
}
.preview-panel {
  flex: 1;
  padding: 20px;
  overflow: hidden;
  display: flex;
}
.preview-wrapper {
  flex: 1;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  box-shadow: var(--svc-shadow);
  overflow: hidden;
}
.preview-iframe {
  width: 100%;
  height: 100%;
  border: none;
  display: block;
}
.upload-row {
  display: flex;
  align-items: center;
  gap: 10px;
}
.upload-tip {
  font-size: 12px;
  color: var(--svc-text-3);
}
.preview-thumb {
  width: 60px;
  height: 40px;
  object-fit: cover;
  border-radius: 6px;
  border: 1px solid var(--svc-line);
}
.footer-links-editor {
  width: 100%;
}
.footer-link-row {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 8px;
}
.footer-link-input {
  flex: 1;
}
.theme-color-hint {
  font-size: 12px;
  color: var(--svc-text-3);
  margin-top: 4px;
  line-height: 1.4;
}
</style>
