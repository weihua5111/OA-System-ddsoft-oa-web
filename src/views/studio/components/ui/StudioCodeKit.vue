<script setup lang="ts">
/**
 * 20261227-chenweihua（STUDIO-AI-02-B1-WP2）
 * B1 代码 / 文档展示组件渲染器：codeBlock（highlight.js）与 markdown（markdown-it）。
 *
 * 安全：highlightCodeHtml / renderMarkdownHtml 均输出消毒后的 HTML（见 core/ui/markdown.ts），
 * 模板 v-html 仅绑定这两个消毒结果。
 */
import { computed } from 'vue';
import type { ComponentSchema } from '../../types/schema';
import { codeBlockView, markdownView } from '../../core/ui/read';
import { highlightCodeHtml, renderMarkdownHtml } from '../../core/ui/markdown';

const props = defineProps<{
  node: ComponentSchema;
  revision: number;
}>();

defineOptions({ name: 'StudioCodeKit' });

const code = computed(() => {
  void props.revision;
  return codeBlockView(props.node?.props);
});

const highlighted = computed(() => highlightCodeHtml(code.value.code, code.value.language));

const markdown = computed(() => {
  void props.revision;
  return markdownView(props.node?.props);
});

const markdownHtml = computed(() => renderMarkdownHtml(markdown.value.content));
</script>

<template>
  <div class="studio-basic-ui__pane studio-code-kit" :class="`is-${node.type}`" :data-code-language="code.language">
    <template v-if="node.type === 'codeBlock'">
      <div v-if="code.showHeader" class="studio-code-kit__header">
        <span class="studio-code-kit__lang">{{ code.language }}</span>
      </div>
      <pre class="studio-code-kit__pre" :class="{ 'is-wrap': code.wordWrap }">
        <code class="hljs" :class="`language-${highlighted.language}`">
          <!-- eslint-disable-next-line vue/no-v-html, v-html-sanitize/require-sanitized-v-html -- highlightCodeHtml 已消毒/转义 -->
          <span v-html="highlighted.html"></span>
        </code>
      </pre>
    </template>
    <!-- eslint-disable-next-line vue/no-v-html, v-html-sanitize/require-sanitized-v-html -- renderMarkdownHtml 经 markdown-it(html:false)+sanitizeRichTextHtml 消毒 -->
    <div v-else-if="node.type === 'markdown'" class="studio-code-kit__markdown" v-html="markdownHtml" />
  </div>
</template>

<style scoped>
.studio-basic-ui__pane {
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  padding: 4px;
  overflow: hidden;
}

.studio-code-kit {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  color: #1f2937;
  background: rgba(127, 127, 127, 0.08);
  border-radius: 6px;
}

.studio-code-kit__header {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  padding: 4px 10px;
  border-bottom: 1px solid rgba(127, 127, 127, 0.18);
}

.studio-code-kit__lang {
  font-size: 11px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: #6b7280;
}

.studio-code-kit__pre {
  flex: 1 1 auto;
  margin: 0;
  padding: 10px 12px;
  overflow: auto;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  line-height: 1.6;
  white-space: pre;
  tab-size: 2;
}

.studio-code-kit__pre.is-wrap {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.studio-code-kit__pre code {
  font-family: inherit;
}

.studio-code-kit__markdown {
  box-sizing: border-box;
  flex: 1 1 auto;
  height: 100%;
  padding: 8px 12px;
  overflow: auto;
  font-size: 13px;
  line-height: 1.65;
  word-break: break-word;
  background: rgba(127, 127, 127, 0.06);
  border-radius: 6px;
}

.studio-code-kit__markdown :deep(h1),
.studio-code-kit__markdown :deep(h2),
.studio-code-kit__markdown :deep(h3) {
  margin: 0.5em 0 0.35em;
  font-weight: 600;
  line-height: 1.3;
}

.studio-code-kit__markdown :deep(h1) {
  font-size: 20px;
}

.studio-code-kit__markdown :deep(h2) {
  font-size: 17px;
}

.studio-code-kit__markdown :deep(h3) {
  font-size: 15px;
}

.studio-code-kit__markdown :deep(p) {
  margin: 0.4em 0;
}

.studio-code-kit__markdown :deep(ul),
.studio-code-kit__markdown :deep(ol) {
  margin: 0.4em 0;
  padding-left: 1.4em;
}

.studio-code-kit__markdown :deep(a) {
  color: #2563eb;
  text-decoration: underline;
}

.studio-code-kit__markdown :deep(code) {
  padding: 1px 4px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  background: rgba(127, 127, 127, 0.16);
  border-radius: 3px;
}

.studio-code-kit__markdown :deep(pre) {
  margin: 0.5em 0;
  padding: 8px 10px;
  overflow: auto;
  font-size: 12px;
  line-height: 1.55;
  background: rgba(127, 127, 127, 0.14);
  border-radius: 5px;
}

.studio-code-kit__markdown :deep(pre code) {
  padding: 0;
  background: transparent;
}

.studio-code-kit__markdown :deep(table) {
  margin: 0.5em 0;
  border-collapse: collapse;
  font-size: 12px;
}

.studio-code-kit__markdown :deep(th),
.studio-code-kit__markdown :deep(td) {
  padding: 4px 8px;
  border: 1px solid rgba(127, 127, 127, 0.35);
}

.studio-code-kit__markdown :deep(blockquote) {
  margin: 0.45em 0;
  padding: 2px 10px;
  border-left: 3px solid rgba(127, 127, 127, 0.45);
}

.studio-code-kit :deep(.hljs-comment),
.studio-code-kit :deep(.hljs-quote) {
  color: #6b7280;
  font-style: italic;
}

.studio-code-kit :deep(.hljs-keyword),
.studio-code-kit :deep(.hljs-selector-tag),
.studio-code-kit :deep(.hljs-built_in),
.studio-code-kit :deep(.hljs-name),
.studio-code-kit :deep(.hljs-tag) {
  color: #7c3aed;
}

.studio-code-kit :deep(.hljs-string),
.studio-code-kit :deep(.hljs-attr),
.studio-code-kit :deep(.hljs-template-tag) {
  color: #047857;
}

.studio-code-kit :deep(.hljs-number),
.studio-code-kit :deep(.hljs-literal),
.studio-code-kit :deep(.hljs-symbol),
.studio-code-kit :deep(.hljs-meta) {
  color: #b45309;
}

.studio-code-kit :deep(.hljs-title),
.studio-code-kit :deep(.hljs-section),
.studio-code-kit :deep(.hljs-function) {
  color: #1d4ed8;
}

.studio-code-kit :deep(.hljs-type),
.studio-code-kit :deep(.hljs-class) {
  color: #0e7490;
}
</style>
