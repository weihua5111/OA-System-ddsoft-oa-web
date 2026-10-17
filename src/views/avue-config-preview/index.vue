<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { NButton, NCard, NSpace, NSpin, useMessage } from 'naive-ui';
import { Crud as AvueCrud } from '@smallwei/avue';
import '@smallwei/avue/lib/index.css';
import '@/assets/styles/avue-isolated.scss';
import { ensureElementPlusReady } from '@/plugins/deferredBootstrap';
import { type AvueConfigRecord, fetchAvueConfigDetail } from '@/service/api/avue/config';
// 20261003-chenweihua：预览页与配置器保持同一解析协议——
// optionJson 中的函数以 {__fn__} 标记存储，需还原后预览效果才与配置时一致
import { parseAvueOption } from '@/utils/avueOption';
// 20261017-chenweihua：预览同样是 __fn__ 函数体的执行点，扫描结果仅落 console
import { formatSecurityWarnings, scanAvueOptionJsonSecurity } from '@/utils/avueOptionSecurity';

defineOptions({ name: 'AvueConfigPreview' });

const route = useRoute();
const message = useMessage();

// Avue 就绪状态 — ensureElementPlusReady 解析后即为 true，不再依赖 $AVUE 全局属性
const ready = ref(false);
// 配置数据
const config = ref<AvueConfigRecord | null>(null);
const loading = ref(false);
// 错误信息
const errorMsg = ref('');

// 解析后的 option 对象
const option = computed(() => {
  if (!config.value?.optionJson) return { column: [] };
  try {
    const parsed = parseAvueOption(config.value.optionJson);
    // 20261017-chenweihua：__fn__ 函数体在此还原执行，恶意配置的执行点之一
    const secWarnings = scanAvueOptionJsonSecurity(config.value.optionJson);
    if (secWarnings.length > 0) {
      console.warn(formatSecurityWarnings(secWarnings, '当前预览配置'), secWarnings);
    }
    // 确保至少有 column 数组
    if (!parsed.column || !Array.isArray(parsed.column)) {
      parsed.column = [];
    }
    return parsed;
  } catch (e) {
    console.error('[AvuePreview] optionJson 解析失败:', e);
    return { column: [] };
  }
});

/** 后端返回的选项数据 */
const tableData = ref<Record<string, any>[]>([]);

// 分页
const page = ref({ total: 0, currentPage: 1, pageSize: 10 });

/** 从后端加载配置 */
async function loadConfig() {
  const id = route.params.id;
  if (!id) {
    errorMsg.value = '缺少配置ID';
    message.error('缺少配置ID');
    return;
  }
  loading.value = true;
  errorMsg.value = '';
  try {
    const { data, error } = await fetchAvueConfigDetail(id as string);
    if (error) {
      errorMsg.value = error.message || '加载配置失败';
      message.error(errorMsg.value);
      return;
    }
    if (!data) {
      errorMsg.value = '配置不存在';
      message.error('配置不存在');
      return;
    }
    config.value = data;
    // 预览表格数据为空（仅展示列结构），total 设为 0
    page.value.total = tableData.value.length;
  } catch (e: any) {
    errorMsg.value = e?.message || '加载配置异常';
    message.error(errorMsg.value);
  } finally {
    loading.value = false;
  }
}

// 监听路由 ID 变化时重新加载
watch(() => route.params.id, loadConfig);

onMounted(async () => {
  // 等待 Element Plus + Avue 后台安装完成
  await ensureElementPlusReady();
  // 安装完成后直接标记就绪（不再轮询 $AVUE）
  ready.value = true;
  // 加载配置
  await loadConfig();
});
</script>

<template>
  <div class="avue-preview-page">
    <NCard :bordered="false">
      <!-- 顶部信息栏 -->
      <template #header>
        <NSpace align="center">
          <span>{{ config?.configName || 'Avue 配置预览' }}</span>
          <NButton size="small" @click="loadConfig">刷新</NButton>
        </NSpace>
      </template>

      <NSpin :show="loading">
        <!-- 配置加载成功且 Avue 就绪 → 渲染 CRUD 表格 -->
        <div v-if="ready && config && option.column.length > 0" class="preview-crud-wrapper avue-crud-container">
          <component
            :is="AvueCrud"
            :data="tableData"
            :option="option"
            :page="page"
            @on-load="
              (p: any) => {
                page.currentPage = p.currentPage;
                page.pageSize = p.pageSize;
              }
            "
          />
        </div>

        <!-- 配置已加载但列定义为空 -->
        <div v-else-if="ready && config && option.column.length === 0" class="preview-empty">
          <p>该配置没有列定义，请在配置器中添加列后重试。</p>
        </div>

        <!-- 配置加载失败 -->
        <div v-else-if="errorMsg" class="preview-empty">
          <p style="color: #d03050">{{ errorMsg }}</p>
          <NButton size="small" style="margin-top: 12px" @click="loadConfig">重试</NButton>
        </div>

        <!-- 正在加载 -->
        <div v-else-if="loading" class="preview-empty">
          <p>配置加载中...</p>
        </div>

        <!-- 其他情况 -->
        <div v-else class="preview-empty">
          <p>配置加载中或配置不存在...</p>
        </div>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.avue-preview-page {
  padding: 16px;
}
.preview-crud-wrapper {
  min-height: 400px;
}
.preview-empty {
  text-align: center;
  padding: 60px 0;
  color: #999;
}
</style>
