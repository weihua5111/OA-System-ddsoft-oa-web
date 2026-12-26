<script setup lang="ts">
/**
 * 20261013-chenweihua: CodeMirror 6 编辑器内核（FE4.1）
 *
 * <p>背景：`codemirror@6.65.7` 早已在 package.json 里躺着，但 `SqlEditor.vue`
 * 用的是原生 `<textarea>` —— 等于白装。本组件是真正把 CodeMirror 接上的那层。</p>
 *
 * <p>为什么单独拆一个组件而不是直接改 SqlEditor.vue：</p>
 * <ul>
 *   <li>SqlEditor.vue 已 506 行，是「工具栏 + 状态栏 + 大小写/格式化」的组合壳，
 *       再塞 EditorView 生命周期会突破《规范》§4.2 的 500 行上限</li>
 *   <li>CodeMirror 生命周期的坑（销毁、外部值同步防回环）值得独立成文件独立测</li>
 * </ul>
 */
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { Compartment, EditorState, type Extension } from '@codemirror/state';
import { EditorView, placeholder as cmPlaceholder, highlightActiveLine, keymap, lineNumbers } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { highlightSelectionMatches, searchKeymap } from '@codemirror/search';
import { type CompletionContext, autocompletion, completionKeymap } from '@codemirror/autocomplete';
import { sql } from '@codemirror/lang-sql';

