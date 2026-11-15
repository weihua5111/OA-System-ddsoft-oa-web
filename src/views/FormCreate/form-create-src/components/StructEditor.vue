<script>
import 'codemirror/lib/codemirror.css';
import CodeMirror from 'codemirror/lib/codemirror';
import 'codemirror/mode/javascript/javascript';
import beautify from 'js-beautify';
import { toJSON } from '../utils/index';
import { defineComponent, markRaw } from 'vue';
import errorMessage from '../utils/message';
import { compileSafeFunction } from '@/utils/safeEvaluator';
import { designerForm } from '../utils/form';

export default defineComponent({
  name: 'StructEditor',
  inject: ['designer'],
  props: {
    modelValue: [Object, Array, Function, String],
    format: Boolean,
    defaultValue: {
      require: false
    }
  },
  emits: ['blur', 'focus', 'update:modelValue'],
  data() {
    return {
      editor: null,
      visible: false,
      err: false,
      oldVal: null
    };
  },
  computed: {
    t() {
      return this.designer.setupState.t;
    }
  },
  watch: {
    modelValue(n) {
      if (this.editor) {
        const val = n ? this.toJson(n) : '';
        this.oldVal = val;
        const scrollInfo = this.editor.getScrollInfo();
        const scrollTop = scrollInfo.top;
        this.editor.setValue(val);
        this.editor.scrollTo(0, scrollTop);
      }
    }
  },
  mounted() {
    this.$nextTick().then(() => {
      this.load();
    });
  },
  methods: {
    toJson(val) {
      return this.format ? designerForm.toJson(val, 2) : toJSON(val);
    },
    load() {
      const val = this.modelValue ? this.toJson(this.modelValue) : '';
      this.oldVal = val;
      this.$nextTick().then(() => {
        this.editor = markRaw(
          CodeMirror(this.$refs.editor, {
            lineNumbers: true,
            mode: 'javascript',
            lint: true,
            line: true,
            tabSize: 2,
            lineWrapping: true,
            value: val
              ? beautify.js(val, {
                  indent_size: '2',
                  indent_char: ' ',
                  max_preserve_newlines: '5',
                  indent_scripts: 'separate'
                })
              : ''
          })
        );
        this.editor.on('blur', () => {
          this.$emit('blur');
        });
        this.editor.on('focus', () => {
          this.$emit('focus');
        });
      });
    },
    save() {
      const str = (this.editor.getValue() || '').trim();
      let val;
      try {
        // 20261114（开源前安全审计 H4）：编辑的是配置值字面量，走受限求值即可，
        // 不再用 `new Function` 直接执行任意 JS（越界写法被拒绝并提示）。
        const evaluate = compileSafeFunction(`return ${str}`, []);
        if (!evaluate) throw new Error('配置值必须是字面量（对象/数组/字符串/数字/布尔）');
        val = evaluate();
      } catch (e) {
        console.error(e);
        errorMessage(this.t('struct.errorMsg'));
        return false;
      }
      if (this.validate && this.validate(val) === false) {
        this.err = true;
        return false;
      }
      this.visible = false;
      if (this.toJson(val) !== this.oldVal) {
        this.$emit('update:modelValue', val);
      }
      return true;
    }
  }
});
</script>

<template>
  <div class="_fd-struct-editor">
    <div ref="editor"></div>
  </div>
</template>

<style>
._fd-struct-editor {
  flex: 1;
  width: 100%;
}

._fd-struct-editor > div {
  height: 100%;
}
</style>
