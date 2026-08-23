<template>
  <el-dialog
    v-model="dialogVisible"
    :title="isEdit ? '编辑行为' : '添加行为'"
    width="500px"
    :close-on-click-modal="false"
    @close="handleClose"
  >
    <div class="action-config">
      <!-- 选择行为类型 -->
      <div class="config-row">
        <span class="config-label">选择行为：</span>
        <el-select v-model="actionType" placeholder="请选择行为类型" style="width: 100%">
          <el-option
            v-for="option in ACTION_TYPE_OPTIONS"
            :key="option.value"
            :label="option.label"
            :value="option.value"
          />
        </el-select>
      </div>

      <!-- 打开URL配置 -->
      <template v-if="actionType === 'openUrl'">
        <div class="config-row">
          <span class="config-label">URL地址：</span>
          <el-input v-model="openUrlConfig.url" placeholder="输入URL或路径，如：/page/2 或 https://..." />
        </div>
        <div class="config-row">
          <span class="config-label">打开方式：</span>
          <el-select v-model="openUrlConfig.openMode" style="width: 100%">
            <el-option
              v-for="option in OPEN_MODE_OPTIONS"
              :key="option.value"
              :label="option.label"
              :value="option.value"
            />
          </el-select>
        </div>
        <template v-if="openUrlConfig.openMode === 'modal' && openUrlConfig.modalConfig">
          <div class="config-row">
            <span class="config-label">窗口大小：</span>
            <el-select v-model="openUrlConfig.modalConfig!.sizeType" style="width: 100%">
              <el-option
                v-for="option in MODAL_SIZE_OPTIONS"
                :key="option.value"
                :label="option.label"
                :value="option.value"
              />
            </el-select>
          </div>
          <template v-if="openUrlConfig.modalConfig!.sizeType === 'custom'">
            <div class="config-row size-row">
              <div class="size-input">
                <span class="size-label">宽：</span>
                <el-input-number v-model="openUrlConfig.modalConfig!.width" :min="0" controls-position="right" />
                <el-select v-model="openUrlConfig.modalConfig!.widthUnit" style="width: 70px">
                  <el-option label="px" value="px" />
                  <el-option label="%" value="%" />
                </el-select>
              </div>
              <div class="size-input">
                <span class="size-label">高：</span>
                <el-input-number v-model="openUrlConfig.modalConfig!.height" :min="0" controls-position="right" />
                <el-select v-model="openUrlConfig.modalConfig!.heightUnit" style="width: 70px">
                  <el-option label="px" value="px" />
                  <el-option label="%" value="%" />
                </el-select>
              </div>
            </div>
          </template>
        </template>
      </template>

      <!-- 执行接口配置 -->
      <template v-if="actionType === 'executeApi'">
        <div class="config-row">
          <span class="config-label">接口名称：</span>
          <el-input v-model="executeApiConfig.name" placeholder="可选，如：获取用户信息" />
        </div>
        <div class="config-row">
          <span class="config-label">请求地址：</span>
          <div class="url-input">
            <el-select v-model="executeApiConfig.method" style="width: 100px">
              <el-option
                v-for="option in HTTP_METHOD_OPTIONS"
                :key="option.value"
                :label="option.label"
                :value="option.value"
              />
            </el-select>
            <el-input v-model="executeApiConfig.url" placeholder="https://api.example.com/..." />
          </div>
        </div>
        
        <!-- Tabs: Params / Body / Headers -->
        <el-tabs v-model="apiActiveTab" class="api-tabs">
          <el-tab-pane label="Params" name="params">
            <ParamTable v-model="executeApiConfig.params" />
          </el-tab-pane>
          <el-tab-pane label="Body" name="body">
            <div class="body-type-select">
              <el-radio-group v-model="executeApiConfig.bodyType" size="small">
                <el-radio-button
                  v-for="option in BODY_TYPE_OPTIONS"
                  :key="option.value"
                  :value="option.value"
                >
                  {{ option.label }}
                </el-radio-button>
              </el-radio-group>
            </div>
            <template v-if="executeApiConfig.bodyType === 'json' && executeApiConfig.body">
              <el-input
                v-model="executeApiConfig.body!.json"
                type="textarea"
                :rows="6"
                placeholder='{"key": "value"}'
              />
            </template>
            <template v-else-if="executeApiConfig.bodyType === 'form-data' && executeApiConfig.body">
              <ParamTable v-model="executeApiConfig.body!.formData!" />
            </template>
            <template v-else-if="executeApiConfig.bodyType === 'x-www-form-urlencoded' && executeApiConfig.body">
              <ParamTable v-model="executeApiConfig.body!.urlencoded!" />
            </template>
            <template v-else-if="executeApiConfig.bodyType === 'raw' && executeApiConfig.body">
              <el-input
                v-model="executeApiConfig.body!.raw"
                type="textarea"
                :rows="6"
                placeholder="原始文本内容"
              />
            </template>
          </el-tab-pane>
          <el-tab-pane label="Headers" name="headers">
            <ParamTable v-model="executeApiConfig.headers" :show-required="false" />
          </el-tab-pane>
        </el-tabs>
      </template>

      <!-- 返回来源页面配置 -->
      <template v-if="actionType === 'goBack'">
        <div class="config-tip">
          <el-icon><InfoFilled /></el-icon>
          <span>点击后将返回到进入当前页面之前的页面</span>
        </div>
      </template>

      <!-- 刷新页面配置 -->
      <template v-if="actionType === 'refresh'">
        <div class="config-tip">
          <el-icon><InfoFilled /></el-icon>
          <span>点击后将刷新当前页面</span>
        </div>
      </template>

      <!-- 显示元素配置 -->
      <template v-if="actionType === 'showElement'">
        <div class="config-row">
          <span class="config-label">选择元素：</span>
          <el-select v-model="showElementConfig.targetElementId" placeholder="选择要显示的元素" style="width: 100%">
            <el-option
              v-for="element in pageElements"
              :key="element.id"
              :label="element.name || element.id"
              :value="element.id"
            />
          </el-select>
        </div>
      </template>

      <!-- 隐藏元素配置 -->
      <template v-if="actionType === 'hideElement'">
        <div class="config-row">
          <span class="config-label">选择元素：</span>
          <el-select v-model="hideElementConfig.targetElementId" placeholder="选择要隐藏的元素" style="width: 100%">
            <el-option
              v-for="element in pageElements"
              :key="element.id"
              :label="element.name || element.id"
              :value="element.id"
            />
          </el-select>
        </div>
      </template>

      <!-- 切换元素配置 -->
      <template v-if="actionType === 'toggleElement'">
        <div class="config-row">
          <span class="config-label">源元素：</span>
          <el-select v-model="toggleElementConfig.sourceElementId" placeholder="选择要被切换的元素" style="width: 100%">
            <el-option
              v-for="element in pageElements"
              :key="element.id"
              :label="element.name || element.id"
              :value="element.id"
            />
          </el-select>
        </div>
        <div class="config-row">
          <span class="config-label">目标元素：</span>
          <el-select v-model="toggleElementConfig.targetElementId" placeholder="选择要显示的元素" style="width: 100%">
            <el-option
              v-for="element in pageElements"
              :key="element.id"
              :label="element.name || element.id"
              :value="element.id"
            />
          </el-select>
        </div>
      </template>

      <!-- 改变颜色配置 -->
      <template v-if="actionType === 'changeColor'">
        <div class="config-row">
          <span class="config-label">选择元素：</span>
          <el-select v-model="changeColorConfig.targetElementId" placeholder="选择要改变颜色的元素" style="width: 100%">
            <el-option
              v-for="element in pageElements"
              :key="element.id"
              :label="element.name || element.id"
              :value="element.id"
            />
          </el-select>
        </div>
        <div class="config-row">
          <span class="config-label">目标颜色：</span>
          <el-color-picker v-model="changeColorConfig.color" show-alpha />
        </div>
      </template>
    </div>

    <template #footer>
      <el-button @click="handleClose">取消</el-button>
      <el-button type="primary" @click="handleSave">确定</el-button>
    </template>
  </el-dialog>
