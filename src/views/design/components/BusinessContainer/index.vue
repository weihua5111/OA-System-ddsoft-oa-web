<template>
  <div class="business-container-wrapper">
    <!-- 悬浮工具栏 - 使用 Teleport 挂载到 body -->
    <Teleport to="body">
      <Toolbar
        ref="toolbarRef"
        :container="hoverContainer"
        @openSettings="openSettingsDialog"
        @openTitle="openTitleDialog"
        @deleted="onContainerDeleted"
      />
    </Teleport>

    <!-- 设置弹框 -->
    <el-dialog
      v-model="settingsDialogVisible"
      :width="settingsDialogWidth"
      :close-on-click-modal="false"
      :modal="false"
      draggable
      append-to-body
      destroy-on-close
      class="settings-dialog"
    >
      <template #header>
        <div class="dialog-header">
          <span class="dialog-title">设置</span>
          <div class="dialog-name-input">
            <span class="name-label">容器名称：</span>
            <el-input
              v-model="containerDisplayName"
              placeholder="输入容器名称"
              size="small"
              style="width: 200px;"
              @input="onContainerNameChange"
            />
          </div>
        </div>
      </template>
      <SettingsContent
        ref="settingsContentRef"
        v-if="hoverContainer"
        :container="hoverContainer"
        @loadPage="handleLoadPage"
        @openUrl="handleOpenUrl"
        @configChanged="patchCurrentOverlay"
      />
      <template #footer>
        <el-button @click="closeSettingsDialog">关闭</el-button>
        <el-button type="primary" @click="saveToLocal">保存</el-button>
      </template>
    </el-dialog>

    <!-- 标题设置弹框 -->
    <el-dialog
      v-model="titleDialogVisible"
      title="标题设置"
      width="600px"
      :close-on-click-modal="false"
      :modal="false"
      draggable
      append-to-body
      destroy-on-close
    >
      <TitleConfigPanel
        v-if="hoverContainer"
        ref="titleConfigPanelRef"
        :container="hoverContainer"
        @configChanged="patchCurrentOverlay"
      />
      <template #footer>
        <el-button @click="titleDialogVisible = false">关闭</el-button>
        <el-button type="primary" @click="saveToLocal">保存</el-button>
      </template>
    </el-dialog>

    <!-- 编辑器内的内容覆盖层 -->
    <!-- 2026-09-14 chenweihua：变换中内容区保持显示（藏了会透出蓝底/变透明）；靠直写 DOM transform 减残影 -->
    <div ref="overlaysRootRef" class="bc-editor-overlays">
      <div
        v-for="overlay in containerOverlays"
        :key="overlay.id"
        class="bc-overlay-item"
        :data-bc-id="overlay.id"
        :class="{
          'bc-overlay-carousel': overlay.type === 'carousel',
          'bc-overlay-has-title': overlay.titleHeight > 0
        }"
        :style="overlay.style"
      >
        <!-- 2026-09-14 chenweihua：HTML 标题（选中/移动时 canvas 不再画标题，从源头去掉标题下蓝条） -->
        <!-- 2026-09-16 chenweihua：与预览共用 BcTitleShield，配置字段两边同画 -->
        <BcTitleShield :meta="overlay" />
        <div class="bc-overlay-body">
          <!-- 2026-09-15 chenweihua：全量 Viewer 抽到 BusinessOverlayBody，与 Preview 共用 -->
          <BusinessOverlayBody :overlay="overlay" :interactive="false" :show-editor-mask="true" />
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
// 2026-09-16 chenweihua：显式注册，避免 HMR 只热更模板时解析不到新建组件
import BcTitleShield from './BcTitleShield.vue'
export default {
  components: { BcTitleShield }
}
</script>
<script lang="ts" setup>
import { ref, computed, onMounted, onUnmounted, nextTick, shallowRef, toRaw } from 'vue'
import { Point, util } from 'fabric'
import { ElMessage } from 'element-plus'
import { BusinessContainer } from '@/views/design/extension/object/BusinessContainer'
import { ElementNames } from '@/views/design/types/elements'
import { WorkSpaceCommonType } from '@/views/design/configs/canvas'
import useCanvas from '@/views/design/views/Canvas/useCanvas'
import { useTemplatesStore } from '@/views/design/store'
import Toolbar from './Toolbar.vue'
import SettingsContent from './SettingsContent.vue'
import TitleConfigPanel from './TitleConfigPanel.vue'
import BusinessOverlayBody from './BusinessOverlayBody.vue'
import { defaultBanShiTongConfig } from '@/views/design/types/businessContainer'
import { FULL_BUSINESS_CONFIG_TYPES } from '@/views/design/preview-runtime/contentTypeSets'
import { getTitleShieldMeta } from '@/views/design/preview-runtime/computeOverlayStyle'

const templatesStore = useTemplatesStore()

// 容器覆盖层接口
interface ContainerOverlay {
  id: string
  type: string
  config: any
  titleConfig: any  // 20260428-标题配置
  menuConfig: any  // 菜单配置
  appConfig: any   // 应用配置
  folderConfig: any // 文件夹配置
  layoutContainerConfig: any // 20260914-chenweihua-布局容器配置
  banShiTongConfig: any // 20260915-chenweihua-办事通配置
  articleListConfig: any // 文章列表配置
  searchConfig: any // 搜索配置
  serviceHallConfig: any // 政务服务大厅配置
  employeeServiceConfig: any // 自助平台配置
  appWorkbenchConfig: any // 应用工作台配置
  helpCenterConfig: any // 帮助中心配置
  projectManageConfig: any // 项目管理配置
  contractManageConfig: any // 合同管理配置
  hrManageConfig: any // 人事系统配置
  appCenterConfig: any // 应用中心配置
  homeTemplateConfig: any // 首页模板配置
  loginPageConfig: any // 登录页面配置
  trainingPlatformConfig: any // 培训平台配置
  url: string
  placeholder: string
  /** 无内容占位底色 */
  emptyBg?: string
  /** 标题栏高度（HTML 盾） */
  titleHeight?: number
  titleBg?: string
  titleColor?: string
  titleFontSize?: number
  titleText?: string
  /** 2026-09-16 chenweihua：标题「更多」与预览盾一致 */
  moreEnabled?: boolean
  moreText?: string
  moreTextColor?: string
  moreFontSize?: number
  iconSrc?: string
  moreIconSrc?: string
  shieldStyle?: Record<string, string>
  /** 2026-09-14 chenweihua：拉角非等比时标题盾反缩放，保持标题不歪 */
  titleInvScale?: string
  style: any
}

const containerOverlays = ref<ContainerOverlay[]>([])
/**
 * 2026-09-14 chenweihua：
 * - transformingOverlayId：当前拖/缩放的容器 id，用于轻量同步；内容区始终显示（避免移动变透明/露蓝）
 * - 其它容器 Overlay 始终显示，避免「动 A 导致 B 变透明」
 */
const transformingOverlayId = ref<string | null>(null)
let rafPending = false
/** 2026-09-14 chenweihua：Overlay 根节点，变换中直写 DOM style，避开 Vue 响应式每帧重渲染 */
const overlaysRootRef = ref<HTMLElement | null>(null)
/** 2026-09-14 chenweihua：当前拖动 Overlay 的 DOM，避免每帧 querySelector */
let transformingOverlayEl: HTMLElement | null = null
/** Overlay DOM 缓存，避免每帧 querySelector；updateOverlays 重建列表时清空 */
const overlayElById = new Map<string, HTMLElement>()

