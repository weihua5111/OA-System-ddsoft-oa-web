<template>
  <div class="element-blend">
    <el-row class="blend-row">
      <el-col :span="12" class="belnd-col">
        <div class="blend-name">{{ $t('style.blendMode') }}</div>
      </el-col>
      <el-col :span="12">
        <el-select v-model="elementBlend" @change="changeBlendMode">
          <el-option v-for="item in BlendModes" :key="item.id" :value="item.key" :label="item.name"></el-option>
        </el-select>
      </el-col>
    </el-row>
  </div>
</template>

<script lang="ts" setup>
import { computed, ref } from "vue";
import { storeToRefs } from "pinia";
import { useMainStore } from "@/views/design/store";
import { Image } from "fabric";
import { BlendModes } from '@/views/design/configs/key';
import useCanvas from "@/views/design/views/Canvas/useCanvas";


const { canvasObject } = storeToRefs(useMainStore());
const handleElement = computed(() => canvasObject.value as Image);
const imageBlend = computed(() => handleElement.value.globalCompositeOperation)
const elementBlend = ref(imageBlend.value);

const changeBlendMode = (globalCompositeOperation: string) => {
  const [ canvas ] = useCanvas();
  handleElement.value.set({globalCompositeOperation})
  canvas.renderAll()
  // 20260109-陈伟华-触发 object:modified 事件，保存到后台
  canvas.fire('object:modified', { target: handleElement.value })
}

</script>

<style lang="scss" scoped>
.blend-row {
  margin-top: 10px;
}
.belnd-col {
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--el-border-color);
  border-radius: var(--el-border-radius-base);
}
</style>