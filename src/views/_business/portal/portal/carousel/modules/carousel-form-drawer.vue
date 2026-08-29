<script setup lang="ts">
/**
 * 轮播图编辑抽屉
 * 支持轮播样式配置、播放设置、图片管理
 */
import { ref, watch, computed } from 'vue'
import {
  NDrawer,
  NDrawerContent,
  NForm,
  NFormItem,
  NInput,
  NSelect,
  NSwitch,
  NInputNumber,
  NButton,
  NSpace,
  NImage,
  NUpload,
  NSpin,
  NRadioGroup,
  NRadio,
  NCollapse,
  NCollapseItem,
  NDivider,
  useMessage
} from 'naive-ui'
import type { UploadFileInfo } from 'naive-ui'
import type { HomeCarousel, CarouselSaveParams } from '@/types/api/carousel'
import { fetchCarouselById } from '@/service/api/carousel'
import {
  CAROUSEL_STYLE_OPTIONS,
  DEFAULT_PLAY_SETTINGS,
  type CarouselImageItem,
  type PlaySettings
} from '../components/carouselTypes'

const props = defineProps<{
  visible: boolean
  id: number | null
  initialData: HomeCarousel | null
}>()

const emit = defineEmits<{
  (e: 'save', data: CarouselSaveParams): void
  (e: 'close'): void
}>()

const message = useMessage()

// 基础表单数据
const formData = ref<CarouselSaveParams>({
  title: '',
  imageUrl: '',
  linkUrl: '',
  target: '_self',
  sortOrder: 0,
  status: 1,
  remark: ''
})

// 轮播展示配置（扩展字段）
const displayConfig = ref({
  styleId: '1',
  gridColumns: 5,
  playSettings: { ...DEFAULT_PLAY_SETTINGS } as PlaySettings,
  images: [] as CarouselImageItem[]
})

const loading = ref(false)

const TARGET_OPTIONS = [
  { value: '_self', label: '当前窗口' },
  { value: '_blank', label: '新窗口' }
]

const STATUS_OPTIONS = [
  { value: 1, label: '显示' },
  { value: 0, label: '隐藏' }
]

// 是否显示网格设置（样式2和4）
const showGridSettings = computed(() => {
  return displayConfig.value.styleId === '2' || displayConfig.value.styleId === '4'
})

watch(
  () => props.visible,
  async (val) => {
    if (val) {
      if (props.id) {
        await loadDetail()
      } else if (props.initialData) {
        formData.value = {
          id: props.initialData.id,
          title: props.initialData.title || '',
          imageUrl: props.initialData.imageUrl || '',
          linkUrl: props.initialData.linkUrl || '',
          target: props.initialData.target || '_self',
          sortOrder: props.initialData.sortOrder ?? 0,
          status: props.initialData.status ?? 1,
          remark: props.initialData.remark || ''
        }
        // 从 initialData 加载展示配置
        if ((props.initialData as any).displayConfig) {
          displayConfig.value = { ...(props.initialData as any).displayConfig }
        }
      } else {
        resetForm()
      }
    }
  }
)

async function loadDetail() {
  loading.value = true
  try {
    const res = await fetchCarouselById(props.id!)
    formData.value = {
      id: res.id,
      title: res.title || '',
      imageUrl: res.imageUrl || '',
      linkUrl: res.linkUrl || '',
      target: res.target || '_self',
      sortOrder: res.sortOrder ?? 0,
      status: res.status ?? 1,
      remark: res.remark || ''
    }
    // 尝试从响应中加载展示配置
    if ((res as any).displayConfig) {
      displayConfig.value = { ...(res as any).displayConfig }
    }
    // 尝试加载图片列表
    if ((res as any).images && Array.isArray((res as any).images)) {
      displayConfig.value.images = (res as any).images.map((img: any) => ({
        id: img.id || img._uniqueKey || String(Date.now() + Math.random()),
        url: img.imageUrl || img.url || '',
        description: img.description || '',
        showDescription: img.showDescription !== false,
        link: img.linkUrl || img.link || '',
        openMode: img.openMode || 'current'
      }))
    }
  } catch {
    message.error('加载轮播图详情失败')
  } finally {
    loading.value = false
  }
}