const toolbarRef = ref<InstanceType<typeof Toolbar> | null>(null)
const settingsContentRef = ref<InstanceType<typeof SettingsContent> | null>(null)
const titleConfigPanelRef = ref<InstanceType<typeof TitleConfigPanel> | null>(null)
const settingsDialogVisible = ref(false)
/** 20260915-chenweihua-办事通字段多，设置弹框略加宽 */
const settingsDialogWidth = computed(() => {
  const t = hoverContainer.value?.businessContainerData?.businessConfig?.contentType
  return t === 'banShiTong' ? '1200px' : '960px'
})
const titleDialogVisible = ref(false)
const hoverContainer = ref<BusinessContainer | null>(null)
const containerDisplayName = ref('')

// 容器名称变更
const onContainerNameChange = () => {
  if (hoverContainer.value) {
    hoverContainer.value.businessContainerData.displayName = containerDisplayName.value
  }
}

/**
 * 2026-09-14 chenweihua：无内容占位底色（浅色，便于识别且不刺眼）
 */
const EMPTY_PLACEHOLDER_BG: Record<string, string> = {
  page: '#E8F5E9',
  menu: '#E3F2FD',
  carousel: '#F3E5F5',
  app: '#FFF3E0',
  folder: '#EFEBE9',
  layoutContainer: '#E3F2FD',
  banShiTong: '#F3EFFF',
  articleList: '#FCE4EC',
  search: '#ECEFF1',
  serviceHall: '#E6F4FF',
  procurement: '#FDF6EC',
  employeeService: '#E8F3FF',
  appWorkbench: '#E8F0FF',
  helpCenter: '#E8F3FF',
  projectManage: '#E3F2FD',
  contractManage: '#E8F8EF',
  hrManage: '#F3E8FF',
  appCenter: '#E8F0FF',
  homeTemplate: '#E8F3FF',
  loginPage: '#E6F4FF',
  trainingPlatform: '#E8F0FE'
}

const getEmptyPlaceholderBg = (contentType: string) =>
  EMPTY_PLACEHOLDER_BG[contentType] || '#E8F3FF'

/**
 * 2026-09-14 chenweihua：updateOverlays 深拷贝兜底。
 * searchConfig 等业务配置里可能混入 Vue Proxy / 函数 / 不可 clone 引用，
 * 直接 structuredClone 会抛 DataCloneError 并在 object:modified 时刷屏。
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

const normalizeBusinessContainer = (container: BusinessContainer) => {
  // 2026-09-14 chenweihua：刷新/入画时把残留 scale 折进宽高并刷新坐标，否则 Overlay 首帧歪、要点一下才正
  ;(container as any).objectCaching = false
  ;(container as any)._cacheCanvas = null
  if (typeof (container as any).bakeScaleIntoDimensions === 'function') {
    ;(container as any).bakeScaleIntoDimensions()
  }
  if (container.fill && container.fill !== 'rgba(0,0,0,0)' && container.fill !== 'transparent') {
    container.set('fill', 'rgba(0,0,0,0)')
  }
}

/**
 * 2026-09-17 chenweihua：HTML Overlay 固定盖在 canvas 上，Fabric 栈序无法穿透。
 * 对压在本 BC 之上且相交的对象，在 Overlay 上挖洞，让上层图形露出来。
 */
const getTopLevelObject = (obj: any) => {
  let cur = obj
  while (cur?.group) cur = cur.group
  return cur
}

const isWorkspaceLayerObject = (obj: any) => {
  const id = obj?.id
  return typeof id === 'string' && (WorkSpaceCommonType as readonly string[]).includes(id)
}

const buildOverlayClipPath = (container: any, canvas: any, vpt: number[]): string => {
  if (!container || !canvas?.getObjects) return 'none'
  const topLevel = getTopLevelObject(container)
  const objects = canvas.getObjects() as any[]
  const idx = objects.indexOf(topLevel)
  if (idx < 0 || idx >= objects.length - 1) return 'none'

  const width = Math.abs(container.width || 0)
  const height = Math.abs(container.height || 0)
  if (width <= 0 || height <= 0) return 'none'

  let inv: number[]
  try {
    const fullM = util.multiplyTransformMatrices(vpt, container.calcTransformMatrix())
    inv = util.invertTransform(fullM)
  } catch {
    return 'none'
  }

  const cx = width / 2
  const cy = height / 2
  const holes: string[] = []

  for (let i = idx + 1; i < objects.length; i++) {
    const upper = objects[i]
    if (!upper || upper.visible === false) continue
    if (isWorkspaceLayerObject(upper)) continue
    if (upper === topLevel) continue
    try {
      upper.setCoords?.()
      const ur = upper.getBoundingRect?.()
      if (!ur || (ur.width ?? 0) <= 0 || (ur.height ?? 0) <= 0) continue

      const corners = [
        util.transformPoint(new Point(ur.left, ur.top), inv),
        util.transformPoint(new Point(ur.left + ur.width, ur.top), inv),
        util.transformPoint(new Point(ur.left + ur.width, ur.top + ur.height), inv),
        util.transformPoint(new Point(ur.left, ur.top + ur.height), inv)
      ]
      // CSS：matrix 后再算 local；元素内先 translate(-50%,-50%)，故 object-local + 中心 → 元素坐标
      const xs = corners.map(p => p.x + cx)
      const ys = corners.map(p => p.y + cy)
      let minX = Math.min(...xs)
      let maxX = Math.max(...xs)
      let minY = Math.min(...ys)
      let maxY = Math.max(...ys)
      // 与容器无重叠则无需挖洞
      if (maxX <= 0 || maxY <= 0 || minX >= width || minY >= height) continue
      minX = Math.max(0, minX)
      minY = Math.max(0, minY)
      maxX = Math.min(width, maxX)
      maxY = Math.min(height, maxY)
      if (maxX - minX < 1 || maxY - minY < 1) continue
      holes.push(
        `${minX}px ${minY}px, ${maxX}px ${minY}px, ${maxX}px ${maxY}px, ${minX}px ${maxY}px, ${minX}px ${minY}px`
      )
    } catch {
      /* ignore */
    }
  }

  if (!holes.length) return 'none'
  return `polygon(evenodd, 0px 0px, ${width}px 0px, ${width}px ${height}px, 0px ${height}px, 0px 0px, ${holes.join(', ')})`
}

/**
 * 20260914-chenweihua-从单个业务容器构建 Overlay 数据
 * 意图：全量 rebuild 与单容器 patch 共用同一构建，避免两套逻辑漂移
 */