</template>

<script lang="ts" setup>
import { ref, computed, watch } from 'vue'
import { InfoFilled } from '@element-plus/icons-vue'
import { storeToRefs } from 'pinia'
import { useTemplatesStore } from '@/views/design/store/modules/template'
import {
  ActionConfig,
  ActionType,
  EventType,
  OpenUrlAction,
  ExecuteApiAction,
  ShowElementAction,
  HideElementAction,
  ToggleElementAction,
  ChangeColorAction,
  ACTION_TYPE_OPTIONS,
  OPEN_MODE_OPTIONS,
  MODAL_SIZE_OPTIONS,
  HTTP_METHOD_OPTIONS,
  BODY_TYPE_OPTIONS,
  createOpenUrlAction,
  createExecuteApiAction,
  createShowElementAction,
  createHideElementAction,
  createToggleElementAction,
  createChangeColorAction,
} from '@/views/design/types/events'
import ParamTable from './ParamTable.vue'

const props = defineProps<{
  visible: boolean
  action: ActionConfig | null
  eventType: EventType
}>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'save', action: ActionConfig): void
}>()

const templatesStore = useTemplatesStore()
const { currentTemplate } = storeToRefs(templatesStore)

const dialogVisible = computed({
  get: () => props.visible,
  set: (val) => emit('update:visible', val)
})

const isEdit = computed(() => props.action !== null)

// 行为类型
const actionType = ref<ActionType>('openUrl')

