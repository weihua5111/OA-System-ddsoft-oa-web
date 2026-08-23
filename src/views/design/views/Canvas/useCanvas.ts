import { watch } from 'vue'
import { storeToRefs } from 'pinia'
import { Canvas, FabricObject, Textbox, Group, Point, IText, Line, ModifiedEvent } from 'fabric'
import { WorkSpaceThumbType, WorkSpaceDrawType, propertiesToInclude } from "@/views/design/configs/canvas"
import {
  ensureWorkSpaceInTemplate,
  ensureWorkspaceFabricOnCanvasIfMissing,
  ensureFabricObjectsHaveId,
  enforceWorkSpaceDrawTypePermanentLock,
} from '@/views/design/utils/designWorkspace'
import type { Template } from '@/views/design/types/canvas'
import { useFabricStore } from '@/views/design/store/modules/fabric'
import { useElementBounding } from '@vueuse/core'
import { FabricTool } from '@/views/design/app/fabricTool'
import { FabricGuide } from '@/views/design/app/fabricGuide'
import { HoverBorders } from '@/views/design/app/hoverBorders'
import { WheelScroll } from '@/views/design/app/wheelScroll'
import { FabricRuler } from '@/views/design/app/fabricRuler'
import { FabricSpacing } from '@/views/design/app/fabricSpacing'
import { FabricTouch } from '@/views/design/app/fabricTouch'
import { isMobile } from '@/views/design/utils/common'
import { FabricCanvas } from '@/views/design/app/fabricCanvas'
import { Keybinding } from '@/views/design/app/keybinding'
import { defaultControls, textboxControls } from '@/views/design/app/fabricControls'
import { getObjectsBoundingBox } from '@/views/design/extension/util/common'
import { useMainStore, useTemplatesStore } from '@/views/design/store'
import useCommon from './useCommon'
import { SnapshotType, Snapshot } from '@/views/design/types/history'
import useHistorySnapshot from '@/views/design/hooks/useHistorySnapshot'
import { nanoid } from 'nanoid'




let canvas: null | FabricCanvas = null

// 20260317-陈伟华：新增，文字同步节流变量
let _lastTextSyncTime = 0
const _textSyncThrottle = 50

// 20260321-陈伟华：性能优化，工作区对象缓存，避免在 before:render 每次调用 getObjects().find() 遍历整个数组
let _cachedWorkSpaceDraw: FabricObject | null = null

// 20260811-陈伟华：initTemplate 幂等：记录当前 canvas 实例已经初始化过的 template id，
// 同一 canvas 实例上重复调用同一 template id 直接 return，不重复执行 loadFromJSON。
// 注意：用户编辑画布不改变 template.id，所以不会误跳过；
// 只有切换页面（templateId 变化）或 initCanvas 重建 canvas 时才会重新 init。
let _initializedTemplateId: string | null = null

// 初始化配置
const initConf = () => {
  FabricObject.ownDefaults.objectCaching = true // 开启缓存，大幅提升移动性能
  FabricObject.ownDefaults.borderColor = 'blue'
  FabricObject.ownDefaults.cornerColor = 'white'
  FabricObject.ownDefaults.cornerStrokeColor = '#c0c0c0'
  FabricObject.ownDefaults.borderOpacityWhenMoving = 1
  FabricObject.ownDefaults.borderScaleFactor = 1
  FabricObject.ownDefaults.cornerSize = 8
  FabricObject.ownDefaults.cornerStyle = 'rect'
  FabricObject.ownDefaults.centeredScaling = false
  FabricObject.ownDefaults.centeredRotation = true
  FabricObject.ownDefaults.transparentCorners = false
  // 选择框与元素贴合，无可点击间隔（内边）
  FabricObject.ownDefaults.padding = 0
  // FabricObject.ownDefaults.rotatingPointOffset = 1
  // FabricObject.ownDefaults.lockUniScaling = true
  // FabricObject.ownDefaults.hasRotatingPoint = false
  FabricObject.ownDefaults.controls = defaultControls()

  Object.assign(Textbox.ownDefaults, { controls: textboxControls(), breakWords: true })
  // 20260106-陈伟华：设置 Textbox 全局默认配置，启用 breakWords 确保文本换行行为一致
  Object.assign(IText.ownDefaults, { controls: textboxControls() })

  // 选择框按元素内边绘制：控制框尺寸不包含 strokeWidth，避免选择框与元素边框之间出现白边
  const origCalculateCurrentDimensions = FabricObject.prototype._calculateCurrentDimensions
  FabricObject.prototype._calculateCurrentDimensions = function (options?: any) {
    const innerOptions = { ...(options || {}), strokeWidth: 0 }
    return origCalculateCurrentDimensions.call(this, innerOptions)
  }

  const mixin = {
    getWidthHeight(noFixed = false): Point {
      const objScale = (this as FabricObject).getObjectScaling()
      const point = (this as FabricObject)._getTransformedDimensions({
        scaleX: objScale.x,
        scaleY: objScale.y,
      })
      if (!noFixed) {
        point.setX(point.x)
        point.setY(point.y)
      }
      return point
    },
    getHeight() {
      return this.getWidthHeight().y
    },
    getWidth() {
      return this.getWidthHeight().x
    },
  }

  Object.assign(FabricObject.prototype, mixin)
}

