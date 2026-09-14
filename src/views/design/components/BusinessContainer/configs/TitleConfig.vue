<script lang="ts" setup>
import { ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { Link } from '@element-plus/icons-vue';
import type { DisplayMode, TitleConfig } from '@/views/design/types/businessContainer';
import FileInput from '@/views/design/components/FileInput.vue';
import { uploadDesignAsset } from '@/views/design/api/file';

const props = defineProps<{
  modelValue: TitleConfig;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: TitleConfig): void;
}>();

// 字号选项（包括小号）
const fontSizes = [12, 13, 14, 15, 16, 17, 18, 20, 22, 24, 26, 28, 30, 32, 36];

// 基础配置
const titleEnabled = ref(props.modelValue.enabled ?? true);
const title = ref(props.modelValue.title || '');
const showBuiltinTitle = ref(props.modelValue.showBuiltinTitle ?? false);
const builtinTitle = ref(props.modelValue.builtinTitle || '');
const builtinMoreEnabled = ref(props.modelValue.builtinMore?.enabled || false);
const builtinMoreText = ref(props.modelValue.builtinMore?.text || '更多');
const builtinMoreUrl = ref(props.modelValue.builtinMore?.url || '');
const builtinMoreOpenMode = ref<'modal' | 'newWindow'>(props.modelValue.builtinMore?.openMode || 'newWindow');
const builtinModalSizeMode = ref<'default' | 'custom'>(props.modelValue.builtinMore?.modalSize?.sizeMode || 'default');
const builtinModalWidth = ref(props.modelValue.builtinMore?.modalSize?.width || 800);
const builtinModalHeight = ref(props.modelValue.builtinMore?.modalSize?.height || 600);

const titleTextMode = ref<DisplayMode>(props.modelValue.titleText?.mode || 'default');
const titleFontSize = ref(props.modelValue.titleText?.fontSize || 14);
const titleColorMode = ref<'default' | 'custom'>('default');
const titleColor = ref(props.modelValue.titleText?.color || '#333333');

// 高度
const heightMode = ref<'default' | 'custom'>(props.modelValue.height?.mode || 'default');
const heightValue = ref(props.modelValue.height?.value || 41);

// 背景
const bgMode = ref<DisplayMode>(props.modelValue.background?.mode || 'default');
const bgType = ref<'color' | 'gradient' | 'image'>(props.modelValue.background?.type || 'color');
const bgColor = ref(props.modelValue.background?.color || '#ffffff');
const gradientStart = ref(props.modelValue.background?.gradientStart || '#ffffff');
const gradientEnd = ref(props.modelValue.background?.gradientEnd || '#000000');
const gradientDirection = ref(props.modelValue.background?.gradientDirection || 'to-right');
const bgImage = ref(props.modelValue.background?.image || '');

// 图标
const iconMode = ref<DisplayMode>(props.modelValue.icon?.mode || 'default');
const iconImage = ref(props.modelValue.icon?.image || '');

// 边框
const borderEnabled = ref(props.modelValue.border?.enabled || false);
const borderMode = ref<'all' | 'custom'>(props.modelValue.border?.mode || 'all');
const borderStyle = ref<'solid' | 'dashed' | 'dotted'>(props.modelValue.border?.style || 'solid');
const borderColor = ref(props.modelValue.border?.color || '#BBBBBB');
const borderWidth = ref(props.modelValue.border?.width || 1);
// 分别设置
const borderTopEnabled = ref(props.modelValue.border?.top?.enabled ?? true);
const borderTopStyle = ref<'solid' | 'dashed' | 'dotted'>(props.modelValue.border?.top?.style || 'solid');
const borderTopColor = ref(props.modelValue.border?.top?.color || '#BBBBBB');
const borderTopWidth = ref(props.modelValue.border?.top?.width || 1);
const borderRightEnabled = ref(props.modelValue.border?.right?.enabled ?? true);
const borderRightStyle = ref<'solid' | 'dashed' | 'dotted'>(props.modelValue.border?.right?.style || 'solid');
const borderRightColor = ref(props.modelValue.border?.right?.color || '#BBBBBB');
const borderRightWidth = ref(props.modelValue.border?.right?.width || 1);
const borderBottomEnabled = ref(props.modelValue.border?.bottom?.enabled ?? true);
const borderBottomStyle = ref<'solid' | 'dashed' | 'dotted'>(props.modelValue.border?.bottom?.style || 'solid');
const borderBottomColor = ref(props.modelValue.border?.bottom?.color || '#BBBBBB');
const borderBottomWidth = ref(props.modelValue.border?.bottom?.width || 1);
const borderLeftEnabled = ref(props.modelValue.border?.left?.enabled ?? true);
const borderLeftStyle = ref<'solid' | 'dashed' | 'dotted'>(props.modelValue.border?.left?.style || 'solid');
const borderLeftColor = ref(props.modelValue.border?.left?.color || '#BBBBBB');
const borderLeftWidth = ref(props.modelValue.border?.left?.width || 1);

