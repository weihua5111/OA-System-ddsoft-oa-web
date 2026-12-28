<script setup lang="ts">
/**
 * 工作台起点表单（STUDIO-FE-04）：新建项目 / 新建页面 / 编辑当前页、模型选择、需求输入、
 * 「帮助我描述」示例提示、模板/Block 起点素材、多轮会话信息与生成/停止。
 * 20261228-chenweihua STUDIO-FE-04
 */
import { computed } from 'vue';
import type { AiProviderSummary } from '../../core/ai/types';
import type { StudioProjectType } from '../../repository/types';
import { MAX_PROMPT_LENGTH } from '../../core/ai/generationTypes';
import {
  PROJECT_TYPE_OPTIONS,
  WORKBENCH_EXAMPLES,
  WORKBENCH_MODE_OPTIONS,
  type WorkbenchMode
} from '../../core/ai/workbenchPresets';
import type { PageOption, ProjectOption } from './useGenerationWorkbench';

const props = defineProps<{
  mode: WorkbenchMode;
  models: AiProviderSummary[];
  /** 20261228-chenweihua：模型列表加载中（与「未配置可用 AI 模型」区分） */
  modelsLoading?: boolean;
  modelsError?: string;
  modelKey: string;
  prompt: string;
  projectName: string;
  projectType: StudioProjectType;
  templateId: string;
  blockId: string;
  projectOptions: ProjectOption[];
  pageOptions: PageOption[];
  selectedProjectId: string;
  currentProjectId: string;
  currentPageName: string;
  sessionId: string;
  sessionTurn: number;
  busy: boolean;
  unavailable: boolean;
  modeHint: string;
  visualKind?: '' | 'image' | 'url';
}>();

const emit = defineEmits<{
  (e: 'update:mode', value: WorkbenchMode): void;
  (e: 'selectVisual', value: 'image' | 'url'): void;
  (e: 'update:modelKey', value: string): void;
  (e: 'update:prompt', value: string): void;
  (e: 'update:projectName', value: string): void;
  (e: 'update:projectType', value: StudioProjectType): void;
  (e: 'update:templateId', value: string): void;
  (e: 'update:blockId', value: string): void;
  (e: 'update:selectedProjectId', value: string): void;
  (e: 'generate'): void;
  (e: 'stop'): void;
  (e: 'newSession'): void;
  (e: 'useExample', prompt: string): void;
  (e: 'retryModels'): void;
}>();

const generateDisabled = computed(
  () => props.busy || props.modelsLoading === true || props.unavailable || !props.prompt.trim()
);
const effectiveProjectId = computed(() => props.selectedProjectId || props.currentProjectId);

function onInput(emitter: (value: string) => void, event: Event) {
  const target = event.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null;
  if (target) emitter(target.value);
}

function onMode(value: WorkbenchMode) {
  emit('update:mode', value);
}

function onProjectTypeChange(event: Event) {
  const target = event.target as HTMLSelectElement | null;
  const matched = PROJECT_TYPE_OPTIONS.find(item => item.value === target?.value);
  emit('update:projectType', matched ? matched.value : 'proto');
}
</script>

