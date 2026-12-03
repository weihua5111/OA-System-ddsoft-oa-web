<script setup lang="ts">
/**
 * 登录页面设置主页
 *
 * 20260812-新建：登录页模板单选 + 编辑按钮。
 * 路由：/svc/login-settings
 *
 * 20261013-chenweihua：新增第 8 种风格「全自定义」（templateId=custom）。
 * 该风格没有可编辑的外观，卡片内直接给路由输入框；选中它时未登录 / 登录失效
 * 会直接落到该路由（见 utils/auth/customLoginEntry.ts 与 router/guard/route.ts）。
 *
 * 交互：
 *   - 点击模板卡片选中（单选，高亮）
 *   - 点击「编辑」按钮 → 新窗口打开 /svc/login-editor/:templateId
 *   - 点击「保存选择」→ 写入 localStorage（后端就绪后改为接口）
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { normalizeCustomLoginRoute } from '@/utils/auth/customLoginEntry';
import { getDefaultConfig, templateMetaList, useLoginSettings } from './composables/useLoginSettings';
import type { LoginTemplateId } from './types';
import { renderStaticHtml as renderDefault } from './templates/template-1-default.vue';
import { renderStaticHtml as renderFeishu } from './templates/template-2-feishu.vue';
import { renderStaticHtml as renderModern } from './templates/template-3-modern.vue';
import { renderStaticHtml as renderSystem } from './templates/template-4-system.vue';
import { renderStaticHtml as renderDarktech } from './templates/template-5-darktech.vue';
import { renderStaticHtml as renderMinimal } from './templates/template-6-minimal.vue';
import { renderStaticHtml as renderGradient } from './templates/template-7-gradient.vue';

const { settings, load, save, setActiveTemplate } = useLoginSettings();
const router = useRouter();

// 本地选中的模板（不立即保存，点保存按钮才写入）
const selectedTemplate = ref<LoginTemplateId>(settings.value.activeTemplate);

onMounted(async () => {
  await load();
  selectedTemplate.value = settings.value.activeTemplate;
});

// —— 全自定义：路由输入 ——
const customRouteInput = ref<string>(settings.value.templates.custom?.customRoute ?? '');

// 后台配置回来后（load 覆盖了本地值）同步进输入框，避免管理员看到旧值
watch(
  () => settings.value.templates.custom?.customRoute,
  val => {
    customRouteInput.value = val ?? '';
  }
);

/** 路由合法性校验结果（空串 = 通过） */
const customRouteError = computed(() => {
  const raw = customRouteInput.value.trim();
  if (!raw) return '';
  if (normalizeCustomLoginRoute(raw)) return '';
  if (!raw.startsWith('/')) return '必须以 / 开头，例如 /studio/preview/123/456';
  if (raw.startsWith('//') || raw.includes('://')) return '只支持站内路由，不能填外部网址';
  if (raw.includes('..')) return '路由不能包含 ..';
  if (raw === '/login' || raw.startsWith('/login/')) return '不能指向内置登录页 /login，否则会互相跳转';
  if (raw.length > 512) return '路由过长';
  return '路由格式不合法';
});

/** 归一化后的自定义路由（校验通过才有值） */
const normalizedCustomRoute = computed(() => normalizeCustomLoginRoute(customRouteInput.value));

/** 该路由当前是否能在前端路由表里匹配到（匹配不到说明填错了或页面已删除） */
const customRouteResolved = computed(() => {
  const path = normalizedCustomRoute.value;
  if (!path) return null;
  try {
    const target = router.resolve(path);
    return Boolean(target.name) && target.name !== 'not-found' && target.matched.length > 0;
  } catch {
    return false;
  }
});

