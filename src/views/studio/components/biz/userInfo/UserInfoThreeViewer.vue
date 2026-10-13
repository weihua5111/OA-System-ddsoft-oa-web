<!--
  20261006-chenweihua
  UserInfoThreeViewer — 用户信息(三)
  对标 design/editor：渐变紫横条 + 头像 + 姓名/部门 + 右侧统计三格
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * 用户信息(三)：统计三格横条
 * 极简实现，单一职责，数据全由 config 驱动
 */
import { computed } from 'vue';
import Avatar from '../shared/Avatar.vue';
import { resolveBizValue } from '../../../core/data/bizData';

interface UserInfoThreeConfig {
  /** 兼容 userName / name 双键 */
  name?: string;
  userName?: string;
  avatar?: string;
  dept?: string;
  department?: string;
  stats?: Array<{ label: string; value: number }>;
}

interface Props {
  config: UserInfoThreeConfig;
  width?: number;
  height?: number;
}

const props = withDefaults(defineProps<Props>(), { width: 400, height: 72 });

// 20261013-chenweihua：原链式 `name || userName || '未登录'` 里，配了空昵称会
// 继续回落到 userName ⇒ 用户显式清空昵称却仍显示旧值。
const displayName = computed(() => {
  const byName = resolveBizValue(props.config, 'name');
  if (byName !== null && byName !== undefined) return byName;
  return resolveBizValue(props.config, 'userName', { mock: '未登录' }) ?? '未登录';
});
const avatarUrl = computed(() => props.config?.avatar || '');
const dept = computed(() => props.config?.dept || props.config?.department || '');

/** 三统计：config > 默认值 */
const displayStats = computed(() => {
  const fallback = [
    { label: '待办', value: 15 },
    { label: '在办', value: 8 },
    { label: '已完成', value: 42 }
  ];
  const cfg = props.config?.stats;
  if (!cfg || cfg.length === 0) return fallback;
  return cfg;
});
</script>

<template>
  <div class="u3" :style="{ width: width + 'px', height: height + 'px' }">
    <div class="u3__bar">
      <div class="u3__left">
        <Avatar :name="displayName" :src="avatarUrl" size="md" />
        <div class="u3__meta">
          <div class="u3__name">{{ displayName }}</div>
          <div class="u3__dept">{{ dept }}</div>
        </div>
      </div>
      <div class="u3__right">
        <div v-for="s in displayStats" :key="s.label" class="u3__stat">
          <div class="u3__stat-val">{{ s.value }}</div>
          <div class="u3__stat-lbl">{{ s.label }}</div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.u3 {
  display: flex;
  align-items: center;
  border-radius: 10px;
  overflow: hidden;
  box-sizing: border-box;
}
.u3__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  height: 100%;
  padding: 0 20px;
  background: linear-gradient(90deg, #667eea 0%, #764ba2 100%);
}

/* 左侧 */
.u3__left {
  display: flex;
  align-items: center;
  gap: 12px;
}
.u3__meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  color: #fff;
}
.u3__name {
  font-size: 15px;
  font-weight: 600;
  line-height: 1.2;
}
.u3__dept {
  font-size: 12px;
  opacity: 0.9;
}

/* 右侧统计 */
.u3__right {
  display: flex;
  align-items: center;
  gap: 20px;
}
.u3__stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  color: #fff;
  min-width: 44px;
}
.u3__stat-val {
  font-size: 18px;
  font-weight: 700;
  line-height: 1.1;
}
.u3__stat-lbl {
  font-size: 11px;
  opacity: 0.85;
}
</style>
