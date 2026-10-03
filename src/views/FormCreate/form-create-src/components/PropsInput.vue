<script>
import { defineComponent } from 'vue';
import extend from '@form-create/utils/lib/extend';
import Struct from './Struct.vue';

export default defineComponent({
  name: 'PropsInput',
  components: { Struct },
  inject: ['designer'],
  data() {
    return {};
  },
  computed: {
    t() {
      return this.designer.setupState.t;
    },
    activeRule() {
      return this.designer.setupState.activeRule;
    },
    props() {
      const propsKeys = this.activeRule._fc_store?.props_keys || [];
      const props = {};
      propsKeys.forEach(k => {
        if (this.activeRule.props && this.activeRule.props[k] != null) {
          props[k] = this.activeRule.props[k];
        }
      });
      return props;
    }
  },
  methods: {
    onInput(props) {
      if (!this.activeRule.props) {
        this.activeRule.props = {};
      }
      if (!this.activeRule._fc_store) {
        this.activeRule._fc_store = {};
      }
      Object.keys(this.props).forEach(k => {
        if ((props || {})[k] == null) {
          delete this.activeRule.props[k];
        }
      });
      extend(this.activeRule.props, props || {});
      const keys = Object.keys(props || {});
      if (keys.length) {
        this.activeRule._fc_store.props_keys = keys;
      } else {
        delete this.activeRule._fc_store.props_keys;
      }
    }
  }
});
</script>

<template>
  <Struct class="_fd-props-input" :model-value="props" :title="t('designer.customProps')" @update:modelValue="onInput">
    <i class="fc-icon icon-edit"></i>
  </Struct>
</template>

<style>
._fd-props-input {
  display: inline-block;
  width: 16px;
}

._fd-props-input .fc-icon {
  cursor: pointer;
}
</style>
