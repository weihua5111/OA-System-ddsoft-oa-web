<script>
import 'codemirror/lib/codemirror.css';
import 'codemirror/mode/javascript/javascript';
import { defineComponent } from 'vue';
import FnEditor from './FnEditor.vue';

export default defineComponent({
  name: 'FnInput',
  components: { FnEditor },
  inject: ['designer'],
  props: {
    modelValue: [String, Function],
    name: String,
    args: Array,
    title: String,
    body: Boolean,
    fnx: Boolean,
    defaultValue: {
      require: false
    },
    validate: Function
  },
  emits: ['update:modelValue', 'change'],
  data() {
    return {
      visible: false,
      value: this.modelValue
    };
  },
  computed: {
    t() {
      return this.designer.setupState.t;
    },
    configured() {
      return Boolean(this.modelValue);
    }
  },
  watch: {
    modelValue(n) {
      this.value = n;
    }
  },
  methods: {
    onOk() {
      if (this.$refs.editor.save()) {
        this.$emit('update:modelValue', this.value);
        this.$emit('change', this.value);
        this.visible = false;
      }
    }
  }
});
</script>

<template>
  <div class="_fd-fn-input">
    <ElBadge type="warning" is-dot :hidden="!configured">
      <ElButton size="small" @click="visible = true">
        <slot>
          {{ t('event.title') }}
        </slot>
      </ElButton>
    </ElBadge>
    <ElDialog
      v-model="visible"
      class="_fd-fn-input-dialog _fd-config-dialog"
      :title="title || t('struct.title')"
      destroy-on-close
      :close-on-click-modal="false"
      append-to-body
      width="800px"
    >
      <FnEditor ref="editor" v-model="value" :name="name" :args="args" :body="body" :fnx="fnx"></FnEditor>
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
._fd-fn-input {
  width: 100%;
}

._fd-fn-input .el-badge {
  width: 100%;
}

._fd-fn-input .el-button {
  font-weight: 400;
  width: 100%;
  border-color: #2e73ff;
  color: #2e73ff;
}

._fd-fn-input-dialog .CodeMirror-lint-tooltip {
  z-index: 2021 !important;
}

._fd-fn-input-dialog .el-dialog__body {
  padding: 0px;
  height: 500px;
}
</style>
