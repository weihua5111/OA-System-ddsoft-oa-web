<script>
import { defineComponent } from 'vue';
import toLine from '@form-create/utils/lib/toline';
import toCase from '@form-create/utils/lib/tocase';
import { isNull } from '../../utils/index';
import TableOptions from '../TableOptions.vue';
import BoxSizeInput from './BoxSizeInput.vue';
import BoxSpaceInput from './BoxSpaceInput.vue';
import BorderInput from './BorderInput.vue';
import RadiusInput from './RadiusInput.vue';
import FontInput from './FontInput.vue';
import ConfigItem from './ConfigItem.vue';
import ColorInput from './ColorInput.vue';
import ShadowInput from './ShadowInput.vue';
import PositionInput from './PositionInput.vue';
import BackgroundInput from './BackgroundInput.vue';

const fontKey = [
  'fontFamily',
  'fontSize',
  'fontWeight',
  'fontStyle',
  'textDecoration',
  'textAlign',
  'lineHeight',
  'letterSpacing'
];

const positionKey = ['position', 'top', 'left', 'bottom', 'right'];

const backgroundKey = [
  'backgroundColor',
  'backgroundImage',
  'backgroundSize',
  'backgroundPosition',
  'backgroundRepeat'
];

const sizeKey = ['height', 'width', 'minWidth', 'minHeight', 'maxWidth', 'maxHeight', 'overflow'];

const styleKey = [
  'color',
  'scale',
  'borderRadius',
  'boxShadow',
  'marginTop',
  'marginRight',
  'marginBottom',
  'marginLeft',
  'paddingTop',
  'paddingRight',
  'paddingBottom',
  'paddingLeft',
  'margin',
  'padding',
  'opacity',
  'borderStyle',
  'borderColor',
  'borderWidth',
  'borderTopStyle',
  'borderTopColor',
  'borderTopWidth',
  'borderLeftStyle',
  'borderLeftColor',
  'borderLeftWidth',
  'borderBottomStyle',
  'borderBottomColor',
  'borderBottomWidth',
  'borderRightStyle',
  'borderRightColor',
  'borderRightWidth',
  ...fontKey,
  ...sizeKey,
  ...positionKey,
  ...backgroundKey
];

export default defineComponent({
  name: 'StyleConfig',
  components: {
    PositionInput,
    TableOptions,
    ColorInput,
    ConfigItem,
    RadiusInput,
    BoxSizeInput,
    BoxSpaceInput,
    BorderInput,
    ShadowInput,
    FontInput,
    BackgroundInput
  },
  inject: ['designer'],
  props: {
    modelValue: {
      type: Object,
      default: () => ({})
    }
  },
  emits: ['update:modelValue'],
  data() {
    const t = this.designer.setupState.t;
    return {
      t,
      formData: {},
      size: {},
      space: {},
      border: {},
      font: {},
      position: {},
      background: {},
      radius: '',
      color: '',
      boxShadow: '',
      opacity: 100,
      scale: 100
    };
  },
  watch: {
    modelValue() {
      this.tidyStyle();
    }
  },
  created() {
    this.tidyStyle();
  },
  methods: {
    tidyStyle() {
      const style = { ...(this.modelValue || {}) };
      const space = {};
      Object.keys(style).forEach(k => {
        const key = toCase(k);
        if (['margin', 'padding'].includes(k)) {
          space[key] = style[k];
        } else if (k.includes('margin') || k.includes('padding')) {
          space[key] = style[k];
        }
      });

      const size = {};
      sizeKey.forEach(k => {
        if (style[k]) {
          size[k] = style[k];
        }
      });

      const position = {};
      positionKey.forEach(k => {
        if (style[k]) {
          position[k] = style[k];
        }
      });

      this.radius = style.borderRadius || '';
      delete style.borderRadius;

      const border = {};
      Object.keys(style).forEach(k => {
        if (k.indexOf('border') === 0) {
          border[k] = style[k];
        }
      });

      let opacity = isNull(style.opacity) ? 100 : Number.parseFloat(style.opacity) || 0;
      if (opacity && opacity < 1) {
        opacity *= 100;
      }

      let scale = style.scale;
      if (isNull(style.scale)) {
        scale = 100;
      } else if (isNaN(Number(scale))) {
        scale = Number.parseFloat(scale) || 100;
      } else {
        scale = scale > 0 ? scale * 100 : 0;
      }

      const font = {};
      fontKey.forEach(k => {
        if (style[k]) {
          font[k] = style[k];
        }
      });

      const background = {};
      backgroundKey.forEach(k => {
        if (style[k]) {
          background[k] = style[k];
        }
      });
      this.opacity = opacity;
      this.scale = scale;
      this.size = size;
      this.position = position;
      this.space = space;
      this.border = border;
      this.font = font;
      this.background = background;
      this.boxShadow = style.boxShadow || '';
      this.color = style.color || '';
      styleKey.forEach(k => {
        delete style[k];
      });
      this.formData = style;
    },
    onInput() {
      const temp = { ...this.formData };
      const overStyle = {};
      styleKey.forEach(k => {
        if (temp[k]) {
          overStyle[k] = temp[k];
          delete temp[k];
        } else {
          const v = toLine(k);
          if (temp[v]) {
            overStyle[k] = temp[v];
            delete temp[v];
          }
        }
      });
      const style = {
        ...temp,
        color: this.color || '',
        opacity: this.opacity >= 0 && this.opacity < 100 ? `${this.opacity}%` : '',
        borderRadius: this.radius || '',
        boxShadow: this.boxShadow || '',
        scale: this.scale >= 0 && this.scale !== 100 ? `${this.scale}%` : '',
        ...this.space,
        ...this.size,
        ...this.border,
        ...this.font,
        ...this.position,
        ...this.background,
        ...overStyle
      };
      Object.keys(style).forEach(k => {
        if (isNull(style[k])) {
          delete style[k];
        }
      });
      this.$emit('update:modelValue', style);
    }
  }
});
</script>