// 圆角
const radiusEnabled = ref(props.modelValue.borderRadius?.enabled || false);
const radiusTopLeft = ref(props.modelValue.borderRadius?.topLeft || 0);
const radiusTopRight = ref(props.modelValue.borderRadius?.topRight || 0);
const radiusLinked = ref(props.modelValue.borderRadius?.linked ?? true);

// 切换圆角联动
const toggleRadiusLinked = () => {
  radiusLinked.value = !radiusLinked.value;
  if (radiusLinked.value) {
    const maxVal = Math.max(radiusTopLeft.value, radiusTopRight.value);
    radiusTopLeft.value = maxVal;
    radiusTopRight.value = maxVal;
  }
};

// 监听圆角联动
watch([radiusTopLeft, radiusTopRight], ([newLeft, newRight], [oldLeft, oldRight]) => {
  if (radiusLinked.value) {
    if (newLeft !== oldLeft) {
      radiusTopRight.value = newLeft;
    } else if (newRight !== oldRight) {
      radiusTopLeft.value = newRight;
    }
  }
});

// 更多
const moreEnabled = ref(props.modelValue.more?.enabled || false);
const moreText = ref(props.modelValue.more?.text?.content || '更多');
const moreTextMode = ref<DisplayMode>(props.modelValue.more?.text?.mode || 'default');
const moreTextFontSize = ref(props.modelValue.more?.text?.fontSize || 12);
const moreTextColorMode = ref<'default' | 'custom'>('default');
const moreTextColor = ref(props.modelValue.more?.text?.color || '#333333');
const moreIconMode = ref<DisplayMode>(props.modelValue.more?.icon?.mode || 'default');
const moreIconImage = ref(props.modelValue.more?.icon?.image || '');
const moreUrl = ref(props.modelValue.more?.url || '');
const moreOpenMode = ref<'modal' | 'newWindow'>(props.modelValue.more?.openMode || 'newWindow');

// 模态窗口大小
const modalSizeMode = ref<'default' | 'custom'>(props.modelValue.more?.modalSize?.sizeMode || 'default');
const modalWidth = ref(props.modelValue.more?.modalSize?.width || 800);
const modalWidthUnit = ref<'px' | '%'>(props.modelValue.more?.modalSize?.widthUnit || 'px');
const modalHeight = ref(props.modelValue.more?.modalSize?.height || 600);
const modalHeightUnit = ref<'px' | '%'>(props.modelValue.more?.modalSize?.heightUnit || 'px');

// 处理背景图片上传
const handleBgImageUpload = async (files: FileList) => {
  const file = files[0];
  if (!file) return;
  try {
    const url = await uploadDesignAsset(file);
    bgImage.value = url;
  } catch (error) {
    ElMessage.error('背景图上传失败');
    console.error('Failed to load image:', error);
  }
};

// 处理图标上传
const handleIconUpload = async (files: FileList) => {
  const file = files[0];
  if (!file) return;
  try {
    const url = await uploadDesignAsset(file);
    iconImage.value = url;
  } catch (error) {
    ElMessage.error('图标上传失败');
    console.error('Failed to load icon:', error);
  }
};

// 处理更多图标上传
const handleMoreIconUpload = async (files: FileList) => {
  const file = files[0];
  if (!file) return;
  try {
    const url = await uploadDesignAsset(file);
    moreIconImage.value = url;
  } catch (error) {
    ElMessage.error('更多图标上传失败');
    console.error('Failed to load more icon:', error);
  }
};

// 打开更多链接URL
const openMoreUrl = () => {
  if (!moreUrl.value) return;
  let url = moreUrl.value;
  if (!/^https?:\/\//i.test(url)) {
    url = `http://${url}`;
  }
  window.open(url, '_blank');
};

// 打开内置标题更多链接URL
const openBuiltinMoreUrl = () => {
  if (!builtinMoreUrl.value) return;
  let url = builtinMoreUrl.value;
  if (!/^https?:\/\//i.test(url)) {
    url = `http://${url}`;
  }
  window.open(url, '_blank');
};

