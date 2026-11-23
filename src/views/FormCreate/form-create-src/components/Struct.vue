<script>
import 'codemirror/lib/codemirror.css';
import CodeMirror from 'codemirror/lib/codemirror';
import 'codemirror/mode/javascript/javascript';
import 'codemirror/addon/display/placeholder';
import { deepCopy } from '@form-create/utils/lib/deepextend';
import is from '@form-create/utils/lib/type';
import beautify from 'js-beautify';
import { deepParseFn, toJSON } from '../utils/index';
import { defineComponent, markRaw } from 'vue';
import errorMessage from '../utils/message';
import { compileSafeFunction } from '@/utils/safeEvaluator';

export default defineComponent({
  name: 'Struct',
  inject: ['designer'],
  props: {
    modelValue: [Object, Array, Function, String],
    title: String,
    placeholder: String,
    defaultValue: {
      require: false
    },
    validate: Function,
    text: Boolean
  },
  emits: ['update:modelValue'],
  data() {
    return {
      editor: null,
      visible: false,
      oldVal: null
    };
  },
  computed: {
    t() {
      return this.designer.setupState.t;
    },
    configured() {
      return !is.empty(this.modelValue) && Object.keys(this.modelValue).length > 0;
    }
  },
  watch: {
    modelValue() {
      this.load();
    },
    visible(n) {
      if (n) {
        this.load();
      }
    }
  },
  methods: {
    load() {
      const val = this.text
        ? this.modelValue || this.defaultValue
        : toJSON(deepParseFn(this.modelValue ? deepCopy(this.modelValue) : this.defaultValue));
      const placeholder = this.placeholder || '';
      this.oldVal = val;
      this.$nextTick().then(() => {
        this.editor = markRaw(
          CodeMirror(this.$refs.editor, {
            lineNumbers: true,
            mode: this.text ? 'null' : 'javascript',
            lint: true,
            line: true,
            tabSize: 2,
            lineWrapping: true,
            placeholder,
            value:
              val && !this.text
                ? beautify.js(val, {
                    indent_size: '2',
                    indent_char: ' ',
                    max_preserve_newlines: '5',
                    indent_scripts: 'separate'
                  })
                : this.text
                  ? val || ''
                  : ''
          })
        );
      });
    },
    onOk() {
      const str = (this.editor.getValue() || '').trim();
      let val;
      if (this.text) {
        val = str;
      } else {
        try {
          // 20261114（开源前安全审计 H4）：此处求值的是**配置值字面量**（对象/数组/标量），
          // 不是函数体，因此不必走 `new Function`——受限解释器足够，且越界写法会被拒绝，
          // 不会因为粘贴一段任意 JS 就在设计器里执行。
          const evaluate = compileSafeFunction(`return ${str}`, []);
          if (!evaluate) throw new Error('配置值必须是字面量（对象/数组/字符串/数字/布尔）');
          val = evaluate();
        } catch (e) {
          console.error(e);
          errorMessage(this.t('struct.errorMsg'));
          return false;
        }
      }
      if (this.validate && this.validate(val) === false) {
        errorMessage(this.t('struct.errorMsg'));
        return false;
      }
      this.visible = false;
      if (toJSON(val, null, 2) !== this.oldVal) {
        this.$emit('update:modelValue', val);
      }
      return true;
    }
  }
});
</script>

<template>
  <div class="_fd-struct">
    <ElBadge type="warning" is-dot :hidden="!configured">
      <div
        role="button"
        tabindex="0"
        @click="visible = true"
        @keydown.enter.prevent="($event.currentTarget).click()"
        @keydown.space.prevent="($event.currentTarget).click()"
      >
        <slot>
          <ElButton class="_fd-plain-button" plain size="small">
            {{ title || t('struct.title') }}
          </ElButton>
        </slot>
      </div>
    </ElBadge>
    <ElDialog
      v-model="visible"
      class="_fd-struct-con"
      :title="title || t('struct.title')"
      destroy-on-close
      :close-on-click-modal="false"
      append-to-body
      width="800px"
    >
      <div v-if="visible" ref="editor"></div>
      <template #footer>
        <div>
          <ElButton size="default" @click="visible = false">{{ t('props.cancel') }}</ElButton>
          <ElButton type="primary" size="default" color="#2f73ff" @click="onOk">{{ t('props.ok') }}</ElButton>
        </div>
      </template>
    </ElDialog>
  </div>
</template>

<style>
._fd-struct {
  width: 100%;
}

._fd-struct .el-badge {
  width: 100%;
}

._fd-struct .el-button {
  font-weight: 400;
  width: 100%;
  border-color: #2e73ff;
  color: #2e73ff;
}

._fd-struct-con .CodeMirror {
  height: 500px;
}

._fd-struct-con .el-dialog__body {
  padding: 0px;
}
</style>
