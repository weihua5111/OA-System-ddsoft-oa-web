<script lang="ts" setup>
import { onMounted, ref, watch } from 'vue';
import { Check } from '@element-plus/icons-vue';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import type { SearchConfig } from '@/views/design/types/businessContainer';

const props = defineProps<{
  modelValue: SearchConfig;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: SearchConfig): void;
}>();

// 本地状态 - 避免直接修改 props
const localStyleId = ref(props.modelValue.styleId || '1');
const localBgColor = ref(props.modelValue.backgroundColor || '#d0021b');
const localPlaceholder = ref(props.modelValue.placeholder || '');
const localButtonText = ref(props.modelValue.buttonText || '');
const localSearchType = ref(props.modelValue.searchType || 'precise');
const localKeywords = ref<string[]>(Array(10).fill(''));

// 初始化
onMounted(() => {
  const list = props.modelValue.recommendKeywords || [];
  for (let i = 0; i < 10; i++) {
    localKeywords.value[i] = list[i] || '';
  }
});

// 同步 props 到本地（当外部数据变化时）
watch(
  () => props.modelValue,
  newVal => {
    if (newVal.styleId !== localStyleId.value) localStyleId.value = newVal.styleId || '1';
    if (newVal.backgroundColor !== localBgColor.value) localBgColor.value = newVal.backgroundColor || '#d0021b';
    if (newVal.placeholder !== localPlaceholder.value) localPlaceholder.value = newVal.placeholder || '';
    if (newVal.buttonText !== localButtonText.value) localButtonText.value = newVal.buttonText || '';
    if (newVal.searchType !== localSearchType.value) localSearchType.value = newVal.searchType || 'precise';
  },
  { deep: true }
);

// 通知父组件保持
const notifyChange = () => {
  emit('update:modelValue', { ...props.modelValue });
};

// 更新函数 - 修改 props.modelValue 并通知父组件
const updateStyle = (id: string) => {
  localStyleId.value = id;
  props.modelValue.styleId = id;
  notifyChange();
};

const updateBgColor = (color: string | null) => {
  if (color) {
    localBgColor.value = color;
    props.modelValue.backgroundColor = color;
    notifyChange();
  }
};

const updatePlaceholder = (val: string) => {
  localPlaceholder.value = val;
  props.modelValue.placeholder = val;
  notifyChange();
};

const updateButtonText = (val: string) => {
  localButtonText.value = val;
  props.modelValue.buttonText = val;
  notifyChange();
};

const updateSearchType = (val: string | number | boolean | undefined) => {
  if (typeof val === 'string' && (val === 'precise' || val === 'fuzzy')) {
    localSearchType.value = val;
    props.modelValue.searchType = val;
    notifyChange();
  }
};

const updateKeywords = () => {
  props.modelValue.recommendKeywords = localKeywords.value.filter(k => k);
  notifyChange();
};

// 预计算的 SVG 列表（只在颜色变化时更新）
const styledSvgList = ref<string[]>([]);