<template>
  <section class="wb-start" data-role="workbench-start-form">
    <div class="wb-start__modes" role="group" aria-label="生成起点">
      <button
        v-for="option in WORKBENCH_MODE_OPTIONS"
        :key="option.value"
        type="button"
        class="wb-start__mode"
        :class="{ 'is-active': !props.visualKind && props.mode === option.value }"
        :disabled="props.busy"
        :data-mode="option.value"
        @click="onMode(option.value)"
      >
        {{ option.label }}
      </button>
      <button
        type="button"
        class="wb-start__mode"
        :class="{ 'is-active': props.visualKind === 'image' }"
        :disabled="props.busy"
        data-mode="CLONE_IMAGE"
        data-role="visual-image-entry"
        @click="emit('selectVisual', 'image')"
      >
        图片生成页面
      </button>
      <button
        type="button"
        class="wb-start__mode"
        :class="{ 'is-active': props.visualKind === 'url' }"
        :disabled="props.busy"
        data-mode="CLONE_URL"
        data-role="visual-url-entry"
        @click="emit('selectVisual', 'url')"
      >
        网址生成页面
      </button>
    </div>
    <template v-if="!props.visualKind">
      <p class="wb-start__hint">{{ props.modeHint }}</p>

      <p v-if="props.mode === 'EDIT_PAGE'" class="wb-start__meta" data-role="current-page">
        当前页：{{ props.currentPageName || '未打开页面'
        }}{{ props.currentProjectId ? ` · 项目 ${props.currentProjectId}` : '' }}
      </p>

      <template v-if="props.mode === 'CREATE_PAGE'">
        <label class="wb-start__field">
          <span>目标项目</span>
          <select
            class="wb-start__control"
            :value="effectiveProjectId"
            :disabled="props.busy"
            data-role="project-select"
            @change="onInput(v => emit('update:selectedProjectId', v), $event)"
          >
            <option v-if="!props.projectOptions.length" :value="effectiveProjectId">
              {{ effectiveProjectId || '（无可选项目）' }}
            </option>
            <option v-for="item in props.projectOptions" :key="item.id" :value="item.id">{{ item.name }}</option>
          </select>
        </label>
        <p class="wb-start__meta">该项目当前共 {{ props.pageOptions.length }} 页（新建页面不会覆盖既有页面）。</p>
      </template>

      <template v-if="props.mode === 'CREATE_PROJECT'">
        <div class="wb-start__row">
          <label class="wb-start__field">
            <span>新项目名称</span>
            <input
              class="wb-start__control"
              type="text"
              :value="props.projectName"
              :disabled="props.busy"
              data-role="project-name-input"
              placeholder="例如：客户回访管理"
              @input="onInput(v => emit('update:projectName', v), $event)"
            />
          </label>
          <label class="wb-start__field">
            <span>项目类型</span>
            <select
              class="wb-start__control"
              :value="props.projectType"
              :disabled="props.busy"
              data-role="project-type-select"
              @change="onProjectTypeChange($event)"
            >
              <option v-for="item in PROJECT_TYPE_OPTIONS" :key="item.value" :value="item.value">
                {{ item.label }}
              </option>
            </select>
          </label>
        </div>
      </template>

      <template v-if="props.mode !== 'EDIT_PAGE'">
        <div class="wb-start__row">
          <label class="wb-start__field">
            <span>模板起点（可选 templateId）</span>
            <input
              class="wb-start__control"
              type="text"
              :value="props.templateId"
              :disabled="props.busy"
              data-role="template-input"
              placeholder="留空则由 AI 从零设计"
              @input="onInput(v => emit('update:templateId', v), $event)"
            />
          </label>
          <label class="wb-start__field">
            <span>Block 起点（可选 blockId）</span>
            <input
              class="wb-start__control"
              type="text"
              :value="props.blockId"
              :disabled="props.busy"
              data-role="block-input"
              placeholder="留空则不注入 Block"
              @input="onInput(v => emit('update:blockId', v), $event)"
            />
          </label>
        </div>
      </template>

      <label class="wb-start__field">
        <span>模型</span>
        <select
          class="wb-start__control"
          :value="props.modelKey"
          :disabled="props.busy || props.modelsLoading === true || props.models.length === 0"
          data-role="model-select"
          @change="onInput(v => emit('update:modelKey', v), $event)"
        >
          <option v-if="props.models.length === 0" value="">
            {{ props.modelsLoading ? '模型加载中…' : '暂无可用模型' }}
          </option>
          <option v-for="item in props.models" :key="item.id" :value="item.id">
            {{ item.name }} · {{ item.model }}
          </option>
        </select>
      </label>
      <p v-if="props.modelsLoading" class="wb-start__notice" data-role="model-loading" role="status">
        正在加载可用 AI 模型…
      </p>
      <p v-else-if="props.modelsError" class="wb-start__notice" data-role="model-load-error" role="alert">
        AI 模型列表加载失败：{{ props.modelsError }}
        <button type="button" class="wb-btn" data-role="retry-models" @click="emit('retryModels')">重试</button>
      </p>
      <p v-else-if="props.unavailable" class="wb-start__notice" data-role="model-unavailable">
        未配置可用 AI 模型。点击右上角齿轮新增 OpenAI 兼容 / Anthropic 配置，或通过环境变量启用默认模型。
      </p>

      <label class="wb-start__field">
        <span>需求描述（{{ props.prompt.length }}/{{ MAX_PROMPT_LENGTH }}）</span>
        <textarea
          class="wb-start__textarea"
          rows="5"
          :value="props.prompt"
          :maxlength="MAX_PROMPT_LENGTH"
          :disabled="props.busy"
          data-role="prompt-input"
          placeholder="例如：生成一个登录页，含标题、账号密码输入框和主按钮"
          @input="onInput(v => emit('update:prompt', v), $event)"
        />
      </label>

      <details class="wb-start__examples" data-role="workbench-examples">
        <summary>帮助我描述（{{ WORKBENCH_EXAMPLES.length }} 个示例提示）</summary>
        <div class="wb-start__example-list">
          <button
            v-for="example in WORKBENCH_EXAMPLES"
            :key="example.id"
            type="button"
            class="wb-start__example"
            :disabled="props.busy"
            data-role="example-option"
            :title="example.prompt"
            @click="emit('useExample', example.prompt)"
          >
            {{ example.label }}
          </button>
        </div>
      </details>

      <div class="wb-start__actions">
        <button
          type="button"
          class="wb-btn is-primary"
          :disabled="generateDisabled"
          data-role="generate"
          @click="emit('generate')"
        >
          {{ props.busy ? '生成中…' : '生成' }}
        </button>
        <button v-if="props.busy" type="button" class="wb-btn" data-role="stop" @click="emit('stop')">停止</button>
        <button type="button" class="wb-btn" data-role="new-session" :disabled="props.busy" @click="emit('newSession')">
          新会话
        </button>
        <span v-if="props.sessionId" class="wb-start__meta" data-role="session-info">
          多轮会话：已完成 {{ props.sessionTurn }} 轮
        </span>
      </div>
    </template>
  </section>
