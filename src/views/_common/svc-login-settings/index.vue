<script setup lang="ts">
/**
 * 登录页面设置主页
 *
 * 20260812-新建：3 个登录页模板单选 + 编辑按钮。
 * 路由：/svc/login-settings
 *
 * 交互：
 *   - 点击模板卡片选中（单选，高亮）
 *   - 点击「编辑」按钮 → 新窗口打开 /svc/login-editor/:templateId
 *   - 点击「保存选择」→ 写入 localStorage（后端就绪后改为接口）
 */
import { computed, onMounted, ref } from 'vue';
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

// 本地选中的模板（不立即保存，点保存按钮才写入）
const selectedTemplate = ref<LoginTemplateId>(settings.value.activeTemplate);

onMounted(async () => {
  await load();
  selectedTemplate.value = settings.value.activeTemplate;
});

// 各模板的预览 HTML（响应式：读取自定义配置，用户保存后自动更新）
const previewHtmlMap = computed<Record<LoginTemplateId, string>>(() => ({
  system: renderSystem(settings.value.templates.system),
  default: renderDefault(settings.value.templates.default),
  feishu: renderFeishu(settings.value.templates.feishu),
  modern: renderModern(settings.value.templates.modern),
  darktech: renderDarktech(settings.value.templates.darktech),
  minimal: renderMinimal(settings.value.templates.minimal),
  gradient: renderGradient(settings.value.templates.gradient)
}));

// 各模板当前是否已被自定义（用于显示角标）
// 优化说明：JSON.stringify 全量比对在模板数量少（7个）时性能可接受，
// 后续若模板配置字段增多可考虑引入深比较工具（如 lodash.isEqual）或做字段级 diff
const isCustomized = computed(() => ({
  system: JSON.stringify(settings.value.templates.system) !== JSON.stringify(getDefaultConfig('system')),
  default: JSON.stringify(settings.value.templates.default) !== JSON.stringify(getDefaultConfig('default')),
  feishu: JSON.stringify(settings.value.templates.feishu) !== JSON.stringify(getDefaultConfig('feishu')),
  modern: JSON.stringify(settings.value.templates.modern) !== JSON.stringify(getDefaultConfig('modern')),
  darktech: JSON.stringify(settings.value.templates.darktech) !== JSON.stringify(getDefaultConfig('darktech')),
  minimal: JSON.stringify(settings.value.templates.minimal) !== JSON.stringify(getDefaultConfig('minimal')),
  gradient: JSON.stringify(settings.value.templates.gradient) !== JSON.stringify(getDefaultConfig('gradient'))
}));

/** 选中某个模板 */
function handleSelect(id: LoginTemplateId) {
  selectedTemplate.value = id;
}

/** 打开编辑器（新窗口） */
function handleEdit(id: LoginTemplateId) {
  window.open(`/svc/login-editor/${id}`, '_blank');
}

/** 保存选择 */
async function handleSave() {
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
        @keydown.enter.prevent="$event.currentTarget?.click()"
        @keydown.space.prevent="$event.currentTarget?.click()"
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
          <iframe :srcdoc="previewHtmlMap[tpl.id]" class="preview-iframe" frameborder="0" scrolling="no" />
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
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
              </svg>
              编辑
            </button>
          </div>
          <p class="tpl-desc">{{ tpl.description }}</p>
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
.settings-shell {
  height: 100%;
  background: #f5f5f7;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  overflow-x: hidden;
}
.page-header {
  background: rgb(var(--container-bg-color));
  border-bottom: 1px solid #e5e5ea;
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
  color: #1d1d1f;
  margin: 0;
}
.page-subtitle {
  font-size: 13px;
  color: #6b7280;
  margin: 0;
}
.save-btn {
  background: #0e42d2;
  color: #fff;
  border: none;
  border-radius: 8px;
  padding: 9px 22px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.2s;
}
.save-btn:hover {
  background: #0a35ab;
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
  border-color: #0e42d2;
  box-shadow: 0 8px 28px rgba(14, 66, 210, 0.2);
}
.selected-badge {
  position: absolute;
  top: 10px;
  right: 10px;
  width: 24px;
  height: 24px;
  background: #0e42d2;
  color: #fff;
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
  background: rgba(14, 66, 210, 0.1);
  color: #0e42d2;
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
  border-top: 1px solid #f0f0f5;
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
  accent-color: #0e42d2;
  cursor: pointer;
}
.tpl-name {
  font-size: 14px;
  font-weight: 600;
  color: #1d1d1f;
  cursor: pointer;
}
.edit-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  background: #f5f5f7;
  border: 1px solid #e5e7eb;
  color: #374151;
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
  background: #0e42d2;
  color: #fff;
  border-color: #0e42d2;
}
.tpl-desc {
  font-size: 12px;
  color: #6b7280;
  margin: 0;
  line-height: 1.4;
}
.page-footer {
  padding: 16px 32px 24px;
  text-align: center;
}
.page-footer p {
  font-size: 12px;
  color: #9ca3af;
  margin: 0;
}
</style>
