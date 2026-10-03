<script>
import { defineComponent } from 'vue';
import { toLine } from '@form-create/utils';
import SizeInput from './SizeInput.vue';
import ColorInput from './ColorInput.vue';
import ConfigItem from './ConfigItem.vue';

export default defineComponent({
  name: 'BorderInput',
  components: { ColorInput, SizeInput, ConfigItem },
  inject: ['designer'],
  props: {
    modelValue: {
      type: Object,
      default: () => ({})
    }
  },
  emits: ['update:modelValue', 'change'],
  data() {
    const t = this.designer.setupState.t;
    return {
      t,
      fontStyle: {
        fontSize: '',
        fontFamily: '',
        fontWeight: '',
        fontStyle: '',
        textDecoration: '',
        textAlign: '',
        lineHeight: '',
        letterSpacing: ''
      }
    };
  },
  computed: {
    borderStyleStr() {
      let str = '';
      Object.keys(this.borderStyle).forEach(key => {
        if (this.borderStyle[key] !== '') {
          str += `${toLine(key)}: ${this.borderStyle[key]};`;
        }
      }, {});
      return str;
    },
    alignType() {
      return ['left', 'center', 'right'].map(v => {
        return { label: this.t(`props.${v}`), value: v };
      });
    },
    decorationType() {
      return ['underline', 'line-through', 'overline'].map(v => {
        return { label: this.t(`style.decoration.${v}`), value: v };
      });
    },
    weightType() {
      return [300, 400, 500, 700].map(v => {
        return { label: this.t(`style.weight.${v}`), value: v };
      });
    },
    familyType() {
      const fontFamily = this.designer.setupState.getConfig('fontFamily') || [
        'Microsoft YaHei',
        'SimSun',
        'SimHei',
        'KaiTi',
        'FangSong',
        'Arial',
        'sans-serif',
        'monospace'
      ];
      return fontFamily.map(v => {
        if (typeof v === 'string') {
          return { label: this.t(`style.family.${v}`) || v, value: v };
        }
        return v;
      });
    }
  },
  watch: {
    modelValue() {
      this.tidyValue();
    }
  },
  created() {
    this.tidyValue();
  },
  methods: {
    tidyValue() {
      Object.keys(this.fontStyle).forEach(k => {
        this.fontStyle[k] = this.modelValue[k] || '';
      });
    },
    onInput() {
      const style = Object.keys(this.fontStyle).reduce((acc, key) => {
        if (this.fontStyle[key] !== '') {
          acc[key] = this.fontStyle[key];
        }
        return acc;
      }, {});
      this.$emit('update:modelValue', style);
      this.$emit('change', style);
    }
  }
});
</script>

<template>
  <ConfigItem :label="t('style.font.name')">
    <div class="_fd-fi-box" :style="fontStyle">
      {{ t('style.font.preview') }}
    </div>
    <template #append>
      <div class="_fd-font-input">
        <ElForm label-width="50px" label-position="top" inline size="small">
          <ElFormItem :label="t('style.font.family')">
            <ElSelect v-model="fontStyle.fontFamily" clearable @change="onInput">
              <ElOption v-for="item in familyType" :key="item.value" :label="item.label" :value="item.value">
                <span :style="{ fontFamily: item.value }">{{ item.label }}</span>
              </ElOption>
            </ElSelect>
          </ElFormItem>
          <ElFormItem :label="t('style.font.size')">
            <SizeInput v-model="fontStyle.fontSize" @change="onInput" />
          </ElFormItem>
          <ElFormItem :label="t('style.weight.name')">
            <ElSelect v-model="fontStyle.fontWeight" clearable @change="onInput">
              <ElOption v-for="item in weightType" :key="item.value" :label="item.label" :value="item.value">
                <span :style="{ fontWeight: item.value }">{{ item.label }}</span>
              </ElOption>
            </ElSelect>
          </ElFormItem>
          <ElFormItem :label="t('style.decoration.name')">
            <ElSelect v-model="fontStyle.textDecoration" clearable @change="onInput">
              <ElOption v-for="item in decorationType" :key="item.value" :label="item.label" :value="item.value">
                <span :style="{ textDecoration: item.value }">{{ item.label }}</span>
              </ElOption>
            </ElSelect>
          </ElFormItem>
          <ElFormItem :label="t('style.font.align')">
            <ElSelect v-model="fontStyle.textAlign" clearable @change="onInput">
              <ElOption v-for="item in alignType" :key="item.value" :label="item.label" :value="item.value" />
            </ElSelect>
          </ElFormItem>
          <ElFormItem :label="t('style.font.height')">
            <SizeInput v-model="fontStyle.lineHeight" @change="onInput" />
          </ElFormItem>
          <ElFormItem :label="t('style.font.spacing')">
            <SizeInput v-model="fontStyle.letterSpacing" @change="onInput" />
          </ElFormItem>
        </ElForm>
      </div>
    </template>
  </ConfigItem>
</template>

<style>
._fd-font-input {
  display: flex;
  justify-content: center;
  padding: 0 5px;
}

._fd-fi-box {
  width: 150px;
  overflow: hidden;
}

._fd-font-input .el-form {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  width: 100%;
  grid-column-gap: 10px;
}

._fd-font-input .el-form--inline .el-form-item {
  margin: 0;
  padding: 0;
}

._fd-font-input ._fd-size-input .el-input-number--small {
  width: 100%;
}
</style>