const buildOverlayFromContainer = (
  container: BusinessContainer,
  vpt: number[]
): ContainerOverlay | null => {
  if (container.visible === false) return null

  normalizeBusinessContainer(container)

  const containerData = container.businessContainerData
  if (!containerData?.businessConfig) return null

  const contentType = containerData.businessConfig.contentType || 'page'

  let url = ''
  let placeholder = ''
  let config = null

  if (contentType === 'page') {
    const pageConfig = containerData.businessConfig.pageConfig?.primary
    if (pageConfig) {
      if (pageConfig.url) {
        url = pageConfig.url
        if (!/^https?:\/\//i.test(url)) {
          url = 'https://' + url
        }
      } else {
        placeholder = '未配置 URL'
      }
    }
  } else if (contentType === 'carousel') {
    const carouselConfig = containerData.businessConfig.carouselConfig
    if (carouselConfig && carouselConfig.images && carouselConfig.images.length > 0) {
      config = safeCloneConfig(carouselConfig)
    } else {
      placeholder = '请配置轮播图'
    }
  } else if (contentType === 'menu') {
    const menuConfig = containerData.businessConfig.menuConfig
    if (menuConfig) {
      config = safeCloneConfig(menuConfig)
    } else {
      placeholder = '请配置菜单'
    }
  } else if (contentType === 'app') {
    const appConfig = containerData.businessConfig.appConfig
    if (appConfig && appConfig.customApps && appConfig.customApps.length > 0) {
      config = safeCloneConfig(appConfig)
    } else {
      placeholder = '请配置应用'
    }
  } else if (contentType === 'folder') {
    const folderConfig = containerData.businessConfig.folderConfig
    if (folderConfig && (folderConfig.localFolders?.length > 0 || folderConfig.folderIds?.length > 0)) {
      config = safeCloneConfig(folderConfig)
    } else {
      placeholder = '请配置文件夹'
    }
  } else if (contentType === 'layoutContainer') {
    const lc = containerData.businessConfig.layoutContainerConfig
    config = safeCloneConfig(lc || {})
    if (!lc?.menuId) placeholder = '请绑定菜单来源'
  } else if (contentType === 'banShiTong') {
    // 20260915-chenweihua-办事通始终有默认配置可渲染
    const bst = containerData.businessConfig.banShiTongConfig
    config = safeCloneConfig(bst && Object.keys(bst).length ? bst : defaultBanShiTongConfig)
  } else if (contentType === 'articleList') {
    const articleListConfig = containerData.businessConfig.articleListConfig
    config = safeCloneConfig(articleListConfig || {})
  } else if (contentType === 'search') {
    const searchConfig = containerData.businessConfig.searchConfig
    if (searchConfig) {
      config = safeCloneConfig(searchConfig)
    } else {
      placeholder = '请配置搜索'
    }
  } else if (contentType === 'serviceHall' || contentType === 'procurement') {
    config = safeCloneConfig(containerData.businessConfig)
  } else if (FULL_BUSINESS_CONFIG_TYPES.has(contentType)) {
    // 2026-09-15 chenweihua：与 Preview contentTypeSets 同一张表，避免 taskPanel 等拼写漂移
    config = safeCloneConfig(containerData.businessConfig)
  }

  const width = Math.abs(container.width || 0)
  const height = Math.abs(container.height || 0)
  const fullM = util.multiplyTransformMatrices(vpt, container.calcTransformMatrix())
  const transformStr =
    `matrix(${fullM[0]}, ${fullM[1]}, ${fullM[2]}, ${fullM[3]}, ${fullM[4]}, ${fullM[5]}) ` +
    `translate(-50%, -50%)`
  // 2026-09-17 chenweihua：首帧也按栈序挖洞，避免拖入矩形后要等 after:render 才露出
  const [canvasForClip] = useCanvas()
  const clipPath = buildOverlayClipPath(container, canvasForClip, vpt)

  const br = (containerData.borderRadius || {}) as {
    topLeft?: number
    topRight?: number
    bottomLeft?: number
    bottomRight?: number
  }
  const borderRadiusCss = `${br.topLeft ?? 0}px ${br.topRight ?? 0}px ${br.bottomRight ?? 0}px ${br.bottomLeft ?? 0}px`

  return {
    id: container.id as string,
    type: contentType,
    config,
    titleConfig: safeCloneConfig(containerData.titleConfig),
    menuConfig: contentType === 'menu' ? config : null,
    appConfig: contentType === 'app' ? config : null,
    folderConfig: contentType === 'folder' ? config : null,
    layoutContainerConfig: contentType === 'layoutContainer' ? config : null,
    banShiTongConfig: contentType === 'banShiTong' ? config : null,
    articleListConfig: contentType === 'articleList' ? config : null,
    searchConfig: contentType === 'search' ? config : null,
    serviceHallConfig: contentType === 'serviceHall' || contentType === 'procurement' ? config : null,
    employeeServiceConfig: contentType === 'employeeService' ? config : null,
    appWorkbenchConfig: contentType === 'appWorkbench' ? config : null,
    helpCenterConfig: contentType === 'helpCenter' ? config : null,
    projectManageConfig: contentType === 'projectManage' ? config : null,
    contractManageConfig: contentType === 'contractManage' ? config : null,
    hrManageConfig: contentType === 'hrManage' ? config : null,
    appCenterConfig: contentType === 'appCenter' ? config : null,
    homeTemplateConfig: contentType === 'homeTemplate' ? config : null,
    loginPageConfig: contentType === 'loginPage' ? config : null,
    trainingPlatformConfig: contentType === 'trainingPlatform' ? config : null,
    url,
    placeholder,
    emptyBg: getEmptyPlaceholderBg(contentType),
    ...getTitleShieldMeta(containerData.titleConfig),
    style: {
      position: 'absolute',
      left: '0px',
      top: '0px',
      width: `${width}px`,
      height: `${height}px`,
      transformOrigin: '0 0',
      transform: transformStr,
      borderRadius: borderRadiusCss,
      overflow: 'visible',
      pointerEvents: 'none',
      clipPath
    }
  }
}

/**
 * 2026-09-15 chenweihua：收集画布上全部 BusinessContainer（含 Group 内）
 * 成组后顶层 getObjects 看不到组内 BC，不深挖会导致 Overlay 被清掉、内容像被删
 */
const collectBusinessContainers = (objects: any[] | undefined, out: BusinessContainer[] = []): BusinessContainer[] => {
  if (!objects?.length) return out
  for (const obj of objects) {
    if (!obj) continue
    const t = String(obj.type || '')
    if (t === 'BusinessContainer' || t === 'businesscontainer') {
      out.push(obj as BusinessContainer)
      continue
    }
    if (typeof obj.getObjects === 'function') {
      collectBusinessContainers(obj.getObjects(), out)
    }
  }
  return out
}

// 更新覆盖层位置和内容（增删对象 / 选择清空等需要全量对齐画布）
const updateOverlays = () => {
  const [canvas] = useCanvas()
  if (!canvas) return

  const overlays: ContainerOverlay[] = []
  const vpt = canvas.viewportTransform || [1, 0, 0, 1, 0, 0]

  collectBusinessContainers(canvas.getObjects()).forEach(obj => {
    const overlay = buildOverlayFromContainer(obj, vpt)
    if (overlay) overlays.push(overlay)
  })

  containerOverlays.value = overlays
  // 列表重建后清 DOM 缓存，避免指向已卸载节点
  overlayElById.clear()
  transformingOverlayEl = null
}

/**
 * 20260914-chenweihua-设置改动只 patch 当前容器 Overlay
 * 意图：避免连环刷时深拷贝/重建其它容器；找不到目标时回退全量
 */
