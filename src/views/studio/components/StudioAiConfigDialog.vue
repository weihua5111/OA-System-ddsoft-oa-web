<script setup lang="ts">
/**
 * Studio AI 模型配置：列表、新增、编辑、启用、测试连接。
 * 从 AI 助手面板右上角打开；密钥仅提交给后端，不回显明文。
 * 开发日期：2026-09-24
 * 作者：chenweihua
 */

import { computed, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useFocusTrap } from '../composables/useFocusTrap';
import { usePrefsStore } from '../stores';
import {
  createStudioAiProvider,
  deleteStudioAiProvider,
  fetchStudioAiProviders,
  setStudioAiProviderEnabled,
  testStudioAiProvider,
  updateStudioAiProvider
} from '../repository/remote/studioAiHttp';
import { AI_PROVIDER_PRESETS, type AiProviderPreset } from '../core/ai/providerPresets';
import type { AiProviderConfigView, AiProviderType, AiProviderUpsertRequest } from '../core/ai/types';

const props = defineProps<{ open: boolean }>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'saved'): void;
}>();

defineOptions({ name: 'StudioAiConfigDialog' });

const prefs = usePrefsStore();
const { resolvedTheme } = storeToRefs(prefs);

const panelRef = ref<HTMLElement | null>(null);
const openRef = computed(() => props.open);
useFocusTrap(panelRef, openRef);

const loading = ref(false);
const saving = ref(false);
const testingId = ref('');
const pendingDeleteId = ref('');
const error = ref('');
const notice = ref('');
const providers = ref<AiProviderConfigView[]>([]);
const editing = ref<AiProviderConfigView | null>(null);
const creating = ref(false);

const form = ref({
  name: '',
  providerType: 'OPENAI_COMPATIBLE' as AiProviderType,
  baseUrl: '',
  model: '',
  apiKey: '',
  enabled: true,
  timeoutSeconds: 60,
  maxOutputTokens: 4096,
  maxConcurrent: 2
});

const providerTypeLabel: Record<AiProviderType, string> = {
  OPENAI_COMPATIBLE: 'OpenAI 兼容',
  ANTHROPIC: 'Anthropic'
};

/** 套用快速预设并进入新增表单 */
function applyPreset(preset: AiProviderPreset) {
  creating.value = true;
  editing.value = null;
  form.value = {
    name: preset.name,
    providerType: preset.providerType,
    baseUrl: preset.baseUrl,
    model: preset.model,
    apiKey: '',
    enabled: true,
    timeoutSeconds: 60,
    maxOutputTokens: 4096,
    maxConcurrent: 2
  };
  notice.value = `${preset.quotaHint}。请填入对应平台 API Key 后保存。`;
  error.value = '';
}

watch(
  () => props.open,
  open => {
    if (!open) return;
    error.value = '';
    notice.value = '';
    editing.value = null;
    creating.value = false;
    loadProviders();
  }
);

async function loadProviders() {
  loading.value = true;
  error.value = '';
  try {
    providers.value = await fetchStudioAiProviders();
  } catch (e) {
    const raw = e instanceof Error ? e.message : String(e);
    error.value = raw.includes('backend request error')
      ? '无法连接后端，请确认服务已启动并已登录'
      : raw || '加载配置失败';
    providers.value = [];
  } finally {
    loading.value = false;
  }
}

function resetForm() {
  form.value = {
    name: '',
    providerType: 'OPENAI_COMPATIBLE',
    baseUrl: '',
    model: 'gpt-4o-mini',
    apiKey: '',
    enabled: true,
    timeoutSeconds: 60,
    maxOutputTokens: 4096,
    maxConcurrent: 2
  };
}

function onCreate() {
  creating.value = true;
  editing.value = null;
  resetForm();
  notice.value = '';
  error.value = '';
}