const props = withDefaults(defineProps<Props>(), {
  readonly: false,
  placeholder: '请输入 SQL 语句...',
  minHeight: '200px',
  maxHeight: '400px'
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
  (e: 'execute'): void;
  (e: 'format'): void;
}>();

/**
 * SQL 关键字补全源
 *
 * <p>CodeMirror 的 `autocompletion()` 默认只认语言包里声明的关键字，
 * PostgreSQL 的 DDL 关键字（VACUUM/ANALYZE/ON CONFLICT…）不在其中，
 * 所以这里补一个显式源 —— 这也是原生 textarea 时代做不到的事。</p>
 */
const SQL_KEYWORDS = [
  'SELECT',
  'FROM',
  'WHERE',
  'AND',
  'OR',
  'NOT',
  'IN',
  'LIKE',
  'BETWEEN',
  'IS',
  'JOIN',
  'LEFT',
  'RIGHT',
  'INNER',
  'OUTER',
  'FULL',
  'CROSS',
  'ON',
  'USING',
  'GROUP',
  'BY',
  'HAVING',
  'ORDER',
  'ASC',
  'DESC',
  'LIMIT',
  'OFFSET',
  'FETCH',
  'INSERT',
  'INTO',
  'VALUES',
  'RETURNING',
  'ON CONFLICT',
  'DO UPDATE',
  'UPDATE',
  'SET',
  'DELETE',
  'MERGE',
  'CREATE',
  'ALTER',
  'DROP',
  'TABLE',
  'INDEX',
  'VIEW',
  'SEQUENCE',
  'SCHEMA',
  'DATABASE',
  'PRIMARY',
  'KEY',
  'FOREIGN',
  'REFERENCES',
  'UNIQUE',
  'CHECK',
  'CONSTRAINT',
  'DEFAULT',
  'CASCADE',
  'RESTRICT',
  'ADD',
  'NULL',
  'TRUE',
  'FALSE',
  'DISTINCT',
  'ALL',
  'UNION',
  'EXCEPT',
  'INTERSECT',
  'CASE',
  'WHEN',
  'THEN',
  'ELSE',
  'END',
  'EXISTS',
  'ANY',
  'SOME',
  'WITH',
  'RECURSIVE',
  'OVER',
  'PARTITION',
  'WINDOW',
  'CAST',
  'COALESCE',
  'COUNT',
  'SUM',
  'AVG',
  'MIN',
  'MAX',
  'NOW',
  'CURRENT_TIMESTAMP',
  'EXPLAIN',
  'ANALYZE',
  'VACUUM',
  'BEGIN',
  'COMMIT',
  'ROLLBACK',
  'SAVEPOINT',
  'GRANT',
  'REVOKE',
  'SHOW',
  'DESCRIBE'
];

function sqlCompletions(context: CompletionContext) {
  const word = context.matchBefore(/[A-Za-z_][A-Za-z0-9_]*/);
  if (!word) return null;
  // from === 0 表示光标前没有单词，此时不该弹补全（否则刚敲一个空格就刷屏）
  if (word.from === word.to && !context.explicit) return null;

  return {
    from: word.from,
    options: SQL_KEYWORDS.map(k => ({ label: k, type: 'keyword' })),
    validFor: /^[A-Za-z_][A-Za-z0-9_]*$/
  };
}

interface Props {
  modelValue: string;
  readonly?: boolean;
  placeholder?: string;
  minHeight?: string;
  maxHeight?: string;
}

const host = ref<HTMLDivElement | null>(null);
let view: EditorView | null = null;
// readonly/editable 需要在运行时切换，CodeMirror 要求通过 Compartment.reconfigure 动态重配
const readOnlyCompartment = new Compartment();
const editableCompartment = new Compartment();

/**
 *  外部值 → 编辑器的同步闸门
 *
 * <p>没有这道闸门会死循环：用户打字 → docChanged → emit update:modelValue →
 * 父组件 v-model 回写 → watch 触发 → setState 替换整个 doc → 又是一次 docChanged →
 * emit → 父组件回写…… 光标每跳一次、文档每多一个字符，链路就多跑一圈。</p>
 *
 * <p>做法：只在「外部值和编辑器当前内容真的不一样」时才写回 doc。
 * 用户打字时二者本来就相等，闸门自然关闭。</p>
 */
let applyingExternal = false;

function buildExtensions(): Extension[] {
  return [
    lineNumbers(),
    history(),
    highlightActiveLine(),
    highlightSelectionMatches(),
    // 主题：跟随站点深浅色，用 CSS 变量让 CodeMirror 与 naive-ui 同色系
    EditorView.theme({
      '&': {
        height: '100%',
        backgroundColor: 'var(--base-color, #fff)',
        color: 'var(--text-color, #333)',
        fontSize: '14px'
      },
      '.cm-content': {
        fontFamily: 'ui-monospace, monospace',
        caretColor: 'var(--primary-color, #18a058)'
      },
      '.cm-gutters': {
        backgroundColor: 'var(--hover-color, #f5f5f5)',
        color: 'var(--text-color-3, #999)',
        border: 'none'
      },
      '.cm-activeLineGutter': { backgroundColor: 'var(--hover-color, #f5f5f5)' },
      '.cm-activeLine': { backgroundColor: 'var(--hover-color, rgba(0,0,0,0.03))' },
      '&.cm-focused .cm-selectionBackground': { backgroundColor: 'var(--action-color, rgba(24,160,88,0.15))' }
    }),
    keymap.of([
      {
        key: 'Mod-Enter',
        // 高优先级（数组靠前）必须排在 defaultKeymap 之前，
        //    否则 Mod-Enter 会被 defaultKeymap 里的同名绑定先吃掉
        run: () => {
          emit('execute');
          return true;
        }
      },
      {
        key: 'Mod-l',
        run: () => {
          emit('format');
          return true;
        }
      },
      ...defaultKeymap,
      ...historyKeymap,
      ...searchKeymap,
      ...completionKeymap
    ]),
    sql(),
    autocompletion({ override: [sqlCompletions] }),
    EditorView.lineWrapping,
    cmPlaceholder(props.placeholder),
    readOnlyCompartment.of(EditorState.readOnly.of(props.readonly)),
    editableCompartment.of(EditorView.editable.of(!props.readonly)),
    EditorView.updateListener.of(u => {
      if (u.docChanged && !applyingExternal) {
        emit('update:modelValue', u.state.doc.toString());
      }
    })
  ];
}

onMounted(() => {
  if (!host.value) return;
  view = new EditorView({
    parent: host.value,
    state: EditorState.create({
      doc: props.modelValue || '',
      extensions: buildExtensions()
    })
  });
  // 初始 readonly/editable 已通过 buildExtensions 的 Compartment 注入，无需再 dispatch
});

// 组件卸载必须销毁视图，否则 EditorView 实例泄漏。
//    多开几个 SQL 标签页反复切换，泄漏的实例会持续持有 DOM 与事件监听，
//    表现为内存单调上涨、标签页越开越卡。
onBeforeUnmount(() => {
  view?.destroy();
  view = null;
});

watch(
  () => props.modelValue,
  newVal => {
    if (!view) return;
    const current = view.state.doc.toString();
    if (newVal === current) return;
    applyingExternal = true;
    view.dispatch({
      changes: { from: 0, to: current.length, insert: newVal || '' },
      // 用户正在看光标处时不强制跳到末尾 —— 打断输入比光标位置更伤体验
      selection: newVal && newVal.length > current.length ? undefined : view.state.selection
    });
    applyingExternal = false;
  }
);

watch(
  () => props.readonly,
  v => {
    if (!view) return;
    view.dispatch({ effects: readOnlyCompartment.reconfigure(EditorState.readOnly.of(v)) });
    view.dispatch({ effects: editableCompartment.reconfigure(EditorView.editable.of(!v)) });
  }
);

/** 把外部命令（插入模板、大小写转换后的整篇文本）写进编辑器 */
function setDoc(text: string) {
  if (!view) return;
  applyingExternal = true;
  view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } });
  applyingExternal = false;
  view.focus();
}

/** 在光标处插入文本，插入后把光标放到插入内容之后 */
function insertAtCursor(text: string) {
  if (!view) return;
  const { from, to } = view.state.selection.main;
  view.dispatch({
    changes: { from, to, insert: text },
    selection: { anchor: from + text.length }
  });
  view.focus();
}

defineExpose({
  setDoc,
  insertAtCursor,
  focus: () => view?.focus()
});
</script>

<template>
  <div class="cm-host" :style="{ minHeight, maxHeight }">
    <div ref="host" class="cm-mount" />
  </div>
</template>

<style scoped>
.cm-host {
  overflow: auto;
  background: var(--base-color, #fff);
}

.cm-mount {
  height: 100%;
}

/* 滚动条交给外层容器，避免两层嵌套滚动条 */
.cm-mount :deep(.cm-scroller) {
  font-family: var(--font-mono);
  line-height: 1.6;
}

.cm-mount :deep(.cm-editor) {
  height: 100%;
}
</style>
