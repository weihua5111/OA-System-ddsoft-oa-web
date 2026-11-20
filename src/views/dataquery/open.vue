<script setup lang="ts">
// 20261116-chenweihua：公开查询页（免登录，/dq/{短码}）。
// 依赖：@/service/api/dataquery。被依赖：/dq/:code 路由（layout.blank + 守卫白名单）。
//
// 页面形态（用户要求）：logo + 系统名 + 提示文字 + 每个查询列一个输入框 + 查询按钮 + 结果表格；
// 所有查询列都必须填写且全部命中才返回数据；停用 / 过期整页锁定，次数用完只提示不返回数据。
//
// 安全边界：本页只拿到「系统名 / logo / 提示文字 / 查询列名 / 剩余次数」这些展示信息，
// 表格数据与配置（结果列之外的列、次数上限、短码外的任何 id）都留在后端。
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NAlert, NButton, NDataTable, NEmpty, NInput, NSpace, NSpin, NTag } from 'naive-ui';
import { fetchDataQueryOpenConfig, submitDataQuery } from '@/service/api/dataquery';
import type { DataQueryColumn, DataQueryOpenConfig, DataQueryQueryResult } from '@/types/api/dataquery';

const route = useRoute();
const router = useRouter();
const code = computed(() => String(route.params.code || ''));

const loading = ref(true);
const fatal = ref('');
const config = ref<DataQueryOpenConfig | null>(null);
const inputs = reactive<Record<string, string>>({});
const submitting = ref(false);
const result = ref<DataQueryQueryResult | null>(null);
const searched = ref(false);

const lockedReason = computed(() => {
  if (!config.value) return '';
  if (!config.value.enabled) return '该系统已停用';
  if (config.value.expired) return '已过查询截止时间';
  if (config.value.needLogin) return '该系统需要登录后才能查询';
  return '';
});

const locked = computed(() => Boolean(lockedReason.value));

// 次数用完不是「整页锁定」：最后一次成功查询把 remaining 扣到 0 时，若按锁定处理，
// 刚查到的结果会被立刻藏起来，用户看到的是「已用完」而不是自己要的数据。
// 因此这里单独成态：保留表单与结果，只禁用查询按钮并就地提示。
const exhausted = computed(() => {
  const remaining = result.value?.remaining ?? config.value?.remaining ?? null;
  return remaining != null && Number(remaining) <= 0;
});

const remainingText = computed(() => {
  if (!config.value) return '';
  const remaining = result.value?.remaining ?? config.value.remaining;
  if (remaining == null) return '查询次数：不限制';
  return `剩余查询次数：${remaining}`;
});

onMounted(async () => {
  try {
    const data = await fetchDataQueryOpenConfig(code.value);
    config.value = data;
    data.queryColumns.forEach((column: DataQueryColumn) => {
      inputs[String(column.idx)] = '';
    });
  } catch (error: any) {
    fatal.value = error?.message || '查询链接无效或已失效';
  } finally {
    loading.value = false;
  }
});

async function submit() {
  if (!config.value || locked.value) return;
  if (exhausted.value) {
    window.$message?.warning('查询次数已用完');
    return;
  }
  const conditions = config.value.queryColumns.map(column => ({
    idx: column.idx,
    value: (inputs[String(column.idx)] || '').trim()
  }));
  const missing = conditions.filter(item => !item.value);
  if (missing.length) {
    window.$message?.warning('请填写全部查询条件');
    return;
  }
  submitting.value = true;
  try {
    const data = await submitDataQuery(code.value, conditions);
    result.value = data;
    searched.value = true;
    if (config.value) {
      config.value.remaining = data.remaining;
    }
    if (!data.resultCount) {
      window.$message?.info('未查询到数据');
    }
  } catch (error: any) {
    // 后端公开端用 HTTP 200 + R.fail(业务码) 表达拒绝，业务码在 response.data.code；
    // 请求封装此时把 error.code 置为统一的 BACKEND_ERROR_CODE，不能拿它判业务码。
    const rawCode = error?.response?.data?.code ?? error?.code;
    const errorCode = rawCode == null ? '' : String(rawCode);
    if (errorCode === '1001') {
      if (config.value) config.value.remaining = 0;
    }
    if (errorCode === '1002') {
      if (config.value) config.value.expired = true;
    }
    if (errorCode === '1003') {
      if (config.value) config.value.enabled = false;
    }
    if (errorCode === '1006') {
      if (config.value) config.value.needLogin = true;
    }
    window.$message?.error(error?.message || '查询失败，请稍后再试');
  } finally {
    submitting.value = false;
  }
}

