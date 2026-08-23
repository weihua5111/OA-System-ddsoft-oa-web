<template>
  <div class="shape-style-panel">
    <ElementPosition />
    <el-divider style="margin: 12px 0" />
    <ElementFill />
    <el-divider style="margin: 12px 0" />
    <ElementFlip />
    <el-divider style="margin: 12px 0" />
    
    <!-- 圆角设置 -->
    <div class="row">
      <el-checkbox v-model="enableRadius">圆角</el-checkbox>
    </div>
    <div v-if="enableRadius" class="radius-section">
      <div class="radius-inputs">
        <div class="radius-row">
          <div class="radius-input-item">
            <span class="corner-icon tl">⬋</span>
            <el-input-number 
              v-model="borderRadius.topLeft" 
              :min="0" 
              :max="999" 
              size="small"
              controls-position="right"
              @change="updateRadius"
            />
          </div>
          <div class="radius-input-item">
            <span class="corner-icon tr">⬊</span>
            <el-input-number 
              v-model="borderRadius.topRight" 
              :min="0" 
              :max="999" 
              size="small"
              controls-position="right"
              @change="updateRadius"
            />
          </div>
        </div>
        <div class="radius-row">
          <div class="radius-input-item">
            <span class="corner-icon bl">⬍</span>
            <el-input-number 
              v-model="borderRadius.bottomLeft" 
              :min="0" 
              :max="999" 
              size="small"
              controls-position="right"
              @change="updateRadius"
            />
          </div>
          <div class="radius-input-item">
            <span class="corner-icon br">⬉</span>
            <el-input-number 
              v-model="borderRadius.bottomRight" 
              :min="0" 
              :max="999" 
              size="small"
              controls-position="right"
              @change="updateRadius"
            />
          </div>
        </div>
      </div>
      <el-button 
        :type="borderRadius.linked ? 'primary' : 'default'"
        size="small"
        @click="toggleLinked"
        class="link-btn"
      >
        <el-icon><Link /></el-icon>
      </el-button>
    </div>
    
    <el-divider style="margin: 12px 0" />
    <ElementStroke :hasStroke="hasStroke" />
    <el-divider style="margin: 12px 0" />
    <ElementShadow :hasShadow="hasShadow" />
    <el-divider style="margin: 12px 0" />
    <ElementOpacity />
  </div>
</template>

<script lang="ts" setup>
import { ref, reactive, watch, computed, onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useMainStore } from '@/views/design/store'
import { BusinessContainer } from '@/views/design/extension/object/BusinessContainer'
import { BorderRadiusConfig } from '@/views/design/types/businessContainer'
import { Link } from '@element-plus/icons-vue'
import ElementPosition from '../Components/ElementPosition.vue'
import ElementFill from '../Backgrounds/ElementFill.vue'
import ElementOpacity from '../Components/ElementOpacity.vue'
import ElementStroke from '../Components/ElementStroke.vue'
import ElementShadow from '../Components/ElementShadow.vue'
import ElementFlip from '../Components/ElementFlip.vue'

const mainStore = useMainStore()
const { canvasObject } = storeToRefs(mainStore)

// 当前业务容器
const container = computed(() => {
  if (canvasObject.value && canvasObject.value.type?.toLowerCase() === 'businesscontainer') {
    return canvasObject.value as unknown as BusinessContainer
  }
  return null
})

const hasShadow = computed(() => canvasObject.value?.shadow ? true : false)
const hasStroke = computed(() => canvasObject.value?.stroke ? true : false)

// 是否启用圆角
const enableRadius = ref(false)

// 圆角配置
const borderRadius = reactive<BorderRadiusConfig>({
  topLeft: 0,
  topRight: 0,
  bottomLeft: 0,
  bottomRight: 0,
  linked: true
})

// 记录上一次的值，用于检测哪个值被修改
const lastRadius = reactive({
  topLeft: 0,
  topRight: 0,
  bottomLeft: 0,
  bottomRight: 0
})

