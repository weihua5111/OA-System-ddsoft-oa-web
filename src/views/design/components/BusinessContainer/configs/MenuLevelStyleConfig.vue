<template>
  <!-- 20260110-阙文峰创建-菜单级别样式配置组件 -->
  <div class="menu-level-style-config">
    <!-- 默认背景 -->
    <div class="config-row">
      <span class="config-label">默认背景：</span>
      <div class="config-value">
        <el-radio-group v-model="localStyle.defaultBackground.mode" @change="emitUpdate">
          <el-radio value="default">默认</el-radio>
          <el-radio value="hidden">隐藏</el-radio>
          <el-radio value="custom">自定义</el-radio>
        </el-radio-group>
      </div>
    </div>
    <template v-if="localStyle.defaultBackground.mode === 'custom'">
      <div class="config-row">
        <span class="config-label">类型：</span>
        <div class="config-value">
          <el-select v-model="localStyle.defaultBackground.type" class="config-select-small" @change="emitUpdate">
            <el-option label="纯色填充" value="solid" />
            <el-option label="渐变填充" value="gradient" />
          </el-select>
        </div>
      </div>
      <template v-if="localStyle.defaultBackground.type === 'solid'">
        <div class="config-row">
          <span class="config-label">颜色：</span>
          <div class="config-value">
            <el-color-picker v-model="localStyle.defaultBackground.color" @change="emitUpdate" />
          </div>
        </div>
      </template>
      <template v-else>
        <div class="config-row">
          <span class="config-label">起始颜色：</span>
          <div class="config-value">
            <el-color-picker v-model="localStyle.defaultBackground.gradientStart" @change="emitUpdate" />
          </div>
        </div>
        <div class="config-row">
          <span class="config-label">结束颜色：</span>
          <div class="config-value">
            <el-color-picker v-model="localStyle.defaultBackground.gradientEnd" @change="emitUpdate" />
          </div>
        </div>
        <div class="config-row">
          <span class="config-label">方向：</span>
          <div class="config-value">
            <el-select v-model="localStyle.defaultBackground.gradientDirection" class="config-select" @change="emitUpdate">
              <el-option label="从左到右" value="leftToRight" />
              <el-option label="从右到左" value="rightToLeft" />
              <el-option label="从上到下" value="topToBottom" />
              <el-option label="从下到上" value="bottomToTop" />
            </el-select>
          </div>
        </div>
      </template>
    </template>

    <!-- 默认文字 -->
    <div class="config-row">
      <span class="config-label">默认文字：</span>
      <div class="config-value">
        <el-radio-group v-model="localStyle.defaultTextStyle.mode" @change="emitUpdate">
          <el-radio value="default">默认</el-radio>
          <el-radio value="hidden">隐藏</el-radio>
          <el-radio value="custom">自定义</el-radio>
        </el-radio-group>
      </div>
    </div>
    <template v-if="localStyle.defaultTextStyle.mode === 'custom'">
      <div class="config-row">
        <span class="config-label">字号：</span>
        <div class="config-value">
          <el-select v-model="localStyle.defaultTextStyle.fontSize" class="config-select-small" @change="emitUpdate">
            <el-option v-for="size in fontSizes" :key="size" :label="`${size}px`" :value="size" />
          </el-select>
        </div>
      </div>
      <div class="config-row">
        <span class="config-label">颜色：</span>
        <div class="config-value">
          <el-color-picker v-model="localStyle.defaultTextStyle.color" @change="emitUpdate" />
        </div>
      </div>
    </template>

    <!-- 选中背景 -->
    <div class="config-row">
      <span class="config-label">选中背景：</span>
      <div class="config-value">
        <el-radio-group v-model="localStyle.selectedBackground.mode" @change="emitUpdate">
          <el-radio value="default">默认</el-radio>
          <el-radio value="hidden">隐藏</el-radio>
          <el-radio value="custom">自定义</el-radio>
        </el-radio-group>
      </div>
    </div>
    <template v-if="localStyle.selectedBackground.mode === 'custom'">
      <div class="config-row">
        <span class="config-label">类型：</span>
        <div class="config-value">
          <el-select v-model="localStyle.selectedBackground.type" class="config-select-small" @change="emitUpdate">
            <el-option label="纯色填充" value="solid" />
            <el-option label="渐变填充" value="gradient" />
          </el-select>
        </div>
      </div>
      <template v-if="localStyle.selectedBackground.type === 'solid'">
        <div class="config-row">
          <span class="config-label">颜色：</span>
          <div class="config-value">
            <el-color-picker v-model="localStyle.selectedBackground.color" @change="emitUpdate" />
          </div>
        </div>
      </template>
      <template v-else>
        <div class="config-row">
          <span class="config-label">起始颜色：</span>
          <div class="config-value">
            <el-color-picker v-model="localStyle.selectedBackground.gradientStart" @change="emitUpdate" />
          </div>
        </div>
        <div class="config-row">
          <span class="config-label">结束颜色：</span>
          <div class="config-value">
            <el-color-picker v-model="localStyle.selectedBackground.gradientEnd" @change="emitUpdate" />
          </div>
        </div>
        <div class="config-row">
          <span class="config-label">方向：</span>
          <div class="config-value">
            <el-select v-model="localStyle.selectedBackground.gradientDirection" class="config-select" @change="emitUpdate">
              <el-option label="从左到右" value="leftToRight" />
              <el-option label="从右到左" value="rightToLeft" />
              <el-option label="从上到下" value="topToBottom" />
              <el-option label="从下到上" value="bottomToTop" />
            </el-select>
          </div>
        </div>
      </template>
    </template>

    <!-- 选中文字 -->
    <div class="config-row">
      <span class="config-label">选中文字：</span>
      <div class="config-value">
        <el-radio-group v-model="localStyle.selectedTextStyle.mode" @change="emitUpdate">
          <el-radio value="default">默认</el-radio>
          <el-radio value="hidden">隐藏</el-radio>
          <el-radio value="custom">自定义</el-radio>
        </el-radio-group>
      </div>
    </div>
    <template v-if="localStyle.selectedTextStyle.mode === 'custom'">
      <div class="config-row">
        <span class="config-label">字号：</span>
        <div class="config-value">
          <el-select v-model="localStyle.selectedTextStyle.fontSize" class="config-select-small" @change="emitUpdate">
            <el-option v-for="size in fontSizes" :key="size" :label="`${size}px`" :value="size" />
          </el-select>
        </div>
      </div>
      <div class="config-row">
        <span class="config-label">颜色：</span>
        <div class="config-value">
          <el-color-picker v-model="localStyle.selectedTextStyle.color" @change="emitUpdate" />
        </div>
      </div>
    </template>

    <!-- 指示器颜色 -->
    <div class="config-row">
      <span class="config-label">指示器颜色：</span>
      <div class="config-value">
        <el-color-picker v-model="localStyle.indicatorColor" @change="emitUpdate" />
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
// 20260110-阙文峰创建-菜单级别样式配置组件
import { reactive, watch, toRaw } from 'vue'
import { MenuLevelStyle, defaultLevel1Style } from '@/views/design/types/businessContainer'

