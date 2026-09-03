/**
 * URL样式配置组件
 * 用于配置菜单的URL样式预览和参数设置
 * 参考前端路由 menuAdmin/menuUrlStyle.vue 实现
 */
<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { 
  NCard, NGrid, NGi, NForm, NFormItem, NInput, NSelect, 
  NInputNumber, NColorPicker, NSlider, NButton, NSpace,
  NCollapse, NCollapseItem, useMessage
} from 'naive-ui';
import { $t } from '@/locales';

defineOptions({
  name: 'MenuUrlStyle'
});

const props = defineProps<{
  /** 菜单ID */
  menuId?: string | number;
  /** 样式类型 */
  style?: string | number;
}>();

const emit = defineEmits<{
  (e: 'update', data: any): void;
  (e: 'preview'): void;
}>();

const message = useMessage();

// URL配置
const urlConfig = ref({
  url: '',
  title: '',
  target: '_self',
  width: 800,
  height: 600
});

// 样式配置
const styleConfig = ref({
  backgroundColor: '#ffffff',
  fontColor: '#333333',
  fontSize: 14,
  borderRadius: 8,
  padding: 16,
  margin: 8,
  shadow: true,
  shadowColor: 'rgba(0,0,0,0.1)',
  border: true,
  borderColor: '#e8e8e8',
  borderWidth: 1
});

// 高级配置
const advancedConfig = ref({
  animation: 'none',
  animationDuration: 300,
  hoverEffect: true,
  clickEffect: true,
  responsive: true
});

// 目标窗口选项
const targetOptions = [
  { label: '当前窗口', value: '_self' },
  { label: '新窗口', value: '_blank' },
  { label: '父窗口', value: '_parent' },
  { label: '顶级窗口', value: '_top' }
];

// 动画选项
const animationOptions = [
  { label: '无', value: 'none' },
  { label: '淡入', value: 'fade' },
  { label: '滑入', value: 'slide' },
  { label: '缩放', value: 'scale' }
];

// 预览URL
const previewUrl = computed(() => {
  return urlConfig.value.url || 'https://example.com';
});

// 处理更新
function handleUpdate() {
  emit('update', {
    url: urlConfig.value,
    style: styleConfig.value,
    advanced: advancedConfig.value
  });
}

// 处理预览
function handlePreview() {
  if (!urlConfig.value.url) {
    message.warning('请输入完整的URL地址');
    return;
  }
  emit('preview');
  message.info('预览功能需要在新窗口中打开URL');
}

// 复制URL
function copyUrl() {
  if (!urlConfig.value.url) {
    message.warning('请输入完整的URL地址');
    return;
  }
  
  const input = document.createElement('input');
  input.value = urlConfig.value.url;
  document.body.appendChild(input);
  input.select();
  document.execCommand('Copy');
  document.body.removeChild(input);
  
  message.success('URL已复制到剪贴板');
}

// 生成预览链接
function generatePreviewLink() {
  const baseUrl = window.location.origin;
  return `${baseUrl}/menuUrlStyle?menuId=${props.menuId || ''}&style=${props.style || ''}&url=${encodeURIComponent(urlConfig.value.url)}`;
}

// 加载数据
onMounted(() => {
  console.log('URL样式配置加载:', props.menuId, props.style);
});
</script>

