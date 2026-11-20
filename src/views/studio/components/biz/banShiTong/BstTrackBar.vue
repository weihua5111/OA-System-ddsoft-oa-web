<script setup lang="ts">
/**
 * 20261006-chenweihua
 * 办事通办件进度查询区块：单一职责 —— 进度查询表单（编号 + 验证码 + 提交按钮）与评价入口。
 * 状态与动作由父级 BanShiTongViewer 单例注入。
 */
import { ref } from 'vue';
import type { BanShiTongConfig } from './useBanShiTong';

defineProps<{
  config: BanShiTongConfig;
  hidden: boolean;
  onTrack: (raw: string) => void;
  onDemo: (msg: string) => void;
}>();

/** 本地输入状态（仅进度查询区块使用） */
const trackNum = ref('');
const trackCode = ref('');
</script>

<template>
  <section id="bst-track" class="bst-section" :class="{ 'bst-track-tail': hidden }">
    <div class="bst-container">
      <div class="bst-track-inner">
        <div class="bst-track-title" :style="{ color: config.progressQueryLabelColor }">
          <span class="bst-t-ico">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3.5 2" />
            </svg>
          </span>
          {{ config.progressQueryLabel }}
        </div>
        <form class="bst-track-form" @submit.prevent="onTrack(trackNum)">
          <input
            v-model="trackNum"
            class="bst-t-num"
            type="text"
            :placeholder="config.progressQueryPlaceholder"
            :style="{ '--bst-track-ph': config.progressQueryPlaceholderColor }"
          />
          <input v-model="trackCode" class="bst-t-code" type="text" placeholder="验证码" maxlength="4" />
          <button class="bst-btn bst-btn-accent" type="submit">{{ config.progressQueryButtonText }}</button>
        </form>
        <div class="bst-track-side">
          <span class="bst-track-divider" />
          <div class="bst-ts-txt">
            <b>办件结果评价</b>
            每一件都能评，差评必整改
          </div>
          <button type="button" class="bst-btn bst-btn-line" @click="onDemo('rate')">去评价</button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.bst-section {
  padding: 60px 0 0;
}
.bst-container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 24px;
}
.bst-track-tail {
  padding-bottom: 20px;
}
.bst-track-inner {
  display: flex;
  align-items: center;
  gap: 24px;
  padding: 26px 28px;
  border-radius: 16px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid #ececf1;
  flex-wrap: wrap;
}
.bst-track-title {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 18px;
  font-weight: 700;
}
.bst-t-ico {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  background: #f3f1fa;
  color: #4a33b8;
}
.bst-track-form {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 1;
  min-width: 320px;
}
.bst-track-form input {
  height: 42px;
  padding: 0 14px;
  border: 1px solid #ddd;
  border-radius: 10px;
  font-size: 14px;
  outline: none;
}
.bst-t-num {
  flex: 1;
}
.bst-t-num::placeholder {
  color: var(--bst-track-ph, #969ba8);
}
.bst-t-code {
  width: 96px;
}
.bst-btn {
  border: none;
  border-radius: 8px;
  padding: 9px 18px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: opacity 0.15s;
}
.bst-btn:hover {
  opacity: 0.88;
}
.bst-btn-accent {
  background: #4a33b8;
  color: #fff;
}
.bst-btn-line {
  background: transparent;
  border: 1px solid #d6d3e8;
  color: #4a33b8;
}
.bst-track-side {
  display: flex;
  align-items: center;
  gap: 14px;
}
.bst-track-divider {
  width: 1px;
  height: 34px;
  background: #ececf1;
}
.bst-ts-txt {
  font-size: 13px;
  color: #5e6370;
  line-height: 1.6;
}
.bst-ts-txt b {
  display: block;
  color: #1a1b23;
}
</style>
