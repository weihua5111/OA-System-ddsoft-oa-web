<script setup lang="ts">
/**
 * 栏目面板配置组件
 * 栏目内容展示面板
 */
import { ref, onMounted } from 'vue';
import { NFormItem, NInput, NSelect, NSwitch, NGrid, NGi, NButton, NSpace, NIcon, useMessage } from 'naive-ui';
;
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
const columnList = ref([
  { id: '1', name: '公司新闻' },
  { id: '2', name: '行业动态' },
  { id: '3', name: '通知公告' },
  { id: '4', name: '技术分享' },
  { id: '5', name: '员工风采' },
  { id: '6', name: '规章制度' }
]);

// 模拟分类列表数据
const classifyList = ref([
  { id: 'c1', name: '默认分类' },
  { id: 'c2', name: '重要' },
  { id: 'c3', name: '一般' }
]);

// 状态
const formData = ref({
  columnId: [] as string[],
  showCarousel: false,
  carouselColumn: '',
  layout: '1', // 1: 上图下文 2: 左图右文
  classId: '',
  moreShow: true,
  moreName: '查看更多',
  moreType: '1',
  moreLink: '',
  moreAppName: '',
  moreAppList: {} as { id: string; name: string; webIcon?: string },
  moreIcon: [] as string[]
});

// 布局选项
const layoutOptions = [
  { label: '上图下文', value: '1' },
  { label: '左图右文', value: '2' }
];

// 显示更多打开方式选项
const moreTypeOptions = [
  { label: 'url/路由', value: '1' },
  { label: '应用', value: '2' }
];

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
        <NFormItem label="栏目">
          <NSelect
            v-model:value="formData.columnId"
            :options="columnList.map(c => ({ label: c.name, value: c.id }))"
            multiple
            placeholder="请选择栏目"
            filterable
          />
        </NFormItem>
      </NGi>

      <!-- 布局方式 -->
      <NGi>
        <NFormItem label="选择布局">
          <NSelect
            v-model:value="formData.layout"
            :options="layoutOptions"
            placeholder="选择布局"
          />
        </NFormItem>
      </NGi>

      <!-- 显示轮播 -->
      <NGi>
        <NFormItem label="显示轮播">
          <div class="carousel-config">
            <NSwitch v-model:value="formData.showCarousel" />
            <NSelect
              v-if="formData.showCarousel"
              v-model:value="formData.carouselColumn"
              :options="columnList.map(c => ({ label: c.name, value: c.id }))"
              placeholder="轮播栏目来源"
              filterable
              style="margin-left: 8px; flex: 1"
              @update:value="handleChangeColumn"
            />
          </div>
        </NFormItem>
      </NGi>

      <!-- 类型来源 -->
      <NGi>
        <NFormItem label="类型来源">
          <NSelect
            v-model:value="formData.classId"
            :options="classifyList.map(c => ({ label: c.name, value: c.id }))"
            clearable
            placeholder="请选择分类"
          />
        </NFormItem>
      </NGi>
    </NGrid>

    <!-- 显示更多配置 -->
    <div class="more-section">
      <div class="section-title">显示更多配置</div>
      <NGrid :cols="2" :x-gap="16" :y-gap="12">
        <NGi>
          <NFormItem label="显示更多">
            <NSwitch v-model:value="formData.moreShow" />
            <NInput
              v-model:value="formData.moreName"
              placeholder="自定义名称"
              :disabled="!formData.moreShow"
              style="margin-left: 8px; width: 120px"
            />
          </NFormItem>
        </NGi>

        <NGi>
          <NFormItem label="打开方式">
            <NSelect
              v-model:value="formData.moreType"
              :options="moreTypeOptions"
              :disabled="!formData.moreShow"
              style="width: 100px"
            />
            <NInput
              v-if="formData.moreType === '2'"
              :value="formData.moreAppName"
              placeholder="选择应用"
              readonly
              @click="handleSelectMoreApp"
              style="margin-left: 8px; width: 100px"
            />
            <NInput
              v-else
              v-model:value="formData.moreLink"
              placeholder="输入url/路由"
              :disabled="!formData.moreShow"
              style="margin-left: 8px; width: 100px"
            />
          </NFormItem>
        </NGi>

        <NGi :span="2">
          <NFormItem label="更多图标">
            <ImageUpload
              :model-value="formData.moreIcon"
              :limit="1"
              @change="handleMoreIconChange"
            />
          </NFormItem>
        </NGi>
      </NGrid>
    </div>

    <!-- 应用选择器 -->
    <AppSelector
      v-model:show="showAppSelector"
      :multiple="false"
      @confirm="handleAppSelect"
    />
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
  border-top: 1px dashed #f0f0f0;
}

.section-title {
  margin-bottom: 12px;
  font-size: 14px;
  font-weight: 500;
  color: #333;
}
</style>