function onEdit(item: AiProviderConfigView) {
  if (item.envDefault) return;
  creating.value = false;
  editing.value = item;
  form.value = {
    name: item.name,
    providerType: item.type,
    baseUrl: item.baseUrl ?? '',
    model: item.model,
    apiKey: '',
    enabled: item.enabled,
    timeoutSeconds: item.timeoutSeconds,
    maxOutputTokens: item.maxOutputTokens,
    maxConcurrent: item.maxConcurrent
  };
  notice.value = '';
  error.value = '';
}

function onCancelForm() {
  creating.value = false;
  editing.value = null;
  error.value = '';
}

function buildPayload(): AiProviderUpsertRequest {
  return {
    name: form.value.name.trim(),
    providerType: form.value.providerType,
    baseUrl: form.value.baseUrl.trim() || undefined,
    model: form.value.model.trim(),
    apiKey: form.value.apiKey.trim() || undefined,
    enabled: form.value.enabled,
    timeoutSeconds: form.value.timeoutSeconds,
    maxOutputTokens: form.value.maxOutputTokens,
    maxConcurrent: form.value.maxConcurrent
  };
}

async function onSave() {
  if (!form.value.name.trim() || !form.value.model.trim()) {
    error.value = '名称与模型不能为空';
    return;
  }
  if (creating.value && !form.value.apiKey.trim()) {
    error.value = '新增配置需填写 API Key';
    return;
  }

  saving.value = true;
  error.value = '';
  notice.value = '';
  try {
    const payload = buildPayload();
    if (creating.value) {
      await createStudioAiProvider(payload);
      notice.value = '已新增 AI 配置';
    } else if (editing.value) {
      await updateStudioAiProvider(editing.value.id, payload);
      notice.value = '已保存 AI 配置';
    }
    creating.value = false;
    editing.value = null;
    await loadProviders();
    emit('saved');
  } catch (e) {
    error.value = e instanceof Error ? e.message : '保存失败';
  } finally {
    saving.value = false;
  }
}

async function onToggleEnabled(item: AiProviderConfigView) {
  if (item.envDefault) {
    error.value = '环境变量默认配置请在服务端配置文件中切换';
    return;
  }
  error.value = '';
  try {
    await setStudioAiProviderEnabled(item.id, !item.enabled);
    await loadProviders();
    emit('saved');
  } catch (e) {
    error.value = e instanceof Error ? e.message : '切换启用状态失败';
  }
}

async function onTest(item: AiProviderConfigView) {
  testingId.value = item.id;
  error.value = '';
  notice.value = '';
  try {
    const reply = await testStudioAiProvider(item.id);
    notice.value = `${item.name} 连接成功：${reply}`;
  } catch (e) {
    error.value = e instanceof Error ? e.message : '连接测试失败';
  } finally {
    testingId.value = '';
  }
}

async function onDelete(item: AiProviderConfigView) {
  if (item.envDefault) return;
  if (pendingDeleteId.value !== item.id) {
    pendingDeleteId.value = item.id;
    notice.value = `再次点击删除以确认移除「${item.name}」`;
    return;
  }
  error.value = '';
  notice.value = '';
  pendingDeleteId.value = '';
  try {
    await deleteStudioAiProvider(item.id);
    if (editing.value?.id === item.id) onCancelForm();
    await loadProviders();
    emit('saved');
  } catch (e) {
    error.value = e instanceof Error ? e.message : '删除失败';
  }
}

function close() {
  emit('close');
}

function onOverlayClick(event: MouseEvent) {
  if (event.target === event.currentTarget) close();
}

