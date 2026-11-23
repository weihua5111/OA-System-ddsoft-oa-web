<template>
  <div class="menu-config">
    <!-- 20260110-陈伟华-帮助按钮 -->
    <div class="help-btn" @click="showHelpDialog = true" title="配置说明" role="button" tabindex="0" @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()" @keydown.space.prevent="($event.currentTarget as HTMLElement).click()">
      <svg width="14" height="14" viewBox="0 0 1024 1024" fill="currentColor">
        <path d="M512 64C264.6 64 64 264.6 64 512s200.6 448 448 448 448-200.6 448-448S759.4 64 512 64zm0 820c-205.4 0-372-166.6-372-372s166.6-372 372-372 372 166.6 372 372-166.6 372-372 372z"/>
        <path d="M623.6 316.7C593.6 290.4 554 276 512 276s-81.6 14.5-111.6 40.7C369.2 346 352 380.7 352 420v7.6c0 4.4 3.6 8 8 8h48c4.4 0 8-3.6 8-8V420c0-44.1 43.1-80 96-80s96 35.9 96 80c0 31.1-22 59.6-56.1 72.7-21.2 8.1-39.2 22.3-52.1 40.9-13.1 19-19.9 41.8-19.9 64.9V620c0 4.4 3.6 8 8 8h48c4.4 0 8-3.6 8-8v-22.7c0-19.7 12.4-37.7 30.9-44.8 59-22.7 97.1-74.7 97.1-132.5 0.1-39.3-17.1-74-48.3-103.3z"/>
        <path d="M512 732m-40 0a40 40 0 1 0 80 0 40 40 0 1 0-80 0Z"/>
      </svg>
    </div>
    
    <!-- 20260110-陈伟华-帮助弹窗 -->
    <el-dialog v-model="showHelpDialog" title="菜单配置说明" width="600px">
      <div class="help-content">
        <h4>基础配置</h4>
        <ul>
          <li><b>选择菜单</b>：选择要显示的菜单数据集</li>
          <li><b>显示搜索</b>：在菜单区域显示搜索框</li>
          <li><b>启用用户头像</b>：显示当前登录用户信息</li>
          <li><b>显示Logo</b>：在菜单顶部显示Logo图片和文字</li>
          <li><b>菜单布局</b>：顶部横向菜单或左侧纵向菜单</li>
        </ul>
        
        <h4>全局样式配置</h4>
        <p class="help-tip">以下配置作为所有菜单级别的默认样式</p>
        <ul>
          <li><b>默认菜单文字</b>：菜单项未选中时的文字样式</li>
          <li><b>选中菜单文字</b>：菜单项选中时的文字样式</li>
          <li><b>菜单项高度</b>：每个菜单项的高度</li>
          <li><b>默认背景</b>：菜单项未选中时的背景</li>
          <li><b>选中背景</b>：菜单项选中时的背景</li>
          <li><b>指示条颜色</b>：选中菜单项左侧的指示条颜色</li>
        </ul>
        
        <h4>分级菜单样式</h4>
        <p class="help-tip">可为一级、二级、三级菜单分别配置样式，覆盖全局配置</p>
        <ul>
          <li>每个级别可单独配置：默认背景、默认文字、选中背景、选中文字、指示条颜色</li>
          <li>选择<b>"默认"</b>时使用上级的全局配置</li>
          <li>选择<b>"自定义"</b>时使用当前级别的独立配置</li>
          <li>选择<b>"隐藏"</b>时该样式不显示</li>
        </ul>
        
        <h4>内容展示容器</h4>
        <p class="help-tip">点击菜单项时，将菜单对应页面内容加载到指定业务容器中显示</p>
      </div>
    </el-dialog>
    <!-- 20260110-陈伟华-帮助按钮 -->
    
    
    <!-- 第一行：选择菜单 + 显示搜索 + 启用用户头像 -->
    <div class="config-row">
      <span class="config-label">选择菜单：</span>
      <el-select 
        v-model="localConfig.menuId" 
        placeholder="请选择菜单"
        class="config-select-small"
        :loading="menuLoading"
        @change="handleMenuChange"
      >
        <el-option 
          v-for="menu in menuTypeList" 
          :key="menu.id" 
          :label="menu.name" 
          :value="menu.id" 
        />
      </el-select>
      <el-checkbox v-model="localConfig.showSearch" @change="emitUpdate" class="checkbox-with-gap">显示搜索</el-checkbox>
      <el-checkbox v-model="localConfig.showAvatar" @change="emitUpdate">启用用户头像</el-checkbox>
    </div>
    
    <!-- 显示logo 单独一行 -->
    <div class="config-row">
      <span class="config-label">显示Logo：</span>
      <el-checkbox v-model="localConfig.showLogo" @change="emitUpdate">启用</el-checkbox>
      <template v-if="localConfig.showLogo">
        <el-button type="primary" size="small" @click="uploadLogo">上传</el-button>
        <input type="file" ref="logoInputRef" accept="image/*" style="display: none" @change="handleLogoUpload" />
        <span class="inline-label">文字：</span>
        <el-input 
          v-model="localConfig.logoText" 
          placeholder="logo文字" 
          class="logo-text-input"
          @input="emitUpdate"
        />
        <el-color-picker 
          v-model="localConfig.logoTextColor" 
          size="small"
          @change="emitUpdate"
        />
        <el-select 
          v-model="localConfig.logoTextSize" 
          class="logo-size-select"
          @change="emitUpdate"
        >
          <el-option v-for="size in fontSizes" :key="size" :label="`${size}px`" :value="size" />
        </el-select>
        <span class="inline-label">宽：</span>
        <el-input-number 
          v-model="localConfig.logoWidth" 
          :min="16" 
          :max="200"
          :step="1"
          size="small"
          controls-position="right"
          style="width: 70px"
          @change="emitUpdate"
        />
        <span class="inline-label">高：</span>
        <el-input-number 
          v-model="localConfig.logoHeight" 
          :min="16" 
          :max="200"
          :step="1"
          size="small"
          controls-position="right"
          style="width: 70px"
          @change="emitUpdate"
        />
      </template>
    </div>

    <!-- 选择菜单布局 -->
    <div class="config-row">
      <span class="config-label">选择菜单布局：</span>
      <el-radio-group v-model="localConfig.layout" @change="emitUpdate">
        <el-radio value="top">顶部</el-radio>
        <el-radio value="left">左侧</el-radio>
      </el-radio-group>
      
      <!-- 顶部菜单对齐方式 -->
      <template v-if="localConfig.layout === 'top'">
        <el-radio-group v-model="localConfig.menuAlign" @change="emitUpdate" style="margin-left: 16px;">
          <el-radio value="left">居左</el-radio>
          <el-radio value="center">居中</el-radio>
        </el-radio-group>
      </template>
      
      <!-- 左侧菜单折叠配置 -->
      <template v-if="localConfig.layout === 'left'">
        <span class="inline-label highlight-red">左侧菜单：</span>
        <el-radio-group v-model="localConfig.leftMenuConfig.defaultState" @change="emitUpdate">
          <el-radio value="collapsed">默认收起</el-radio>
          <el-radio value="expanded">默认展开</el-radio>
        </el-radio-group>
      </template>
    </div>
    
    <!-- 显示应用 单独一行（仅顶部菜单时显示）-->
    <div class="config-row" v-if="localConfig.layout === 'top'">
      <span class="config-label">显示应用：</span>
      <el-checkbox v-model="localConfig.leftMenuConfig.showApp" @change="emitUpdate">启用</el-checkbox>
      <template v-if="localConfig.leftMenuConfig.showApp">
        <span class="inline-label">应用URL：</span>
        <el-input 
          v-model="localConfig.leftMenuConfig.appUrl" 
          placeholder="请输入URL" 
          class="app-url-input"
          @input="emitUpdate"
        />
        <span class="inline-label">窗口大小：</span>
        <el-select 
          v-model="localConfig.leftMenuConfig.windowSize.mode" 
          class="config-select-small"
          @change="emitUpdate"
        >
          <el-option label="默认大小" value="default" />
          <el-option label="自定义大小" value="custom" />
        </el-select>
        <span class="inline-label">图标颜色：</span>
        <el-color-picker 
          v-model="localConfig.leftMenuConfig.appIconColor" 
          size="small"
          @change="emitUpdate"
        />
      </template>
    </div>
    
    <!-- 顶部菜单-自定义窗口大小配置 -->
    <template v-if="localConfig.layout === 'top' && localConfig.leftMenuConfig.showApp && localConfig.leftMenuConfig.windowSize.mode === 'custom'">
      <div class="config-row">
        <span class="config-label">宽：</span>
        <div class="config-value">
          <el-input-number 
            v-model="localConfig.leftMenuConfig.windowSize.width" 
            :min="100" 
            :max="2000"
            controls-position="right"
            @change="emitUpdate"
          />
          <el-select v-model="localConfig.leftMenuConfig.windowSize.widthUnit" class="unit-select" @change="emitUpdate">
            <el-option label="px" value="px" />
            <el-option label="%" value="%" />
          </el-select>
          <span class="inline-label">高：</span>
          <el-input-number 
            v-model="localConfig.leftMenuConfig.windowSize.height" 
            :min="100" 
            :max="2000"
            controls-position="right"
            @change="emitUpdate"
          />
          <el-select v-model="localConfig.leftMenuConfig.windowSize.heightUnit" class="unit-select" @change="emitUpdate">
            <el-option label="px" value="px" />
            <el-option label="%" value="%" />
          </el-select>
        </div>
      </div>
    </template>

    <!-- 默认菜单文字 -->
    <div class="config-row">
      <span class="config-label">默认菜单文字：</span>
      <div class="config-value">
        <el-radio-group v-model="localConfig.defaultTextStyle.mode" @change="emitUpdate">
          <el-radio value="default">默认</el-radio>
          <el-radio value="hidden">隐藏</el-radio>
          <el-radio value="custom">自定义</el-radio>
        </el-radio-group>
      </div>
    </div>
    <template v-if="localConfig.defaultTextStyle.mode === 'custom'">
      <div class="config-row">
        <span class="config-label">字号：</span>
        <div class="config-value">
          <el-select v-model="localConfig.defaultTextStyle.fontSize" class="config-select-small" @change="emitUpdate">
            <el-option v-for="size in fontSizes" :key="size" :label="`${size}px`" :value="size" />
          </el-select>
        </div>
      </div>
      <div class="config-row">
        <span class="config-label">颜色：</span>
        <div class="config-value">
          <el-radio-group v-model="defaultTextColorMode" @change="emitUpdate">
            <el-radio value="default">默认</el-radio>
            <el-radio value="custom">自定义</el-radio>
          </el-radio-group>
          <el-color-picker v-if="defaultTextColorMode === 'custom'" v-model="localConfig.defaultTextStyle.color" @change="emitUpdate" />
        </div>
      </div>
    </template>

    <!-- 选中菜单文字 -->
    <div class="config-row">
      <span class="config-label">选中菜单文字：</span>
      <div class="config-value">
        <el-radio-group v-model="localConfig.selectedTextStyle.mode" @change="emitUpdate">
          <el-radio value="default">默认</el-radio>
          <el-radio value="hidden">隐藏</el-radio>
          <el-radio value="custom">自定义</el-radio>
        </el-radio-group>
      </div>
    </div>
    <template v-if="localConfig.selectedTextStyle.mode === 'custom'">
      <div class="config-row">
        <span class="config-label">字号：</span>
        <div class="config-value">
          <el-select v-model="localConfig.selectedTextStyle.fontSize" class="config-select-small" @change="emitUpdate">
            <el-option v-for="size in fontSizes" :key="size" :label="`${size}px`" :value="size" />
          </el-select>
        </div>
      </div>
      <div class="config-row">
        <span class="config-label">颜色：</span>
        <div class="config-value">
          <el-radio-group v-model="selectedTextColorMode" @change="emitUpdate">
            <el-radio value="default">默认</el-radio>
            <el-radio value="custom">自定义</el-radio>
          </el-radio-group>
          <el-color-picker v-if="selectedTextColorMode === 'custom'" v-model="localConfig.selectedTextStyle.color" @change="emitUpdate" />
        </div>
      </div>
    </template>

    <!-- 菜单项高度 -->
    <div class="config-row">
      <span class="config-label">菜单项高度：</span>
      <div class="config-value">
        <el-radio-group v-model="localConfig.menuItemHeight.mode" @change="emitUpdate">
          <el-radio value="default">默认</el-radio>
          <el-radio value="custom">自定义</el-radio>
        </el-radio-group>
        <template v-if="localConfig.menuItemHeight.mode === 'custom'">
          <el-input-number 
            v-model="localConfig.menuItemHeight.value" 
            :min="20" 
            :max="100"
            controls-position="right"
            @change="emitUpdate"
          />
          <span>px</span>
        </template>
      </div>
    </div>

    <!-- 默认背景 -->
    <div class="config-row">
      <span class="config-label">默认背景：</span>
      <div class="config-value">
        <el-radio-group v-model="localConfig.defaultBackground.mode" @change="emitUpdate">
          <el-radio value="default">默认</el-radio>
          <el-radio value="hidden">隐藏</el-radio>
          <el-radio value="custom">自定义</el-radio>
        </el-radio-group>
      </div>
    </div>
    <template v-if="localConfig.defaultBackground.mode === 'custom'">
      <div class="config-row">
        <span class="config-label">类型：</span>
        <div class="config-value">
          <el-select v-model="localConfig.defaultBackground.type" class="config-select-small" @change="emitUpdate">
            <el-option label="纯色填充" value="solid" />
            <el-option label="渐变填充" value="gradient" />
          </el-select>
        </div>
      </div>
      <template v-if="localConfig.defaultBackground.type === 'solid'">
        <div class="config-row">
          <span class="config-label">颜色：</span>
          <div class="config-value">
            <el-color-picker v-model="localConfig.defaultBackground.color" @change="emitUpdate" />
          </div>
        </div>
      </template>
      <template v-else>
        <div class="config-row">
          <span class="config-label">起始颜色：</span>
          <div class="config-value">
            <el-color-picker v-model="localConfig.defaultBackground.gradientStart" @change="emitUpdate" />
          </div>
        </div>
        <div class="config-row">
          <span class="config-label">结束颜色：</span>
          <div class="config-value">
            <el-color-picker v-model="localConfig.defaultBackground.gradientEnd" @change="emitUpdate" />
          </div>
        </div>
        <div class="config-row">
          <span class="config-label">方向：</span>
          <div class="config-value">
            <el-select v-model="localConfig.defaultBackground.gradientDirection" class="config-select" @change="emitUpdate">
              <el-option label="从左到右" value="leftToRight" />
              <el-option label="从右到左" value="rightToLeft" />
              <el-option label="从上到下" value="topToBottom" />
              <el-option label="从下到上" value="bottomToTop" />
            </el-select>
          </div>
        </div>
      </template>
    </template>

    <!-- 选中背景 -->
    <div class="config-row">
      <span class="config-label">选中背景：</span>
      <div class="config-value">
        <el-radio-group v-model="localConfig.selectedBackground.mode" @change="emitUpdate">
          <el-radio value="default">默认</el-radio>
          <el-radio value="hidden">隐藏</el-radio>
          <el-radio value="custom">自定义</el-radio>
        </el-radio-group>
      </div>
    </div>
    <template v-if="localConfig.selectedBackground.mode === 'custom'">
      <div class="config-row">
        <span class="config-label">类型：</span>
        <div class="config-value">
          <el-select v-model="localConfig.selectedBackground.type" class="config-select-small" @change="emitUpdate">
            <el-option label="纯色填充" value="solid" />
            <el-option label="渐变填充" value="gradient" />
          </el-select>
        </div>
      </div>
      <template v-if="localConfig.selectedBackground.type === 'solid'">
        <div class="config-row">
          <span class="config-label">颜色：</span>
          <div class="config-value">
            <el-color-picker v-model="localConfig.selectedBackground.color" @change="emitUpdate" />
          </div>
        </div>
      </template>
      <template v-else>
        <div class="config-row">
          <span class="config-label">起始颜色：</span>
          <div class="config-value">
            <el-color-picker v-model="localConfig.selectedBackground.gradientStart" @change="emitUpdate" />
          </div>
        </div>
        <div class="config-row">
          <span class="config-label">结束颜色：</span>
          <div class="config-value">
            <el-color-picker v-model="localConfig.selectedBackground.gradientEnd" @change="emitUpdate" />
          </div>
        </div>
        <div class="config-row">
          <span class="config-label">方向：</span>
          <div class="config-value">
            <el-select v-model="localConfig.selectedBackground.gradientDirection" class="config-select" @change="emitUpdate">
              <el-option label="从左到右" value="leftToRight" />
              <el-option label="从右到左" value="rightToLeft" />
              <el-option label="从上到下" value="topToBottom" />
              <el-option label="从下到上" value="bottomToTop" />
            </el-select>
          </div>
        </div>
      </template>
    </template>

    <!-- 选中指示条颜色 -->
    <div class="config-row">
      <span class="config-label">指示条颜色：</span>
      <div class="config-value">
        <el-color-picker v-model="localConfig.selectedIndicatorColor" @change="emitUpdate" size="small" />
      </div>
    </div>

    <!-- 20260110-陈伟华-分级菜单样式配置 -->
    <div class="config-section-title">分级菜单样式</div>
    <el-collapse v-model="activeLevelPanels" class="level-style-collapse">
      <el-collapse-item title="一级菜单样式" name="level1">
        <MenuLevelStyleConfig 
          v-model="localConfig.level1Style" 
          @update:modelValue="handleLevel1StyleUpdate"
        />
      </el-collapse-item>
      <el-collapse-item title="二级菜单样式" name="level2">
        <MenuLevelStyleConfig 
          v-model="localConfig.level2Style" 
          @update:modelValue="handleLevel2StyleUpdate"
        />
      </el-collapse-item>
      <el-collapse-item title="三级菜单样式" name="level3">
        <MenuLevelStyleConfig 
          v-model="localConfig.level3Style" 
          @update:modelValue="handleLevel3StyleUpdate"
        />
      </el-collapse-item>
    </el-collapse>

    <!-- 菜单内容展示容器 -->
    <div class="config-row" v-if="businessContainerList.length > 0">
      <span class="config-label">内容展示容器：</span>
      <div class="config-value">
        <el-select 
          v-model="localConfig.contentContainerId" 
          placeholder="选择业务容器"
          clearable
          @change="emitUpdate"
          @clear="() => { localConfig.contentContainerId = ''; emitUpdate() }"
          style="width: 160px;"
        >
          <el-option 
            v-for="item in businessContainerList" 
            :key="item.id" 
            :label="item.name" 
            :value="item.id" 
          />
        </el-select>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import { ref, reactive, watch, computed, onMounted, toRaw } from 'vue'