const updateStyledSvgs = () => {
  const color = localBgColor.value;
  styledSvgList.value = styleList.map(s => s.svg.replace(/#d0021b/g, color));
};

// 初始化和颜色变化时更新 SVG
onMounted(() => updateStyledSvgs());
watch(localBgColor, () => updateStyledSvgs());

// 样式列表 SVG
const styleList = [
  // ... (保持 SVG 不变，但注意 #d0021b 将会被替换)

  {
    id: '1',
    svg: `<svg viewBox="0 0 160 80" width="100%" height="100%">
      <rect x="20" y="25" width="80" height="30" fill="#fff" stroke="#dcdfe6" />
      <rect x="100" y="25" width="40" height="30" fill="#d0021b" />
    </svg>`
  },
  {
    id: '2',
    svg: `<svg viewBox="0 0 160 80" width="100%" height="100%">
      <rect x="20" y="25" width="80" height="30" fill="#fff" stroke="#dcdfe6" rx="2" />
      <rect x="105" y="25" width="35" height="30" fill="#d0021b" rx="2" />
    </svg>`
  },
  {
    id: '3',
    svg: `<svg viewBox="0 0 160 80" width="100%" height="100%">
      <rect x="20" y="25" width="120" height="30" fill="#fff" stroke="#a0cfff" stroke-width="1" />
      <rect x="110" y="25" width="30" height="30" fill="#d0021b" />
      <circle cx="125" cy="40" r="5" stroke="#fff" fill="none" stroke-width="2"/>
      <line x1="128" y1="43" x2="132" y2="47" stroke="#fff" stroke-width="2"/>
    </svg>`
  },
  {
    id: '4',
    svg: `<svg viewBox="0 0 160 80" width="100%" height="100%">
      <rect x="20" y="25" width="120" height="30" fill="none" stroke="#d0021b" />
      <circle cx="130" cy="40" r="5" stroke="#d0021b" fill="none" stroke-width="1.5"/>
      <line x1="133" y1="43" x2="137" y2="47" stroke="#d0021b" stroke-width="1.5"/>
    </svg>`
  },
  {
    id: '5',
    svg: `<svg viewBox="0 0 160 80" width="100%" height="100%">
      <rect x="20" y="25" width="120" height="30" rx="15" fill="#fff" stroke="#dcdfe6" />
      <circle cx="130" cy="40" r="5" stroke="#d0021b" fill="none" stroke-width="1.5"/>
      <line x1="133" y1="43" x2="137" y2="47" stroke="#d0021b" stroke-width="1.5"/>
    </svg>`
  },
  {
    id: '6',
    svg: `<svg viewBox="0 0 160 80" width="100%" height="100%">
      <rect x="20" y="25" width="120" height="30" fill="#fff" stroke="#dcdfe6" rx="2" />
      <circle cx="130" cy="40" r="5" stroke="#d0021b" fill="none" stroke-width="1.5"/>
      <line x1="133" y1="43" x2="137" y2="47" stroke="#d0021b" stroke-width="1.5"/>
    </svg>`
  }
];
</script>

<template>
  <div class="search-config">
    <!-- 样式选择 -->
    <div class="config-section">
      <div class="section-header">
        <span class="config-label">选择样式：</span>
        <div class="style-group">
          <div class="config-row-inline">
            <span>搜索颜色：</span>
            <ElColorPicker :model-value="localBgColor" size="small" @update:model-value="updateBgColor" />
          </div>
        </div>
      </div>

      <div class="style-list">
        <div
          v-for="(style, idx) in styleList"
          :key="style.id"
          class="style-item"
          :class="{ active: localStyleId === style.id }"
          role="button"
          tabindex="0"
          @click="updateStyle(style.id)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="style-preview" v-html="sanitizeRichTextHtml(styledSvgList[idx])"></div>
          <div v-if="localStyleId === style.id" class="selected-icon">
            <ElIcon><Check /></ElIcon>
          </div>
        </div>
      </div>
    </div>

    <!-- 提示与按钮 -->
    <div class="config-section">
      <div class="config-form">
        <div class="form-item">
          <span class="label">搜索提示：</span>
          <ElInput
            :model-value="localPlaceholder"
            size="small"
            placeholder="请输入提示文字"
            @update:model-value="updatePlaceholder"
          />
        </div>

        <div v-if="localStyleId === '1' || localStyleId === '2'" class="form-item">
          <span class="label">按钮文字：</span>
          <ElInput
            :model-value="localButtonText"
            size="small"
            placeholder="请输入"
            @update:model-value="updateButtonText"
          />
        </div>
      </div>
    </div>

    <!-- 搜索类型 -->
    <div class="config-section">
      <div class="config-row">
        <span class="label">搜索类型：</span>
        <ElRadioGroup :model-value="localSearchType" size="small" @update:model-value="updateSearchType">
          <ElRadio value="precise">精确搜索</ElRadio>
          <ElRadio value="fuzzy">模糊搜索</ElRadio>
        </ElRadioGroup>
      </div>
    </div>

    <!-- 推荐关键字 -->
    <div class="config-section">
      <div class="config-label">推荐关键字：</div>
      <div class="keyword-grid">
        <ElInput
          v-for="(kw, index) in localKeywords"
          :key="index"
          v-model="localKeywords[index]"
          size="small"
          placeholder=""
          @blur="updateKeywords"
        />
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.search-config {
  padding: 8px 0;
}

.config-section {
  margin-bottom: 20px;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.config-label {
  font-size: 14px;
  color: #606266;
}

.style-list {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}

.style-item {
  position: relative;
  cursor: pointer;
  border: 1px solid #dcdfe6;
  border-radius: 4px;
  padding: 4px;
  height: 80px;
  transition: all 0.2s;

  &:hover {
    border-color: #409eff;
  }

  &.active {
    border-color: #409eff;
    box-shadow: 0 0 0 1px #409eff;
  }

  .selected-icon {
    position: absolute;
    right: 0;
    bottom: 0;
    background: #409eff;
    color: #fff;
    border-radius: 4px 0 4px 0;
    width: 20px;
    height: 16px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 12px;
  }
}

.style-preview {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.config-form {
  display: flex;
  align-items: center;
  gap: 20px;

  .form-item {
    display: flex;
    align-items: center;
    gap: 8px;
    flex: 1;

    .label {
      white-space: nowrap;
      font-size: 14px;
      color: #606266;
    }
  }
}

.config-row {
  display: flex;
  align-items: center;
  gap: 8px;

  .label {
    font-size: 14px;
    color: #606266;
  }
}

.config-row-inline {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  color: #606266;
}

.keyword-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 8px;
  margin-top: 8px;
}
</style>