// 各类配置
const openUrlConfig = ref<OpenUrlAction>(createOpenUrlAction())
const executeApiConfig = ref<ExecuteApiAction>({
  ...createExecuteApiAction(),
  body: { json: '', formData: [], urlencoded: [], raw: '' }
})
const showElementConfig = ref<ShowElementAction>(createShowElementAction())
const hideElementConfig = ref<HideElementAction>(createHideElementAction())
const toggleElementConfig = ref<ToggleElementAction>(createToggleElementAction())
const changeColorConfig = ref<ChangeColorAction>(createChangeColorAction())

// API配置的当前Tab
const apiActiveTab = ref('params')

// 页面元素列表 - 与图层面板显示一致：优先 layer，其次 id
const pageElements = computed(() => {
  if (!currentTemplate.value?.objects) return []
  return currentTemplate.value.objects
    .filter((obj: any) => obj.id && obj.id !== 'WorkSpaceDrawType')
    .map((obj: any) => {
      // 与图层面板一致：优先显示 layer，没有则显示 id
      const layerName = obj.layer || obj.id
      const typeName = obj.type || obj.name || ''
      // 格式：类型 + 名称，如 "Image Image001" 或 "Image  6hvyrHlnpr"
      const label = `${typeName}  ${layerName}`
      return {
        id: obj.id,
        name: label
      }
    })
})

// 监听action变化，初始化表单
watch(() => props.action, (newAction) => {
  if (newAction) {
    actionType.value = newAction.type
    switch (newAction.type) {
      case 'openUrl':
        openUrlConfig.value = {
          ...createOpenUrlAction(),
          ...newAction,
          modalConfig: {
            sizeType: 'fullscreen',
            width: 800,
            widthUnit: 'px',
            height: 600,
            heightUnit: 'px',
            ...newAction.modalConfig
          }
        }
        break
      case 'executeApi':
        executeApiConfig.value = {
          ...createExecuteApiAction(),
          ...newAction,
          body: {
            json: '',
            formData: [],
            urlencoded: [],
            raw: '',
            ...newAction.body
          }
        }
        break
      case 'showElement':
        showElementConfig.value = { ...newAction }
        break
      case 'hideElement':
        hideElementConfig.value = { ...newAction }
        break
      case 'toggleElement':
        toggleElementConfig.value = { ...newAction }
        break
      case 'changeColor':
        changeColorConfig.value = { ...newAction }
        break
    }
  } else {
    // 重置为默认值
    actionType.value = 'openUrl'
    openUrlConfig.value = {
      ...createOpenUrlAction(),
      modalConfig: {
        sizeType: 'fullscreen',
        width: 800,
        widthUnit: 'px',
        height: 600,
        heightUnit: 'px'
      }
    }
    executeApiConfig.value = {
      ...createExecuteApiAction(),
      body: { json: '', formData: [], urlencoded: [], raw: '' }
    }
    showElementConfig.value = createShowElementAction()
    hideElementConfig.value = createHideElementAction()
    toggleElementConfig.value = createToggleElementAction()
    changeColorConfig.value = createChangeColorAction()
  }
}, { immediate: true })

const handleClose = () => {
  dialogVisible.value = false
}

const handleSave = () => {
  let action: ActionConfig
  
  switch (actionType.value) {
    case 'openUrl':
      action = { ...openUrlConfig.value }
      break
    case 'executeApi':
      action = { ...executeApiConfig.value }
      break
    case 'goBack':
      action = { type: 'goBack' }
      break
    case 'refresh':
      action = { type: 'refresh' }
      break
    case 'showElement':
      action = { ...showElementConfig.value }
      break
    case 'hideElement':
      action = { ...hideElementConfig.value }
      break
    case 'toggleElement':
      action = { ...toggleElementConfig.value }
      break
    case 'changeColor':
      action = { ...changeColorConfig.value }
      break
    default:
      return
  }
  
  emit('save', action)
}
</script>

<style lang="scss" scoped>
.action-config {
  .config-row {
    margin-bottom: 16px;
  }
  
  .config-label {
    display: block;
    margin-bottom: 6px;
    font-size: 13px;
    color: #606266;
  }
  
  .url-input {
    display: flex;
    gap: 8px;
  }
  
  .size-row {
    display: flex;
    gap: 16px;
  }
  
  .size-input {
    display: flex;
    align-items: center;
    gap: 8px;
    
    .size-label {
      font-size: 13px;
      color: #606266;
    }
    
    .el-input-number {
      width: 100px;
    }
  }
  
  .config-tip {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px;
    background: #f4f4f5;
    border-radius: 4px;
    color: #909399;
    font-size: 13px;
  }
  
  .api-tabs {
    margin-top: 12px;
  }
  
  .body-type-select {
    margin-bottom: 12px;
  }
}
</style>