// 同步到父组件
const syncToParent = () => {
  emit('update:modelValue', {
    enabled: titleEnabled.value,
    title: title.value,
    showBuiltinTitle: showBuiltinTitle.value,
    builtinTitle: builtinTitle.value,
    builtinMore: {
      enabled: builtinMoreEnabled.value,
      text: builtinMoreText.value,
      url: builtinMoreUrl.value,
      openMode: builtinMoreOpenMode.value,
      modalSize: {
        sizeMode: builtinModalSizeMode.value,
        width: builtinModalWidth.value,
        height: builtinModalHeight.value
      }
    },
    titleText: {
      mode: titleTextMode.value,
      fontSize: titleFontSize.value,
      color: titleColor.value
    },
    height: {
      mode: heightMode.value,
      value: heightValue.value
    },
    background: {
      mode: bgMode.value,
      type: bgType.value,
      color: bgColor.value,
      gradientStart: gradientStart.value,
      gradientEnd: gradientEnd.value,
      gradientDirection: gradientDirection.value,
      image: bgImage.value
    },
    icon: {
      mode: iconMode.value,
      image: iconImage.value
    },
    border: {
      enabled: borderEnabled.value,
      mode: borderMode.value,
      style: borderStyle.value,
      color: borderColor.value,
      width: borderWidth.value,
      top: {
        enabled: borderTopEnabled.value,
        style: borderTopStyle.value,
        color: borderTopColor.value,
        width: borderTopWidth.value
      },
      right: {
        enabled: borderRightEnabled.value,
        style: borderRightStyle.value,
        color: borderRightColor.value,
        width: borderRightWidth.value
      },
      bottom: {
        enabled: borderBottomEnabled.value,
        style: borderBottomStyle.value,
        color: borderBottomColor.value,
        width: borderBottomWidth.value
      },
      left: {
        enabled: borderLeftEnabled.value,
        style: borderLeftStyle.value,
        color: borderLeftColor.value,
        width: borderLeftWidth.value
      }
    },
    borderRadius: {
      enabled: radiusEnabled.value,
      topLeft: radiusTopLeft.value,
      topRight: radiusTopRight.value,
      linked: radiusLinked.value
    },
    more: {
      enabled: moreEnabled.value,
      text: {
        content: moreText.value,
        mode: moreTextMode.value,
        fontSize: moreTextFontSize.value,
        color: moreTextColor.value
      },
      icon: {
        mode: moreIconMode.value,
        image: moreIconImage.value
      },
      url: moreUrl.value,
      openMode: moreOpenMode.value,
      modalSize: {
        sizeMode: modalSizeMode.value,
        width: modalWidth.value,
        widthUnit: modalWidthUnit.value,
        height: modalHeight.value,
        heightUnit: modalHeightUnit.value
      }
    }
  });
};

watch(
  [
    titleEnabled,
    title,
    showBuiltinTitle,
    builtinTitle,
    builtinMoreEnabled,
    builtinMoreText,
    builtinMoreUrl,
    builtinMoreOpenMode,
    builtinModalSizeMode,
    builtinModalWidth,
    builtinModalHeight,
    titleTextMode,
    titleFontSize,
    titleColor,
    heightMode,
    heightValue,
    bgMode,
    bgType,
    bgColor,
    gradientStart,
    gradientEnd,
    gradientDirection,
    bgImage,
    iconMode,
    iconImage,
    borderEnabled,
    borderMode,
    borderStyle,
    borderColor,
    borderWidth,
    borderTopEnabled,
    borderTopStyle,
    borderTopColor,
    borderTopWidth,
    borderRightEnabled,
    borderRightStyle,
    borderRightColor,
    borderRightWidth,
    borderBottomEnabled,
    borderBottomStyle,
    borderBottomColor,
    borderBottomWidth,
    borderLeftEnabled,
    borderLeftStyle,
    borderLeftColor,
    borderLeftWidth,
    radiusEnabled,
    radiusTopLeft,
    radiusTopRight,
    radiusLinked,
    moreEnabled,
    moreText,
    moreTextMode,
    moreTextFontSize,
    moreTextColor,
    moreIconMode,
    moreIconImage,
    moreUrl,
    moreOpenMode,
    modalSizeMode,
    modalWidth,
    modalWidthUnit,
    modalHeight,
    modalHeightUnit
  ],
  syncToParent
);

