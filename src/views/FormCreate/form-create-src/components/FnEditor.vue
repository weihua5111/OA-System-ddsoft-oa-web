<script>
import 'codemirror/lib/codemirror.css';
import 'codemirror/addon/hint/show-hint.css';
import CodeMirror from 'codemirror/lib/codemirror';
import 'codemirror/mode/javascript/javascript';
import 'codemirror/addon/hint/show-hint';
import 'codemirror/addon/hint/javascript-hint';
import 'codemirror/addon/hint/anyword-hint';
import { defineComponent, markRaw } from 'vue';
import { addAutoKeyMap, toJSON } from '../utils';
import { getGlobalStubForParamName } from '../utils/hintStubs';
import errorMessage from '../utils/message';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';

const PREFIX = '[[FORM-CREATE-PREFIX-';
const SUFFIX = '-FORM-CREATE-SUFFIX]]';

export default defineComponent({
  name: 'FnEditor',
  inject: ['designer'],
  props: {
    modelValue: [String, Function],
    name: String,
    args: Array,
    body: Boolean,
    button: Boolean,
    fnx: Boolean
  },
  emits: ['update:modelValue', 'change'],
  data() {
    return {
      editor: null,
      fn: '',
      visible: false,
      value: '',
      hintDebounceTimer: null
    };
  },
  computed: {
    t() {
      return this.designer.setupState.t;
    },
    argStr() {
      return (this.args || [])
        .map(arg => {
          if (typeof arg === 'string') {
            return arg;
          }
          return arg.name;
        })
        .join(', ');
    },
    argList() {
      return (this.args || []).map(arg => {
        if (typeof arg === 'string') {
          return {
            name: arg,
            type: 'string'
          };
        }
        return arg;
      });
    }
  },
  watch: {
    modelValue(n) {
      if (n != this.value && (!n || !n.__json || (n.__json && n.__json != this.value))) {
        this.editor && this.editor.setValue(this.tidyValue());
      }
    },
    argList: {
      handler() {
        if (this.editor) {
          this.editor.setOption('hintOptions', this.buildHintOptions());
        }
      },
      deep: true
    }
  },
  beforeUnmount() {
    if (this.hintDebounceTimer) {
      clearTimeout(this.hintDebounceTimer);
      this.hintDebounceTimer = null;
    }
  },
  mounted() {
    this.$nextTick().then(() => {
      this.load();
    });
  },
  methods: {
    // item.info 来自函数元数据配置（可能含 HTML），v-html 前统一消毒
    safeHtml(html) {
      return sanitizeRichTextHtml(html);
    },
    save() {
      const str = this.editor.getValue() || '';
      if (str.trim() === '') {
        this.fn = '';
      } else {
        let fn;
        try {
          // 20261114（开源前安全审计 H4）：这里是**函数编辑器**，作者写的是语句体
          // （if/for/局部变量），受限解释器只覆盖表达式子集，硬替换会让正常配置全部失效，
          // 故保留 new Function —— 属「设计者在自己浏览器里写代码」，是设计器固有能力。
          // 缓解：① 仅设计态可见（渲染态由 formCreateRuleSecurity 剥离 $FN: 函数字符串）；
          // ② 设计器需表单设计权限；③ 已在 SECURITY.md 风险登记表登记与复核条件。
          // 20261115（审计 H1）：生产 CSP 默认严格（script-src 'self'），此时 new Function
          // 会被浏览器拒绝并抛 EvalError。这不是语法错误，必须给出可操作的提示，
          // 否则设计者只会看到"配置错误"却不知道要联系管理员开开关。
          fn = new Function(`return function (${this.argStr}){\n${str}\n}`)();
        } catch (e) {
          console.error(e);
          const isCspBlocked =
            e instanceof EvalError ||
            /unsafe-eval|Content Security Policy|EvalError|code generation from strings/iu.test(
              e instanceof Error ? e.message : String(e ?? '')
            );
          errorMessage(
            isCspBlocked
              ? '当前部署启用了严格 CSP，自定义函数已被浏览器禁用。如需使用该功能，请由管理员在构建时配置 VITE_CSP_UNSAFE_EVAL=Y 并登记风险接受；或改用受限表达式配置。'
              : this.t('struct.errorMsg')
          );
          return false;
        }
        if (this.body) {
          this.fn = (this.fnx ? '$FNX:' : '') + str;
        } else {
          this.fn = PREFIX + fn + SUFFIX;
        }
      }
      this.submit();
      return true;
    },
    submit() {
      this.$emit('update:modelValue', this.fn);
      this.$emit('change', this.fn);
      this.value = this.fn;
      this.visible = false;
    },
    trimString(input) {
      const firstIndex = input.indexOf('{');
      const lastIndex = input.lastIndexOf('}');
      if (firstIndex === -1 || lastIndex === -1 || firstIndex >= lastIndex) {
        return input;
      }
      return input.slice(firstIndex + 1, lastIndex).replace(/^\n+|\n+$/g, '');
    },
    tidyValue() {
      let value = this.modelValue || '';
      if (value.__json) {
        value = value.__json;
      }
      if (this.fnx && typeof value === 'string' && value.indexOf('$FNX:') === 0) {
        value = value.slice(5);
      }
      if (typeof value === 'function') {
        value = this.trimString(toJSON(value)).trim();
      } else if (!this.body) {
        value = this.trimString(value).trim();
      }
      this.value = value;
      return value;
    },
    buildHintOptions() {
      return {
        hint: (cm, options) => {
          const additionalContext = Object.create(null);
          (this.argList || []).forEach(arg => {
            if (arg && arg.name) {
              additionalContext[arg.name] = getGlobalStubForParamName(arg.name);
            }
          });
          const opts = { ...(options || {}), additionalContext };
          const js = CodeMirror.hint.javascript(cm, opts);
          if (js && js.list && js.list.length) {
            return js;
          }
          const token = cm.getTokenAt(cm.getCursor());
          if (token && /\b(?:string|comment)\b/.test(token.type)) {
            return js;
          }
          return CodeMirror.hint.anyword(cm, options);
        },
        completeSingle: false
      };
    },
    load() {
      this.$nextTick().then(() => {
        const value = this.tidyValue();
        this.editor = markRaw(
          CodeMirror(this.$refs.editor, {
            lineNumbers: true,
            mode: { name: 'javascript', globalVars: true },
            extraKeys: { 'Ctrl-Space': 'autocomplete' },
            hintOptions: this.buildHintOptions(),
            line: true,
            tabSize: 2,
            lineWrapping: true,
            value
          })
        );
        this.editor.on('inputRead', (cm, change) => {
          if (change.origin !== '+input' || change.text.join('').length !== 1) {
            return;
          }
          const c = change.text[0];
          if (c === '.') {
            clearTimeout(this.hintDebounceTimer);
            this.hintDebounceTimer = null;
            setTimeout(() => {
              CodeMirror.commands.autocomplete(cm);
            }, 0);
            return;
          }
          if (!/[\w$]/.test(c)) {
            return;
          }
          clearTimeout(this.hintDebounceTimer);
          this.hintDebounceTimer = setTimeout(() => {
            this.hintDebounceTimer = null;
            if (!this.editor || cm.state.completionActive) {
              return;
            }
            CodeMirror.commands.autocomplete(cm);
          }, 150);
        });
        this.editor.on('change', () => {
          this.visible = true;
        });
        addAutoKeyMap(this.editor);
      });
    }
  }
});
</script>

