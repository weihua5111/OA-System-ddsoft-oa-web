<script>
import { defineComponent } from 'vue';
import { copy } from '@form-create/utils/lib/extend';
import ValueInput from './ValueInput.vue';

export default defineComponent({
  name: 'TableOptions',
  components: {
    ValueInput
  },
  inject: ['designer'],
  props: {
    modelValue: [Array, Object],
    column: {
      type: Array,
      default: () => [
        { label: 'label', key: 'label' },
        { label: 'value', key: 'value' }
      ]
    },
    valueType: String,
    max: Number,
    size: String,
    disabled: Boolean
  },
  emits: ['update:modelValue', 'change'],
  data() {
    return {
      value: this.tidyModelValue()
    };
  },
  computed: {
    t() {
      return this.designer.setupState.t;
    }
  },
  watch: {
    modelValue() {
      this.value = this.tidyModelValue();
    }
  },
  methods: {
    tidyModelValue() {
      const modelValue = this.modelValue;
      if (this.valueType === 'string') {
        return (modelValue || []).map(value => {
          return { value: `${value}` };
        });
      } else if (this.valueType === 'object') {
        return Object.keys(modelValue || {}).map(label => {
          return { label, value: modelValue[label] };
        });
      }
      return [...(modelValue || [])].map(v => {
        return copy(v);
      });
    },
    tidyValue() {
      if (this.valueType === 'object') {
        const obj = {};
        this.value.forEach(v => {
          if (v.label && v.value) {
            obj[v.label] = v.value;
          }
        });
        return obj;
      }
      return this.value.map(v => {
        if (this.valueType === 'string') {
          return v.value;
        }
        return { ...v };
      });
    },
    onInput(item) {
      if (this.column.length === 1 && item[this.column[0].key] === '') {
        return;
      }
      const flag = this.column.every(v => {
        if (v.required === false) {
          return true;
        }
        if (['object', 'string'].includes(this.valueType)) {
          return item[v.key] !== undefined && item[v.key] !== '' && item[v.key] !== null;
        }
        return item[v.key] !== undefined;
      });
      if (flag) {
        this.input();
      }
    },
    input() {
      const value = this.tidyValue();
      this.$emit('update:modelValue', value);
      this.$emit('change', value);
    },
    add() {
      this.value.push(
        this.column.reduce((initial, v) => {
          initial[v.key] = '';
          return initial;
        }, {})
      );
    },
    del(idx) {
      this.value.splice(idx, 1);
      this.input();
    }
  }
});
</script>

<template>
  <div class="_td-table-opt">
    <ElTable :data="value" border :size="size || 'small'" style="width: 100%">
      <template v-for="(col, idx) in column" :key="col.label + idx">
        <ElTableColumn :label="col.label">
          <template #default="scope">
            <template v-if="col.value">
              <ValueInput
                :size="size || 'small'"
                :model-value="scope.row[col.key]"
                :disabled="disabled"
                @update:modelValue="n => (scope.row[col.key] = n)"
                @blur="onInput(scope.row)"
                @change-type="onInput(scope.row)"
              ></ValueInput>
            </template>
            <template v-else>
              <ElInput
                :size="size || 'small'"
                :disabled="disabled"
                :model-value="scope.row[col.key] || ''"
                @Update:modelValue="n => (scope.row[col.key] = n)"
                @blur="onInput(scope.row)"
                @keydown.enter="onInput(scope.row)"
              ></ElInput>
            </template>
          </template>
        </ElTableColumn>
      </template>
      <ElTableColumn v-if="!disabled" width="45" align="center" fixed="right">
        <template #default="scope">
          <i class="fc-icon icon-delete" @click="del(scope.$index)"></i>
        </template>
      </ElTableColumn>
    </ElTable>
    <div class="_td-table-opt-handle">
      <ElButton v-if="!max || max > value.length" link type="primary" @click="add">
        <i class="fc-icon icon-add"></i>
        {{ t('tableOptions.add') }}
      </ElButton>
    </div>
  </div>
</template>

<style scoped>
._td-table-opt {
  width: 100%;
}

._td-table-opt .el-table {
  z-index: 1;
}

._td-table-opt-handle {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-right: 5px;
}
</style>