<template>
  <NCard :bordered="false" title="URL样式配置">
    <template #header>
      <div class="card-header">
        <span>URL样式配置</span>
        <NSpace>
          <NButton size="small" @click="copyUrl">复制URL</NButton>
          <NButton type="primary" size="small" @click="handlePreview">预览</NButton>
        </NSpace>
      </div>
    </template>
    
    <NGrid :cols="2" :x-gap="24">
      <!-- URL配置 -->
      <NGi>
        <NCollapse default-expanded-names="['url']">
          <NCollapseItem title="URL配置" name="url">
            <NForm label-placement="left" label-width="80">
              <NFormItem label="URL地址">
                <NInput
                  v-model:value="urlConfig.url"
                  placeholder="请输入完整的URL地址"
                  @update:value="handleUpdate"
                />
              </NFormItem>
              
              <NFormItem label="标题">
                <NInput
                  v-model:value="urlConfig.title"
                  placeholder="请输入菜单标题"
                  @update:value="handleUpdate"
                />
              </NFormItem>
              
              <NFormItem label="目标窗口">
                <NSelect
                  v-model:value="urlConfig.target"
                  :options="targetOptions"
                  @update:value="handleUpdate"
                />
              </NFormItem>
              
              <NFormItem label="窗口宽度">
                <NInputNumber
                  v-model:value="urlConfig.width"
                  :min="400"
                  :max="1920"
                  @update:value="handleUpdate"
                />
              </NFormItem>
              
              <NFormItem label="窗口高度">
                <NInputNumber
                  v-model:value="urlConfig.height"
                  :min="300"
                  :max="1080"
                  @update:value="handleUpdate"
                />
              </NFormItem>
            </NForm>
          </NCollapseItem>
        </NCollapse>
      </NGi>
      
      <!-- 样式配置 -->
      <NGi>
        <NCollapse default-expanded-names="['style']">
          <NCollapseItem title="样式配置" name="style">
            <NForm label-placement="left" label-width="80">
              <NFormItem label="背景颜色">
                <NColorPicker
                  v-model:value="styleConfig.backgroundColor"
                  :swatches="['#ffffff', '#f5f5f5', '#1890ff', '#52c41a']"
                  @update:value="handleUpdate"
                />
              </NFormItem>
              
              <NFormItem label="字体颜色">
                <NColorPicker
                  v-model:value="styleConfig.fontColor"
                  :swatches="['#333333', '#666666', '#1890ff', '#52c41a']"
                  @update:value="handleUpdate"
                />
              </NFormItem>
              
              <NFormItem label="字体大小">
                <NSlider
                  v-model:value="styleConfig.fontSize"
                  :min="12"
                  :max="24"
                  :step="1"
                  @update:value="handleUpdate"
                />
                <span style="margin-left: 12px">{{ styleConfig.fontSize }}px</span>
              </NFormItem>
              
              <NFormItem label="圆角">
                <NSlider
                  v-model:value="styleConfig.borderRadius"
                  :min="0"
                  :max="24"
                  :step="1"
                  @update:value="handleUpdate"
                />
                <span style="margin-left: 12px">{{ styleConfig.borderRadius }}px</span>
              </NFormItem>
              
              <NFormItem label="内边距">
                <NInputNumber
                  v-model:value="styleConfig.padding"
                  :min="0"
                  :max="48"
                  @update:value="handleUpdate"
                />
              </NFormItem>
              
              <NFormItem label="外边距">
                <NInputNumber
                  v-model:value="styleConfig.margin"
                  :min="0"
                  :max="48"
                  @update:value="handleUpdate"
                />
              </NFormItem>
              
              <NFormItem label="阴影">
                <NSelect
                  v-model:value="styleConfig.shadowColor"
                  :options="[
                    { label: '无阴影', value: 'none' },
                    { label: '柔阴影', value: 'rgba(0,0,0,0.1)' },
                    { label: '淡阴影', value: 'rgba(0,0,0,0.2)' }
                  ]"
                  @update:value="handleUpdate"
                />
              </NFormItem>
              
              <NFormItem label="边框">
                <NSelect
                  v-model:value="styleConfig.borderColor"
                  :options="[
                    { label: '无边框', value: 'none' },
                    { label: '柔边框', value: '#e8e8e8' },
                    { label: '淡边框', value: '#d9d9d9' }
                  ]"
                  @update:value="handleUpdate"
                />
              </NFormItem>
            </NForm>
          </NCollapseItem>
        </NCollapse>
      </NGi>
    </NGrid>
    
    <!-- 高级配置 -->
    <NCollapse style="margin-top: 16px">
      <NCollapseItem title="高级配置" name="advanced">
        <NGrid :cols="3" :x-gap="24">
          <NGi>
            <NFormItem label="动画效果">
              <NSelect
                v-model:value="advancedConfig.animation"
                :options="animationOptions"
                @update:value="handleUpdate"
              />
            </NFormItem>
          </NGi>
          
          <NGi>
            <NFormItem label="动画时长">
              <NInputNumber
                v-model:value="advancedConfig.animationDuration"
                :min="0"
                :max="1000"
                :step="100"
                @update:value="handleUpdate"
              />
              <span style="margin-left: 8px">ms</span>
            </NFormItem>
          </NGi>
          
          <NGi>
            <NFormItem label="响应式布局">
              <NSelect
                v-model:value="advancedConfig.responsive"
                :options="[
                  { label: '启用', value: true },
                  { label: '禁用', value: false }
                ]"
                @update:value="handleUpdate"
              />
            </NFormItem>
          </NGi>
        </NGrid>
      </NCollapseItem>
    </NCollapse>
    
    <!-- 预览区域 -->
    <div class="preview-section">
      <div class="preview-title">预览效果</div>
      <div 
        class="preview-box"
        :style="{
          backgroundColor: styleConfig.backgroundColor,
          color: styleConfig.fontColor,
          fontSize: styleConfig.fontSize + 'px',
          borderRadius: styleConfig.borderRadius + 'px',
          padding: styleConfig.padding + 'px',
          margin: styleConfig.margin + 'px',
          border: styleConfig.borderColor !== 'none' ? '1px solid ' + styleConfig.borderColor : 'none',
          boxShadow: styleConfig.shadowColor !== 'none' ? '0 2px 8px ' + styleConfig.shadowColor : 'none'
        }"
      >
        <div class="preview-icon">
          <span class="i-ant-design-link-outlined" />
        </div>
        <div class="preview-text">
          <div class="preview-url">{{ previewUrl }}</div>
          <div class="preview-title-text">{{ urlConfig.title || '菜单标题' }}</div>
        </div>
      </div>
    </div>
    
    <!-- 预览链接 -->
    <div class="preview-link-section">
      <div class="preview-link-title">分享预览链接</div>
      <div class="preview-link-box">
        <NInput :value="generatePreviewLink()" readonly />
        <NButton type="primary" @click="copyUrl">复制</NButton>
      </div>
    </div>
  </NCard>
</template>

<style scoped>
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-weight: 600;
}

.preview-section {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid #f0f0f0;
}

.preview-title {
  font-weight: 500;
  margin-bottom: 16px;
}

.preview-box {
  display: flex;
  align-items: center;
  min-height: 80px;
  cursor: pointer;
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
}

.preview-box:hover {
  opacity: 0.9;
}

.preview-icon {
  font-size: 32px;
  margin-right: 16px;
  color: #1890ff;
}

.preview-text {
  flex: 1;
}

.preview-url {
  color: #1890ff;
  word-break: break-all;
}

.preview-title-text {
  margin-top: 8px;
  font-weight: 500;
}

.preview-link-section {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid #f0f0f0;
}

.preview-link-title {
  font-weight: 500;
  margin-bottom: 16px;
}

.preview-link-box {
  display: flex;
  gap: 12px;
}

:deep(.n-input) {
  flex: 1;
}
</style>