const patchOverlay = (containerId?: string | null) => {
  const id = containerId != null ? String(containerId) : ''
  if (!id) {
    updateOverlays()
    return
  }

  const [canvas] = useCanvas()
  if (!canvas) return

  const container = collectBusinessContainers(canvas.getObjects()).find(
    obj => String(obj.id) === id
  )
  if (!container) {
    updateOverlays()
    return
  }

  const vpt = canvas.viewportTransform || [1, 0, 0, 1, 0, 0]
  const next = buildOverlayFromContainer(container, vpt)
  const list = containerOverlays.value
  const idx = list.findIndex(o => String(o.id) === id)

  if (!next) {
    if (idx >= 0) {
      list.splice(idx, 1)
      overlayElById.delete(id)
      if (transformingOverlayId.value === id) transformingOverlayEl = null
    }
    return
  }

  if (idx >= 0) {
    // 20260914-chenweihua-splice 替换，确保布局容器配置（含区域背景）触发重渲染
    list.splice(idx, 1, next)
  } else {
    list.push(next)
  }
}

/** 设置弹窗 / 标题弹窗：只刷当前 hover 容器 */
const patchCurrentOverlay = () => {
  patchOverlay(hoverContainer.value?.id as string | undefined)
}

/**
 * 2026-09-14 chenweihua：after:render / 视口变换时立刻跟矩阵。
 * 再套一层 RAF 会让 Overlay 永远慢画布一帧——空格平移时内容留原地、松手才跳过来。
 */
const throttledUpdateOverlays = () => {
  if (rafPending) return
  rafPending = true
  try {
    syncOverlayTransforms({ all: true })
  } finally {
    rafPending = false
  }
}

const getOverlayEl = (id: string): HTMLElement | null => {
  const cached = overlayElById.get(id)
  if (cached && cached.isConnected) return cached
  if (!overlaysRootRef.value) return null
  const el = overlaysRootRef.value.querySelector(
    `.bc-overlay-item[data-bc-id="${CSS.escape(String(id))}"]`
  ) as HTMLElement | null
  if (el) overlayElById.set(id, el)
  return el
}

/**
 * 2026-09-14 chenweihua：把对象矩阵写到 Overlay。
 * 意图：一律直写 DOM + toRaw（拖动/空格平移都跟手）；不走 Vue :style 批更新，避免慢一帧。
 * 内容始终显示，不藏层、不填蓝/白底。
 */
const applyOverlayMatrix = (overlay: ContainerOverlay, container: any, vpt: number[], canvas?: any) => {
  container.objectCaching = false
  if (container.fill && container.fill !== 'rgba(0,0,0,0)' && container.fill !== 'transparent') {
    container.fill = 'rgba(0,0,0,0)'
  }

  const width = Math.abs(container.width || 0)
  const height = Math.abs(container.height || 0)
  const fullM = util.multiplyTransformMatrices(vpt, container.calcTransformMatrix())
  const transformStr =
    `matrix(${fullM[0]}, ${fullM[1]}, ${fullM[2]}, ${fullM[3]}, ${fullM[4]}, ${fullM[5]}) ` +
    `translate(-50%, -50%)`
  const wPx = `${width}px`
  const hPx = `${height}px`
  const clipPath = buildOverlayClipPath(container, canvas || container.canvas, vpt)

  if (!overlay.style) overlay.style = {} as any
  // toRaw：改数据不触发重渲染；同时直写 DOM 立刻跟手
  const rawStyle = toRaw(overlay.style) as Record<string, string>
  rawStyle.width = wPx
  rawStyle.height = hPx
  rawStyle.transformOrigin = '0 0'
  rawStyle.transform = transformStr
  rawStyle.clipPath = clipPath

  const el =
    transformingOverlayId.value === overlay.id && transformingOverlayEl
      ? transformingOverlayEl
      : getOverlayEl(String(overlay.id))
  if (transformingOverlayId.value === overlay.id && !transformingOverlayEl && el) {
    transformingOverlayEl = el
  }
  if (el) {
    el.style.width = wPx
    el.style.height = hPx
    el.style.transformOrigin = '0 0'
    el.style.transform = transformStr
    el.style.clipPath = clipPath
    return
  }

  // DOM 尚未挂上时退回响应式，下一帧 updateOverlays 会齐
  overlay.style.width = wPx
  overlay.style.height = hPx
  overlay.style.transformOrigin = '0 0'
  overlay.style.transform = transformStr
  ;(overlay.style as any).clipPath = clipPath
}

/**
 * 2026-09-14 chenweihua：轻量跟矩阵。
 * - 对象拖动：默认只同步正在拖的那个，减负
 * - 空格/滚轮视口：all=true 同步全部，内容与画布一起动
 * - 2026-09-17 chenweihua：挖洞（clip）始终全量刷新，否则上层矩形移动时 Overlay 仍挡住
 */
const syncOverlayTransforms = (opts?: { all?: boolean }) => {
  const [canvas] = useCanvas()
  if (!canvas) return
  const vpt = canvas.viewportTransform || [1, 0, 0, 1, 0, 0]
  const transformingId = opts?.all ? null : transformingOverlayId.value
  const byId = new Map()
  collectBusinessContainers(canvas.getObjects()).forEach(obj => {
    byId.set(obj.id, obj)
  })

  containerOverlays.value.forEach(overlay => {
    const container = byId.get(overlay.id)
    if (!container || container.visible === false) return
    // 矩阵：拖本容器时只更自己；挖洞始终算（上层图形移动也要穿洞）
    if (transformingId && overlay.id !== transformingId) {
      const clipPath = buildOverlayClipPath(container, canvas, vpt)
      const el = getOverlayEl(String(overlay.id))
      if (el) el.style.clipPath = clipPath
      if (overlay.style) (toRaw(overlay.style) as any).clipPath = clipPath
      return
    }
    applyOverlayMatrix(overlay, container, vpt, canvas)
  })
}

const markBcTransforming = (target: any, on: boolean) => {
  if (!target) return
  if (target.type === 'BusinessContainer' || target.type === 'businesscontainer') {
    ;(target as any).__bcTransforming = on
  }
}

const clearAllBcTransforming = () => {
  const [canvas] = useCanvas()
  canvas?.getObjects?.().forEach((obj: any) => {
    if (obj?.__bcTransforming) obj.__bcTransforming = false
  })
}

/** 2026-09-14 chenweihua：必须在 mouse:down:before bake——早于 Fabric _setupCurrentTransform。
 * 若在 mouse:down / object:moving 才 bake，会与已保存的 original.scale/width 错位，移动时呈大三角；
 * 先拉角会预先 bake，故再移动就正常——对照点即此。
 */
const bakeBusinessContainersOnTarget = (target: any) => {
  if (!target) return false
  const list = typeof target.getObjects === 'function' ? target.getObjects() : [target]
  let changed = false
  list.forEach((obj: any) => {
    if (
      !obj ||
      (obj.type !== 'BusinessContainer' && obj.type !== 'businesscontainer')
    ) {
      return
    }
    obj.objectCaching = false
    obj.fill = 'rgba(0,0,0,0)'
    if (typeof obj.bakeScaleIntoDimensions === 'function' && obj.bakeScaleIntoDimensions()) {
      changed = true
    }
  })
  return changed
}

const onOverlayMouseDownBefore = (e?: any) => {
  bakeBusinessContainersOnTarget(e?.target)
}