// 从父组件同步
watch(
  () => props.modelValue,
  val => {
    titleEnabled.value = val.enabled ?? true;
    title.value = val.title || '';
    showBuiltinTitle.value = val.showBuiltinTitle ?? false;
    builtinTitle.value = val.builtinTitle || '';
    builtinMoreEnabled.value = val.builtinMore?.enabled ?? false;
    builtinMoreText.value = val.builtinMore?.text || '更多';
    builtinMoreUrl.value = val.builtinMore?.url || '';
    builtinMoreOpenMode.value = val.builtinMore?.openMode || 'newWindow';
    builtinModalSizeMode.value = val.builtinMore?.modalSize?.sizeMode || 'default';
    builtinModalWidth.value = val.builtinMore?.modalSize?.width || 800;
    builtinModalHeight.value = val.builtinMore?.modalSize?.height || 600;
    titleTextMode.value = val.titleText?.mode || 'default';
    titleFontSize.value = val.titleText?.fontSize || 14;
    titleColor.value = val.titleText?.color || '#333333';
    heightMode.value = val.height?.mode || 'default';
    heightValue.value = val.height?.value || 41;
    bgMode.value = val.background?.mode || 'default';
    bgType.value = val.background?.type || 'color';
    bgColor.value = val.background?.color || '#ffffff';
    gradientStart.value = val.background?.gradientStart || '#ffffff';
    gradientEnd.value = val.background?.gradientEnd || '#000000';
    gradientDirection.value = val.background?.gradientDirection || 'to-right';
    bgImage.value = val.background?.image || '';
    iconMode.value = val.icon?.mode || 'default';
    iconImage.value = val.icon?.image || '';
    borderEnabled.value = val.border?.enabled || false;
    borderMode.value = val.border?.mode || 'all';
    borderStyle.value = val.border?.style || 'solid';
    borderColor.value = val.border?.color || '#BBBBBB';
    borderWidth.value = val.border?.width || 1;
    borderTopEnabled.value = val.border?.top?.enabled ?? true;
    borderTopStyle.value = val.border?.top?.style || 'solid';
    borderTopColor.value = val.border?.top?.color || '#BBBBBB';
    borderTopWidth.value = val.border?.top?.width || 1;
    borderRightEnabled.value = val.border?.right?.enabled ?? true;
    borderRightStyle.value = val.border?.right?.style || 'solid';
    borderRightColor.value = val.border?.right?.color || '#BBBBBB';
    borderRightWidth.value = val.border?.right?.width || 1;
    borderBottomEnabled.value = val.border?.bottom?.enabled ?? true;
    borderBottomStyle.value = val.border?.bottom?.style || 'solid';
    borderBottomColor.value = val.border?.bottom?.color || '#BBBBBB';
    borderBottomWidth.value = val.border?.bottom?.width || 1;
    borderLeftEnabled.value = val.border?.left?.enabled ?? true;
    borderLeftStyle.value = val.border?.left?.style || 'solid';
    borderLeftColor.value = val.border?.left?.color || '#BBBBBB';
    borderLeftWidth.value = val.border?.left?.width || 1;
    radiusEnabled.value = val.borderRadius?.enabled || false;
    radiusTopLeft.value = val.borderRadius?.topLeft || 0;
    radiusTopRight.value = val.borderRadius?.topRight || 0;
    radiusLinked.value = val.borderRadius?.linked ?? true;
    moreEnabled.value = val.more?.enabled || false;
    moreText.value = val.more?.text?.content || '更多';
    moreTextMode.value = val.more?.text?.mode || 'default';
    moreTextFontSize.value = val.more?.text?.fontSize || 12;
    moreTextColor.value = val.more?.text?.color || '#333333';
    moreIconMode.value = val.more?.icon?.mode || 'default';
    moreIconImage.value = val.more?.icon?.image || '';
    moreUrl.value = val.more?.url || '';
    moreOpenMode.value = val.more?.openMode || 'newWindow';
    modalSizeMode.value = val.more?.modalSize?.sizeMode || 'default';
    modalWidth.value = val.more?.modalSize?.width || 800;
    modalWidthUnit.value = val.more?.modalSize?.widthUnit || 'px';
    modalHeight.value = val.more?.modalSize?.height || 600;
    modalHeightUnit.value = val.more?.modalSize?.heightUnit || 'px';
  },
  { deep: true }
);
</script>

