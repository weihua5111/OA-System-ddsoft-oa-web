<script>
import { defineComponent } from 'vue';
import ShadowContent from './ShadowContent.vue';
import ConfigItem from './ConfigItem.vue';

export default defineComponent({
  name: 'ShadowInput',
  components: { ConfigItem, ShadowContent },
  inject: ['designer'],
  props: {
    modelValue: String
  },
  emits: ['update:modelValue', 'change'],
  data() {
    const t = this.designer.setupState.t;
    return {
      t,
      options: [
        { label: t('style.shadow.classic'), value: '3px 5px 7px 2px #CBCBCBFF' },
        { label: t('style.shadow.flat'), value: '4px 4px 3px -2px #E7E5E5FF' },
        { label: t('style.shadow.solid'), value: '1px 2px 4px 2px #979797FF' }
      ],
      value: this.modelValue || ''
    };
  },
  watch: {
    modelValue() {
      this.value = this.modelValue || '';
    }
  },
  created() {},
  methods: {
    changeValue(val) {
      this.value = val;
      this.$emit('update:modelValue', val);
      this.$emit('change', val);
    }
  }
});
</script>

<template>
  <div class="_fd-shadow-input">
    <ConfigItem :label="t('style.shadow.name')">
      <ElInput
        v-model="value"
        clearable
        class="_fd-si-input"
        @change="changeValue(value)"
        @keydown.enter="changeValue(value)"
      >
        <template #append>
          <ElDropdown>
            <i class="fc-icon icon-setting"></i>
            <template #dropdown>
              <ElDropdownMenu>
                <ElDropdownItem v-for="item in options" @click="changeValue(item.value)">
                  {{ item.label }}
                </ElDropdownItem>
              </ElDropdownMenu>
            </template>
          </ElDropdown>
        </template>
      </ElInput>
      <template #append>
        <ShadowContent v-model="value" @change="changeValue(value)"></ShadowContent>
      </template>
    </ConfigItem>
  </div>
</template>

<style>
._fd-shadow-input ._fd-ci-con {
  width: 150px;
}

._fd-shadow-input :focus-visible {
  outline: 0 none;
}

._fd-si-input .el-input-group__append {
  display: inline-flex;
  width: 24px;
  padding: 0;
}

._fd-si-input .el-input__wrapper {
  flex: 1;
}

._fd-shadow-input ._fd-ci-con .fc-icon {
  cursor: pointer;
}
</style>
