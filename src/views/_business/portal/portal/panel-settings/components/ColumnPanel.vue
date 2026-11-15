<script setup lang="ts">
/**
 * 栏目面板配置组件
 * 栏目内容展示面板
 */
import { computed, onMounted, ref } from 'vue';
import { NButton, NFormItem, NGi, NGrid, NIcon, NInput, NSelect, NSpace, NSwitch, useMessage } from 'naive-ui';
import { $t } from '@/locales';
import AppSelector from './AppSelector.vue';
import ImageUpload from './ImageUpload.vue';

interface Props {
  modelValue?: Record<string, any>;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: () => ({})
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: Record<string, any>): void;
}>();

const message = useMessage();

// 模拟栏目列表数据
const columnList = computed(() => [
  { id: '1', name: $t('portal.column.companyNews') },
  { id: '2', name: $t('portal.column.industryNews') },
  { id: '3', name: $t('portal.column.noticeAnnouncement') },
  { id: '4', name: $t('portal.column.techSharing') },
  { id: '5', name: $t('portal.column.staffShowcase') },
  { id: '6', name: $t('portal.column.rulesRegulations') }
]);

// 模拟分类列表数据
const classifyList = computed(() => [
  { id: 'c1', name: $t('portal.column.defaultCategory') },
  { id: 'c2', name: $t('portal.column.important') },
  { id: 'c3', name: $t('portal.column.general') }
]);

// 状态
const formData = ref({
  columnId: [] as string[],
  showCarousel: false,
  carouselColumn: '',
  layout: '1', // 1: 上图下文 2: 左图右文
  classId: '',
  moreShow: true,
  moreName: $t('portal.panel.viewMore'),
  moreType: '1',
  moreLink: '',
  moreAppName: '',
  moreAppList: {} as { id: string; name: string; webIcon?: string },
  moreIcon: [] as string[]
});

// 布局选项
const layoutOptions = computed(() => [
  { label: $t('portal.column.layout.imageTopTextBottom'), value: '1' },
  { label: $t('portal.column.layout.imageLeftTextRight'), value: '2' }
]);

// 显示更多打开方式选项
const moreTypeOptions = computed(() => [
  { label: $t('portal.panel.moreTypeUrl'), value: '1' },
  { label: $t('portal.panel.moreTypeApp'), value: '2' }
]);

// 选择器状态
const showAppSelector = ref(false);

// 方法
function updateValue() {
  emit('update:modelValue', { ...formData.value });
}

function handleChangeColumn(value: string) {
  formData.value.carouselColumn = value;
  formData.value.classId = '';
  updateValue();
}

function handleSelectMoreApp() {
  showAppSelector.value = true;
}

function handleAppSelect(apps: Array<{ id: string; appName: string; webIcon?: string }>) {
  if (apps.length > 0) {
    formData.value.moreAppName = apps[0].appName;
    formData.value.moreAppList = apps[0];
    updateValue();
  }
}

function handleMoreIconChange(urls: string[]) {
  formData.value.moreIcon = urls;
  updateValue();
}

function filterColumnOption(input: string, option: { label: string }) {
  return option.label.toLowerCase().includes(input.toLowerCase());
}

onMounted(() => {
  if (props.modelValue) {
    formData.value = { ...formData.value, ...props.modelValue };
  }
});
</script>

<template>
  <div class="column-panel-config">
    <NGrid :cols="2" :x-gap="16" :y-gap="12">
      <!-- 栏目选择 -->
      <NGi>
        <NFormItem :label="$t('portal.column.columnLabel')">
          <NSelect
            v-model:value="formData.columnId"
            :options="columnList.map(c => ({ label: c.name, value: c.id }))"
            multiple
            :placeholder="$t('portal.column.selectColumnPlaceholder')"
            filterable
          />
        </NFormItem>
      </NGi>

      <!-- 布局方式 -->
      <NGi>
        <NFormItem :label="$t('portal.column.selectLayout')">
          <NSelect
            v-model:value="formData.layout"
            :options="layoutOptions"
            :placeholder="$t('portal.column.selectLayoutPlaceholder')"
          />
        </NFormItem>
      </NGi>

      <!-- 显示轮播 -->
      <NGi>
        <NFormItem :label="$t('portal.column.showCarousel')">
          <div class="carousel-config">
            <NSwitch v-model:value="formData.showCarousel" />
            <NSelect
              v-if="formData.showCarousel"
              v-model:value="formData.carouselColumn"
              :options="columnList.map(c => ({ label: c.name, value: c.id }))"
              :placeholder="$t('portal.column.carouselSourcePlaceholder')"
              filterable
              style="margin-left: 8px; flex: 1"
              @update:value="handleChangeColumn"
            />
          </div>
        </NFormItem>
      </NGi>

      <!-- 类型来源 -->
      <NGi>
        <NFormItem :label="$t('portal.column.typeSource')">
          <NSelect
            v-model:value="formData.classId"
            :options="classifyList.map(c => ({ label: c.name, value: c.id }))"
            clearable
            :placeholder="$t('portal.column.selectCategoryPlaceholder')"
          />
        </NFormItem>
      </NGi>
    </NGrid>

    <!-- 显示更多配置 -->
    <div class="more-section">
      <div class="section-title">{{ $t('portal.panel.moreConfig') }}</div>
      <NGrid :cols="2" :x-gap="16" :y-gap="12">
        <NGi>
          <NFormItem :label="$t('portal.panel.viewMore')">
            <NSwitch v-model:value="formData.moreShow" />
            <NInput
              v-model:value="formData.moreName"
              :placeholder="$t('portal.panel.customNamePlaceholder')"
              :disabled="!formData.moreShow"
              style="margin-left: 8px; width: 120px"
            />
          </NFormItem>
        </NGi>

        <NGi>
          <NFormItem :label="$t('portal.panel.openMode')">
            <NSelect
              v-model:value="formData.moreType"
              :options="moreTypeOptions"
              :disabled="!formData.moreShow"
              style="width: 100px"
            />
            <NInput
              v-if="formData.moreType === '2'"
              :value="formData.moreAppName"
              :placeholder="$t('portal.app.selectAppPlaceholder')"
              readonly
              style="margin-left: 8px; width: 100px"
              @click="handleSelectMoreApp"
            />
            <NInput
              v-else
              v-model:value="formData.moreLink"
              :placeholder="$t('portal.panel.urlPlaceholder')"
              :disabled="!formData.moreShow"
              style="margin-left: 8px; width: 100px"
            />
          </NFormItem>
        </NGi>

        <NGi :span="2">
          <NFormItem :label="$t('portal.panel.moreIcon')">
            <ImageUpload :model-value="formData.moreIcon" :limit="1" @change="handleMoreIconChange" />
          </NFormItem>
        </NGi>
      </NGrid>
    </div>

    <!-- 应用选择器 -->
    <AppSelector v-model:show="showAppSelector" :multiple="false" @confirm="handleAppSelect" />
  </div>
</template>

<style scoped>
.column-panel-config {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.carousel-config {
  display: flex;
  align-items: center;
  gap: 8px;
}

.more-section {
  padding-top: 12px;
  border-top: 1px dashed var(--line-color);
}

.section-title {
  margin-bottom: 12px;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
}
</style>