const props = defineProps<{
  modelValue: MenuLevelStyle
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: MenuLevelStyle): void
}>()

const fontSizes = [12, 13, 14, 15, 16, 18, 20, 22, 24]

/**
 * 2026-09-14 chenweihua：modelValue 可能是 reactive Proxy / 残缺旧数据，
 * 直接 structuredClone 会 DataCloneError，或浅合并后缺 defaultBackground 导致渲染报错。
 */
const safeClone = <T>(value: T): T => {
  const raw = toRaw(value as any)
  try {
    return structuredClone(raw)
  } catch {
    try {
      return JSON.parse(JSON.stringify(raw))
    } catch {
      return raw as T
    }
  }
}

const buildLocalStyle = (val?: MenuLevelStyle | null): MenuLevelStyle => {
  const source = toRaw(val || {}) as Partial<MenuLevelStyle>
  return safeClone({
    ...defaultLevel1Style,
    ...source,
    defaultBackground: {
      ...defaultLevel1Style.defaultBackground,
      ...toRaw(source.defaultBackground || {})
    },
    defaultTextStyle: {
      ...defaultLevel1Style.defaultTextStyle,
      ...toRaw(source.defaultTextStyle || {})
    },
    selectedBackground: {
      ...defaultLevel1Style.selectedBackground,
      ...toRaw(source.selectedBackground || {})
    },
    selectedTextStyle: {
      ...defaultLevel1Style.selectedTextStyle,
      ...toRaw(source.selectedTextStyle || {})
    },
    indicatorColor: source.indicatorColor ?? defaultLevel1Style.indicatorColor
  })
}

const localStyle = reactive<MenuLevelStyle>(buildLocalStyle(props.modelValue))

const emitUpdate = () => {
  emit('update:modelValue', safeClone(toRaw(localStyle)))
}

watch(() => props.modelValue, (val) => {
  Object.assign(localStyle, buildLocalStyle(val))
}, { deep: true })
</script>

<style lang="scss" scoped>
.menu-level-style-config {
  padding: 8px 0;
}

.config-row {
  display: flex;
  align-items: center;
  margin-bottom: 12px;
}

.config-label {
  width: 110px;
  font-size: 13px;
  color: #606266;
  text-align: right;
  padding-right: 12px;
  flex-shrink: 0;
}

.config-value {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.config-select {
  width: 140px;
}

.config-select-small {
  width: 100px;
}

:deep(.el-radio) {
  margin-right: 12px;
}

/* 20260110-阙文峰-隐藏颜色选择器的确认事和清除按钮 */
:deep(.el-color-dropdown__btns) {
  display: none !important;
}

:deep(.el-color-picker) {
  margin-left: 8px;
}
</style>