/** 预览卡片里的状态文案（空路由 / 校验失败 / 路由不存在 / 可用） */
const customPreviewStatus = computed(() => {
  const raw = customRouteInput.value.trim();
  if (!raw) return { text: '尚未填写路由 —— 未登录时仍会走内置登录页', color: '#9ca3af' };
  if (customRouteError.value) return { text: customRouteError.value, color: '#d03050' };
  if (customRouteResolved.value === false) {
    return { text: '未匹配到任何路由（请检查路径是否正确）', color: '#d03050' };
  }
  return { text: '未登录 / 登录失效时将直接落地到此路由', color: '#0e42d2' };
});

/**
 * 「全自定义」卡片的预览区：不做 iframe 预览（那是登录表单的预览，与本风格无关），
 * 直接展示当前路由与校验提示，所见即所得。
 */
const customPreviewHtml = computed(() => {
  const raw = customRouteInput.value.trim();
  const status = customPreviewStatus.value;
  // 管理员输入会被塞进 srcdoc 的 iframe，必须转义 < >，否则可注入标签
  const shown = (raw || '（空）').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    *{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,"Noto Sans SC","Noto Sans",sans-serif,"Noto Color Emoji";
    background:linear-gradient(135deg,#eef2ff 0%,#f7f9fc 50%,#eef2ff 100%);height:100vh;display:flex;
    align-items:center;justify-content:center;padding:40px}
    .box{width:100%;max-width:760px;background:var(--surface-bg-color);border-radius:16px;padding:36px 40px;
    box-shadow:0 12px 40px rgba(14,66,210,.10);border:1px solid #e8ecf8}
    .tag{display:inline-block;font-size:12px;color:rgb(var(--primary-color));background:rgba(14,66,210,.08);
    padding:4px 10px;border-radius:999px;margin-bottom:18px}
    h1{margin:0 0 10px;font-size:22px;color:var(--text-1)}
    p{margin:0;font-size:14px;line-height:1.7;color:var(--text-2)}
    code{display:block;margin-top:20px;font-size:20px;font-weight:600;color:var(--text-1);
    background:#f5f7fb;border:1px dashed #c9d4ea;border-radius:10px;padding:16px 18px;
    word-break:break-all;font-family: var(--font-mono)}
    .status{margin-top:14px;font-size:13px;color:${status.color}}
    .escape{margin-top:26px;padding-top:22px;border-top:1px dashed #dbe2f0}
    .escape-t{font-size:13px;font-weight:600;color:#8a6d1f;background:#fff8e6;
    border:1px solid #f5e0a8;border-radius:999px;padding:4px 10px;display:inline-block;margin-bottom:12px}
    .escape ul{margin:8px 0 0;padding-left:20px;font-size:13px;line-height:1.9;color:var(--text-2)}
    .escape code{font-size:14px;padding:2px 8px;margin:0;display:inline;border-radius:6px;
    word-break:break-all;background:#f5f7fb}
  </style></head><body><div class="box">
    <span class="tag">全自定义</span>
    <h1>自定义登录页路由</h1>
    <p>未登录访问系统、或登录状态失效时，系统会直接跳转到下面这个路由，不经过内置登录页。</p>
    <code>${shown}</code>
    <div class="status">${status.text}</div>
    <div class="escape">
      <span class="escape-t">应急通道</span>
      <p style="margin:0">如果上面这个页面坏了（白屏 / 接口报错），用户在地址栏输入下列地址即可打开内置登录页：</p>
      <ul>
        <li><code>/login/fallback</code> —— 使用「系统当前版」样式（推荐记住这一个）</li>
        <li><code>/login/system</code> <code>/login/default</code> <code>/login/feishu</code> <code>/login/modern</code> <code>/login/darktech</code> <code>/login/minimal</code> <code>/login/gradient</code> —— 指定用某个内置样式</li>
      </ul>
    </div>
  </div></body></html>`;
});

// 各模板的预览 HTML（响应式：读取自定义配置，用户保存后自动更新）
const previewHtmlMap = computed<Record<LoginTemplateId, string>>(() => ({
  system: renderSystem(settings.value.templates.system),
  default: renderDefault(settings.value.templates.default),
  feishu: renderFeishu(settings.value.templates.feishu),
  modern: renderModern(settings.value.templates.modern),
  darktech: renderDarktech(settings.value.templates.darktech),
  minimal: renderMinimal(settings.value.templates.minimal),
  gradient: renderGradient(settings.value.templates.gradient),
  custom: customPreviewHtml.value
}));

// 各模板当前是否已被自定义（用于显示角标）
// 优化说明：JSON.stringify 全量比对在模板数量少时性能可接受，
// 后续若模板配置字段增多可考虑引入深比较工具（如 lodash.isEqual）或做字段级 diff
const isCustomized = computed(() => ({
  system: JSON.stringify(settings.value.templates.system) !== JSON.stringify(getDefaultConfig('system')),
  default: JSON.stringify(settings.value.templates.default) !== JSON.stringify(getDefaultConfig('default')),
  feishu: JSON.stringify(settings.value.templates.feishu) !== JSON.stringify(getDefaultConfig('feishu')),
  modern: JSON.stringify(settings.value.templates.modern) !== JSON.stringify(getDefaultConfig('modern')),
  darktech: JSON.stringify(settings.value.templates.darktech) !== JSON.stringify(getDefaultConfig('darktech')),
  minimal: JSON.stringify(settings.value.templates.minimal) !== JSON.stringify(getDefaultConfig('minimal')),
  gradient: JSON.stringify(settings.value.templates.gradient) !== JSON.stringify(getDefaultConfig('gradient')),
  // 全自定义只关心路由：填了就是「已自定义」
  custom: Boolean(normalizedCustomRoute.value)
}));

/** 选中某个模板 */
function handleSelect(id: LoginTemplateId) {
  selectedTemplate.value = id;
}

/** 打开编辑器（新窗口）。全自定义没有可编辑外观，改为直接打开填写的路由预览效果 */
function handleEdit(id: LoginTemplateId) {
  if (id === 'custom') {
    handlePreviewCustomRoute();
    return;
  }
  window.open(`/svc/login-editor/${id}`, '_blank');
}

/** 在新窗口打开当前填写的自定义路由（登录状态下打开，用于预览效果） */
function handlePreviewCustomRoute() {
  const path = normalizedCustomRoute.value;
  if (!path || customRouteError.value) {
    window.$message?.warning(customRouteError.value || '请先填写有效的自定义路由');
    return;
  }
  window.open(path, '_blank');
}

/** 保存选择 */
async function handleSave() {
  // 20261013-chenweihua：选中「全自定义」时必须校验路由。
  // 非法路由直接拦下保存 —— 否则管理员会得到一个「所有人都进不去系统」的配置。
  if (selectedTemplate.value === 'custom') {
    if (customRouteError.value) {
      window.$message?.error(`自定义路由不合法：${customRouteError.value}`);
      return;
    }
    if (!normalizedCustomRoute.value) {
      window.$message?.error('请先填写自定义登录页路由，否则未登录时仍会走内置登录页');
      return;
    }
    if (customRouteResolved.value === false) {
      window.$message?.error('该路由未匹配到任何页面，请检查路径是否正确');
      return;
    }
    settings.value.templates.custom.customRoute = normalizedCustomRoute.value;
  }

  setActiveTemplate(selectedTemplate.value);
  const ok = await save();
  if (ok) {
    window.$message?.success('已保存当前选择');
  } else {
    window.$message?.warning('已保存到本地（后端接口未连接，刷新后可能丢失）');
  }
}
</script>

<template>
  <div class="settings-shell">
    <!-- 顶部标题 -->
    <header class="page-header">
      <div class="header-content">
        <h1 class="page-title">登录页面设置</h1>
        <p class="page-subtitle">选择您的系统登录页面样式，点击「编辑」可个性化配置</p>
      </div>
      <button class="save-btn" @click="handleSave">保存选择</button>
    </header>

    <!-- 模板卡片列表 -->
    <div class="template-list">
      <div
        v-for="tpl in templateMetaList"
        :key="tpl.id"
        class="template-card"
        :class="{ active: selectedTemplate === tpl.id }"
        role="button"
        tabindex="0"
        @click="handleSelect(tpl.id)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <!-- 选中角标 -->
        <div v-if="selectedTemplate === tpl.id" class="selected-badge">
          <svg
            viewBox="0 0 24 24"
            width="14"
            height="14"
            fill="none"
            stroke="currentColor"
            stroke-width="3"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
        </div>

        <!-- 已自定义角标 -->
        <div v-if="isCustomized[tpl.id]" class="customized-badge">已自定义</div>

        <!-- 预览缩略图 -->
        <div class="preview-area">
          <!--
            sandbox=""：srcdoc 由管理员可编辑文案拼成（标题 / 角标 / 图片地址），
            虽已在 render-utils 里 esc() 转义，这里再关掉脚本、表单、弹窗与同源访问做纵深防御；
            预览只需要静态 HTML + 内联样式与图片，禁用这些能力不影响观感。
          -->
          <iframe :srcdoc="previewHtmlMap[tpl.id]" class="preview-iframe" frameborder="0" scrolling="no" sandbox="" />
        </div>

        <!-- 卡片信息 -->
        <div class="card-info">
          <div class="info-top">
            <div class="radio-group">
              <input :id="`tpl-${tpl.id}`" v-model="selectedTemplate" type="radio" :value="tpl.id" @click.stop />
              <label :for="`tpl-${tpl.id}`" class="tpl-name" @click.stop="handleSelect(tpl.id)">{{ tpl.name }}</label>
            </div>
            <button class="edit-btn" @click.stop="handleEdit(tpl.id)">
              <svg
                viewBox="0 0 24 24"
                width="14"
                height="14"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <template v-if="tpl.id === 'custom'">
                  <circle cx="12" cy="12" r="10"></circle>
                  <line x1="2" y1="12" x2="22" y2="12"></line>
                  <path
                    d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"
                  ></path>
                </template>
                <template v-else>
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                </template>
              </svg>
              {{ tpl.id === 'custom' ? '打开' : '编辑' }}
            </button>
          </div>
          <p class="tpl-desc">{{ tpl.description }}</p>

          <!--
            20261013-chenweihua：只有「全自定义」需要填路由，其余模板此处不渲染任何内容，
            保持原布局不变。
          -->
          <div v-if="tpl.id === 'custom'" class="custom-route-editor" @click.stop @keydown.enter.stop>
            <label class="custom-route-label" for="custom-route-input">自定义登录页路由</label>
            <div class="custom-route-row">
              <input
                id="custom-route-input"
                v-model="customRouteInput"
                class="custom-route-input"
                :class="{ 'is-error': Boolean(customRouteError) }"
                type="text"
                placeholder="/studio/preview/2100402580249108482/2100402580249108483"
                autocomplete="off"
                spellcheck="false"
              />
            </div>
            <p v-if="customRouteError" class="custom-route-hint is-error">{{ customRouteError }}</p>
            <p v-else-if="!normalizedCustomRoute" class="custom-route-hint">未填写时未登录仍走内置登录页</p>
            <p v-else-if="customRouteResolved === false" class="custom-route-hint is-error">
              未匹配到任何页面，请检查路径是否正确
            </p>
            <p v-else class="custom-route-hint is-ok">未登录 / 登录失效时将直接落地到此路由，不经过内置登录页</p>
          </div>
        </div>
      </div>
    </div>

    <!-- 底部提示 -->
    <footer class="page-footer">
      <p>
        提示：点击卡片选择模板，点击「编辑」按钮可自定义
        logo、图片、文字和链接。配置保存在本地，后端接口就绪后将自动同步到服务器。
      </p>
    </footer>
  </div>
</template>

<style scoped>
/*
 * 20261022-chenweihua-暗色主题令牌
 *
 * 与 /svc/basic、/svc/backup、/svc/formdesign 同一问题：整页写死浅色字面量，
 * 切到系统暗色后变成「白底 + 深色字」的反色板。
 * 浅色取值与原字面量逐字一致 ⇒ 浅色主题零回归；
 * 暗色取系统自己的黑（container 28,28,28 / layout 18,18,18）。
 * 预览画布（.preview-canvas 那一块浅灰渐变）保持浅色 —— 那里模拟的就是浅色登录页，
 * 画布跟着变暗反而与所见即所得不符。
 */
.settings-shell {
  --ls-canvas: #f5f5f7; /* 页面画布 */
  --ls-surface: #ffffff; /* 表单控件底 */
  --ls-line: #e5e5ea;
  --ls-line-2: #f0f0f5;
  --ls-line-3: #e5e7eb;
  --ls-line-4: #d1d5db;
  --ls-text-1: #1d1d1f;
  --ls-text-2: #6b7280;
  --ls-text-2b: #374151;
  --ls-text-3: #9ca3af;
  --ls-brand: #0e42d2;
  --ls-brand-press: #0a35ab;
  --ls-brand-soft: rgba(14, 66, 210, 0.1);
  --ls-brand-ring: rgba(14, 66, 210, 0.12);
  --ls-danger: #d03050;
  --ls-danger-ring: rgba(208, 48, 80, 0.12);
  --ls-on-brand: #ffffff;
}

/*
 * 暗色覆盖用 html.dark .settings-shell（不写 :global）：
 * Vue 编译 scoped 样式时 :global() 是「整条选择器替换」，写成 :global(html.dark) .settings-shell
 * 会被编译成裸 html.dark（后半段整段丢弃），暗色值就挂到了 <html> 上。
 */
html.dark .settings-shell {
  --ls-canvas: rgb(var(--layout-bg-color, 18 18 18));
  --ls-surface: #242424;
  --ls-line: rgba(255, 255, 255, 0.1);
  --ls-line-2: rgba(255, 255, 255, 0.08);
  --ls-line-3: rgba(255, 255, 255, 0.12);
  --ls-line-4: rgba(255, 255, 255, 0.18);
  --ls-text-1: #e0e0e0;
  --ls-text-2: #a3a3a3;
  --ls-text-2b: #b3b3b3;
  --ls-text-3: #7a7a7a;
  --ls-brand: #5b93ff;
  --ls-brand-press: #3f7ce8;
  --ls-brand-soft: rgba(91, 147, 255, 0.14);
  --ls-brand-ring: rgba(91, 147, 255, 0.22);
  --ls-danger: #ff7079;
  --ls-danger-ring: rgba(255, 112, 121, 0.22);
  --ls-on-brand: #ffffff;
}

.settings-shell {
  height: 100%;
  background: var(--ls-canvas);
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  overflow-x: hidden;
}
.page-header {
  background: rgb(var(--container-bg-color));
  border-bottom: 1px solid var(--ls-line);
  padding: 20px 32px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
}
.header-content {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.page-title {
  font-size: 22px;
  font-weight: 600;
  color: var(--ls-text-1);
  margin: 0;
}
.page-subtitle {
  font-size: 13px;
  color: var(--ls-text-2);
  margin: 0;
}
.save-btn {
  background: var(--ls-brand);
  color: var(--ls-on-brand);
  border: none;
  border-radius: 8px;
  padding: 9px 22px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.2s;
}
.save-btn:hover {
  background: var(--ls-brand-press);
}
.template-list {
  padding: 24px 32px;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 20px;
  align-content: start;
}
.template-card {
  background: rgb(var(--container-bg-color));
  border-radius: 14px;
  border: 2px solid transparent;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
  overflow: hidden;
  cursor: pointer;
  position: relative;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}
.template-card:hover {
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
  transform: translateY(-3px);
}
.template-card.active {
  border-color: var(--ls-brand);
  box-shadow: 0 8px 28px rgba(14, 66, 210, 0.2);
}
.selected-badge {
  position: absolute;
  top: 10px;
  right: 10px;
  width: 24px;
  height: 24px;
  background: var(--ls-brand);
  color: var(--ls-on-brand);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2;
  box-shadow: 0 2px 8px rgba(14, 66, 210, 0.4);
}
.customized-badge {
  position: absolute;
  top: 10px;
  left: 10px;
  background: var(--ls-brand-soft);
  color: var(--ls-brand);
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 4px;
  z-index: 2;
  font-weight: 500;
}
.preview-area {
  width: 100%;
  height: 280px;
  overflow: hidden;
  position: relative;
  background: linear-gradient(135deg, #e8e8ed 0%, #f0f0f5 50%, #e8e8ed 100%);
  pointer-events: none;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12px;
}
.preview-area::after {
  content: '';
  position: absolute;
  inset: 0;
  background: radial-gradient(ellipse at center, transparent 60%, rgba(0, 0, 0, 0.06) 100%);
  pointer-events: none;
}
.preview-iframe {
  width: 1440px;
  height: 810px;
  border: none;
  transform: scale(0.26);
  transform-origin: center center;
  border-radius: 6px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
}
.card-info {
  padding: 12px 16px;
  border-top: 1px solid var(--ls-line-2);
}
.info-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 4px;
}
.radio-group {
  display: flex;
  align-items: center;
  gap: 6px;
}
.radio-group input[type='radio'] {
  width: 14px;
  height: 14px;
  accent-color: var(--ls-brand);
  cursor: pointer;
}
.tpl-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--ls-text-1);
  cursor: pointer;
}
.edit-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  background: var(--ls-canvas);
  border: 1px solid var(--ls-line-3);
  color: var(--ls-text-2b);
  border-radius: 6px;
  padding: 4px 8px;
  font-size: 12px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}
.edit-btn:hover {
  background: var(--ls-brand);
  color: var(--ls-on-brand);
  border-color: var(--ls-brand);
}
.tpl-desc {
  font-size: 12px;
  color: var(--ls-text-2);
  margin: 0;
  line-height: 1.4;
}
/* 20261013-chenweihua：全自定义卡片的路由输入区 */
.custom-route-editor {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px dashed var(--ls-line-3);
  cursor: default;
}
.custom-route-label {
  display: block;
  font-size: 12px;
  color: var(--ls-text-2b);
  margin-bottom: 6px;
  font-weight: 500;
}
.custom-route-input {
  width: 100%;
  border: 1px solid var(--ls-line-4);
  border-radius: 6px;
  padding: 7px 10px;
  font-size: 12px;
  font-family: var(--font-mono);
  color: var(--ls-text-1);
  background: var(--ls-surface);
  outline: none;
  transition:
    border-color 0.2s,
    box-shadow 0.2s;
}
.custom-route-input:focus {
  border-color: var(--ls-brand);
  box-shadow: 0 0 0 3px var(--ls-brand-ring);
}
.custom-route-input.is-error {
  border-color: var(--ls-danger);
}
.custom-route-input.is-error:focus {
  box-shadow: 0 0 0 3px var(--ls-danger-ring);
}
.custom-route-hint {
  margin: 6px 0 0;
  font-size: 11px;
  line-height: 1.5;
  color: var(--ls-text-3);
}
.custom-route-hint.is-error {
  color: var(--ls-danger);
}
.custom-route-hint.is-ok {
  color: var(--ls-brand);
}
.page-footer {
  padding: 16px 32px 24px;
  text-align: center;
}
.page-footer p {
  font-size: 12px;
  color: var(--ls-text-3);
  margin: 0;
}
</style>
