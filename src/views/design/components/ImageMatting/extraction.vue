<script setup lang="ts">
import { DefineComponent, nextTick, reactive, toRefs } from 'vue';
import { ElRadio, ElRadioGroup } from 'element-plus';
import matting from './matting.vue';
// import numberSlider from '@/views/design/components/modules/settings/numberSlider.vue'

interface TImageExtractionState {
  show: boolean;
  showMatting: boolean;
  isErasing: boolean;
  radius: number | string;
  brushSize: string;
  hardness: number | string;
  hardnessText: string;
  constants: null;
}

type TParams = {
  raw: string;
  result: string;
};

type TCallback = ((base64: string) => void) | null;

const props: TParams = {
  raw: '',
  result: ''
};

const callback: TCallback = null; // 传回调给抠图组件的回调
const state = reactive<TImageExtractionState>({
  show: false,
  showMatting: false,
  isErasing: false,
  radius: 0, // 涂抹尺寸
  brushSize: '', // 涂抹尺寸：计算属性，显示值
  hardness: 0, // 涂抹硬度
  hardnessText: '', // 涂抹硬度：计算属性，显示值
  constants: null
});

// let mattingParam: MattingType | null

const mattingStart = (mattingOptions: any) => {
  // mattingOptions.initLoadImages(props.raw, props.result)
  // state.isErasing = mattingOptions.isErasing
  // state.radius = mattingOptions.radius
  // state.hardness = mattingOptions.hardness
  // state.constants = mattingOptions.constants
  // mattingParam = mattingOptions
};
</script>

<template>
  <div>
    <ElDialog v-model="state.show" align-center width="90%" @close="state.showMatting = false">
      <template #header>
        <div class="tool-wrap">
          <ElButton type="primary" plain @click="done">确认应用</ElButton>
          <ElRadioGroup v-model="state.isErasing" style="margin-left: 35px">
            <ElRadio :value="false" size="large">
              <b>修复涂抹</b>
              <i class="icon sd-xiubu" />
            </ElRadio>
            <ElRadio :value="true" size="large">
              <b>擦除涂抹</b>
              <i class="icon sd-cachu" />
            </ElRadio>
          </ElRadioGroup>
          <NumberSlider
            v-model="state.radius"
            class="slider-wrap"
            label="涂抹尺寸"
            :show-input="false"
            label-width="90px"
            :max-value="state.constants?.RADIUS_SLIDER_MAX"
            :min-value="state.constants?.RADIUS_SLIDER_MIN"
            :step="state.constants?.RADIUS_SLIDER_STEP"
          />
          <NumberSlider
            v-model="state.hardness"
            class="slider-wrap"
            label="涂抹硬度"
            :show-input="false"
            label-width="90px"
            :max-value="state.constants?.HARDNESS_SLIDER_MAX"
            :min-value="state.constants?.HARDNESS_SLIDER_MIN"
            :step="state.constants?.HARDNESS_SLIDER_STEP"
          />
        </div>
      </template>
      <Matting v-if="state.showMatting" :has-header="false" @register="mattingStart" />
    </ElDialog>
  </div>
</template>
