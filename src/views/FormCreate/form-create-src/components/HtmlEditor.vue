<script>
import 'codemirror/lib/codemirror.css';
import { defineComponent, markRaw } from 'vue';
import CodeMirror from 'codemirror/lib/codemirror';
import errorMessage from '../utils/message';

export default defineComponent({
  name: 'HtmlEditor',
  inject: ['designer'],
  props: {
    modelValue: String,
    title: String,
    defaultValue: {
      require: false
    }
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
    validateXML(xmlString) {
      const parser = new DOMParser();
      const xmlDoc = parser.parseFromString(xmlString, 'text/html');
      const parseErrors = xmlDoc.getElementsByTagName('parsererror');
      if (parseErrors.length > 0) {
        return parseErrors[0].innerText.split('\n')[0] ?? '';
      }
      return '';
    },
    load() {
      this.oldVal = this.modelValue;
      this.$nextTick().then(() => {
        this.editor = markRaw(
          CodeMirror(this.$refs.editor, {
            lineNumbers: true,
            mode: 'xml',
            lint: true,
            line: true,
            tabSize: 2,
            lineWrapping: true,
            value: this.modelValue || ''
          })
        );
      });
    },
    onOk() {
      const str = this.editor.getValue();
      if (this.validateXML(str)) {
        errorMessage(this.t('struct.errorMsg'));
        return false;
      }
      this.visible = false;
      if (str !== this.oldVal) {
        this.$emit('update:modelValue', str);
      }
      return true;
    }
  }
});
</script>

<template>
  <div class="_fd-html-editor">
    <ElButton style="width: 100%" @click="visible = true">{{ title || t('struct.title') }}</ElButton>
    <ElDialog
      v-model="visible"
      class="_fd-html-editor-con"
      :title="title || t('struct.title')"
      :close-on-click-modal="false"
      append-to-body
    >
      <div v-if="visible" ref="editor"></div>
      <template #footer>
        <div>
          <ElButton size="default" @click="visible = false">{{ t('props.cancel') }}</ElButton>
          <ElButton type="primary" size="default" @click="onOk">{{ t('props.ok') }}</ElButton>
        </div>
      </template>
    </ElDialog>
  </div>
</template>

<style>
._fd-html-editor {
  width: 100%;
}

._fd-html-editor .el-button {
  font-weight: 400;
  width: 100%;
  border-color: #2e73ff;
  color: #2e73ff;
}

._fd-html-editor-con .CodeMirror {
  height: 450px;
}

._fd-html-editor-con .CodeMirror-line {
  line-height: 16px !important;
  font-size: 13px !important;
}

._fd-html-editor-con .CodeMirror-lint-tooltip {
  z-index: 2021 !important;
}

._fd-html-editor-con .el-dialog__body {
  padding: 0px 20px;
}
</style>