import { MenuConfig, defaultMenuConfig, MenuLevelStyle, defaultLevel1Style, defaultLevel2Style, defaultLevel3Style } from '@/views/design/types/businessContainer'
import useCanvas from '@/views/design/views/Canvas/useCanvas'
import { BusinessContainer } from '@/views/design/extension/object/BusinessContainer'
// 20260109-陈伟华-导入菜单API
import { fetchGetMenuTypeList } from '@/service/api/system/menu-admin'
import { uploadDesignAsset } from '@/views/design/api/file'
import { ElMessage } from 'element-plus'
// 20260110-陈伟华-导入菜单级别样式配置组件
import MenuLevelStyleConfig from './MenuLevelStyleConfig.vue'

const props = defineProps<{
  modelValue: MenuConfig
  currentContainerId?: string  // 当前业务容器ID，排除自己
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: MenuConfig): void
}>()

const logoInputRef = ref<HTMLInputElement | null>(null)
const fontSizes = [12, 13, 14, 15, 16, 18, 20, 22, 24]

// 20260110-陈伟华-帮助弹窗显示状态
const showHelpDialog = ref(false)

// 文字颜色模式
const defaultTextColorMode = ref('custom')
const selectedTextColorMode = ref('custom')

// 20260110-陈伟华-分级样式折叠面板展开状态
const activeLevelPanels = ref<string[]>([])