/** 2026-09-14 chenweihua：每次 BC 拖/缩放手势必打一条诊断（有风险标 warn，无风险 debug），避免「出了三角却没日志」 */
let triangleDiagLoggedForDrag = false

const diagnoseMoveTriangleRisk = (obj: any, canvas: any, action?: string) => {
  if (!obj || triangleDiagLoggedForDrag) return
  triangleDiagLoggedForDrag = true

  const reasons: string[] = []
  const sx = obj.scaleX || 1
  const sy = obj.scaleY || 1
  const skewX = obj.skewX || 0
  const skewY = obj.skewY || 0
  const fill = obj.fill
  const fillBad =
    fill &&
    fill !== 'rgba(0,0,0,0)' &&
    fill !== 'transparent' &&
    fill !== ''
  const isScaleAction =
    action === 'scale' ||
    action === 'scaleX' ||
    action === 'scaleY' ||
    action === 'resizing' ||
    action === 'changeWidth' ||
    action === 'changeHeight'
  const corner = canvas?._currentTransform?.corner || null

  // 拖动时仍带 scale 才是风险；缩放中 scale≠1 记信息但不算必现三角
  if (!isScaleAction && (Math.abs(sx - 1) > 1e-4 || Math.abs(sy - 1) > 1e-4)) {
    reasons.push(`scale 未 bake: scaleX=${sx}, scaleY=${sy}`)
  }
  if (isScaleAction && (Math.abs(sx - 1) > 1e-4 || Math.abs(sy - 1) > 1e-4)) {
    reasons.push(`缩放中仍带 scale（对角易残留）: scaleX=${sx}, scaleY=${sy}, corner=${corner}`)
  }
  if (Math.abs(skewX) > 1e-4 || Math.abs(skewY) > 1e-4) {
    reasons.push(`存在 skew: skewX=${skewX}, skewY=${skewY}`)
  }
  if (obj.flipX || obj.flipY) {
    reasons.push(`存在 flip: flipX=${!!obj.flipX}, flipY=${!!obj.flipY}`)
  }
  if (fillBad) {
    reasons.push(`canvas fill 非透明: ${typeof fill === 'string' ? fill : '[object]'}`)
  }
  if (obj.objectCaching) {
    reasons.push('objectCaching=true（脏缓存易出三角）')
  }
  if ((obj as any)._cacheCanvas) {
    reasons.push('仍挂着 _cacheCanvas（可能 blit 旧蓝底）')
  }

  // 2026-09-14 chenweihua：矩阵剪切 / 实例类型 — 旧诊断只看 skew 字段会漏
  let matrix: number[] | null = null
  try {
    matrix = typeof obj.calcTransformMatrix === 'function' ? obj.calcTransformMatrix() : null
    if (matrix && (Math.abs(matrix[1]) > 1e-3 || Math.abs(matrix[2]) > 1e-3)) {
      reasons.push(`变换矩阵含剪切分量: b=${matrix[1]}, c=${matrix[2]}`)
    }
  } catch {
    /* ignore */
  }
  const ctorName = obj?.constructor?.name || ''
  if (ctorName && ctorName !== 'BusinessContainer') {
    reasons.push(`非 BusinessContainer 实例: constructor=${ctorName}（可能按 Rect 画蓝底）`)
  }

  // 2026-09-14 chenweihua：抽下画布像素 — 尺寸徽章误 fill 残留路径时 fill/scale 全正常但像素发蓝
  // 20260915-chenweihua：勿对 Fabric 主 ctx 反复 getImageData（会刷 willReadFrequently 警告）；改 1×1 探针画布取样
  try {
    const lowerEl =
      (canvas as any)?.lowerCanvasEl ||
      (typeof canvas?.getElement === 'function' ? canvas.getElement() : null)
    const br = typeof obj.getBoundingRect === 'function' ? obj.getBoundingRect() : null
    if (lowerEl && br && br.width > 4 && br.height > 4) {
      const sx = Math.max(0, Math.floor(br.left + br.width * 0.25))
      const sy = Math.max(0, Math.floor(br.top + br.height * 0.25))
      const probe = document.createElement('canvas')
      probe.width = 1
      probe.height = 1
      const pctx = probe.getContext('2d', { willReadFrequently: true })
      if (pctx) {
        pctx.drawImage(lowerEl, sx, sy, 1, 1, 0, 0, 1, 1)
        const d = pctx.getImageData(0, 0, 1, 1).data
        // #0066ff / #409eff 一类亮蓝
        if (d[3] > 200 && d[2] > 180 && d[0] < 120 && d[1] < 180) {
          reasons.push(
            `下画布 AABB 内检出亮蓝像素 rgba(${d[0]},${d[1]},${d[2]},${d[3]}) @(${sx},${sy}) — 疑尺寸徽章误涂残留路径`
          )
        }
      }
    }
  } catch {
    /* cross-origin / 无像素时忽略 */
  }

  const t = canvas?._currentTransform
  const orig = t?.original
  if (orig && t?.target === obj) {
    const osx = orig.scaleX ?? 1
    const osy = orig.scaleY ?? 1
    const ow = orig.width ?? 0
    const oh = orig.height ?? 0
    if (!isScaleAction && (Math.abs(osx - sx) > 1e-4 || Math.abs(osy - sy) > 1e-4)) {
      reasons.push(
        `拖动中 scale 与 transform.original 不一致: cur(${sx},${sy}) vs original(${osx},${osy})`
      )
    }
    if (isScaleAction) {
      if (Math.abs((ow || 0) - (obj.width || 0)) > 1e-3 && Math.abs(sx - (osx || 1)) > 1e-4) {
        reasons.push(
          `缩放中 width 已被改写且 scale 仍变: curW=${obj.width} origW=${ow} curSX=${sx} origSX=${osx}`
        )
      }
      if (Math.abs((oh || 0) - (obj.height || 0)) > 1e-3 && Math.abs(sy - (osy || 1)) > 1e-4) {
        reasons.push(
          `缩放中 height 已被改写且 scale 仍变: curH=${obj.height} origH=${oh} curSY=${sy} origSY=${osy}`
        )
      }
    } else {
      if (Math.abs((ow || 0) - (obj.width || 0)) > 1e-3 && (Math.abs(osx - 1) > 1e-4 || Math.abs(sx - 1) > 1e-4)) {
        reasons.push(
          `拖动中 width 与 original 不一致且仍带 scale: curW=${obj.width} origW=${ow}`
        )
      }
      if (Math.abs((oh || 0) - (obj.height || 0)) > 1e-3 && (Math.abs(osy - 1) > 1e-4 || Math.abs(sy - 1) > 1e-4)) {
        reasons.push(
          `拖动中 height 与 original 不一致且仍带 scale: curH=${obj.height} origH=${oh}`
        )
      }
    }
  }

  const visualW = Math.abs((obj.width || 0) * sx)
  const visualH = Math.abs((obj.height || 0) * sy)
  const overlay = containerOverlays.value.find((o) => o.id === obj.id)
  let overlayW = 0
  let overlayH = 0
  if (overlay?.style?.width) {
    overlayW = parseFloat(String(overlay.style.width)) || 0
    overlayH = parseFloat(String(overlay.style.height)) || 0
    if (Math.abs(sx - 1) > 1e-4 && Math.abs(overlayW - (obj.width || 0)) > 1e-2 && Math.abs(overlayW - visualW) > 1e-2) {
      reasons.push(
        `Overlay 宽度与对象逻辑/视觉宽都不对齐: overlayW=${overlayW}, logicW=${obj.width}, visualW=${visualW}`
      )
    }
    if (Math.abs(overlayW - visualW) > 2 || Math.abs(overlayH - visualH) > 2) {
      reasons.push(
        `Overlay CSS 与视觉尺寸偏差: overlay(${overlayW}x${overlayH}) vs visual(${visualW}x${visualH})`
      )
    }
  } else {
    reasons.push('未找到对应 Overlay（HTML 层未跟上时易露 canvas 色块）')
  }

  const payload = {
    id: obj.id,
    type: obj.type,
    ctor: ctorName,
    action: action || null,
    corner,
    width: obj.width,
    height: obj.height,
    scaleX: sx,
    scaleY: sy,
    skewX,
    skewY,
    flipX: !!obj.flipX,
    flipY: !!obj.flipY,
    fill,
    objectCaching: !!obj.objectCaching,
    originX: obj.originX,
    originY: obj.originY,
    angle: obj.angle,
    matrix,
    visualSize: { w: visualW, h: visualH },
    overlaySize: { w: overlayW, h: overlayH },
    transformOriginal: orig
      ? {
          scaleX: orig.scaleX,
          scaleY: orig.scaleY,
          width: orig.width,
          height: orig.height,
          left: orig.left,
          top: orig.top
        }
      : null,
    reasons: reasons.length ? reasons : ['（本帧未命中已知风险条件，仍输出快照便于对照）']
  }

  if (reasons.length) {
    console.warn('[BC三角诊断] 交互时检测到可能导致大三角的条件:', payload)
  } else {
    console.info('[BC三角诊断] 交互快照（无已知风险）:', payload)
  }
}