// 设置画布拖放功能
const setupCanvasDragDrop = () => {
  if (!canvas) return
  const fabricStore = useFabricStore()
  const { wrapperRef } = storeToRefs(fabricStore)
  const wrapperElement = wrapperRef.value
  if (!wrapperElement) return
  
  // 拖拽处理已由 dropImage.ts 命令统一处理，这里不再重复处理
  // 只保留基本的 dragover 阻止默认行为
  wrapperElement.addEventListener('dragover', (e: DragEvent) => {
    e.preventDefault()
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = 'copy'
    }
  })
}

// 更新视图尺寸
const setCanvasTransform = () => {
  if (!canvas) return
  const fabricStore = useFabricStore()
  const { zoom, wrapperRef, scalePercentage } = storeToRefs(fabricStore)
  const { width, height } = useElementBounding(wrapperRef.value)
  canvas.setDimensions({width: width.value, height: height.value})
  
  // 获取工作区
  const workSpaceDraw = canvas.getObjects().filter(item => item.id === WorkSpaceDrawType)[0]
  if (!workSpaceDraw) return
  
  const centerX = workSpaceDraw.left + workSpaceDraw.width / 2
  const centerY = workSpaceDraw.top + workSpaceDraw.height / 2
  
  // 默认使用100%缩放（scalePercentage / 100）
  zoom.value = scalePercentage.value / 100
  canvas.setZoom(zoom.value)
  canvas.absolutePan(new Point(centerX, centerY).scalarMultiply(zoom.value).subtract(canvas.getCenterPoint()), true)
}

const initCanvas = () => {
  const fabricStore = useFabricStore()
  const { canvasRef } = storeToRefs(fabricStore)
  const fabricWidth = fabricStore.getWidth()
  const fabricHeight = fabricStore.getHeight()
  if (!canvasRef.value) return
  canvas = new FabricCanvas(canvasRef.value, {
    width: fabricWidth,
    height: fabricHeight
  })

  // 20260811-陈伟华：新 canvas 实例创建，重置 initTemplate 幂等标记。
  // 这样新的 canvas 必须重新 loadFromJSON 一次，老的标记不能误跳过。
  _initializedTemplateId = null
  _cachedWorkSpaceDraw = null
  
  // 20260317-陈伟华：新增，网格以 fabricStore 为准（来自模板或后端），统一调用 drawGrid 确保与开充一致
  const fabricStoreInit = useFabricStore()
  canvas.gridSize = fabricStoreInit.gridSize
  canvas.gridEnabled = fabricStoreInit.gridEnabled
  canvas.gridVisible = fabricStoreInit.gridVisible
  canvas.gridStyle = fabricStoreInit.gridStyle
  canvas.gridColor = fabricStoreInit.gridColor
  canvas.drawGrid()
  
  // 设置键盘移动单位为 1 像素（移除无效配置）
  // ;(FabricObject.ownDefaults as any).keyboardMovementAmount = 1
  
  // const keybinding = new Keybinding()
  new FabricTool(canvas)
  new FabricGuide(canvas)
  new HoverBorders(canvas)
  new WheelScroll(canvas)
  new FabricRuler(canvas)
  new FabricSpacing(canvas)
  new FabricTouch(canvas)
  canvas.preserveObjectStacking = true
  canvas.renderAll()
  
  // 添加拖放支持
  setupCanvasDragDrop()
}

