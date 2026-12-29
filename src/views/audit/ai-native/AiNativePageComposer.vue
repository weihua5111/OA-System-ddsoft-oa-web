<script setup lang="ts">
/**
 * 20261228 任务 D：页面快捷任务 chips（brief/analyze/draft/write）+ 自然语言输入。
 * Enter 发送 / Shift+Enter 换行（兼容中文输入法组字）；运行中禁用发送。
 */
import { computed, nextTick, ref } from 'vue';
import WsIcon from '../workspace/WsIcon.vue';
import type { RoutePageQuickPrompt } from './route-pages';
import { type AiPageLocale, PAGE_COPY, quickPromptLabel } from './page-shell';

const props = defineProps<{
  quickPrompts: RoutePageQuickPrompt[];
  running: boolean;
  runtimeReady: boolean;
  locale: AiPageLocale;
}>();

const emit = defineEmits<{
  (e: 'send', prompt: string): void;
}>();

const draft = ref('');
const textareaRef = ref<HTMLTextAreaElement | null>(null);
const copy = computed(() => PAGE_COPY[props.locale]);
const sendDisabled = computed(() => !draft.value.trim() || props.running || !props.runtimeReady);
const placeholder = computed(() => (props.running ? copy.value.followupPlaceholder : copy.value.inputPlaceholder));

function autoResize() {
  const el = textareaRef.value;
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
}

function submit() {
  const prompt = draft.value.trim();
  if (!prompt || props.running || !props.runtimeReady) return;
  emit('send', prompt);
  draft.value = '';
  nextTick(autoResize);
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    submit();
  }
}

function onQuick(q: RoutePageQuickPrompt) {
  if (props.running || !props.runtimeReady) return;
  emit('send', q.prompt);
}
</script>

<template>
  <section class="anp-composer" data-testid="ai-native-page-composer">
    <div class="anp-composer__chips" role="group" aria-label="quick tasks">
      <button
        v-for="q in quickPrompts"
        :key="q.id"
        type="button"
        class="anp-chip"
        data-testid="ai-native-page-quick"
        :data-quick-id="q.id"
        :disabled="running || !runtimeReady"
        :title="q.prompt"
        @click="onQuick(q)"
      >
        <WsIcon name="sparkles" :size="13" />
        <span>{{ quickPromptLabel(q, locale) }}</span>
      </button>
    </div>
    <div class="anp-composer__box" :class="{ 'anp-composer__box--disabled': !runtimeReady }">
      <textarea
        ref="textareaRef"
        v-model="draft"
        class="anp-composer__input"
        data-testid="ai-native-page-input"
        rows="2"
        :placeholder="placeholder"
        :aria-label="placeholder"
        :disabled="!runtimeReady"
        @input="autoResize"
        @keydown="onKeydown"
      ></textarea>
      <button
        type="button"
        class="anp-composer__send"
        data-testid="ai-native-page-send"
        :disabled="sendDisabled"
        :aria-label="copy.send"
        @click="submit"
      >
        <WsIcon name="send" :size="16" />
      </button>
    </div>
    <p class="anp-composer__hint">Enter ↵ · Shift+Enter</p>
  </section>
</template>

<style scoped>
.anp-composer {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 16px;
  border: 1px solid var(--pv-border, #e3e8f0);
  border-radius: 12px;
  background: var(--pv-surface, #fff);
  box-sizing: border-box;
}
.anp-composer__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.anp-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid var(--pv-border, #cbd5e1);
  background: var(--pv-bg, #f8fafc);
  color: var(--pv-text-secondary, #475569);
  font-size: 12px;
  line-height: 1;
  cursor: pointer;
  white-space: nowrap;
  transition:
    border-color 0.15s ease,
    color 0.15s ease,
    background 0.15s ease;
}
.anp-chip:hover:not(:disabled) {
  border-color: var(--pv-primary, #2563eb);
  color: var(--pv-primary, #2563eb);
  background: color-mix(in srgb, var(--pv-primary, #2563eb) 7%, var(--pv-surface, #fff));
}
.anp-chip:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.anp-composer__box {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  padding: 8px 8px 8px 12px;
  border: 1px solid var(--pv-border, #cbd5e1);
  border-radius: 12px;
  background: var(--pv-bg, #f8fafc);
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease;
}
.anp-composer__box:focus-within {
  border-color: var(--pv-primary, #2563eb);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--pv-primary, #2563eb) 13%, transparent);
}
.anp-composer__box--disabled {
  opacity: 0.6;
}
.anp-composer__input {
  flex: 1 1 auto;
  min-width: 0;
  max-height: 160px;
  border: none;
  outline: none;
  resize: none;
  background: transparent;
  font-family: inherit;
  font-size: 13px;
  line-height: 1.6;
  color: var(--pv-text, #1f2937);
  padding: 4px 0;
}
.anp-composer__input::placeholder {
  color: var(--pv-text-secondary, #94a3b8);
}
.anp-composer__send {
  flex: 0 0 34px;
  width: 34px;
  height: 34px;
  border: none;
  border-radius: 10px;
  background: var(--pv-primary, #2563eb);
  color: #fff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.anp-composer__send:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.anp-composer__hint {
  margin: 0;
  padding: 0 4px;
  font-size: 11px;
  color: var(--pv-text-secondary, #94a3b8);
}
@media (max-width: 767px) {
  .anp-composer {
    padding: 12px;
  }
  .anp-chip {
    height: 28px;
    padding: 0 10px;
    font-size: 11px;
  }
}
html.dark .anp-composer__input {
  color: var(--pv-text, #e2e8f0);
}
</style>