<template>
  <div class="_fd-fn">
    <div class="_fd-fn-tip">
      <div class="_fd-fn-ind"></div>
      <div class="cm-keyword">
        <span>
          function {{ name }}(
          <template v-for="(item, idx) in argList">
            {{ idx > 0 ? ', ' : '' }}
            <template v-if="item.type === 'string'">
              <span>{{ item.name }}</span>
            </template>
            <template v-else>
              <ElPopover placement="top-start" :width="400" :hide-after="0" trigger="click" :title="item.name">
                <template #reference>
                  <span class="_fd-fn-arg">
                    {{ item.name }}
                    <i class="fc-icon icon-question"></i>
                  </span>
                </template>
                <template v-if="item.info">
                  <!-- eslint-disable-next-line v-html-sanitize/require-sanitized-v-html -- safeHtml 内部已消毒 -->
                  <div class="_fd-fn-info" v-html="safeHtml(item.info || '')"></div>
                </template>
                <template v-if="item.columns">
                  <ElTable :data="item.columns" border>
                    <ElTableColumn width="120" property="label" :label="t('props.field')" />
                    <ElTableColumn property="info" :label="t('event.info')" />
                    <ElTableColumn width="80" property="type" :label="t('event.type')" />
                  </ElTable>
                </template>
              </ElPopover>
            </template>
          </template>
          ) {
        </span>
      </div>
    </div>
    <div ref="editor" class="_fd-fn-editor"></div>
    <div class="_fd-fn-tip">
      <div class="_fd-fn-ind"></div>
      <div class="cm-keyword">}</div>
    </div>
    <ElButton v-if="visible && button" type="primary" size="small" @click="save">{{ t('props.save') }}</ElButton>
  </div>
</template>

<style>
._fd-fn {
  display: flex;
  flex-direction: column;
  position: relative;
  width: 100%;
  height: 100%;
}

._fd-fn .el-button {
  position: absolute;
  bottom: 3px;
  right: 5px;
  box-shadow:
    0 6px 16px 0 rgba(0, 0, 0, 0.08),
    0 3px 6px -4px rgba(0, 0, 0, 0.12),
    0 9px 28px 8px rgba(0, 0, 0, 0.05);
}

._fd-fn-editor {
  display: flex;
  flex: 1;
  width: 100%;
  overflow: auto;
}

._fd-fn-editor .CodeMirror {
  height: 100%;
  width: 100%;
}

._fd-fn-editor .CodeMirror-wrap pre.CodeMirror-line {
  padding-left: 20px;
}

._fd-fn-tip {
  color: #000;
  font-family: var(--font-mono);
  direction: ltr;
  background: #f5f5f5;
}

._fd-fn-tip .cm-keyword {
  color: #708;
  line-height: 24px;
  white-space: nowrap;
  overflow-x: auto;
}

._fd-fn-tip .cm-keyword::-webkit-scrollbar {
  width: 0;
  height: 0;
  background-color: transparent;
}

._fd-fn-ind {
  background-color: #ececec;
  width: 29px;
  height: 24px;
  display: inline-block;
  margin-right: 4px;
  border-right: 1px solid #ddd;
  float: left;
}

._fd-fn-arg {
  text-decoration: underline;
  cursor: pointer;
}

._fd-fn-arg i {
  font-size: 12px;
  color: #3073ff;
}

._fd-fn-info a {
  text-decoration: underline;
}
</style>