<template>
  <div class="title-config">
    <!-- 开启标题：控制是否启用通用标题配置，开启后显示标题栏 -->
    <div class="config-row">
      <span class="config-label">开启标题：</span>
      <ElSwitch v-model="titleEnabled" />
    </div>

    <!-- 开启标题后，显示标题配置 -->
    <template v-if="titleEnabled">
      <!-- 标题名称输入框 -->
      <div class="config-row">
        <span class="config-label">标题：</span>
        <ElInput v-model="title" placeholder="请输入标题" class="flex-1" />
      </div>

      <!-- 标题文字样式 -->
      <div class="config-row">
        <span class="config-label">标题文字：</span>
        <ElRadioGroup v-model="titleTextMode">
          <ElRadio value="default">默认</ElRadio>
          <ElRadio value="hidden">隐藏</ElRadio>
          <ElRadio value="custom">自定义</ElRadio>
        </ElRadioGroup>
      </div>

      <template v-if="titleTextMode === 'custom'">
        <div class="config-row indent">
          <span class="config-label">字号：</span>
          <ElSelect v-model="titleFontSize" class="small-select">
            <ElOption v-for="size in fontSizes" :key="size" :label="`${size}px`" :value="size" />
          </ElSelect>
        </div>
        <div class="config-row indent">
          <span class="config-label">颜色：</span>
          <ElRadioGroup v-model="titleColorMode">
            <ElRadio value="default">默认</ElRadio>
            <ElRadio value="custom">自定义</ElRadio>
          </ElRadioGroup>
        </div>
        <div v-if="titleColorMode === 'custom'" class="config-row indent">
          <span class="config-label"></span>
          <ElColorPicker v-model="titleColor" size="small" />
        </div>
      </template>

      <!-- 高度 -->
      <div class="config-row">
        <span class="config-label">高度：</span>
        <ElRadioGroup v-model="heightMode">
          <ElRadio value="default">默认</ElRadio>
          <ElRadio value="custom">自定义</ElRadio>
        </ElRadioGroup>
        <ElInputNumber v-if="heightMode === 'custom'" v-model="heightValue" :min="20" :max="200" size="small" />
        <span v-if="heightMode === 'custom'" class="unit">px</span>
      </div>

      <!-- 背景 -->
      <div class="config-row">
        <span class="config-label">背景：</span>
        <ElRadioGroup v-model="bgMode">
          <ElRadio value="default">默认</ElRadio>
          <ElRadio value="hidden">隐藏</ElRadio>
          <ElRadio value="custom">自定义</ElRadio>
        </ElRadioGroup>
      </div>

      <template v-if="bgMode === 'custom'">
        <div class="custom-bg-wrapper">
          <div class="config-row indent">
            <span class="config-label">类型：</span>
            <ElSelect v-model="bgType" class="small-select">
              <ElOption label="颜色填充" value="color" />
              <ElOption label="渐变填充" value="gradient" />
              <ElOption label="图片填充" value="image" />
            </ElSelect>
          </div>

          <div v-if="bgType === 'color'" class="config-row indent">
            <span class="config-label">背景颜色：</span>
            <ElColorPicker v-model="bgColor" size="small" />
          </div>

          <div v-if="bgType === 'gradient'" class="gradient-wrapper">
            <div class="config-row indent">
              <span class="config-label">起始颜色：</span>
              <ElColorPicker v-model="gradientStart" size="small" />
            </div>
            <div class="config-row indent">
              <span class="config-label">结束颜色：</span>
              <ElColorPicker v-model="gradientEnd" size="small" />
            </div>
            <div class="config-row indent">
              <span class="config-label">方向：</span>
              <ElSelect v-model="gradientDirection" class="small-select">
                <ElOption label="从左到右" value="to-right" />
                <ElOption label="从上到下" value="to-bottom" />
                <ElOption label="从左上到右下" value="to-bottom-right" />
                <ElOption label="从右上到左下" value="to-bottom-left" />
              </ElSelect>
            </div>
          </div>

          <div v-if="bgType === 'image'" class="config-row indent">
            <span class="config-label">图片：</span>
            <FileInput @change="handleBgImageUpload">
              <ElButton size="small">上传图片</ElButton>
            </FileInput>
            <ElImage
              v-if="bgImage"
              :src="bgImage"
              style="width: 40px; height: 40px; margin-left: 8px"
              fit="cover"
              lazy
            />
          </div>
        </div>
      </template>

      <!-- 图标 -->
      <div class="config-row">
        <span class="config-label">图标：</span>
        <ElRadioGroup v-model="iconMode">
          <ElRadio value="default">默认</ElRadio>
          <ElRadio value="hidden">隐藏</ElRadio>
          <ElRadio value="custom">自定义</ElRadio>
        </ElRadioGroup>
      </div>

      <div v-if="iconMode === 'custom'" class="config-row indent">
        <span class="config-label">图片：</span>
        <FileInput @change="handleIconUpload">
          <ElButton size="small">上传图片</ElButton>
        </FileInput>
        <ElImage
          v-if="iconImage"
          :src="iconImage"
          style="width: 40px; height: 40px; margin-left: 8px"
          fit="cover"
          lazy
        />
      </div>

      <!-- 边框 -->
      <div class="config-row">
        <span class="config-label">边框：</span>
        <ElCheckbox v-model="borderEnabled" />
      </div>

      <template v-if="borderEnabled">
        <div class="config-row indent">
          <span class="config-label">设置方式：</span>
          <ElRadioGroup v-model="borderMode">
            <ElRadio value="all">统一设置</ElRadio>
            <ElRadio value="custom">分别设置</ElRadio>
          </ElRadioGroup>
        </div>

        <!-- 统一设置 -->
        <template v-if="borderMode === 'all'">
          <div class="config-row indent">
            <span class="config-label">样式：</span>
            <ElSelect v-model="borderStyle" class="small-select">
              <ElOption label="实线" value="solid" />
              <ElOption label="虚线" value="dashed" />
              <ElOption label="点线" value="dotted" />
            </ElSelect>
            <ElColorPicker v-model="borderColor" size="small" />
            <ElInputNumber v-model="borderWidth" :min="1" :max="10" size="small" style="width: 80px" />
            <span class="unit">px</span>
          </div>
        </template>

        <!-- 分别设置 -->
        <template v-if="borderMode === 'custom'">
          <!-- 边框选择器 -->
          <div class="config-row indent">
            <span class="config-label">选择边：</span>
            <div class="border-selector">
              <ElCheckbox v-model="borderTopEnabled">上</ElCheckbox>
              <ElCheckbox v-model="borderRightEnabled">右</ElCheckbox>
              <ElCheckbox v-model="borderBottomEnabled">下</ElCheckbox>
              <ElCheckbox v-model="borderLeftEnabled">左</ElCheckbox>
            </div>
          </div>

          <!-- 上边框配置 -->
          <div v-if="borderTopEnabled" class="config-row indent-2">
            <span class="config-label">上边框：</span>
            <ElSelect v-model="borderTopStyle" class="mini-select">
              <ElOption label="实线" value="solid" />
              <ElOption label="虚线" value="dashed" />
              <ElOption label="点线" value="dotted" />
            </ElSelect>
            <ElColorPicker v-model="borderTopColor" size="small" />
            <ElInputNumber v-model="borderTopWidth" :min="1" :max="10" size="small" style="width: 60px" />
          </div>

          <!-- 右边框配置 -->
          <div v-if="borderRightEnabled" class="config-row indent-2">
            <span class="config-label">右边框：</span>
            <ElSelect v-model="borderRightStyle" class="mini-select">
              <ElOption label="实线" value="solid" />
              <ElOption label="虚线" value="dashed" />
              <ElOption label="点线" value="dotted" />
            </ElSelect>
            <ElColorPicker v-model="borderRightColor" size="small" />
            <ElInputNumber v-model="borderRightWidth" :min="1" :max="10" size="small" style="width: 60px" />
          </div>

          <!-- 下边框配置 -->
          <div v-if="borderBottomEnabled" class="config-row indent-2">
            <span class="config-label">下边框：</span>
            <ElSelect v-model="borderBottomStyle" class="mini-select">
              <ElOption label="实线" value="solid" />
              <ElOption label="虚线" value="dashed" />
              <ElOption label="点线" value="dotted" />
            </ElSelect>
            <ElColorPicker v-model="borderBottomColor" size="small" />
            <ElInputNumber v-model="borderBottomWidth" :min="1" :max="10" size="small" style="width: 60px" />
          </div>

          <!-- 左边框配置 -->
          <div v-if="borderLeftEnabled" class="config-row indent-2">
            <span class="config-label">左边框：</span>
            <ElSelect v-model="borderLeftStyle" class="mini-select">
              <ElOption label="实线" value="solid" />
              <ElOption label="虚线" value="dashed" />
              <ElOption label="点线" value="dotted" />
            </ElSelect>
            <ElColorPicker v-model="borderLeftColor" size="small" />
            <ElInputNumber v-model="borderLeftWidth" :min="1" :max="10" size="small" style="width: 60px" />
          </div>
        </template>
      </template>

      <!-- 圆角 -->
      <div class="config-row">
        <span class="config-label">圆角：</span>
        <ElCheckbox v-model="radiusEnabled" />
      </div>

      <template v-if="radiusEnabled">
        <div class="config-row title-radius-row indent">
          <span class="corner-icon">⬤</span>
          <ElInputNumber
            v-model="radiusTopLeft"
            :min="0"
            :max="999"
            size="small"
            controls-position="right"
            class="radius-input"
          />
          <span class="corner-icon">⬤</span>
          <ElInputNumber
            v-model="radiusTopRight"
            :min="0"
            :max="999"
            size="small"
            controls-position="right"
            class="radius-input"
          />
          <ElButton
            :type="radiusLinked ? 'primary' : 'default'"
            size="small"
            class="link-btn-small"
            @click="toggleRadiusLinked"
          >
            <ElIcon><Link /></ElIcon>
          </ElButton>
        </div>
      </template>

      <!-- 更多 -->
      <div class="config-row">
        <span class="config-label">更多：</span>
        <ElCheckbox v-model="moreEnabled" />
      </div>

      <template v-if="moreEnabled">
        <!-- 更多文字 -->
        <div class="config-row indent">
          <span class="config-label">文字：</span>
          <ElInput v-model="moreText" placeholder="更多" class="flex-1" />
        </div>

        <div class="config-row indent">
          <span class="config-label">文字样式：</span>
          <ElRadioGroup v-model="moreTextMode">
            <ElRadio value="default">默认</ElRadio>
            <ElRadio value="hidden">隐藏</ElRadio>
            <ElRadio value="custom">自定义</ElRadio>
          </ElRadioGroup>
        </div>

        <template v-if="moreTextMode === 'custom'">
          <div class="config-row indent-2">
            <span class="config-label">字号：</span>
            <ElSelect v-model="moreTextFontSize" class="small-select">
              <ElOption v-for="size in fontSizes" :key="size" :label="`${size}px`" :value="size" />
            </ElSelect>
          </div>
          <div class="config-row indent-2">
            <span class="config-label">颜色：</span>
            <ElRadioGroup v-model="moreTextColorMode">
              <ElRadio value="default">默认</ElRadio>
              <ElRadio value="custom">自定义</ElRadio>
            </ElRadioGroup>
          </div>
          <div v-if="moreTextColorMode === 'custom'" class="config-row indent-2">
            <span class="config-label"></span>
            <ElColorPicker v-model="moreTextColor" size="small" />
          </div>
        </template>

        <!-- 更多图标 -->
        <div class="config-row indent">
          <span class="config-label">图标：</span>
          <ElRadioGroup v-model="moreIconMode">
            <ElRadio value="default">默认</ElRadio>
            <ElRadio value="hidden">隐藏</ElRadio>
            <ElRadio value="custom">自定义</ElRadio>
          </ElRadioGroup>
        </div>

        <div v-if="moreIconMode === 'custom'" class="config-row indent-2">
          <span class="config-label">图片：</span>
          <FileInput @change="handleMoreIconUpload">
            <ElButton size="small">上传图片</ElButton>
          </FileInput>
          <ElImage
            v-if="moreIconImage"
            :src="moreIconImage"
            style="width: 40px; height: 40px; margin-left: 8px"
            fit="cover"
            lazy
          />
        </div>

        <!-- 更多链接URL -->
        <div class="config-row indent">
          <span class="config-label">链接URL：</span>
          <ElInput v-model="moreUrl" placeholder="请输入URL" class="flex-1" />
          <ElButton v-if="moreUrl" type="primary" size="small" link style="margin-left: 8px" @click="openMoreUrl">
            打开
          </ElButton>
        </div>

        <!-- 打开方式 -->
        <div class="config-row indent">
          <span class="config-label">打开方式：</span>
          <ElRadioGroup v-model="moreOpenMode">
            <ElRadio value="modal">模态弹窗</ElRadio>
            <ElRadio value="newWindow">新浏览器窗口</ElRadio>
          </ElRadioGroup>
        </div>

        <!-- 模态窗口大小配置 -->
        <template v-if="moreOpenMode === 'modal'">
          <div class="config-row indent">
            <span class="config-label">窗口大小：</span>
            <ElSelect v-model="modalSizeMode" class="small-select">
              <ElOption label="默认大小" value="default" />
              <ElOption label="自定义大小" value="custom" />
            </ElSelect>
          </div>

          <template v-if="modalSizeMode === 'custom'">
            <div class="config-row indent-2">
              <span class="config-label">宽：</span>
              <ElInputNumber v-model="modalWidth" :min="200" :max="2000" size="small" />
              <ElSelect v-model="modalWidthUnit" class="unit-select">
                <ElOption label="px" value="px" />
                <ElOption label="%" value="%" />
              </ElSelect>
            </div>
            <div class="config-row indent-2">
              <span class="config-label">高：</span>
              <ElInputNumber v-model="modalHeight" :min="200" :max="2000" size="small" />
              <ElSelect v-model="modalHeightUnit" class="unit-select">
                <ElOption label="px" value="px" />
                <ElOption label="%" value="%" />
              </ElSelect>
            </div>
          </template>
        </template>
      </template>

      <!-- 显示内置标题 -->
      <div class="config-row">
        <span class="config-label">显示内置标题：</span>
        <ElSwitch v-model="showBuiltinTitle" />
      </div>

      <!-- 显示内置标题开启时，显示标题名称输入框 -->
      <template v-if="showBuiltinTitle">
        <div class="config-row indent">
          <span class="config-label">标题名称：</span>
          <ElInput v-model="builtinTitle" placeholder="请输入内置标题名称" class="flex-1" />
        </div>

        <!-- 更多 -->
        <div class="config-row indent">
          <span class="config-label">更多：</span>
          <ElSwitch v-model="builtinMoreEnabled" />
        </div>

        <template v-if="builtinMoreEnabled">
          <div class="config-row indent-2">
            <span class="config-label">文字：</span>
            <ElInput v-model="builtinMoreText" placeholder="更多" class="flex-1" />
          </div>

          <div class="config-row indent-2">
            <span class="config-label">链接URL：</span>
            <ElInput v-model="builtinMoreUrl" placeholder="请输入URL" class="flex-1" />
            <ElButton
              v-if="builtinMoreUrl"
              type="primary"
              size="small"
              link
              style="margin-left: 8px"
              @click="openBuiltinMoreUrl"
            >
              打开
            </ElButton>
          </div>

          <div class="config-row indent-2">
            <span class="config-label">打开方式：</span>
            <ElRadioGroup v-model="builtinMoreOpenMode">
              <ElRadio value="modal">模态弹窗</ElRadio>
              <ElRadio value="newWindow">新浏览器窗口</ElRadio>
            </ElRadioGroup>
          </div>

          <template v-if="builtinMoreOpenMode === 'modal'">
            <div class="config-row indent-2">
              <span class="config-label">窗口大小：</span>
              <ElSelect v-model="builtinModalSizeMode" class="small-select">
                <ElOption label="默认大小" value="default" />
                <ElOption label="自定义大小" value="custom" />
              </ElSelect>
            </div>

            <template v-if="builtinModalSizeMode === 'custom'">
              <div class="config-row indent-3">
                <span class="config-label">宽：</span>
                <ElInputNumber v-model="builtinModalWidth" :min="200" :max="2000" size="small" />
                <span class="unit">px</span>
              </div>
              <div class="config-row indent-3">
                <span class="config-label">高：</span>
                <ElInputNumber v-model="builtinModalHeight" :min="200" :max="2000" size="small" />
                <span class="unit">px</span>
              </div>
            </template>
          </template>
        </template>
      </template>
    </template>
  </div>
</template>

<style lang="scss" scoped>
.title-config {
  padding: 8px 0;
  max-height: 70vh;
  overflow-y: auto;
}

.config-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;

  &.indent {
    padding-left: 20px;
  }

  &.indent-2 {
    padding-left: 40px;
  }

  &.indent-3 {
    padding-left: 60px;
  }
}

.config-label {
  font-size: 14px;
  color: #666;
  width: 70px;
  flex-shrink: 0;
  text-align: right;
}

.flex-1 {
  flex: 1;
  max-width: 200px;
}

.small-select {
  width: 120px;
}

.unit-select {
  width: 70px;
}

.mini-select {
  width: 80px;
}

.border-selector {
  display: flex;
  gap: 12px;
}

.unit {
  font-size: 14px;
  color: #666;
}

.title-radius-row {
  gap: 6px;

  .corner-icon {
    font-size: 12px;
    color: #999;
    flex-shrink: 0;
  }

  .radius-input {
    width: 70px !important;
  }
}

.link-btn-small {
  height: 28px;
  width: 28px;
  padding: 0;
  flex-shrink: 0;
  margin-left: 4px;
}

:deep(.el-color-picker) {
  flex-shrink: 0;
}
</style>
