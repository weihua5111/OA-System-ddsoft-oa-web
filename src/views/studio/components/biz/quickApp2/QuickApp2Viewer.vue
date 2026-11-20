<!--
  20261006-chenweihua
  QuickApp2Viewer — 快捷应用2
  分类Tab + 轮播宫格 + 搜索过滤
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * 快捷应用2：分类Tab + 宫格 + 搜索
 */
import { computed, ref } from 'vue';
import { resolveBizList } from '../../../core/data/bizData';

interface AppItem {
  id: string;
  name: string;
  bgColor: string;
  desc: string;
  categoryId: string;
}

interface CategoryItem {
  id: string;
  name: string;
}

interface QuickApp2Config {
  categories?: CategoryItem[];
  appList?: AppItem[];
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: QuickApp2Config;
    width?: number;
    height?: number;
  }>(),
  { width: 520, height: 320 }
);

const defaultCategories: CategoryItem[] = [
  { id: '0', name: '全部' },
  { id: '1', name: '流程审批' },
  { id: '2', name: '办公协作' },
  { id: '3', name: '人事行政' },
  { id: '4', name: '财务报销' }
];

const defaultApps: AppItem[] = [
  { id: '1', name: '公文审批', bgColor: '#1890ff', desc: '电子公文流转', categoryId: '1' },
  { id: '2', name: '请假申请', bgColor: '#52c41a', desc: '员工请假流程', categoryId: '1' },
  { id: '3', name: '采购申请', bgColor: '#fa8c16', desc: '物资采购审批', categoryId: '1' },
  { id: '4', name: '报销申请', bgColor: '#f5222d', desc: '费用报销流程', categoryId: '4' },
  { id: '5', name: '文件管理', bgColor: '#722ed1', desc: '文档共享中心', categoryId: '2' },
  { id: '6', name: '邮件收发', bgColor: '#eb2f96', desc: '企业邮件系统', categoryId: '2' },
  { id: '7', name: '在线沟通', bgColor: '#13c2c2', desc: '即时通讯工具', categoryId: '2' },
  { id: '8', name: '考勤打卡', bgColor: '#2f54d9', desc: '移动考勤记录', categoryId: '3' },
  { id: '9', name: '人员管理', bgColor: '#a0d911', desc: '员工信息维护', categoryId: '3' },
  { id: '10', name: '系统设置', bgColor: '#8c8c8c', desc: '系统参数配置', categoryId: '0' },
  { id: '11', name: '视频会议', bgColor: '#faad14', desc: '远程视频会议', categoryId: '2' },
  { id: '12', name: '打印管理', bgColor: '#d9f7be', desc: '打印机管理', categoryId: '3' }
];

const searchText = ref('');
const activeTab = ref('0');

const categories = computed(() =>
  resolveBizList<CategoryItem>(props.config, 'categories', { mock: defaultCategories })
);
const appList = computed(() => resolveBizList<AppItem>(props.config, 'appList', { mock: defaultApps }));

const filteredApps = computed(() => {
  let result = appList.value;
  if (activeTab.value !== '0') {
    result = result.filter(a => a.categoryId === activeTab.value);
  }
  if (searchText.value.trim()) {
    const kw = searchText.value.trim();
    result = result.filter(a => a.name.includes(kw) || a.desc.includes(kw));
  }
  return result;
});

const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`,
  background: props.config?.bgColor || '#ffffff'
}));

function handleClick(_app: AppItem) {
  // 预览态占位，交互由配置面板决定
}
function handleMore() {
  // 占位
}
</script>

<template>
  <div class="qa2" :style="rootStyle">
    <div class="qa2__toolbar">
      <input v-model="searchText" type="text" placeholder="搜索应用" class="qa2__search" />
      <button type="button" class="qa2__more" @click="handleMore">更多 ›</button>
    </div>
    <div class="qa2__tabs">
      <button
        v-for="cat in categories"
        :key="cat.id"
        type="button"
        class="qa2__tab"
        :class="{ 'is-active': activeTab === cat.id }"
        @click="activeTab = cat.id"
      >
        {{ cat.name }}
      </button>
    </div>
    <div class="qa2__carousel">
      <button v-for="app in filteredApps" :key="app.id" type="button" class="qa2__card" @click="handleClick(app)">
        <div class="qa2__icon" :style="{ background: app.bgColor }">
          <span>{{ app.name.charAt(0) }}</span>
        </div>
        <div class="qa2__card-name">{{ app.name }}</div>
        <div class="qa2__card-desc">{{ app.desc }}</div>
      </button>
    </div>
  </div>
</template>

<style scoped>
.qa2 {
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  padding: 14px 16px;
  box-sizing: border-box;
  font-size: 14px;
}
.qa2__toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
}
.qa2__search {
  flex: 1;
  height: 32px;
  padding: 0 12px;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  font-size: 13px;
  outline: none;
}
.qa2__more {
  border: none;
  background: none;
  font-size: 13px;
  color: #6b7280;
  cursor: pointer;
}
.qa2__tabs {
  display: flex;
  gap: 6px;
  margin-bottom: 12px;
  overflow-x: auto;
}
.qa2__tab {
  padding: 5px 12px;
  border: 1px solid #e5e7eb;
  border-radius: 999px;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-size: 13px;
  color: #374151;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s;
}
.qa2__tab.is-active {
  background: #4a33b8;
  color: #fff;
  border-color: #4a33b8;
}
.qa2__carousel {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
  overflow-y: auto;
}
.qa2__card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 14px 8px;
  border: 1px solid #ececf1;
  border-radius: 10px;
  background: rgb(var(--container-bg-color, 255 255 255));
  cursor: pointer;
  transition: box-shadow 0.2s;
}
.qa2__card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
}
.qa2__icon {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  color: #fff;
  font-size: 18px;
  font-weight: 700;
}
.qa2__card-name {
  font-size: 13px;
  font-weight: 600;
  color: #1f2937;
}
.qa2__card-desc {
  font-size: 11px;
  color: #9ca3af;
}
</style>