<template>
  <div class="_fd-style-config">
    <BoxSpaceInput v-model="space" style="margin-bottom: 10px" @change="onInput"></BoxSpaceInput>
    <BoxSizeInput v-model="size" @change="onInput"></BoxSizeInput>
    <ConfigItem :label="t('style.color')">
      <ColorInput v-model="color" @change="onInput"></ColorInput>
    </ConfigItem>
    <BackgroundInput v-model="background" @change="onInput"></BackgroundInput>
    <BorderInput v-model="border" @change="onInput"></BorderInput>
    <RadiusInput v-model="radius" @change="onInput" />
    <FontInput v-model="font" @change="onInput" />
    <ShadowInput v-model="boxShadow" @change="onInput"></ShadowInput>
    <PositionInput v-model="position" @change="onInput"></PositionInput>
    <ConfigItem :label="t('style.opacity')" class="_fd-opacity-input">
      <ElSlider v-model="opacity" :show-tooltip="false" @change="onInput"></ElSlider>
      <span>{{ opacity }}%</span>
    </ConfigItem>
    <ConfigItem :label="t('style.scale')" class="_fd-opacity-input">
      <ElSlider v-model="scale" :min="80" :max="120" :show-tooltip="false" @change="onInput"></ElSlider>
      <span>{{ scale }}%</span>
    </ConfigItem>
    <ConfigItem :label="t('props.custom')" :info="Object.keys(formData).length > 0 ? t('struct.configured') : ''">
      <template #append>
        <TableOptions
          v-model="formData"
          v-bind="{
            column: [
              { label: t('props.key'), key: 'label' },
              { label: t('props.value'), key: 'value' }
            ],
            valueType: 'object'
          }"
          @change="onInput"
        ></TableOptions>
      </template>
    </ConfigItem>
  </div>
</template>

<style>
._fd-style-config {
  width: 100%;
  display: flex;
  flex-direction: column;
}

._fd-opacity-input ._fd-ci-con {
  display: flex;
  justify-content: space-between;
  width: 150px;
  align-items: center;
}

._fd-opacity-input ._fd-ci-con > span {
  width: 32px;
}

._fd-opacity-input .el-slider {
  flex: 1;
  margin-right: 15px;
}
</style>