</template>

<style scoped>
.wb-start {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 12px;
}
.wb-start__modes {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}
.wb-start__mode {
  border: 1px solid var(--studio-border, #e2e8f0);
  background: var(--studio-surface, #fff);
  color: var(--studio-fg, #0f172a);
  border-radius: 6px;
  padding: 6px 4px;
  font-size: 12px;
  cursor: pointer;
}
.wb-start__mode.is-active {
  border-color: rgb(var(--primary-color));
  color: rgb(var(--primary-color));
  font-weight: 600;
}
.wb-start__row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.wb-start__field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  color: var(--studio-fg-muted, #64748b);
}
.wb-start__control,
.wb-start__textarea {
  width: 100%;
  border: 1px solid var(--studio-border, #e2e8f0);
  border-radius: 6px;
  background: var(--studio-surface, #fff);
  color: var(--studio-fg, #0f172a);
  padding: 6px 8px;
  font: inherit;
  box-sizing: border-box;
}
.wb-start__textarea {
  resize: vertical;
  min-height: 96px;
}
.wb-start__hint,
.wb-start__meta {
  margin: 0;
  color: var(--studio-fg-muted, #64748b);
  font-size: 11px;
}
.wb-start__notice {
  margin: 0;
  padding: 6px 8px;
  border-radius: 6px;
  background: #fffbeb;
  color: #92400e;
}
.wb-start__examples summary {
  cursor: pointer;
  color: var(--studio-fg-muted, #64748b);
}
.wb-start__example-list {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  padding-top: 6px;
}
.wb-start__example {
  border: 1px solid var(--studio-border, #e2e8f0);
  background: var(--studio-surface, #fff);
  color: var(--studio-fg, #0f172a);
  border-radius: 999px;
  padding: 2px 8px;
  font-size: 11px;
  cursor: pointer;
}
.wb-start__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.wb-btn {
  border: 1px solid var(--studio-border, #e2e8f0);
  background: var(--studio-surface, #fff);
  color: var(--studio-fg, #0f172a);
  border-radius: 6px;
  padding: 6px 10px;
  font-size: 12px;
  cursor: pointer;
}
.wb-btn.is-primary {
  background: rgb(var(--primary-color));
  border-color: rgb(var(--primary-color));
  color: #fff;
}
.wb-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