function resetForm() {
  formData.value = {
    title: '',
    imageUrl: '',
    linkUrl: '',
    target: '_self',
    sortOrder: 0,
    status: 1,
    remark: ''
  }
  displayConfig.value = {
    styleId: '1',
    gridColumns: 5,
    playSettings: { ...DEFAULT_PLAY_SETTINGS },
    images: []
  }
}

function handleUploadChange(options: { file: UploadFileInfo }) {
  const { file } = options
  if (file.url) {
    formData.value.imageUrl = file.url
  }
}

// 添加新图片项
function addImageItem() {
  const newItem: CarouselImageItem = {
    id: String(Date.now() + Math.random()),
    url: '',
    description: '',
    showDescription: true,
    link: '',
    openMode: 'current'
  }
  displayConfig.value.images.push(newItem)
}

// 删除图片项
function removeImageItem(index: number) {
  displayConfig.value.images.splice(index, 1)
}

// 获取图片URL
function getImageUrl(url: string) {
  if (!url) return ''
  if (url.startsWith('http://') || url.startsWith('https://')) return url
  if (url.startsWith('/api/')) return url
  return '/api' + (url.startsWith('/') ? url : '/' + url)
}

// 合并保存数据
function getSaveData(): CarouselSaveParams {
  return {
    ...formData.value,
    // 添加展示配置到保存数据中
    displayConfig: displayConfig.value,
    // 样式相关配置
    styleId: Number(displayConfig.value.styleId),
    gridColumns: displayConfig.value.gridColumns,
    autoPlay: displayConfig.value.playSettings.autoPlay,
    displayTime: displayConfig.value.playSettings.displayTime * 1000,
    transitionSpeed: displayConfig.value.playSettings.transitionSpeed
  }
}

function handleSave() {
  if (!formData.value.title?.trim()) {
    message.warning('请输入轮播图标题')
    return
  }
  if (displayConfig.value.images.length === 0) {
    message.warning('请至少添加一张轮播图片')
    return
  }
  emit('save', getSaveData())
}

function handleClose() {
  emit('close')
}
</script>

