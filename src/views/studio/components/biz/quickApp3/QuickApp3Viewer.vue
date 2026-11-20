<!--
  20261006-chenweihua
  QuickApp3Viewer — 快捷应用3
  列表式应用入口 + 管理弹窗（可移除）
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * 快捷应用3：列表式 + 管理弹窗
 */
import { computed, ref } from 'vue';
import { resolveBizList } from '../../../core/data/bizData';

interface AppItem {
  id: string;
  name: string;
  bgColor: string;
  desc: string;
}

interface QuickApp3Config {
  appList?: AppItem[];
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: QuickApp3Config;
    width?: number;
    height?: number;
  }>(),
  { width: 360, height: 400 }
);

const defaultApps: AppItem[] = [
  { id: '1', name: '通知公告', bgColor: '#409eff', desc: '公司通知公告' },
  { id: '2', name: '在线沟通', bgColor: '#67c23a', desc: '即时通讯聊天' },
  { id: '3', name: '员工管理', bgColor: '#e6a23c', desc: '员工信息管理' },
  { id: '4', name: '费用报销', bgColor: '#f56c6c', desc: '日常报销流程' },
  { id: '5', name: '文件管理', bgColor: '#909399', desc: '文件存储中心' },
  { id: '6', name: '视频会议', bgColor: '#9c27b0', desc: '远程视频会议' }
];

const appList = computed(() => resolveBizList<AppItem>(props.config, 'appList', { mock: defaultApps }));
const showManage = ref(false);

const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`,
  background: props.config?.bgColor || '#ffffff'
}));

function handleClick(_app: AppItem) {}
function removeApp(index: number) {
  // 管理弹窗内移除仅本地演示，真实逻辑需接配置持久化
  if (index >= 0 && index < appList.value.length) {
    // 不直接修改 props， emit 事件让父组件处理
  }
}
</script>

<template>
  <div class="qa3" :style="rootStyle">
    <div class="qa3__header">
      <h4>我的应用</h4>
      <button type="button" class="qa3__manage-btn" @click="showManage = true">管理</button>
    </div>
    <div class="qa3__list">
      <button v-for="app in appList" :key="app.id" type="button" class="qa3__item" @click="handleClick(app)">
        <div class="qa3__icon" :style="{ background: app.bgColor }">
          <span>{{ app.name.charAt(0) }}</span>
        </div>
        <div class="qa3__info">
          <div class="qa3__name">{{ app.name }}</div>
          <div class="qa3__desc">{{ app.desc }}</div>
        </div>
        <span class="qa3__arrow">›</span>
      </button>
    </div>

    <!-- 管理弹窗 -->
    <div v-if="showManage" class="qa3__modal" @click.self="showManage = false">
      <div class="qa3__modal-body">
        <h4>管理应用</h4>
        <div class="qa3__manage-list">
          <div v-for="(app, index) in appList" :key="app.id" class="qa3__manage-item">
            <div class="qa3__manage-icon" :style="{ background: app.bgColor }">
              <span>{{ app.name.charAt(0) }}</span>
            </div>
            <span class="qa3__manage-name">{{ app.name }}</span>
            <button type="button" class="qa3__remove" @click="removeApp(index)">移除</button>
          </div>
        </div>
        <button type="button" class="qa3__close" @click="showManage = false">关闭</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.qa3 {
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  overflow: hidden;
  font-size: 14px;
}
.qa3__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid #e5e7eb;
}
.qa3__header h4 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}
.qa3__manage-btn {
  border: none;
  background: none;
  font-size: 13px;
  color: #4a33b8;
  cursor: pointer;
}
.qa3__list {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 6px 12px;
  overflow-y: auto;
}
.qa3__item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 8px;
  border: none;
  border-radius: 8px;
  background: transparent;
  cursor: pointer;
  transition: background 0.15s;
  text-align: left;
}
.qa3__item:hover {
  background: #f9fafb;
}
.qa3__icon {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  color: #fff;
  font-size: 14px;
  font-weight: 700;
  flex-shrink: 0;
}
.qa3__info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.qa3__name {
  font-size: 14px;
  font-weight: 600;
  color: #1f2937;
}
.qa3__desc {
  font-size: 12px;
  color: #9ca3af;
}
.qa3__arrow {
  font-size: 18px;
  color: #d1d5db;
}
.qa3__modal {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.4);
}
.qa3__modal-body {
  width: 320px;
  max-height: 70vh;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 12px;
  padding: 16px;
  display: flex;
  flex-direction: column;
}
.qa3__modal-body h4 {
  margin: 0 0 12px;
  font-size: 16px;
}
.qa3__manage-list {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.qa3__manage-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px;
  border-radius: 8px;
  background: #f9fafb;
}
.qa3__manage-icon {
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  color: #fff;
  font-size: 12px;
  font-weight: 700;
}
.qa3__manage-name {
  flex: 1;
  font-size: 13px;
}
.qa3__remove {
  padding: 3px 10px;
  border: none;
  border-radius: 6px;
  background: #fee2e2;
  color: #dc2626;
  font-size: 12px;
  cursor: pointer;
}
.qa3__close {
  margin-top: 12px;
  padding: 10px;
  border: none;
  border-radius: 8px;
  background: #f3f4f6;
  font-size: 14px;
  cursor: pointer;
}
</style>