const initEvent = () => {
  if (!canvas) return
  console.log('[initEvent] 初始化事件监听')
  const templatesStore = useTemplatesStore()
  const mainStore = useMainStore()
  const { templateId } = storeToRefs(templatesStore)
  
  // 监听对象修改事件
  canvas.on('object:modified', (e: ModifiedEvent) => {
    const { transform, action } = e; 
    const target = canvas?._activeObject?.toObject(propertiesToInclude)
    const index = canvas?._objects.findIndex(item => item.id === target.id)
    if (!index) return
    const data: Snapshot = {
      type: SnapshotType.MODIFY,
      index,
      target,
      transform,
      action,
      tid: templateId.value
    };
    const { addHistorySnapshot } = useHistorySnapshot()
    addHistorySnapshot(data)
    
    // 20260109-陈伟华：移除自动保存，改为用户手动点保存按钮才保存到后端，避免频繁调用API影响性能
  })
  
  // 双击矩形/业务容器进入文字编辑模式
  canvas.on('mouse:dblclick', (opt: any) => {
    const target = opt.target
    if (!target) return
    
    const targetType = target.type?.toLowerCase()
    // 支持矩形和业务容器
    const supportedTypes = ['rect', 'businesscontainer']
    if (!supportedTypes.includes(targetType)) return
    
    // 排除工作区
    if (target.id === WorkSpaceDrawType) return
    
    // 计算元素中心点
    const centerPoint = target.getCenterPoint()
    
    // 获取或创建内嵌文字对象
    let textObj = (target as any)._shapeTextObj
    
    if (!textObj) {
      // 创建新的文字对象
      textObj = new IText('', {
        fontSize: 14,
        fill: '#333333',
        fontFamily: '微软雅黑',
        textAlign: 'center',
        originX: 'center',
        originY: 'center',
        left: centerPoint.x,
        top: centerPoint.y,
        selectable: false,
        evented: false,
        id: nanoid(10),
      })
      
      // 保存引用
      ;(target as any)._shapeTextObj = textObj
      canvas!.add(textObj)
    }
    
    // 更新文字位置到容器中心点
    textObj.set({
      left: centerPoint.x,
      top: centerPoint.y,
      visible: true,
      selectable: true,
      evented: true
    })
    
    // 进入编辑模式
    canvas!.setActiveObject(textObj)
    textObj.enterEditing()
    textObj.selectAll()
    mainStore.setCanvasObject(textObj)
    canvas!.renderAll()
    
    // 监听文字编辑结束
    const onEditingExited = () => {
      const text = textObj.text || ''
      
      if (!text) {
        // 如果文字为空，隐藏文字对象
        textObj.set({ visible: false, selectable: false, evented: false, hasControls: false, hasBorders: false })
      } else {
        // 文字不可单独选中，始终跟随容器
        textObj.set({ selectable: false, evented: false, hasControls: false, hasBorders: false })
      }
      
      canvas!.setActiveObject(target)
      mainStore.setCanvasObject(target)
      canvas!.renderAll()
      
      textObj.off('editing:exited', onEditingExited)
    }
    
    textObj.on('editing:exited', onEditingExited)
  })
  
  // 阻止选中内嵌文字对象
  canvas.on('selection:created', (e: any) => {
    const selected = e.selected || []
    // 检查是否选中了内嵌文字
    for (const obj of selected) {
      if ((obj as any).type === 'i-text') {
        // 找到父元素
        const objects = canvas!.getObjects()
        for (const parent of objects) {
          if ((parent as any)._shapeTextObj === obj) {
            // 选中父元素而不是文字
            canvas!.setActiveObject(parent)
            mainStore.setCanvasObject(parent)
            return
          }
        }
      }
    }
  })
  
  // 监听元素移动，同步更新内嵌文字位置
  // 20260317-陈伟华：优化，使用节流减少更新频率，每 50ms 更新一次文字位置
  canvas.on('object:moving', (e: any) => {
    const now = Date.now()
    // 20260317-陈伟华：节流：每 50ms 更新一次文字位置
    if (now - _lastTextSyncTime < _textSyncThrottle) {
      return
    }
    _lastTextSyncTime = now

    const target = e.target
    if (!target) return
    const textObj = (target as any)._shapeTextObj
    if (textObj) {
      const center = target.getCenterPoint()
      textObj.set({ left: center.x, top: center.y })
      textObj.setCoords()
      // 20260317-陈伟华：移动时不立即渲染，由其他事件统一触发渲染
    }
  })
  
  canvas.on('object:scaling', (e: any) => {
    const target = e.target
    if (!target) return
    const textObj = (target as any)._shapeTextObj
    if (textObj) {
      const center = target.getCenterPoint()
      textObj.set({ left: center.x, top: center.y })
      textObj.setCoords()
    }
  })
  
  canvas.on('object:rotating', (e: any) => {
    const target = e.target
    if (!target) return
    const textObj = (target as any)._shapeTextObj
    if (textObj) {
      const center = target.getCenterPoint()
      textObj.set({ left: center.x, top: center.y })
      textObj.setCoords()
    }
  })
  
  // 拦截工作区的删除操作
  // 20260321-陈伟华：性能优化，使用缓存的工作区对象，避免每次都调用 getObjects().find() 遍历整个数组
  canvas.on('before:render', () => {
    if (!canvas) return
    const workSpaceDraw = _cachedWorkSpaceDraw || (_cachedWorkSpaceDraw = canvas.getObjects().find(item => item.id === WorkSpaceDrawType) || null)
    if (workSpaceDraw) {
      // 确保工作区始终可选中但有正确的属性
      if (!workSpaceDraw.selectable) {
        workSpaceDraw.set({ selectable: true, evented: true })
      }
    }
  })

  // 20260321-陈伟华：性能优化：监听对象增减事件，在模板切换或对象变更时清空缓存，下次 before:render 自动重新查找
  canvas.on('object:added', (e: any) => {
    if (e.target?.id === WorkSpaceDrawType) {
      _cachedWorkSpaceDraw = e.target
    }
  })
  canvas.on('object:removed', (e: any) => {
    if (e.target?.id === WorkSpaceDrawType) {
      _cachedWorkSpaceDraw = null
    }
  })
}

