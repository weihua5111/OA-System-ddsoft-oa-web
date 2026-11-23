<script>
import { defineComponent } from 'vue';
import { deepCopy } from '@form-create/utils/lib/deepextend';
import ValueInput from './ValueInput.vue';

export default defineComponent({
  name: 'TreeOptions',
  components: {
    ValueInput
  },
  inject: ['designer'],
  props: {
    modelValue: Array,
    columns: Object,
    disabled: Boolean
  },
  emits: ['update:modelValue'],
  data() {
    return {
      value: [...deepCopy(this.modelValue || [])]
    };
  },
  computed: {
    t() {
      return this.designer.setupState.t;
    },
    overColumns() {
      if (!this.columns) {
        return {
          label: 'label',
          value: 'value'
        };
      }
      return {
        label: this.columns.label || 'label',
        value: this.columns.value || 'value'
      };
    }
  },
  created() {
    if (!this.value.length) {
      this.value = [{}];
    }
  },
  methods: {
    tidyValue() {
      return deepCopy(this.value);
    },
    change() {
      this.$emit('update:modelValue', this.tidyValue());
    },
    add(node) {
      const parent = node.parent;
      const children = parent.data.children || parent.data;
      children.push({});
    },
    append(data) {
      if (!data.children) {
        data.children = [];
      }
      data.children.push({});
    },
    remove(node, data) {
      const parent = node.parent;
      if (parent.data.children) {
        parent.data.children.splice(parent.data.children.indexOf(data), 1);
        if (!parent.data.children.length) {
          delete parent.data.children;
        }
      } else {
        parent.data.splice(parent.data.indexOf(data), 1);
      }
      this.change();
    }
  }
});
</script>

<template>
  <div class="_fd-tree-opt">
    <ElTree :data="value" node-key="index" :expand-on-click-node="false">
      <template #default="{ node, data }">
        <div class="_fd-tree-opt-node">
          <ElInput v-model="data[overColumns.label]" class="_fd-tree-opt-first" :disabled="disabled" @blur="change" />
          <ValueInput
            v-model="data[overColumns.value]"
            class="_fd-tree-opt-last"
            :disabled="disabled"
            @blur="change"
            @change-type="change"
          >
            <template v-if="!disabled" #append>
              <div
                class="_fd-tree-opt-btn"
                role="button"
                tabindex="0"
                @click="add(node, data)"
                @keydown.enter.prevent="($event.currentTarget).click()"
                @keydown.space.prevent="($event.currentTarget).click()"
              >
                <i class="fc-icon icon-add"></i>
              </div>
              <div
                class="_fd-tree-opt-btn"
                role="button"
                tabindex="0"
                @click="append(data)"
                @keydown.enter.prevent="($event.currentTarget).click()"
                @keydown.space.prevent="($event.currentTarget).click()"
              >
                <i class="fc-icon icon-add-child"></i>
              </div>
              <div
                class="_fd-tree-opt-btn _fd-tree-opt-danger"
                role="button"
                tabindex="0"
                @click="remove(node, data)"
                @keydown.enter.prevent="($event.currentTarget).click()"
                @keydown.space.prevent="($event.currentTarget).click()"
              >
                <i class="fc-icon icon-delete"></i>
              </div>
            </template>
          </ValueInput>
        </div>
      </template>
    </ElTree>
  </div>
</template>

<style>
._fd-tree-opt ._fd-tree-opt-btn {
  height: 19px;
  width: 18px;
  color: #fff;
  text-align: center;
  line-height: 20px;
  padding-bottom: 1px;
  float: left;
  cursor: pointer;
  justify-content: center;
  background-color: #2f73ff;
}

._fd-tree-opt-node {
  display: flex;
  align-items: center;
}

._fd-tree-opt-first {
  width: 60px;
  margin-right: 5px;
}

._fd-tree-opt-last {
  width: 165px;
}

._fd-tree-opt-last._label {
  width: 175px;
}

._fd-tree-opt-last._label .el-input-group__append {
  width: 65px;
}

._fd-tree-opt ._fd-tree-opt-danger {
  background-color: #ff2d2e;
  border-radius: 0 2px 2px 0;
}

._fd-tree-opt .el-tree-node__content {
  margin-bottom: 3px;
  height: 28px;
}

._fd-tree-opt .el-input__inner {
  border-right: 0 none;
}

._fd-tree-opt .el-input-group__append {
  width: 90px;
  padding-right: 2px;
  padding-left: 1px;
  background: #fff;
}
</style>
