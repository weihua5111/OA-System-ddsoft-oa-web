<script setup lang="ts">
/**
 * EULA 同意勾选组件
 * - 初始默认态可配置：`VITE_EULA_DEFAULT_AGREED=Y` 默认勾选（开发环境省事），
 *   不配置或 N 则默认不勾选（生产必须如此）。详见 useEulaAgreement 的三态判定。
 * - 勾选后持久化到 localStorage，下次访问自动勾选；用户取消过则以取消为准
 * - 协议文案可点击，在新窗口打开协议详情（独立入口 legal.html，pdf.js 渲染 LICENSE PDF）
 */
import { useEulaAgreement } from './useEulaAgreement';

const { agreed, setAgreed } = useEulaAgreement();

function handleChange(value: boolean) {
  setAgreed(value);
}

// 20261130-chenweihua：EULA 已废止，勾选同意改为指向现行《思软开放许可协议 1.0》
// （legal.html?file=license，pdf.js canvas 渲染），与「技术支持」弹框的许可链接同一口径。
// BASE_URL 前缀保证带部署子路径时也能命中（与 tech-support-dialog.ts 写法一致）
function openEula() {
  window.open(`${import.meta.env.BASE_URL}legal.html?file=license`, '_blank', 'noopener');
}
</script>

<template>
  <div class="eula-agreement">
    <NCheckbox :checked="agreed" size="small" @update:checked="handleChange">
      <span class="eula-agreement__text">
        我已阅读并同意
        <NA class="eula-agreement__link" @click.prevent="openEula">《思软开放许可协议》</NA>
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
  color: var(--text-3);
  line-height: 1.5;
}

.eula-agreement__link {
  color: rgb(var(--primary-color));
  cursor: pointer;
  text-decoration: underline;
  transition: opacity 0.2s;
}

.eula-agreement__link:hover {
  opacity: 0.8;
}
</style>