// 业务容器列表
const businessContainerList = ref<{ id: string; name: string }[]>([])

// 20260109-陈伟华-菜单类型列表（从后台获取）
const menuTypeList = ref<{ id: string; name: string }[]>([])
const menuLoading = ref(false)

// 20260914-chenweihua-菜单类型列表与 menu-admin/home 同源（idStr 防精度丢失）
const loadMenuTypeList = async () => {
  menuLoading.value = true
  try {
    const res: any = await fetchGetMenuTypeList()
    const list = res?.data || []
    menuTypeList.value = (Array.isArray(list) ? list : []).map((item: any) => ({
      id: String(item.idStr || item.id || ''),
      name: item.name || ''
    })).filter((m: { id: string }) => m.id)
  } catch (err) {
    console.error('加载菜单列表异常', err)
  } finally {
    menuLoading.value = false
  }
}

// 获取工作区的业务容器列表
const loadBusinessContainers = () => {
  const [canvas] = useCanvas()
  if (!canvas) return
  
  const containers: { id: string; name: string }[] = []
  let containerIndex = 0
  canvas.getObjects().forEach((obj: any) => {
    if (obj instanceof BusinessContainer) {
      containerIndex++
      const indexId = `bc_index_${containerIndex}`
      
      // 排除当前正在编辑的业务容器（菜单本身）
      if (props.currentContainerId && obj.id === props.currentContainerId) return
      
      // 使用和设置页面一样的默认名称格式
      const defaultName = `业务容器-${obj.id?.slice(0, 6) || ''}`
      const displayName = obj.businessContainerData?.displayName || defaultName
      containers.push({
        id: indexId,
        name: displayName
      })
    }
  })
  businessContainerList.value = containers
}