<template>
  <NDrawer
    :show="visible"
    :width="640"
    @update:show="(val) => !val && handleClose()"
  >
    <NDrawerContent :title="id ? '编辑轮播图' : '新增轮播图'" closable>
      <NSpin :show="loading">
        <NForm label-placement="left" label-width="100">
          <NFormItem label="轮播图标题" required>
            <NInput
              v-model:value="formData.title"
              placeholder="请输入轮播图标题"
            />
          </NFormItem>

          <NDivider>轮播样式配置</NDivider>

          <!-- 轮播样式选择 -->
          <NFormItem label="轮播样式">
            <NRadioGroup
              v-model:value="displayConfig.styleId"
              name="carouselStyle"
            >
              <NSpace vertical>
                <NRadio
                  v-for="option in CAROUSEL_STYLE_OPTIONS"
                  :key="option.value"
                  :value="option.value"
                >
                  {{ option.label }}
                </NRadio>
              </NSpace>
            </NRadioGroup>
          </NFormItem>

          <!-- 网格列数设置（样式2和4） -->
          <NFormItem v-if="showGridSettings" label="每行图片数">
            <NInputNumber
              v-model:value="displayConfig.gridColumns"
              :min="1"
              :max="10"
              style="width: 200px"
            />
          </NFormItem>

          <!-- 播放设置 -->
          <NFormItem label="自动播放">
            <NSwitch
              v-model:value="displayConfig.playSettings.autoPlay"
            />
            <span style="margin-left: 8px; color: #909399">
              {{ displayConfig.playSettings.autoPlay ? '已开启' : '已关闭' }}
            </span>
          </NFormItem>

          <NFormItem label="显示时间">
            <NSpace align="center">
              <NInputNumber
                v-model:value="displayConfig.playSettings.displayTime"
                :min="1"
                :max="10"
                :step="0.5"
                :precision="1"
                size="small"
                style="width: 100px"
              />
              <span style="color: #909399">秒</span>
            </NSpace>
          </NFormItem>

          <NFormItem label="切换速度">
            <NSpace align="center">
              <NInputNumber
                v-model:value="displayConfig.playSettings.transitionSpeed"
                :min="0.3"
                :max="3"
                :step="0.1"
                :precision="1"
                size="small"
                style="width: 100px"
              />
              <span style="color: #909399">秒</span>
            </NSpace>
          </NFormItem>

          <NDivider>图片管理</NDivider>

          <!-- 图片列表 -->
          <NFormItem label="轮播图片" required>
            <NSpace vertical :size="12" style="width: 100%">
              <NButton size="small" @click="addImageItem">
                添加图片
              </NButton>

              <div v-if="displayConfig.images.length > 0" class="image-list">
                <div
                  v-for="(item, index) in displayConfig.images"
                  :key="item.id"
                  class="image-item"
                >
                  <div class="image-preview">
                    <NImage
                      v-if="item.url"
                      :src="getImageUrl(item.url)"
                      width="100"
                      height="60"
                      object-fit="cover"
                      style="border-radius: 4px"
                    />
                    <div v-else class="empty-image">
                      <span>暂无图片</span>
                    </div>
                  </div>

                  <div class="image-form">
                    <NInput
                      v-model:value="item.url"
                      placeholder="图片URL或上传"
                      size="small"
                      @change="() => {}"
                    />
                    <NInput
                      v-model:value="item.description"
                      placeholder="图片描述"
                      size="small"
                    />
                    <NSpace align="center">
                      <NSwitch
                        v-model:value="item.showDescription"
                        size="small"
                      />
                      <span style="font-size: 12px; color: #909399">显示描述</span>
                    </NSpace>
                    <NSpace align="center">
                      <NInput
                        v-model:value="item.link"
                        placeholder="跳转链接"
                        size="small"
                        style="width: 180px"
                      />
                      <NSelect
                        v-model:value="item.openMode"
                        :options="[
                          { value: 'current', label: '当前窗口' },
                          { value: 'new', label: '新窗口' }
                        ]"
                        size="small"
                        style="width: 100px"
                      />
                    </NSpace>
                  </div>

                  <NButton
                    size="small"
                    type="error"
                    @click="removeImageItem(index)"
                  >
                    删除
                  </NButton>
                </div>
              </div>

              <div v-else class="empty-tip">
                暂无图片，请点击"添加图片"按钮添加
              </div>
            </NSpace>
          </NFormItem>

          <NDivider>基本信息</NDivider>

          <NFormItem label="跳转链接">
            <NInput
              v-model:value="formData.linkUrl"
              placeholder="请输入跳转链接（可选）"
            />
          </NFormItem>

          <NFormItem label="跳转方式">
            <NSelect
              v-model:value="formData.target"
              :options="TARGET_OPTIONS"
              style="width: 200px"
            />
          </NFormItem>

          <NFormItem label="排序值">
            <NInputNumber
              v-model:value="formData.sortOrder"
              :min="0"
              :max="9999"
              style="width: 200px"
            />
          </NFormItem>

          <NFormItem label="显示状态">
            <NSwitch
              v-model:value="formData.status"
              :checked-value="1"
              :unchecked-value="0"
            />
            <span style="margin-left: 8px">
              {{ formData.status === 1 ? '显示' : '隐藏' }}
            </span>
          </NFormItem>

          <NFormItem label="备注">
            <NInput
              v-model:value="formData.remark"
              type="textarea"
              :rows="3"
              placeholder="请输入备注说明（可选）"
            />
          </NFormItem>
        </NForm>
      </NSpin>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="handleClose">取消</NButton>
          <NButton type="primary" @click="handleSave">保存</NButton>
        </NSpace>
      </template>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.image-list {
  width: 100%;
  max-height: 400px;
  overflow-y: auto;
}

.image-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px;
  background: var(--surface-bg-color);
  border-radius: 6px;
  margin-bottom: 8px;
}

.image-preview {
  flex-shrink: 0;
}

.empty-image {
  width: 100px;
  height: 60px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgb(var(--container-bg-color));
  border: 1px dashed #dcdfe6;
  border-radius: 4px;
  color: #c0c4cc;
  font-size: 12px;
}

.image-form {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.empty-tip {
  padding: 20px;
  text-align: center;
  color: #909399;
  font-size: 14px;
  background: var(--surface-bg-color);
  border-radius: 6px;
}
</style>