const beginOverlayInteract = (e?: any) => {
  const target = e?.target
  const [canvas] = useCanvas()
  const active = (target || canvas?.getActiveObject?.()) as any
  if (!active) return

  const targets: any[] =
    typeof active.getObjects === 'function' ? active.getObjects() : [active]
  const bcs = targets.filter(
    (obj: any) =>
      obj &&
      (obj.type === 'BusinessContainer' || obj.type === 'businesscontainer')
  )
  if (!bcs.length) return

  // 2026-09-14 chenweihua：每次拖/改边都打诊断快照（有风险 warn，无风险 info），避免无日志
  const action = e?.transform?.action
  bcs.forEach((obj: any) => diagnoseMoveTriangleRisk(obj, canvas, action))

  // 2026-09-14 chenweihua：拖动/缩放中禁止再 bake（会改 width/scale，与 _currentTransform.original 冲突出三角）
  const primary = bcs[0]
  if (transformingOverlayId.value && transformingOverlayId.value !== primary.id) {
    clearAllBcTransforming()
  }
  const firstFrame = transformingOverlayId.value !== primary.id
  transformingOverlayId.value = primary.id || null
  if (firstFrame) transformingOverlayEl = null
  bcs.forEach((obj: any) => markBcTransforming(obj, true))
  // 2026-09-14 chenweihua：moving 当帧立刻跟矩阵（直写 DOM、不藏内容），减残影且不变透明/蓝
  syncOverlayTransforms()
  if (firstFrame) primary.canvas?.requestRenderAll?.()
}

/**
 * 2026-09-14 chenweihua：缩放/改边只跟 Overlay，不在帧中 bake。
 * 对照：下边改高时若中途 bake，与 original.scale/height 错位 → 大蓝三角；右边改宽后再拖往往已 bake 干净故不再复现。
 * bake 只放 mouse:down:before / mouse:up。
 */
const onBusinessContainerScaling = (e: any) => {
  beginOverlayInteract(e)
}

const endOverlayInteract = () => {
  if (!transformingOverlayId.value) return
  const movedId = transformingOverlayId.value
  transformingOverlayId.value = null
  transformingOverlayEl = null
  clearAllBcTransforming()
  triangleDiagLoggedForDrag = false
  const [canvas] = useCanvas()
  bakeBusinessContainersOnTarget(canvas?.getActiveObject?.())
  // 2026-09-14 chenweihua：松手前把 DOM 上的 transform 写回响应式，避免下一帧 :style 跳回旧值
  const vpt = canvas?.viewportTransform || [1, 0, 0, 1, 0, 0]
  const overlay = containerOverlays.value.find((o) => o.id === movedId)
  const obj = canvas?.getObjects?.().find(
    (o: any) => o.id === movedId && (o.type === 'BusinessContainer' || o.type === 'businesscontainer')
  )
  if (overlay && obj) {
    const width = Math.abs((obj as any).width || 0)
    const height = Math.abs((obj as any).height || 0)
    const fullM = util.multiplyTransformMatrices(vpt, (obj as any).calcTransformMatrix())
    if (!overlay.style) overlay.style = {} as any
    overlay.style.width = `${width}px`
    overlay.style.height = `${height}px`
    overlay.style.transformOrigin = '0 0'
    overlay.style.transform =
      `matrix(${fullM[0]}, ${fullM[1]}, ${fullM[2]}, ${fullM[3]}, ${fullM[4]}, ${fullM[5]}) ` +
      `translate(-50%, -50%)`
  }
  updateOverlays()
}

/** 2026-09-14 chenweihua：选中时也 bake，避免带着畸变几何进入移动 */
const bakeActiveBusinessContainers = () => {
  const [canvas] = useCanvas()
  bakeBusinessContainersOnTarget(canvas?.getActiveObject?.())
}

/** 2026-09-14 chenweihua：窗外松开鼠标也结束变换标记 */
const onWindowMouseUp = () => {
  endOverlayInteract()
}

const onSelectionChanged = () => {
  bakeActiveBusinessContainers()
  updateOverlays()
}

onMounted(() => {
  // 轮询等待 canvas 初始化
  let canvasCheckCount = 0
  const canvasCheckTimer = setInterval(() => {
    canvasCheckCount++
    const [canvas] = useCanvas()

    if (canvas) {
      clearInterval(canvasCheckTimer)

      canvas.on('after:render', throttledUpdateOverlays)
      canvas.on('object:modified', endOverlayInteract)
      // 2026-09-14 chenweihua：down:before 早于 _setupCurrentTransform，bake 后保存的 original 才是干净几何
      canvas.on('mouse:down:before', onOverlayMouseDownBefore)
      canvas.on('object:moving', beginOverlayInteract)
      canvas.on('object:scaling', onBusinessContainerScaling)
      canvas.on('object:rotating', beginOverlayInteract)
      canvas.on('object:resizing', onBusinessContainerScaling)
      canvas.on('mouse:up', endOverlayInteract)
      canvas.on('mouse:wheel', throttledUpdateOverlays)
      canvas.on('viewport:transform', throttledUpdateOverlays)
      canvas.on('object:added', updateOverlays)
      canvas.on('object:removed', updateOverlays)
      canvas.on('selection:cleared', updateOverlays)
      canvas.on('selection:created', onSelectionChanged)
      canvas.on('selection:updated', onSelectionChanged)
      window.addEventListener('mouseup', onWindowMouseUp)

      updateOverlays()

      // 2026-09-14 chenweihua：视口居中/灌画布常晚于首帧 Overlay，多刷几次避免刷新后标题默认歪
      let checkCount = 0
      const initTimer = setInterval(() => {
        checkCount++
        updateOverlays()
        if (checkCount > 15) {
          clearInterval(initTimer)
        }
      }, 100)
      requestAnimationFrame(() => {
        updateOverlays()
        requestAnimationFrame(() => updateOverlays())
      })

      return
    }

    if (canvasCheckCount > 50) {
      clearInterval(canvasCheckTimer)
      console.error('[BusinessContainer] Canvas 初始化超时')
    }
  }, 100)
})

