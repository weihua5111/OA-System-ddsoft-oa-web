<script setup lang="ts">
/**
 * EULA 同意勾选组件
 * - 初始默认态可配置：`VITE_EULA_DEFAULT_AGREED=Y` 默认勾选（开发环境省事），
 *   不配置或 N 则默认不勾选（生产必须如此）。详见 useEulaAgreement 的三态判定。
 * - 勾选后持久化到 localStorage，下次访问自动勾选；用户取消过则以取消为准
 * - 协议文案可点击，在新窗口打开协议详情（默认为仓库 EULA.md）
 */
import { useEulaAgreement } from './useEulaAgreement';

const { agreed, setAgreed } = useEulaAgreement();

const EULA_URL = import.meta.env.VITE_EULA_URL || 'https://github.com/llm52283/oa-pc/blob/main/EULA.md';

function handleChange(value: boolean) {
  setAgreed(value);
}

function openEula() {
  window.open(EULA_URL, '_blank', 'noopener');
}
</script>

<template>
  <div class="eula-agreement">
    <NCheckbox :checked="agreed" size="small" @update:checked="handleChange">
      <span class="eula-agreement__text">
        我已阅读并同意
        <NA class="eula-agreement__link" @click.prevent="openEula">《DDSoft 软件许可及服务协议》</NA>
      </span>
    </NCheckbox>
  </div>
</template>

<style scoped>
.eula-agreement {
  display: flex;
  align-items: center;
  width: 100%;
  padding: 2px 6px;
  font-size: 12px;
}

.eula-agreement__text {
  color: var(--n-text-color-3, #999);
  line-height: 1.5;
}

.eula-agreement__link {
  color: var(--n-primary-color, #667eea);
  cursor: pointer;
  text-decoration: underline;
  transition: opacity 0.2s;
}

.eula-agreement__link:hover {
  opacity: 0.8;
}
</style>