onMounted(() => {
  loadBusinessContainers()
  // 20260109-陈伟华-加载菜单类型列表
  loadMenuTypeList()
})

/**
 * 2026-09-14 chenweihua：menuConfig 来自 reactive v-model，浅展开后嵌套仍是 Proxy，
 * structuredClone 会抛 DataCloneError，setup 失败后 localConfig 未初始化就会读不到 menuId。
 */
const safeCloneConfig = <T>(value: T): T => {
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

/** 2026-09-14 chenweihua：分级样式深合并，避免残缺旧数据缺 defaultBackground 把子组件打挂 */
const normalizeLevelStyle = (
  style: Partial<MenuLevelStyle> | null | undefined,
  fallback: MenuLevelStyle
): MenuLevelStyle => {
  const source = toRaw(style || {}) as Partial<MenuLevelStyle>
  return {
    ...fallback,
    ...source,
    defaultBackground: {
      ...fallback.defaultBackground,
      ...toRaw(source.defaultBackground || {})
    },
    defaultTextStyle: {
      ...fallback.defaultTextStyle,
      ...toRaw(source.defaultTextStyle || {})
    },
    selectedBackground: {
      ...fallback.selectedBackground,
      ...toRaw(source.selectedBackground || {})
    },
    selectedTextStyle: {
      ...fallback.selectedTextStyle,
      ...toRaw(source.selectedTextStyle || {})
    },
    indicatorColor: source.indicatorColor ?? fallback.indicatorColor
  }
}

const buildLocalConfig = (val?: MenuConfig | null): MenuConfig => {
  const source = toRaw(val || {}) as Partial<MenuConfig>
  return safeCloneConfig({
    ...defaultMenuConfig,
    ...source,
    level1Style: normalizeLevelStyle(source.level1Style, defaultLevel1Style),
    level2Style: normalizeLevelStyle(source.level2Style, defaultLevel2Style),
    level3Style: normalizeLevelStyle(source.level3Style, defaultLevel3Style),
    leftMenuConfig: {
      ...defaultMenuConfig.leftMenuConfig,
      ...toRaw(source.leftMenuConfig || {}),
      windowSize: {
        ...defaultMenuConfig.leftMenuConfig.windowSize,
        ...toRaw(source.leftMenuConfig?.windowSize || {})
      }
    }
  })
}

// 本地配置（深拷贝）
const localConfig = reactive<MenuConfig>(buildLocalConfig(props.modelValue))

// 发送更新
const emitUpdate = () => {
  emit('update:modelValue', safeCloneConfig(toRaw(localConfig)))
}

// 20260110-陈伟华-处理一级菜单样式更新
const handleLevel1StyleUpdate = (style: MenuLevelStyle) => {
  localConfig.level1Style = style
  emitUpdate()
}

// 20260110-陈伟华-处理二级菜单样式更新
const handleLevel2StyleUpdate = (style: MenuLevelStyle) => {
  localConfig.level2Style = style
  emitUpdate()
}

// 20260110-陈伟华-处理三级菜单样式更新
const handleLevel3StyleUpdate = (style: MenuLevelStyle) => {
  localConfig.level3Style = style
  emitUpdate()
}

// 20260109-陈伟华-处理菜单选择变化
const handleMenuChange = (menuId: string) => {
  // 找到选中的菜单，保存菜单名称
  const selectedMenu = menuTypeList.value.find(m => m.id === menuId)
  if (selectedMenu) {
    localConfig.menuName = selectedMenu.name
    // 如果logoText为空，使用菜单名称
    if (!localConfig.logoText) {
      localConfig.logoText = selectedMenu.name
    }
  } else {
    localConfig.menuName = ''
  }
  emitUpdate()
}

// 上传 logo
const uploadLogo = () => {
  logoInputRef.value?.click()
}

const handleLogoUpload = (event: Event) => {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  // 20260914-chenweihua-logo 走统一附件，不把 dataURL 写进画布
  void uploadDesignAsset(file)
    .then(url => {
      localConfig.logoUrl = url
      emitUpdate()
    })
    .catch(() => {
      ElMessage.error('Logo 上传失败')
    })
  input.value = ''
}

// 监听外部值变化
// 20260110-陈伟华-确保分级样式配置有默认值
watch(() => props.modelValue, (val) => {
  Object.assign(localConfig, buildLocalConfig(val))
}, { deep: true })
</script>

<style lang="scss" scoped>
.menu-config {
  padding: 8px 0;
  position: relative;
}

/* 20260110-陈伟华-帮助按钮样式 */
.help-btn {
  position: absolute;
  top: 0;
  right: 0;
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  color: var(--text-3, rgb(136, 136, 136));
  border-radius: 50%;
  transition: all 0.2s;
  
  &:hover {
    color: #409eff;
    background: #ecf5ff;
  }
}

/* 20260110-陈伟华-帮助内容样式 */
.help-content {
  font-size: 13px;
  line-height: 1.8;
  color: var(--text-2, rgb(102, 102, 102));
  
  h4 {
    font-size: 14px;
    color: var(--text-1, rgb(26, 26, 26));
    margin: 16px 0 8px 0;
    padding-left: 8px;
    border-left: 3px solid #409eff;
    
    &:first-child {
      margin-top: 0;
    }
  }
  
  ul {
    margin: 0;
    padding-left: 20px;
  }
  
  li {
    margin-bottom: 4px;
  }
  
  b {
    color: var(--text-1, rgb(26, 26, 26));
  }
  
  .help-tip {
    color: var(--text-3, rgb(136, 136, 136));
    font-size: 12px;
    margin: 4px 0 8px 0;
  }
}

.config-row {
  display: flex;
  align-items: center;
  margin-bottom: 12px;
}

.config-label {
  width: 110px;
  font-size: 13px;
  color: var(--text-2, rgb(102, 102, 102));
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

.highlight-red {
  color: #f56c6c;
}

.highlight-green {
  color: #67c23a;
}

.inline-label {
  margin-left: 20px;
  font-size: 13px;
  color: var(--text-2, rgb(102, 102, 102));
}

.config-select {
  width: 140px;
}

.config-select-small {
  width: 100px;
}

.config-input {
  width: 180px;
}

.logo-text-input {
  width: 100px;
  margin-left: 8px;
}

.logo-size-select {
  width: 75px;
  margin-left: 4px;
}

.app-url-input {
  width: 140px;
}

.unit-select {
  width: 60px;
}

:deep(.el-checkbox) {
  margin-right: 8px;
}

.checkbox-with-gap {
  margin-left: 20px !important;
}

:deep(.el-radio) {
  margin-right: 12px;
}

:deep(.el-input-number) {
  width: 100px;
}

:deep(.el-color-picker) {
  margin-left: 8px;
}

/* 隐藏颜色选择器的确认和清除按钮，选择即生效 */
:deep(.el-color-dropdown__btns) {
  display: none !important;
}

/* 20260110-陈伟华-分级样式配置区域 */
.config-section-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
  margin: 16px 0 8px 0;
  padding-left: 8px;
  border-left: 3px solid #409eff;
}

.level-style-collapse {
  border: none;
  
  :deep(.el-collapse-item__header) {
    font-size: 13px;
    height: 36px;
    line-height: 36px;
    background: var(--fill-2, rgb(247, 248, 250));
    padding-left: 12px;
  }
  
  :deep(.el-collapse-item__content) {
    padding: 8px 0 0 0;
  }
  
  :deep(.el-collapse-item__wrap) {
    border-bottom: none;
  }
}
</style>
