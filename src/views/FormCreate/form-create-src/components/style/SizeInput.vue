<script>
import { defineComponent } from 'vue';
import { isNull } from '../../utils/index';

export default defineComponent({
  name: 'SizeInput',
  inject: ['designer'],
  props: {
    modelValue: String,
    size: String,
    unit: {
      type: Array,
      default: () => ['auto', 'px', '%', 'vh', 'vw', 'em', 'rem']
    },
    defaultUnit: {
      type: String,
      default: 'px'
    }
  },
  emits: ['update:modelValue', 'change'],
  data() {
    return {
      idx: 1,
      num: 0,
      oldValue: this.modelValue || ''
    };
  },
  watch: {
    modelValue() {
      this.parseValue();
    }
  },
  created() {
    this.parseValue();
  },
  methods: {
    parseValue() {
      if (this.modelValue !== 'auto') {
        this.idx = Math.max(this.unit.indexOf(this.defaultUnit), 0);
        this.unit.forEach((v, i) => {
          if ((this.modelValue || '').includes(v)) {
            this.idx = i;
          }
        });
        this.num = isNull(this.modelValue) ? null : Number.parseFloat(this.modelValue || 0);
      } else {
        this.idx = 0;
        this.num = 0;
      }
    },
    submit() {
      this.oldValue = !isNull(this.num) ? `${this.num}${this.unit[this.idx]}` : '';
      this.$emit('update:modelValue', this.oldValue);
      this.$emit('change', this.oldValue);
    },
    changeType(idx) {
      if (idx !== undefined) {
        if (this.idx === idx) {
          return;
        }
        this.idx = idx;
      } else {
        this.idx++;
        if (this.idx > 4) {
          this.idx = 0;
        }
      }
      if (this.unit[this.idx] === 'auto') {
        this.oldValue = 'auto';
        this.$emit('update:modelValue', 'auto');
        this.$emit('change', 'auto');
      } else {
        this.submit();
      }
    }
  }
});
</script>

<template>
  <div class="_fd-size-input">
    <template v-if="unit[idx] === 'auto'">
      <ElButton :size="size" style="width: 150px" @click="changeType()">{{ unit[idx] }}</ElButton>
    </template>
    <template v-else>
      <ElInputNumber v-model="num" :size="size" controls-position="right" @change="submit" @keydown.enter="submit" />
      <ElDropdown trigger="click" size="small">
        <ElButton :size="size">{{ unit[idx] }}</ElButton>
        <template #dropdown>
          <ElDropdownMenu>
            <ElDropdownItem v-for="(name, idx) in unit" :key="name" @click="changeType(idx)">
              <div>{{ name }}</div>
            </ElDropdownItem>
          </ElDropdownMenu>
        </template>
      </ElDropdown>
    </template>
  </div>
</template>

<style>
._fd-size-input {
  display: flex;
  align-items: center;
}

._fd-size-input .el-input-number--small {
  width: 122px;
}

._fd-size-input .el-button {
  font-size: 12px;
  padding: 5px;
  margin-left: 3px;
  width: 25px;
}
</style>