// 初始化模板
// 20260811-陈伟华-修复：加幂等保护，避免同一 canvas 实例被反复 initTemplate。
// 之前 CanvasCenter 是 defineAsyncComponent + Editor/index.vue 也是异步组件，
// HMR 重载或异步组件重复 mount 都会让 initEditor 多次触发，每次都跑一次 initTemplate。
// 用 _initializedTemplateId 标记 canvas 实例上"已经初始化过的 template id"，
// 重复调用同一个 template id 直接 return（不覆盖用户后续在画布上的编辑）。
const initTemplate = async (templateId?: number) => {
  if (!canvas) return
  const { initCommon } = useCommon()
  const templatesStore = useTemplatesStore()
  const { currentTemplate } = storeToRefs(templatesStore)
  if (templateId && Number(templateId) > 0) return

  // 20260113-陈伟华：检查模板数据是否已加载，避免 loadFromJSON(null) 报错
  // 也许由于画布挂载时由 Editor tryLoadDesignDataAfterLogin + renderTemplate 加载，此处跳过属正常
  if (!currentTemplate.value) {
    if (import.meta.env.DEV) {
      console.debug('[initTemplate] 尚无 currentTemplate，跳过（设计数据可能在登录后由 renderTemplate 注入）')
    }
    return
  }

  // 20260811-陈伟华-幂等：同一 canvas 实例上，同一 template id 已 init 过则跳过。
  // 注意：用户编辑画布（拖入对象、修改属性）不影响 template id，因此不会误跳过。
  // 只有当用户切换页面（templateId 变化）或加载新数据时才重新 init。
  const tplId = currentTemplate.value.id || ''
  if (tplId && tplId === _initializedTemplateId) {
    if (import.meta.env.DEV) {
      console.debug('[initTemplate] 重复调用，已跳过（幂等保护 tplId=' + tplId + '）')
    }
    return
  }
  _initializedTemplateId = tplId  // 20260321-陈伟华：性能优化，模板切换时清空工作区缓存，下次 before:render 自动重新查找
  _cachedWorkSpaceDraw = null

  // 20260322-陈伟华：调试，打印模板结果参数，确认 objects 是否有 undefined type
  console.debug('[initTemplate] currentTemplate:', {
    version: currentTemplate.value?.version,
    objectCount: currentTemplate.value?.objects?.length,
    objectTypes: currentTemplate.value?.objects?.map((o: any) => ({ id: o.id, type: o.type })),
    background: currentTemplate.value?.background,
  })

  try {
    ensureWorkSpaceInTemplate(currentTemplate.value as Template, 'useCanvas.initTemplate', { repairAllMissingIds: true })
    await canvas.loadFromJSON(currentTemplate.value)
    ensureWorkspaceFabricOnCanvasIfMissing(canvas as any, currentTemplate.value as Template, 'useCanvas.initTemplate')
    // 第一层防护：loadFromJSON 后渲染上可能会漏 id 的对象补 nanoid
    ensureFabricObjectsHaveId(canvas as any, currentTemplate.value as Template, 'useCanvas.initTemplate')
  } catch (e: any) {
    console.error('[initTemplate] loadFromJSON 失败:', e)
    // 打印导致失败的对象
    const objs = currentTemplate.value?.objects
    if (objs?.length) {
      objs.forEach((o: any, i: number) => {
        if (!o.type) console.error(`  对象[${i}] id=${o.id} type=undefined`)
      })
    }
    throw e
  }
  
  // 设置对象的事件属性 - 确保所有对象都能响应事件
  const objects = canvas.getObjects()
  objects.forEach((obj: any) => {
    if (obj.id === WorkSpaceDrawType) return
    if (!obj.id?.includes('WorkSpace')) {
      // 其他非待办对象设置可响应事件（业务容器等）
      obj.set({ evented: true })
      // 特别确保业务容器的 evented 为 true
      if (obj.type?.toLowerCase() === 'businesscontainer') {
        obj.evented = true
      }
      
      // 检查是否有内嵌文字需要恢复关联
      const objType = obj.type?.toLowerCase()
      if (objType === 'rect' || objType === 'businesscontainer') {
        // 找到可能的内嵌文字（通过位置匹配）
        const center = obj.getCenterPoint()
        const objWidth = (obj.width || 100) * (obj.scaleX || 1)
        const objHeight = (obj.height || 100) * (obj.scaleY || 1)
        
        objects.forEach((textObj: any) => {
          if (textObj.type === 'i-text' && !textObj._parentRestored) {
            const textLeft = textObj.left || 0
            const textTop = textObj.top || 0
            
            // 检查文字是否在容器范围内
            const inRangeX = Math.abs(textLeft - center.x) < objWidth / 2 + 20
            const inRangeY = Math.abs(textTop - center.y) < objHeight / 2 + 20
            
            if (inRangeX && inRangeY) {
              // 恢复关联
              obj._shapeTextObj = textObj
              textObj._parentRestored = true
              // 设置文字不可单独选中
              textObj.set({
                selectable: false,
                evented: false,
                hasControls: false,
                hasBorders: false
              })
            }
          }
        })
      }
    }
  })
  
  // 额外检查：所有未关联的 i-text 如果 originX/originY 是 center，也视为不可选中
  objects.forEach((obj: any) => {
    if (obj.type === 'i-text' && !obj._parentRestored) {
      // 检查是否是内嵌文字（通过 origin 判断）
      if (obj.originX === 'center' && obj.originY === 'center') {
        obj.set({
          selectable: false,
          evented: false,
          hasControls: false,
          hasBorders: false
        })
      }
    }
  })

  // 20260327-陈伟华：工作区仅允许永久锁定（不可由用户解锁），与 renderTemplate 行为一致
  enforceWorkSpaceDrawTypePermanentLock(canvas as any)
  
  setCanvasTransform()
  initCommon()
  initEvent()
}

export const initEditor = async (templateId?: number) => {
  const fabricStore = useFabricStore()
  const { wrapperRef } = storeToRefs(fabricStore)
  initConf()
  initCanvas()
  // 20260321-陈伟华：性能优化，Canvas 初始化完成后触发事件，CanvasCenter 网格设置监听器收到后将同步
  // 替换之前 CanvasCenter 中每隔 100ms 轮询等缓涰的方案（最大 10 次 × 100ms = 1s 浪费）
  window.dispatchEvent(new CustomEvent('__canvas_ready__'))
  initTemplate(templateId)
  const { width, height } = useElementBounding(wrapperRef.value)
  watch([width, height], () => {
    setCanvasTransform()
  })
}

export default (): [FabricCanvas] => [canvas as FabricCanvas]