const resultColumns = computed(() => {
  const columns = result.value?.resultColumns ?? [];
  return columns.map(column => ({
    key: String(column.idx),
    title: column.name,
    minWidth: 120,
    ellipsis: { tooltip: true }
  }));
});

const resultData = computed(() => {
  const rows = result.value?.rows ?? [];
  return rows.map((line, index) => {
    const row: Record<string, string> = { __key: String(index) };
    (result.value?.resultColumns ?? []).forEach((column, position) => {
      row[String(column.idx)] = line[position] ?? '';
    });
    return row;
  });
});

function goLogin() {
  router.push('/login');
}
</script>

<template>
  <div class="dq-open">
    <div class="dq-open__inner">
      <NSpin :show="loading">
        <div v-if="fatal" class="dq-open__card dq-open__fatal">
          <NEmpty :description="fatal" />
        </div>

        <template v-else-if="config">
          <div class="dq-open__card dq-open__card--plain">
            <div class="dq-open__brand">
              <img v-if="config.logoUrl" :src="config.logoUrl" alt="logo" class="dq-open__logo" />
              <div v-else class="dq-open__logo dq-open__logo--empty">查询</div>
              <h1 class="dq-open__title">{{ config.sysName }}</h1>
            </div>
            <p v-if="config.promptText" class="dq-open__tip">{{ config.promptText }}</p>

            <!-- 锁定态：整页只显示原因，不给查询入口 -->
            <div v-if="locked" class="dq-open__locked">
              <NAlert type="warning" :bordered="false" :show-icon="true">{{ lockedReason }}</NAlert>
              <NButton v-if="config.needLogin" type="primary" class="dq-open__login" @click="goLogin">去登录</NButton>
            </div>

            <template v-else>
              <NAlert v-if="exhausted" type="warning" :bordered="false" :show-icon="true" class="dq-open__exhausted">
                查询次数已用完
              </NAlert>
              <div class="dq-open__query">
                <div class="dq-open__form">
                  <div v-for="column in config.queryColumns" :key="column.idx" class="dq-open__field">
                    <label class="dq-open__label">{{ column.name }}</label>
                    <NInput
                      v-model:value="inputs[String(column.idx)]"
                      placeholder="请输入"
                      :disabled="submitting || exhausted"
                      @keyup.enter="submit"
                    />
                  </div>
                </div>
                <div class="dq-open__actions">
                  <NButton type="primary" :loading="submitting" :disabled="exhausted" @click="submit">查 询</NButton>
                  <span class="dq-open__remaining">{{ remainingText }}</span>
                </div>
              </div>
            </template>
          </div>

          <div v-if="searched && !locked" class="dq-open__card dq-open__result">
            <div class="dq-open__result-head">
              <h2 class="dq-open__result-title">查询结果</h2>
              <NSpace :size="8" align="center">
                <NTag v-if="result" size="small" :bordered="false" type="success">
                  命中 {{ result.resultCount }} 行
                </NTag>
                <NTag v-if="result?.truncated" size="small" :bordered="false" type="warning">
                  结果超过 500 行，仅展示前 500 行
                </NTag>
              </NSpace>
            </div>
            <NEmpty v-if="!result || !result.resultCount" description="未查询到数据" class="dq-open__empty" />
            <NDataTable
              v-else
              :columns="resultColumns"
              :data="resultData"
              :row-key="(row: any) => row.__key"
              :bordered="false"
              :pagination="resultData.length > 20 ? { pageSize: 20 } : false"
              size="small"
              :scroll-x="resultColumns.length * 140"
            />
          </div>
        </template>
      </NSpin>
    </div>
  </div>
</template>

<style scoped>
.dq-open {
  min-height: 100vh;
  padding: 32px 16px;
  box-sizing: border-box;
  /* 20261117：公开页底色改为纯白，去掉与容器同色的灰底 */
  background: rgb(var(--container-bg-color, 255 255 255));
}