onUnmounted(() => {
  const [canvas] = useCanvas()
  if (canvas) {
    canvas.off('after:render', throttledUpdateOverlays)
    canvas.off('object:modified', endOverlayInteract)
    canvas.off('mouse:down:before', onOverlayMouseDownBefore)
    canvas.off('object:moving', beginOverlayInteract)
    canvas.off('object:scaling', onBusinessContainerScaling)
    canvas.off('object:rotating', beginOverlayInteract)
    canvas.off('object:resizing', onBusinessContainerScaling)
    canvas.off('mouse:up', endOverlayInteract)
    canvas.off('mouse:wheel', throttledUpdateOverlays)
    canvas.off('viewport:transform', throttledUpdateOverlays)
    canvas.off('object:added', updateOverlays)
    canvas.off('object:removed', updateOverlays)
    canvas.off('selection:cleared', updateOverlays)
    canvas.off('selection:created', onSelectionChanged)
    canvas.off('selection:updated', onSelectionChanged)
  }
  window.removeEventListener('mouseup', onWindowMouseUp)
})

// 打开设置弹框
const openSettingsDialog = () => {
  // 加载容器名称
  if (hoverContainer.value) {
    const defaultName = `业务容器-${hoverContainer.value.id?.slice(0, 6) || ''}`
    containerDisplayName.value = hoverContainer.value.businessContainerData?.displayName || defaultName
  }
  settingsDialogVisible.value = true
}

// 关闭设置弹框时刷新覆盖层
const closeSettingsDialog = () => {
  settingsDialogVisible.value = false
  // 延迟一下再更新，确保数据已经写入容器
  setTimeout(() => {
    updateOverlays()
  }, 100)
}

// 打开标题设置弹框
const openTitleDialog = () => {
  titleDialogVisible.value = true
}

// 保存到后台
// 20260811-陈伟华-修复：保存必须真的落库，不允许前端"假装成功"。
const saveToLocal = async () => {
  if (!hoverContainer.value) return

  try {
    // 1. 先调用子组件的 save 方法，将数据保存到容器对象
    if (settingsContentRef.value) {
      settingsContentRef.value.save()
    }
    if (titleConfigPanelRef.value) {
      titleConfigPanelRef.value.save()
    }

    // 2. 保存到后台（async；返回 boolean 表示是否真的落库）
    const ok = await templatesStore.persistEditorToServer()

    // 3. 刷新覆盖层显示
    updateOverlays()

    if (ok) {
      ElMessage.success('保存成功')
    }
    // 失败时 store 内部已弹 ElMessage.error
  } catch (error) {
    console.error('保存失败:', error)
    ElMessage.error('保存失败')
  }
}

// 容器被删除后的处理
// 2026-09-14 chenweihua：立刻清悬停并刷 Overlay，避免要再点空白才消失
const onContainerDeleted = () => {
  hoverContainer.value = null
  transformingOverlayId.value = null
  updateOverlays()
  const [canvas] = useCanvas()
  canvas?.requestRenderAll?.()
}

// 在业务容器中加载页面
const handleLoadPage = (pageId: string) => {

  if (!hoverContainer.value) return

  // 保存页面配置到业务容器
  const data = hoverContainer.value.businessContainerData
  data.businessConfig.pageConfig.primary.pageId = pageId
  data.businessConfig.pageConfig.primary.mode = 'page'

  // 标记为脏并保存
  hoverContainer.value.dirty = true
  hoverContainer.value.canvas?.requestRenderAll()
  // 20260109-陈伟华-只保存到内存，用户点击右上角保存按钮时才保存到后台

  ElMessage.success('页面配置已更新')
}

// 在业务容器中打开URL
const handleOpenUrl = (url: string) => {

  if (!hoverContainer.value) return

  // 如果没有协议，添加 http://
  let fullUrl = url
  if (!/^https?:\/\//i.test(url)) {
    fullUrl = 'http://' + url
  }

  // 保存URL配置到业务容器
  const data = hoverContainer.value.businessContainerData
  data.businessConfig.pageConfig.primary.url = fullUrl
  data.businessConfig.pageConfig.primary.mode = 'url'

  // 标记为脏并保存
  hoverContainer.value.dirty = true
  hoverContainer.value.canvas?.requestRenderAll()
  // 20260109-陈伟华-只保存到内存，用户点击右上角保存按钮时才保存到后台

  ElMessage.success('URL配置已更新')

  // 在新窗口打开URL预览
  window.open(fullUrl, '_blank')
}

// 判断是否是业务容器
const isBusinessContainer = (target: any): boolean => {
  if (!target) return false
  // 检查 name 或 type 是否匹配（不区分大小写）
  const type = target.type?.toLowerCase()
  return target.name === ElementNames.BUSINESS_CONTAINER ||
         type === 'businesscontainer' ||
         target.constructor?.name === 'BusinessContainer'
}

// 监听画布鼠标事件
let lastHoveredTarget: any = null

const handleContainerEnter = async (target: BusinessContainer) => {
  hoverContainer.value = target
  // 等待 Vue 更新 props 后再显示工具栏
  await nextTick()
  toolbarRef.value?.onContainerMouseEnter()
}

const handleContainerLeave = () => {
  toolbarRef.value?.onContainerMouseLeave()
}

const onCanvasMouseOver = (e: any) => {
  const target = e.target
  if (isBusinessContainer(target) && lastHoveredTarget !== target) {
    lastHoveredTarget = target
    handleContainerEnter(target as BusinessContainer)
  }
}

const onCanvasMouseOut = (e: any) => {
  const target = e.target
  if (isBusinessContainer(target) && lastHoveredTarget === target) {
    lastHoveredTarget = null
    handleContainerLeave()
  }
}

// 延迟绑定事件，等待 canvas 初始化
const bindCanvasEvents = () => {
  const [canvas] = useCanvas()
  if (canvas) {
    canvas.on('mouse:over', onCanvasMouseOver)
    canvas.on('mouse:out', onCanvasMouseOut)
    return true
  }
  return false
}

onMounted(() => {
  // 立即尝试绑定
  if (!bindCanvasEvents()) {
    // 如果 canvas 还没准备好，延迟重试
    const timer = setInterval(() => {
      if (bindCanvasEvents()) {
        clearInterval(timer)
      }
    }, 100)
    // 最多等待 5 秒
    setTimeout(() => clearInterval(timer), 5000)
  }
})

onUnmounted(() => {
  const [canvas] = useCanvas()
  if (canvas) {
    canvas.off('mouse:over', onCanvasMouseOver)
    canvas.off('mouse:out', onCanvasMouseOut)
  }
  lastHoveredTarget = null
})
</script>