function onOverlayKeydown(event: KeyboardEvent) {
  if (event.code === 'Escape') {
    event.preventDefault();
    event.stopPropagation();
    close();
  }
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="studio-cheat-sheet"
      :data-theme="resolvedTheme"
      role="presentation"
      @click="onOverlayClick"
      @keydown="onOverlayKeydown"
    >
      <div
        ref="panelRef"
        class="studio-cheat-sheet__panel studio-ai-config"
        role="dialog"
        aria-modal="true"
        aria-label="AI 模型配置"
        @click.stop
      >
        <header class="studio-ai-config__head">
          <h2>AI 模型配置</h2>
          <button type="button" class="studio-icon-btn" aria-label="关闭" @click="close">
            <span class="i-lucide-x" />
          </button>
        </header>

        <div class="studio-ai-config__body">
          <p class="studio-ai-config__sub">
            支持 OpenAI 兼容协议：GPT、DeepSeek、通义千问、智谱、Kimi、SiliconFlow、Ollama 等；Anthropic 需单独选协议。
            多数国内平台新用户有试用额度，Ollama 本地完全免费。API Key 仅保存在后端，此处不回显明文。
          </p>

          <p v-if="error" class="studio-ai-config__error">{{ error }}</p>
          <p v-if="notice" class="studio-ai-config__notice">{{ notice }}</p>

          <section v-if="creating" class="studio-ai-config__presets">
            <h3 class="studio-ai-config__section-title">快速预设（国内常用 / 可试用）</h3>
            <div class="studio-ai-config__preset-grid">
              <button
                v-for="preset in AI_PROVIDER_PRESETS"
                :key="preset.id"
                type="button"
                class="studio-ai-config__preset"
                :title="preset.quotaHint"
                @click="applyPreset(preset)"
              >
                <strong>{{ preset.name }}</strong>
                <span>{{ preset.model }}</span>
              </button>
            </div>
          </section>

          <template v-if="creating || editing">
            <h3 class="studio-ai-config__section-title">{{ creating ? '新增配置' : '编辑配置' }}</h3>
            <div class="studio-ai-config__form">
              <label class="studio-ai-config__field">
                <span>名称</span>
                <input
                  v-model="form.name"
                  class="studio-ai-config__input"
                  type="text"
                  placeholder="例如：公司 OpenAI"
                />
              </label>

              <label class="studio-ai-config__field">
                <span>协议</span>
                <select v-model="form.providerType" class="studio-ai-config__input">
                  <option value="OPENAI_COMPATIBLE">OpenAI 兼容（GPT / 国内主流）</option>
                  <option value="ANTHROPIC">Anthropic</option>
                </select>
              </label>

              <label class="studio-ai-config__field">
                <span>Base URL</span>
                <input
                  v-model="form.baseUrl"
                  class="studio-ai-config__input"
                  type="text"
                  placeholder="留空用默认；本地 Ollama 如 http://localhost:11434/v1"
                />
              </label>

              <label class="studio-ai-config__field">
                <span>模型</span>
                <input
                  v-model="form.model"
                  class="studio-ai-config__input"
                  type="text"
                  placeholder="gpt-4o-mini / claude-3-5-sonnet-latest"
                />
              </label>

              <label class="studio-ai-config__field">
                <span>API Key {{ editing ? '（留空不修改）' : '' }}</span>
                <input
                  v-model="form.apiKey"
                  class="studio-ai-config__input"
                  type="password"
                  autocomplete="new-password"
                  :placeholder="editing?.apiKeyConfigured ? '已配置，留空保持不变' : 'sk-...'"
                />
              </label>

              <div class="studio-ai-config__form-row">
                <label class="studio-ai-config__field">
                  <span>超时（秒）</span>
                  <input
                    v-model.number="form.timeoutSeconds"
                    class="studio-ai-config__input"
                    type="number"
                    min="5"
                    max="300"
                  />
                </label>
                <label class="studio-ai-config__field">
                  <span>最大输出 Token</span>
                  <input
                    v-model.number="form.maxOutputTokens"
                    class="studio-ai-config__input"
                    type="number"
                    min="128"
                    max="32768"
                  />
                </label>
                <label class="studio-ai-config__field">
                  <span>并发上限</span>
                  <input
                    v-model.number="form.maxConcurrent"
                    class="studio-ai-config__input"
                    type="number"
                    min="1"
                    max="32"
                  />
                </label>
              </div>

              <label class="studio-ai-config__check">
                <input v-model="form.enabled" type="checkbox" />
                启用
              </label>

              <div class="studio-ai-config__actions">
                <button type="button" class="studio-ai-config__btn is-primary" :disabled="saving" @click="onSave">
                  {{ saving ? '保存中…' : '保存' }}
                </button>
                <button type="button" class="studio-ai-config__btn" :disabled="saving" @click="onCancelForm">
                  取消
                </button>
              </div>
            </div>
          </template>

          <template v-else>
            <section class="studio-ai-config__presets">
              <h3 class="studio-ai-config__section-title">快速添加</h3>
              <div class="studio-ai-config__preset-grid">
                <button
                  v-for="preset in AI_PROVIDER_PRESETS"
                  :key="preset.id"
                  type="button"
                  class="studio-ai-config__preset"
                  :title="preset.quotaHint"
                  @click="applyPreset(preset)"
                >
                  <strong>{{ preset.name }}</strong>
                  <span>{{ preset.quotaHint }}</span>
                </button>
              </div>
            </section>

            <div class="studio-ai-config__toolbar">
              <button type="button" class="studio-ai-config__btn is-primary" @click="onCreate">
                <span class="i-lucide-plus" />
                新增
              </button>
              <button type="button" class="studio-ai-config__btn" :disabled="loading" @click="loadProviders">
                刷新
              </button>
            </div>

            <p v-if="loading" class="studio-ai-config__hint">加载中…</p>
            <p v-else-if="providers.length === 0" class="studio-ai-config__hint">暂无配置，请新增或检查后端服务。</p>

            <ul v-else class="studio-ai-config__list">
              <li v-for="item in providers" :key="item.id" class="studio-ai-config__item">
                <div class="studio-ai-config__row-main">
                  <strong>{{ item.name }}</strong>
                  <span class="studio-ai-config__meta">
                    {{ providerTypeLabel[item.type] }} · {{ item.model }}
                    <template v-if="item.envDefault">· 环境变量</template>
                    <template v-else-if="item.apiKeyConfigured">· 已配 Key</template>
                  </span>
                </div>
                <div class="studio-ai-config__row-actions">
                  <button
                    type="button"
                    class="studio-ai-config__chip"
                    :class="{ 'is-on': item.enabled }"
                    :title="item.envDefault ? '环境变量配置' : item.enabled ? '点击停用' : '点击启用'"
                    @click="onToggleEnabled(item)"
                  >
                    {{ item.enabled ? '启用' : '停用' }}
                  </button>
                  <button
                    type="button"
                    class="studio-icon-btn"
                    title="测试连接"
                    :disabled="testingId === item.id"
                    @click="onTest(item)"
                  >
                    <span class="i-lucide-plug" />
                  </button>
                  <button
                    v-if="!item.envDefault"
                    type="button"
                    class="studio-icon-btn"
                    title="编辑"
                    @click="onEdit(item)"
                  >
                    <span class="i-lucide-pencil" />
                  </button>
                  <button
                    v-if="!item.envDefault"
                    type="button"
                    class="studio-icon-btn"
                    :class="{ 'is-danger': pendingDeleteId === item.id }"
                    :title="pendingDeleteId === item.id ? '再次点击确认删除' : '删除'"
                    @click="onDelete(item)"
                  >
                    <span class="i-lucide-trash-2" />
                  </button>
                </div>
              </li>
            </ul>
          </template>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
/* 对齐 ShareDialog：面板内边距 + 可滚动内容区 */
.studio-ai-config {
  width: min(520px, calc(100vw - 32px));
  max-height: min(80vh, 720px);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.studio-ai-config__head {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 16px 18px 12px;
  border-bottom: 1px solid var(--st-border, rgb(15 23 42 / 12%));
}

.studio-ai-config__head h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}

.studio-ai-config__body {
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
  padding: 14px 18px 18px;
}

.studio-ai-config__sub,
.studio-ai-config__hint {
  margin: 0 0 14px;
  font-size: 12px;
  color: var(--st-text-secondary, #64748b);
  line-height: 1.55;
}

.studio-ai-config__error {
  margin: 0 0 12px;
  padding: 8px 10px;
  font-size: 12px;
  line-height: 1.5;
  color: #dc2626;
  background: rgb(220 38 38 / 6%);
  border: 1px solid rgb(220 38 38 / 18%);
  border-radius: 6px;
}

.studio-ai-config__notice {
  margin: 0 0 12px;
  padding: 8px 10px;
  font-size: 12px;
  line-height: 1.5;
  color: #059669;
  background: rgb(5 150 105 / 6%);
  border: 1px solid rgb(5 150 105 / 18%);
  border-radius: 6px;
}

.studio-ai-config__section-title {
  margin: 0 0 12px;
  font-size: 13px;
  font-weight: 600;
}

.studio-ai-config__presets {
  margin-bottom: 14px;
}

.studio-ai-config__preset-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.studio-ai-config__preset {
  display: flex;
  flex-direction: column;
  gap: 4px;
  align-items: flex-start;
  padding: 10px 12px;
  text-align: left;
  border: 1px solid var(--st-border, rgb(15 23 42 / 12%));
  border-radius: 8px;
  background: var(--st-surface-2, rgb(15 23 42 / 2%));
  cursor: pointer;
}

.studio-ai-config__preset:hover {
  border-color: #93c5fd;
  background: rgb(37 99 235 / 4%);
}

.studio-ai-config__preset strong {
  font-size: 12px;
  font-weight: 600;
}

.studio-ai-config__preset span {
  font-size: 11px;
  line-height: 1.45;
  color: var(--st-text-secondary, #64748b);
}

.studio-ai-config__toolbar {
  display: flex;
  gap: 8px;
  margin-bottom: 14px;
}

.studio-ai-config__form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.studio-ai-config__form-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.studio-ai-config__field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  /* 20261022-chenweihua：改用已定义的令牌 --st-dialog-fg-muted。
     原写法 var(--st-fg-muted, #64748b) 的变量名从未被定义过，回退值 #64748b 永远生效 ——
     暗色下这行灰色说明文字压在深色底上几乎看不见。现在令牌有明暗两套取值。 */
  color: var(--st-dialog-fg-muted);
}

.studio-ai-config__input {
  width: 100%;
  border: 1px solid var(--st-border, #e2e8f0);
  border-radius: 6px;
  background: var(--st-surface);
  color: var(--st-dialog-fg);
  padding: 6px 8px;
  font: inherit;
}

.studio-ai-config__check {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
}

.studio-ai-config__actions {
  display: flex;
  gap: 8px;
  margin-top: 4px;
}

.studio-ai-config__btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: 1px solid var(--st-border, #e2e8f0);
  background: var(--st-surface, #fff);
  border-radius: 6px;
  padding: 6px 10px;
  font-size: 12px;
  cursor: pointer;
}

.studio-ai-config__btn.is-primary {
  background: #2563eb;
  border-color: #2563eb;
  color: #fff;
}

.studio-ai-config__btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.studio-ai-config__list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.studio-ai-config__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border: 1px solid var(--st-border, rgb(15 23 42 / 12%));
  border-radius: 8px;
  background: var(--st-surface-2, rgb(15 23 42 / 2%));
}

.studio-ai-config__item .studio-ai-config__row-main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
}

.studio-ai-config__item .studio-ai-config__row-main strong {
  font-size: 13px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.studio-ai-config__meta {
  color: var(--st-text-secondary, #64748b);
  font-size: 11px;
  line-height: 1.45;
}

.studio-ai-config__row-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: none;
}

.studio-ai-config__chip {
  border: 1px solid var(--st-border, #e2e8f0);
  background: var(--st-muted, #f8fafc);
  border-radius: 999px;
  padding: 2px 8px;
  font-size: 11px;
  cursor: pointer;
}

.studio-ai-config__chip.is-on {
  background: #dbeafe;
  border-color: #93c5fd;
  color: #1d4ed8;
}

.studio-ai-config__row-actions .studio-icon-btn.is-danger {
  color: #dc2626;
}
</style>