.dq-open__inner {
  /* 20261117：公开页不再限定 960px 居中，主查询区宽度跟随页面宽度 */
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.dq-open__card {
  padding: 28px;
  border-radius: 12px;
  background: var(--container-bg-color, rgb(var(--container-bg-color, 255 255 255)));
  box-shadow: 0 6px 24px rgb(0 0 0 / 6%);
}

/* 主查询卡（logo + 系统名 + 查询表单）：不要白底卡片，
   直接铺在页面底色上，宽度随页面；结果卡仍保留白底便于表格阅读 */
.dq-open__card--plain {
  padding: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
}

.dq-open__fatal {
  text-align: center;
  padding: 64px 24px;
}

.dq-open__brand {
  display: flex;
  align-items: center;
  /* 20261117：logo 与系统名整体水平居中 */
  justify-content: center;
  gap: 12px;
  /* 20261117：品牌区距页面顶部 80px，与查询表单拉开层次 */
  padding-top: 80px;
  /* 20261117：品牌区左右与上下不留额外间距 */
  padding-left: 0;
  padding-right: 0;
  margin-top: 0;
  margin-bottom: 0;
}

.dq-open__logo {
  width: 48px;
  height: 48px;
  object-fit: contain;
  border-radius: 8px;
}

.dq-open__logo--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgb(var(--primary-color) / 12%);
  color: rgb(var(--primary-color));
  font-size: 12px;
  font-weight: 600;
}

.dq-open__title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: var(--text-color, #1f2d3d);
}

.dq-open__tip {
  margin: 12px 0 0;
  /* 20261117：提示文案上下各留 30px 间距 */
  padding-top: 30px;
  padding-bottom: 30px;
  /* 20261117：提示文案左右居中 */
  text-align: center;
  font-size: 13px;
  line-height: 1.7;
  color: var(--text-color-2, #5b6577);
  white-space: pre-wrap;
}

.dq-open__locked {
  margin-top: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  align-items: flex-start;
}

.dq-open__login {
  align-self: flex-start;
}

.dq-open__exhausted {
  margin-top: 20px;
}

/* 20261117：查询条件与操作区同一行 —— 输入框在左，查询按钮与剩余次数紧跟最后一个输入框右侧。
   查询条件不再拉伸占满整行，避免只有一个条件时按钮被推到页面最右边、中间留出大段空白 */
.dq-open__query {
  margin-top: 20px;
  display: flex;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 16px;
}

.dq-open__form {
  /* 宽度随条件数量收缩：一个条件就只占一个条件位，按钮组紧跟其后 */
  flex: 0 1 auto;
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 14px 20px;
}

.dq-open__field {
  /* 每个查询条件固定基准宽度，多个条件从左到右依次排列 */
  flex: 0 1 260px;
  min-width: 200px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

@media (max-width: 720px) {
  /* 窄屏放不下并排：按钮组回到输入框下方，整体按列排布 */
  .dq-open__query {
    flex-direction: column;
    align-items: stretch;
  }

  /* 窄屏单列堆叠：输入框占满整行 */
  .dq-open__form {
    flex-direction: column;
  }

  /* 列方向下 flex-basis 作用于高度，必须复位成自动高度 */
  .dq-open__field {
    flex: 0 0 auto;
    min-width: 0;
  }

  .dq-open__actions {
    justify-content: flex-end;
  }

  /* 无底卡的主查询区在小屏也保持 0 内边距，避免重新长出白色卡片的留白感 */
  .dq-open__card:not(.dq-open__card--plain) {
    padding: 20px;
  }
}

.dq-open__label {
  font-size: 13px;
  color: var(--text-color-2, #5b6577);
}

.dq-open__actions {
  /* 与输入框同行右侧：不再单独留上边距，靠 .dq-open__query 的 flex-end 与输入框底部对齐 */
  display: flex;
  align-items: center;
  gap: 14px;
  flex: none;
}

.dq-open__remaining {
  font-size: 12px;
  color: var(--text-color-3, #8a94a6);
}

.dq-open__result-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.dq-open__result-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-color, #1f2d3d);
}

.dq-open__empty {
  padding: 32px 0;
}
</style>
