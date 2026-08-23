<template>
  <div class="shape-radius-panel" v-if="isRectShape">
    <div class="config-row">
      <el-checkbox v-model="radiusEnabled">圆角</el-checkbox>
    </div>
    
    <template v-if="radiusEnabled">
      <div class="radius-grid">
        <div class="radius-row">
          <span class="corner-icon">⬋</span>
          <el-input-number 
            v-model="radiusTopLeft" 
            :min="0" 
            :max="999" 
            size="small"
            controls-position="right"
            class="radius-input"
            @change="updateRadius"
          />
          <span class="corner-icon">⬊</span>
          <el-input-number 
            v-model="radiusTopRight" 
            :min="0" 
            :max="999" 
            size="small"
            controls-position="right"
            class="radius-input"
            @change="updateRadius"
          />
          <el-button 
            :type="radiusLinked ? 'primary' : 'default'"
            size="small"
            @click="toggleRadiusLinked"
            class="link-btn"
          >
            <el-icon><Link /></el-icon>
          </el-button>
        </div>
        <div class="radius-row">
          <span class="corner-icon">⬍</span>
          <el-input-number 
            v-model="radiusBottomLeft" 
            :min="0" 
            :max="999" 
            size="small"
            controls-position="right"
            class="radius-input"
            @change="updateRadius"
          />
          <span class="corner-icon">⬉</span>
          <el-input-number 
            v-model="radiusBottomRight" 
            :min="0" 
            :max="999" 
            size="small"
            controls-position="right"
            class="radius-input"
            @change="updateRadius"
          />
        </div>
      </div>
    </template>
  </div>
</template>

<script lang="ts" setup>
import { ref, computed, watch } from 'vue'
import { Link } from '@element-plus/icons-vue'
import { storeToRefs } from 'pinia'
import { useMainStore, useTemplatesStore } from '@/views/design/store'
import useCanvas from '@/views/design/views/Canvas/useCanvas'

const mainStore = useMainStore()
const templatesStore = useTemplatesStore()
const { canvasObject } = storeToRefs(mainStore)
const [canvas] = useCanvas()

// 是否是矩形形状（只有 Rect 类型支持圆角，Path 不支持）
const isRectShape = computed(() => {
  if (!canvasObject.value) return false
  const type = (canvasObject.value as any).type?.toLowerCase()
  // 只有 Rect 类型支持圆角，Path 不支持
  return type === 'rect'
})

// 圆角设置
const radiusEnabled = ref(false)
const radiusTopLeft = ref(0)
const radiusTopRight = ref(0)
const radiusBottomLeft = ref(0)
const radiusBottomRight = ref(0)
const radiusLinked = ref(true)

// 监听选中元素变化
watch(() => canvasObject.value, (newObj) => {
  if (newObj) {
    const obj = newObj as any
    const type = obj.type?.toLowerCase()
    
    // 读取现有圆角值
    if (type === 'rect') {
      // Rect 类型读取 rx/ry
      const rx = obj.rx || 0
      radiusEnabled.value = rx > 0
      radiusTopLeft.value = rx
      radiusTopRight.value = rx
      radiusBottomLeft.value = rx
      radiusBottomRight.value = rx
    } else if (type === 'path') {
      // Path 类型读取自定义属性 shapeRadius
      const r = obj.shapeRadius || 0
      radiusEnabled.value = r > 0
      radiusTopLeft.value = r
      radiusTopRight.value = r
      radiusBottomLeft.value = r
      radiusBottomRight.value = r
    } else {
      radiusEnabled.value = false
      radiusTopLeft.value = 0
      radiusTopRight.value = 0
      radiusBottomLeft.value = 0
      radiusBottomRight.value = 0
    }
  }
}, { immediate: true })

// 切换圆角联动
const toggleRadiusLinked = () => {
  radiusLinked.value = !radiusLinked.value
  if (radiusLinked.value) {
    // 联动时，将所有角设置为左上角的值
    radiusTopRight.value = radiusTopLeft.value
    radiusBottomLeft.value = radiusTopLeft.value
    radiusBottomRight.value = radiusTopLeft.value
    updateRadius()
  }
}

// 监听圆角联动
watch([radiusTopLeft, radiusTopRight, radiusBottomLeft, radiusBottomRight], 
  ([newTL, newTR, newBL, newBR], [oldTL, oldTR, oldBL, oldBR]) => {
  if (radiusLinked.value) {
    let newValue = newTL
    if (newTL !== oldTL) newValue = newTL
    else if (newTR !== oldTR) newValue = newTR
    else if (newBL !== oldBL) newValue = newBL
    else if (newBR !== oldBR) newValue = newBR
    
    if (radiusTopLeft.value !== newValue) radiusTopLeft.value = newValue
    if (radiusTopRight.value !== newValue) radiusTopRight.value = newValue
    if (radiusBottomLeft.value !== newValue) radiusBottomLeft.value = newValue
    if (radiusBottomRight.value !== newValue) radiusBottomRight.value = newValue
  }
})

// 监听启用状态
watch(radiusEnabled, (enabled) => {
  if (!enabled) {
    radiusTopLeft.value = 0
    radiusTopRight.value = 0
    radiusBottomLeft.value = 0
    radiusBottomRight.value = 0
  }
  updateRadius()
})

// 更新圆角
const updateRadius = () => {
  if (!canvasObject.value) return
  
  const obj = canvasObject.value as any
  const type = obj.type?.toLowerCase()
  const maxRadius = Math.max(radiusTopLeft.value, radiusTopRight.value, radiusBottomLeft.value, radiusBottomRight.value)
  const r = radiusEnabled.value ? maxRadius : 0
  
  console.log('[圆角设置] 更新圆角:', r, '类型:', type)
  
  if (type === 'rect') {
    // Rect 类型使用 rx/ry
    // 考虑缩放因素，让圆角看起来一致
    const scaleX = obj.scaleX || 1
    const scaleY = obj.scaleY || 1
    const rx = r / scaleX
    const ry = r / scaleY
    
    obj.set({ rx, ry })
    obj.dirty = true
    obj.setCoords()
    canvas.requestRenderAll()
    templatesStore.modifedElement(canvasObject.value, { rx, ry })
  } else if (type === 'path') {
    // Path 类型：保存圆角值，但不修改路径（Path 原生不支持圆角）
    // 只保存圆角值到自定义属性，供后续使用
    obj.shapeRadius = r
    
    obj.dirty = true
    obj.setCoords()
    canvas.requestRenderAll()
    
    templatesStore.modifedElement(canvasObject.value, { shapeRadius: r })
  }
}
</script>

<style lang="scss" scoped>
.shape-radius-panel {
  .config-row {
    margin-bottom: 10px;
  }
  
  .radius-grid {
    .radius-row {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-bottom: 8px;
      
      .corner-icon {
        width: 16px;
        text-align: center;
        color: #999;
        font-size: 14px;
      }
      
      .radius-input {
        width: 70px;
      }
      
      .link-btn {
        margin-left: auto;
      }
    }
  }
}
</style>