// 从容器加载配置
const loadFromContainer = () => {
  if (!container.value) return
  const data = container.value.businessContainerData
  const radius = data.borderRadius
  
  enableRadius.value = radius.topLeft > 0 || radius.topRight > 0 || 
                       radius.bottomLeft > 0 || radius.bottomRight > 0
  
  borderRadius.topLeft = radius.topLeft
  borderRadius.topRight = radius.topRight
  borderRadius.bottomLeft = radius.bottomLeft
  borderRadius.bottomRight = radius.bottomRight
  borderRadius.linked = radius.linked
  
  // 同步lastRadius
  lastRadius.topLeft = radius.topLeft
  lastRadius.topRight = radius.topRight
  lastRadius.bottomLeft = radius.bottomLeft
  lastRadius.bottomRight = radius.bottomRight
}

// 更新圆角
const updateRadius = () => {
  if (!container.value) return
  
  if (borderRadius.linked) {
    // 统一圆角时，找出被修改的值
    let changedValue = borderRadius.topLeft
    
    if (borderRadius.topLeft !== lastRadius.topLeft) {
      changedValue = borderRadius.topLeft
    } else if (borderRadius.topRight !== lastRadius.topRight) {
      changedValue = borderRadius.topRight
    } else if (borderRadius.bottomLeft !== lastRadius.bottomLeft) {
      changedValue = borderRadius.bottomLeft
    } else if (borderRadius.bottomRight !== lastRadius.bottomRight) {
      changedValue = borderRadius.bottomRight
    }
    
    borderRadius.topLeft = changedValue
    borderRadius.topRight = changedValue
    borderRadius.bottomLeft = changedValue
    borderRadius.bottomRight = changedValue
  }
  
  // 更新lastRadius
  lastRadius.topLeft = borderRadius.topLeft
  lastRadius.topRight = borderRadius.topRight
  lastRadius.bottomLeft = borderRadius.bottomLeft
  lastRadius.bottomRight = borderRadius.bottomRight
  
  container.value.updateBorderRadius({
    topLeft: borderRadius.topLeft,
    topRight: borderRadius.topRight,
    bottomLeft: borderRadius.bottomLeft,
    bottomRight: borderRadius.bottomRight,
    linked: borderRadius.linked
  })
}

// 切换统一圆角
const toggleLinked = () => {
  borderRadius.linked = !borderRadius.linked
  if (borderRadius.linked) {
    // 统一为最大值
    const maxVal = Math.max(
      borderRadius.topLeft,
      borderRadius.topRight,
      borderRadius.bottomLeft,
      borderRadius.bottomRight
    )
    borderRadius.topLeft = maxVal
    borderRadius.topRight = maxVal
    borderRadius.bottomLeft = maxVal
    borderRadius.bottomRight = maxVal
    updateRadius()
  }
}

// 监听容器变化
watch(container, loadFromContainer, { immediate: true })

// 监听启用圆角变化
watch(enableRadius, (enabled) => {
  if (!enabled && container.value) {
    borderRadius.topLeft = 0
    borderRadius.topRight = 0
    borderRadius.bottomLeft = 0
    borderRadius.bottomRight = 0
    updateRadius()
  }
})

onMounted(loadFromContainer)
</script>

<style lang="scss" scoped>
.shape-style-panel {
  user-select: none;
}

.row {
  width: 100%;
  display: flex;
  align-items: center;
  margin-bottom: 10px;
}

.radius-section {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}

.radius-inputs {
  flex: 1;
  min-width: 0;
}

.radius-row {
  display: flex;
  gap: 4px;
  margin-bottom: 6px;
  
  &:last-child {
    margin-bottom: 0;
  }
}

.radius-input-item {
  display: flex;
  align-items: center;
  gap: 2px;
  flex: 1;
  min-width: 0;
  
  .corner-icon {
    font-size: 12px;
    color: #999;
    width: 14px;
    flex-shrink: 0;
    text-align: center;
  }
  
  :deep(.el-input-number) {
    width: 70px !important;
    flex-shrink: 0;
    
    .el-input__inner {
      padding: 0 4px;
    }
  }
}

.link-btn {
  height: 60px;
  width: 28px;
  padding: 0;
  flex-shrink: 0;
}
</style>
