<script>
import { defineComponent } from 'vue';

export default defineComponent({
  name: 'ValueInput',
  inject: ['designer'],
  props: {
    modelValue: [String, Number, Boolean],
    disabled: Boolean
  },
  emits: ['update:modelValue', 'change', 'change-type', 'blur'],
  data() {
    return {
      type: '1',
      value: ''
    };
  },
  computed: {
    t() {
      return this.designer.setupState.t;
    }
  },
  watch: {
    modelValue: {
      handler(val) {
        if (typeof val === 'number') {
          this.type = '2';
        } else if (typeof val === 'boolean') {
          this.type = '3';
        } else {
          this.type = '1';
        }
        this.value = val == null ? '' : `${val}`;
      },
      immediate: true
    },
    type() {
      this.updateValue(this.value);
      this.$emit('change-type', this.type);
    }
  },
  methods: {
    onBlur(...args) {
      if (this.value !== this.toValue(this.modelValue)) {
        this.updateValue(this.value);
      }
      this.$emit('blur', ...args);
    },
    updateValue(val) {
      const value = this.toValue(val);
      this.$emit('update:modelValue', value);
      this.$emit('change', value);
    },
    toValue(val) {
      if (this.type === '1') {
        return `${val}`;
      } else if (this.type === '2') {
        return Number.parseFloat(val) || 0;
      }
      return val === 'true';
    }
  }
});
</script>

<template>
  <ElInput
    v-model="value"
    class="_fd-value-input"
    :disabled="disabled"
    v-bind="$attrs"
    @blur="onBlur"
    @keydown.enter="updateValue(value)"
  >
    <template #prepend>
      <ElSelect v-model="type" style="width: 60px" :disabled="disabled">
        <ElOption :label="t('validate.types.string')" value="1" />
        <ElOption :label="t('validate.types.number')" value="2" />
        <ElOption :label="t('validate.types.boolean')" value="3" />
      </ElSelect>
    </template>
    <template v-if="$slots.append" #append>
      <slot name="append"></slot>
    </template>
  </ElInput>
</template>

<style>
._fd-value-input .el-input__validateIcon {
  display: none;
}

._fd-value-input .el-select,
._fd-value-input .el-select__wrapper {
  height: 100%;
}
</style>
