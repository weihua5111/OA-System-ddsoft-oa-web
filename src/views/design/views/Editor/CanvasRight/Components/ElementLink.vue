<template>
  <div class="element-link">
    <div class="link-row">
      <span class="label">链接URL：</span>
      <el-input v-model="linkUrl" placeholder="请输入URL" @change="updateLink" />
    </div>
    
    <div class="link-row">
      <span class="label">打开方式：</span>
      <el-radio-group v-model="openType" @change="updateLink">
        <el-radio value="modal">模态弹窗</el-radio>
        <el-radio value="blank">新浏览器窗口</el-radio>
      </el-radio-group>
    </div>
    
    <template v-if="openType === 'modal'">
      <div class="link-row">
        <span class="label">窗口大小：</span>
        <el-select v-model="windowSizeType" style="flex: 1" @change="updateLink">
          <el-option label="自定义大小" value="custom" />
          <el-option label="全屏" value="fullscreen" />
          <el-option label="小窗口(400x300)" value="small" />
          <el-option label="中窗口(600x450)" value="medium" />
          <el-option label="大窗口(800x600)" value="large" />
        </el-select>
      </div>
      
      <template v-if="windowSizeType === 'custom'">
        <div class="link-row">
          <span class="label">宽：</span>
          <el-input-number v-model="windowWidth" :min="100" :max="2000" style="flex: 1" @change="updateLink" />
          <el-select v-model="widthUnit" style="width: 70px; margin-left: 8px" @change="updateLink">
            <el-option label="px" value="px" />
            <el-option label="%" value="%" />
          </el-select>
        </div>
        
        <div class="link-row">
          <span class="label">高：</span>
          <el-input-number v-model="windowHeight" :min="100" :max="2000" style="flex: 1" @change="updateLink" />
          <el-select v-model="heightUnit" style="width: 70px; margin-left: 8px" @change="updateLink">
            <el-option label="px" value="px" />
            <el-option label="%" value="%" />
          </el-select>
        </div>
      </template>
    </template>
  </div>
</template>

<script lang="ts" setup>
import { ref, watch, computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useMainStore, useTemplatesStore } from '@/views/design/store'
import { FabricObject } from 'fabric'

const mainStore = useMainStore()
const templatesStore = useTemplatesStore()
const { canvasObject } = storeToRefs(mainStore)
const handleElement = computed(() => canvasObject.value as FabricObject & { linkData?: any })

// 链接数据
const linkUrl = ref('')
const openType = ref<'modal' | 'blank'>('modal')
const windowSizeType = ref('custom')
const windowWidth = ref(800)
const windowHeight = ref(600)
const widthUnit = ref('px')
const heightUnit = ref('px')

// 初始化数据
const initLinkData = () => {
  if (handleElement.value?.linkData) {
    const data = handleElement.value.linkData
    linkUrl.value = data.url || ''
    openType.value = data.openType || 'modal'
    windowSizeType.value = data.windowSizeType || 'custom'
    windowWidth.value = data.windowWidth || 800
    windowHeight.value = data.windowHeight || 600
    widthUnit.value = data.widthUnit || 'px'
    heightUnit.value = data.heightUnit || 'px'
  } else {
    linkUrl.value = ''
    openType.value = 'modal'
    windowSizeType.value = 'custom'
    windowWidth.value = 800
    windowHeight.value = 600
    widthUnit.value = 'px'
    heightUnit.value = 'px'
  }
}

// 监听选中元素变化
watch(() => canvasObject.value, () => {
  initLinkData()
}, { immediate: true })

// 更新链接数据
const updateLink = () => {
  if (!handleElement.value) return
  
  const linkData = {
    url: linkUrl.value,
    openType: openType.value,
    windowSizeType: windowSizeType.value,
    windowWidth: windowWidth.value,
    windowHeight: windowHeight.value,
    widthUnit: widthUnit.value,
    heightUnit: heightUnit.value,
  }
  
  handleElement.value.set('linkData' as any, linkData)
  templatesStore.modifedElement(handleElement.value, { linkData })
}
</script>

<style lang="scss" scoped>
.element-link {
  .link-row {
    display: flex;
    align-items: center;
    margin-bottom: 12px;
    
    .label {
      font-size: 13px;
      color: #666;
      white-space: nowrap;
      min-width: 70px;
    }
    
    .el-input {
      flex: 1;
    }
  }
  
  :deep(.el-radio) {
    margin-right: 15px;
  }
  
  :deep(.el-input-number) {
    width: 100%;
  }
}
</style>
