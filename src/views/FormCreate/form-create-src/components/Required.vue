<script>
import { defineComponent } from 'vue';
import is from '@form-create/utils/lib/type';
import LanguageInput from './language/LanguageInput.vue';

export default defineComponent({
  name: 'Required',
  components: { LanguageInput },
  inject: ['designer'],
  props: {
    modelValue: {}
  },
  emits: ['update:modelValue'],
  data() {
    const flag = is.String(this.modelValue);
    return {
      required: this.modelValue === undefined ? false : flag ? true : Boolean(this.modelValue),
      requiredMsg: flag ? this.modelValue : ''
    };
  },
  computed: {
    t() {
      return this.designer.setupState.t;
    }
  },
  watch: {
    required() {
      this.update();
    },
    requiredMsg() {
      this.update();
    },
    modelValue(n) {
      const flag = is.String(n);
      this.required = n === undefined ? false : flag ? true : Boolean(n);
      this.requiredMsg = flag ? n : '';
    }
  },
  methods: {
    update() {
      let val;
      if (this.required === false) {
        val = false;
      } else {
        val = this.requiredMsg || true;
      }
      this.$emit('update:modelValue', val);
    }
  }
});
</script>

<template>
  <div class="_fd-required">
    <ElSwitch v-model="required"></ElSwitch>
    <LanguageInput
      v-if="required"
      v-model="requiredMsg"
      :placeholder="t('validate.requiredPlaceholder')"
    ></LanguageInput>
  </div>
</template>

<style>
._fd-required {
  display: flex;
  align-items: center;
  width: 100%;
}

._fd-required .el-input {
  margin-left: 15px;
}

._fd-required .el-switch {
  height: 28px;
}
</style>