<style lang="scss" scoped>
.business-container-wrapper {
  // 绝对定位，填满父容器（canvas-center-wrapper）
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  pointer-events: none; // 整体不响应事件
  z-index: 10; // 在 Canvas 上方
  overflow: hidden; // 防止内容溢出到其他面板
}

.bc-editor-overlays {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  pointer-events: none; // 容器本身不响应事件
}

.bc-overlay-item {
  position: absolute;
  overflow: visible; // 2026-09-14：允许标题盾伸出；内容裁切交给 .bc-overlay-body
  pointer-events: none; // 覆盖层不响应事件，让事件穿透到 Canvas
  // 不要背景和边框
  background: transparent !important;
  border: none !important;
  outline: none !important;
  box-shadow: none !important;
}

.bc-overlay-body {
  position: absolute;
  inset: 0;
  overflow: hidden;
  border-radius: inherit;
  pointer-events: none;
}

// 轮播图查看器样式
.bc-carousel-viewer {
  pointer-events: none; // 编辑模式下禁用交互，让工具栏可以显示
  width: 100%;
  height: 100%;
}

// 菜单查看器样式
.bc-menu-viewer {
  pointer-events: none; // 编辑模式下禁用交互，让工具栏可以显示
  width: 100%;
  height: 100%;
}

// 文件夹查看器样式
.bc-folder-viewer {
  pointer-events: none; // 编辑模式下禁用交互，让工具栏可以显示
  width: 100%;
  height: 100%;
}

// 20260914-chenweihua-布局容器
.bc-layout-container-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 文章列表查看器样式
.bc-article-viewer {
  pointer-events: none; // 编辑模式下禁用交互，让工具栏可以显示
  width: 100%;
  height: 100%;
}

// 政务服务大厅查看器样式
.bc-service-hall-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 自助平台查看器样式
.bc-employee-service-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 应用工作台查看器样式
.bc-app-workbench-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 帮助中心查看器样式
.bc-help-center-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 项目管理查看器样式
.bc-project-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 合同管理查看器样式
.bc-contract-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 人事系统查看器样式
.bc-hr-manage-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 应用中心查看器样式
.bc-app-center-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 首页模板查看器样式
.bc-home-template-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 登录页面查看器样式
.bc-login-page-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 培训平台查看器样式
.bc-training-platform-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 20260428-首页面板业务组件样式

// 用户信息类
.bc-user-info-one-viewer,
.bc-user-info-two-viewer,
.bc-user-info-three-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 快捷入口类
.bc-quick-app-viewer,
.bc-quick-app-2-viewer,
.bc-recent-app-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 业务流程类
.bc-business-panel-viewer,
.bc-process-start-viewer,
.bc-flow-report-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 交互面板类
.bc-comment-viewer,
.bc-message-panel-1-viewer,
.bc-message-panel-2-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 资讯类
.bc-news-panel-viewer,
.bc-news-panel-2-viewer,
.bc-notice-panel-viewer,
.bc-notice-panel-2-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 日程类
.bc-calendar-viewer,
.bc-calendar-1-viewer,
.bc-calendar-2-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 会议类
.bc-conference-panel-viewer,
.bc-conference-panel-2-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 项目管理类
.bc-project-panel-viewer,
.bc-project-panel-2-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 任务类
.bc-task-panel-viewer,
.bc-task-panel-1-viewer,
.bc-task-panel-2-viewer,
.bc-backlog-panel-viewer,
.bc-work-group-viewer,
.bc-key-task-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 文件类
.bc-flie-panel-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 考勤类
.bc-check-in-viewer,
.bc-check-in-2-viewer,
.bc-check-in-3-viewer,
.bc-check-in-4-viewer,
.bc-check-in-panel-1-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 数据展示类
.bc-weather-viewer,
.bc-data-selector-viewer,
.bc-table-component-viewer,
.bc-ranking-list-viewer,
.bc-data-center-viewer,
.bc-statistical-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 轮播类
.bc-slideshow-viewer,
.bc-carousel-panel-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 通讯录类
.bc-address-book-viewer,
.bc-address-book-2-viewer,
.bc-address-book-3-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 用餐类
.bc-meal-panel-viewer,
.bc-duty-management-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 专题类
.bc-affairs-topic-viewer,
.bc-new-flow-viewer,
.bc-affairs-platform-nav-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 20260822-工作台卡片业务组件
.bc-wb-card-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

.bc-overlay-iframe {
  width: 100%;
  height: 100%;
  border: none !important;
  outline: none !important;
  box-shadow: none !important;
  pointer-events: none; // iframe 也不响应事件
}

.bc-overlay-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #5a6a7a;
  font-size: 13px;
  // 2026-09-14 chenweihua：无内容时有色底便于识别；不要描边，否则标题下方会出现蓝线
  background: #E8F3FF;
  border: none;
  box-sizing: border-box;
}

.bc-overlay-mask {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  z-index: 2;
  pointer-events: none; // 遮罩层也不响应，确保选中容器
}

// 设置弹窗标题样式
.dialog-header {
  display: flex;
  align-items: center;
  gap: 24px;
}

.dialog-title {
  font-size: 16px;
  font-weight: 500;
  color: #303133;
}

.dialog-name-input {
  display: flex;
  align-items: center;
  gap: 8px;
}

.name-label {
  font-size: 14px;
  color: #606266;
  white-space: nowrap;
}

// 20260428-首页面板业务组件样式

// 用户信息类
.bc-user-info-one-viewer,
.bc-user-info-two-viewer,
.bc-user-info-three-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 快捷入口类
.bc-quick-app-viewer,
.bc-quick-app-2-viewer,
.bc-recent-app-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 业务流程类
.bc-business-panel-viewer,
.bc-process-start-viewer,
.bc-flow-report-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 交互面板类
.bc-comment-viewer,
.bc-message-panel-1-viewer,
.bc-message-panel-2-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 资讯类
.bc-news-panel-viewer,
.bc-news-panel-2-viewer,
.bc-notice-panel-viewer,
.bc-notice-panel-2-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 日程类
.bc-calendar-viewer,
.bc-calendar-1-viewer,
.bc-calendar-2-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 会议类
.bc-conference-panel-viewer,
.bc-conference-panel-2-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 项目管理类
.bc-project-panel-viewer,
.bc-project-panel-2-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 任务类
.bc-task-panel-viewer,
.bc-task-panel-1-viewer,
.bc-task-panel-2-viewer,
.bc-backlog-panel-viewer,
.bc-work-group-viewer,
.bc-key-task-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 文件类
.bc-flie-panel-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 考勤类
.bc-check-in-viewer,
.bc-check-in-2-viewer,
.bc-check-in-3-viewer,
.bc-check-in-4-viewer,
.bc-check-in-panel-1-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 数据展示类
.bc-weather-viewer,
.bc-data-selector-viewer,
.bc-table-component-viewer,
.bc-ranking-list-viewer,
.bc-data-center-viewer,
.bc-statistical-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 轮播类
.bc-slideshow-viewer,
.bc-carousel-panel-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 通讯录类
.bc-address-book-viewer,
.bc-address-book-2-viewer,
.bc-address-book-3-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 用餐类
.bc-meal-panel-viewer,
.bc-duty-management-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 专题类
.bc-affairs-topic-viewer,
.bc-new-flow-viewer,
.bc-affairs-platform-nav-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 20260822-工作台卡片业务组件
.bc-wb-card-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}
</style>
