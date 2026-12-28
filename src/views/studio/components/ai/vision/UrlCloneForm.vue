<script setup lang="ts">
/**
 * 网址生成页面表单：URL 前端校验与规范化提示、合规提示（公开页面/不代填凭据/不提交表单/不热链外网）、
 * 结构模式（DOM_ONLY）与视觉模式（DOM_PLUS_VLM）可用性说明、指令输入与提交。
 * 20261228-chenweihua STUDIO-FE-09
 */
import { computed, ref } from 'vue';
import {
  type UrlConfig,
  VISUAL_INSTRUCTION_MAX,
  describeUrlMode,
  validateUrlInput
} from '../../../core/ai/visionTypes';

const props = defineProps<{
  config: UrlConfig;
  busy: boolean;
  instruction: string;
  urlValue: string;
  disabled?: boolean;
  hasResult?: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:url', value: string): void;
  (e: 'update:instruction', value: string): void;
  (e: 'submit'): void;
}>();

const instructionInput = ref<HTMLTextAreaElement | null>(null);
const validation = computed(() => validateUrlInput(props.urlValue, props.config));
const modeInfo = computed(() => describeUrlMode(props.config));
const canSubmit = computed(() => validation.value.ok && props.config.enabled && !props.busy && !props.disabled);
const showValidation = computed(() => props.urlValue.trim().length > 0 && !validation.value.ok);

function onUrlInput(event: Event) {
  const target = event.target as HTMLInputElement | null;
  emit('update:url', target?.value ?? '');
}

function onInstructionInput(event: Event) {
  const target = event.target as HTMLTextAreaElement | null;
  emit('update:instruction', target?.value ?? '');
}

function onSubmit() {
  if (!canSubmit.value) return;
  emit('submit');
}

function focusInstruction() {
  instructionInput.value?.focus();
}

defineExpose({ focusInstruction });
</script>

<template>
  <section class="uf" data-role="url-clone-form">
    <header class="uf__head">
      <strong>网址生成页面</strong>
      <span class="uf__meta">仅支持公开 http/https 页面</span>
    </header>

    <p v-if="!props.config.enabled" class="uf__notice is-warn" data-role="url-disabled">
      当前租户已关闭网址抓取与网页复刻（URL_TENANT_DISABLED），无法发起。
    </p>

    <label class="uf__field">
      <span>页面网址（http/https）</span>
      <input
        class="uf__control"
        type="url"
        inputmode="url"
        autocomplete="off"
        :value="props.urlValue"
        :disabled="props.busy || props.disabled"
        data-role="url-input"
        aria-label="待复刻网页的 http/https 网址"
        placeholder="https://example.com/page"
        @input="onUrlInput"
      />
    </label>
    <p v-if="showValidation" class="uf__error" role="alert" data-role="url-validation">
      {{ validation.message }}（{{ validation.code }}）
    </p>
    <p v-else-if="validation.hint" class="uf__hint" data-role="url-normalized-hint">{{ validation.hint }}</p>

    <div class="uf__compliance" data-role="url-compliance">
      <strong>抓取合规须知</strong>
      <p class="uf__meta">{{ props.config.noticeText }}</p>
      <ul class="uf__list">
        <li>仅抓取公开或已授权页面（只读 GET，遵守 robots.txt），不抓取内网 / 本机 / 元数据地址。</li>
        <li>不代填凭据、不提交表单；需要登录的页面会返回 URL_AUTH_REQUIRED，请改用上传截图方式。</li>
        <li>
          外部图片 / 图标以占位替换（{{ props.config.externalAssetPolicy || 'placeholder-no-hotlink' }}），不热链外网。
        </li>
      </ul>
      <p class="uf__hint" data-role="url-mode-hint">
        {{ modeInfo.modeHint }}
        <span class="uf__mode-tag">{{ props.config.modes.join(' / ') }}</span>
      </p>
      <p class="uf__meta" data-role="url-login-hint">{{ props.config.loginHint }}</p>
    </div>

    <label class="uf__field">
      <span>补充指令（可选，{{ props.instruction.length }}/{{ VISUAL_INSTRUCTION_MAX }}）</span>
      <textarea
        ref="instructionInput"
        class="uf__control uf__textarea"
        rows="3"
        :maxlength="VISUAL_INSTRUCTION_MAX"
        :value="props.instruction"
        :disabled="props.busy || props.disabled"
        data-role="url-instruction-input"
        aria-label="复刻补充指令（例如保留哪些区块或如何调整）"
        placeholder="例如：保留顶部导航与卡片区，按钮文案改为「立即体验」"
        @input="onInstructionInput"
      />
    </label>

    <div class="uf__actions">
      <button
        type="button"
        class="uf__btn is-primary"
        :disabled="!canSubmit"
        data-role="url-clone-submit"
        aria-label="开始抓取网址并生成页面"
        @click="onSubmit"
      >
        {{ props.busy ? '生成中…' : props.hasResult ? '重新生成页面' : '开始生成页面' }}
      </button>
      <span v-if="!validation.ok && props.urlValue.trim()" class="uf__meta" data-role="url-submit-blocked">
        网址未通过前端校验，不会发起请求。
      </span>
    </div>
  </section>
</template>

<style scoped>
.uf {
  border: 1px solid var(--studio-border, #e2e8f0);
  border-radius: 8px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 12px;
  background: var(--studio-surface, #fff);
  color: var(--studio-fg, #0f172a);
}
.uf__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}
.uf__meta {
  margin: 0;
  color: var(--studio-fg-muted, #64748b);
  font-size: 11px;
  word-break: break-word;
}
.uf__field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  color: var(--studio-fg-muted, #64748b);
}
.uf__control {
  width: 100%;
  border: 1px solid var(--studio-border, #e2e8f0);
  border-radius: 6px;
  background: var(--studio-surface, #fff);
  color: var(--studio-fg, #0f172a);
  padding: 6px 8px;
  font: inherit;
  box-sizing: border-box;
}
.uf__textarea {
  resize: vertical;
  min-height: 64px;
}
.uf__error {
  margin: 0;
  color: var(--studio-danger, #dc2626);
  word-break: break-word;
}
.uf__hint {
  margin: 0;
  color: var(--studio-fg-muted, #475569);
  font-size: 11px;
}
.uf__notice.is-warn {
  margin: 0;
  padding: 6px 8px;
  border-radius: 6px;
  border: 1px solid var(--studio-warning, #f59e0b);
  color: var(--studio-warning, #92400e);
}
.uf__compliance {
  border: 1px solid var(--studio-border, #e2e8f0);
  border-radius: 6px;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  background: var(--studio-muted, #f8fafc);
}
.uf__list {
  margin: 0;
  padding-left: 16px;
  color: var(--studio-fg-muted, #64748b);
  font-size: 11px;
  line-height: 1.5;
}
.uf__mode-tag {
  border-radius: 4px;
  padding: 0 4px;
  border: 1px solid var(--studio-border, #e2e8f0);
  background: var(--studio-surface, #fff);
  font-size: 10px;
}
.uf__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.uf__btn {
  border: 1px solid var(--studio-border, #e2e8f0);
  background: var(--studio-surface, #fff);
  color: var(--studio-fg, #0f172a);
  border-radius: 6px;
  padding: 5px 10px;
  font-size: 12px;
  cursor: pointer;
}
.uf__btn.is-primary {
  background: rgb(var(--primary-color));
  border-color: rgb(var(--primary-color));
  color: var(--studio-on-primary, #fff);
}
.uf__btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
