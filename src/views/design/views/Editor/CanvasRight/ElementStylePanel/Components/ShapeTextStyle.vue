<template>
  <div class="shape-text-style" v-if="textObj">
    <div class="section-title">内嵌文字</div>
    
    <!-- 字体和字号 -->
    <el-row class="mt-10">
      <el-col :span="14">
        <el-select v-model="fontFamily" size="small" @change="updateTextStyle('fontFamily', $event)">
          <el-option v-for="font in fontFamilyList" :key="font" :label="font" :value="font" />
        </el-select>
      </el-col>
      <el-col :span="10">
        <el-input-number 
          v-model="fontSize" 
          :min="8" 
          :max="200" 
          size="small"
          controls-position="right"
          @change="updateTextStyle('fontSize', $event)"
          style="width: 100%"
        />
      </el-col>
    </el-row>
    
    <!-- 文字样式 -->
    <el-row class="mt-10">
      <el-col :span="24">
        <el-button-group class="full-width-group">
          <el-tooltip content="加粗" placement="top" :hide-after="0">
            <el-button 
              size="small" 
              :type="fontWeight === 'bold' ? 'primary' : ''"
              @click="toggleStyle('fontWeight')"
            >B</el-button>
          </el-tooltip>
          <el-tooltip content="斜体" placement="top" :hide-after="0">
            <el-button 
              size="small" 
              :type="fontStyle === 'italic' ? 'primary' : ''"
              @click="toggleStyle('fontStyle')"
            >I</el-button>
          </el-tooltip>
          <el-tooltip content="下划线" placement="top" :hide-after="0">
            <el-button 
              size="small" 
              :type="underline ? 'primary' : ''"
              @click="toggleStyle('underline')"
            >U</el-button>
          </el-tooltip>
          <el-tooltip content="删除线" placement="top" :hide-after="0">
            <el-button 
              size="small" 
              :type="linethrough ? 'primary' : ''"
              @click="toggleStyle('linethrough')"
            >S</el-button>
          </el-tooltip>
        </el-button-group>
      </el-col>
    </el-row>
    
    <!-- 文字颜色 -->
    <el-row class="mt-10">
      <el-col :span="6"><span class="label">颜色:</span></el-col>
      <el-col :span="18">
        <el-color-picker v-model="fill" size="small" @change="updateTextStyle('fill', $event)" />
      </el-col>
    </el-row>
  </div>
</template>

<script lang="ts" setup>
import { ref, computed, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useMainStore } from '@/views/design/store'
import useCanvas from '@/views/design/views/Canvas/useCanvas'

const mainStore = useMainStore()
const { canvasObject } = storeToRefs(mainStore)
const [canvas] = useCanvas()

const fontFamilyList = ['微软雅黑', '宋体黑体', '黑体', '幼圆', '仿宋', 'Arial', 'Times New Roman']

// 获取内嵌文字对象
const textObj = computed(() => {
  const obj = canvasObject.value as any
  return obj?._shapeTextObj
})

// 文字属性
const fontFamily = ref('微软雅黑')
const fontSize = ref(14)
const fontWeight = ref('normal')
const fontStyle = ref('normal')
const underline = ref(false)
const linethrough = ref(false)
const fill = ref('#333333')

// 监听选中元素变化，同步文字属性
watch(() => textObj.value, (newTextObj) => {
  if (newTextObj) {
    fontFamily.value = newTextObj.fontFamily || '微软雅黑'
    fontSize.value = newTextObj.fontSize || 14
    fontWeight.value = newTextObj.fontWeight || 'normal'
    fontStyle.value = newTextObj.fontStyle || 'normal'
    underline.value = newTextObj.underline || false
    linethrough.value = newTextObj.linethrough || false
    fill.value = newTextObj.fill || '#333333'
  }
}, { immediate: true })

// 更新文字样式
const updateTextStyle = (prop: string, value: any) => {
  if (!textObj.value) return
  textObj.value.set(prop, value)
  textObj.value.dirty = true
  canvas.requestRenderAll()
}

// 切换样式
const toggleStyle = (prop: string) => {
  if (!textObj.value) return
  
  switch (prop) {
    case 'fontWeight':
      fontWeight.value = fontWeight.value === 'bold' ? 'normal' : 'bold'
      updateTextStyle('fontWeight', fontWeight.value)
      break
    case 'fontStyle':
      fontStyle.value = fontStyle.value === 'italic' ? 'normal' : 'italic'
      updateTextStyle('fontStyle', fontStyle.value)
      break
    case 'underline':
      underline.value = !underline.value
      updateTextStyle('underline', underline.value)
      break
    case 'linethrough':
      linethrough.value = !linethrough.value
      updateTextStyle('linethrough', linethrough.value)
      break
  }
}
</script>

<style lang="scss" scoped>
.shape-text-style {
  .section-title {
    font-weight: bold;
    margin-bottom: 10px;
    color: #333;
  }
  
  .mt-10 {
    margin-top: 10px;
  }
  
  .label {
    line-height: 32px;
    color: #666;
  }
  
  .full-width-group {
    display: flex;
    width: 100%;
    
    .el-button {
      flex: 1;
    }
  }
}
</style>
