<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { NButton, NCard, NSpace, NSpin, useMessage } from 'naive-ui';
import { Crud as AvueCrud } from '@smallwei/avue';
import '@smallwei/avue/lib/index.css';
import '@/assets/styles/avue-isolated.scss';
import { ensureElementPlusReady } from '@/plugins/deferredBootstrap';
import { type AvueConfigRecord, fetchAvueConfigDetail } from '@/service/api/avue/config';
import {
  type AvueBindingVO,
  fetchDataAdd,
  fetchDataEdit,
  fetchDataPage,
  fetchDataRemove,
  fetchGetBinding
} from '@/service/api/avue/binding';
import UserSelectorModal from '@/components/UserSelectorModal.vue';

// 20261003-chenweihua：Avue 表格运行时页（A7）
// 从配置器导出的 option 渲染表格，数据走 /avue/data，新建行为按绑定分发：
// crud 直存 / freeflow 选人提交 / process 调后端钩子发起流程（行操作仅查看）。

defineOptions({ name: 'AvueTableCrud' });

const route = useRoute();
const message = useMessage();

const ready = ref(false);
const configId = ref('');
const config = ref<AvueConfigRecord | null>(null);
const binding = ref<AvueBindingVO | null>(null);
const loading = ref(false);
const errorMsg = ref('');

const tableData = ref<Record<string, any>[]>([]);
const page = ref({ total: 0, currentPage: 1, pageSize: 20 });
const sortField = ref('');
const sortOrder = ref('');
const searchParams = ref<Record<string, any>>({});

// 解析后的 option；process 行为下禁用编辑/删除、显示查看，按钮文案随行为变化
const option = computed(() => {
  if (!config.value?.optionJson) return { column: [] };
  try {
    const parsed = JSON.parse(config.value.optionJson);
    if (!parsed.column || !Array.isArray(parsed.column)) parsed.column = [];
    const behavior = binding.value?.addBehavior || 'crud';
    if (behavior === 'process') {
      parsed.editBtn = false;
      parsed.delBtn = false;
      parsed.viewBtn = true;
      parsed.addBtnText = '发起流程';
    } else if (behavior === 'freeflow') {
      parsed.addBtnText = '新建并流转';
    }
    return parsed;
  } catch {
    return { column: [] };
  }
});

const addBehavior = computed(() => binding.value?.addBehavior || 'crud');

// ===================== 数据加载 =====================
async function loadData() {
  if (!configId.value) return;
  loading.value = true;
  try {
    const { data, error } = await fetchDataPage(configId.value, {
      page: page.value.currentPage,
      limit: page.value.pageSize,
      sortField: sortField.value,
      sortOrder: sortOrder.value,
      ...searchParams.value
    });
    if (error) {
      message.error(error.message || '数据加载失败');
      return;
    }
    tableData.value = data?.records || [];
    page.value.total = data?.total || 0;
  } finally {
    loading.value = false;
  }
}

function onLoad(p: any, sort?: any) {
  page.value.currentPage = p?.currentPage || 1;
  page.value.pageSize = p?.pageSize || 20;
  if (sort?.prop) {
    sortField.value = sort.prop;
    sortOrder.value = sort.order === 'ascending' ? 'asc' : sort.order === 'descending' ? 'desc' : '';
  }
  loadData();
}

function onSearch(params: any, done?: any) {
  searchParams.value = params || {};
  page.value.currentPage = 1;
  loadData();
  done?.();
}

// ===================== 增删改 =====================
async function onRowSave(row: any, done: any, loadingFn: any) {
  try {
    if (addBehavior.value === 'freeflow') {
      // 先关闭 avue 表单弹窗，收集收件人/抄送人后再提交
      pendingRow.value = row;
      done();
      toShow.value = true;
      return;
    }
    const { error } = await fetchDataAdd(configId.value, row);
    if (error) {
      message.error(error.message || '保存失败');
      loadingFn();
      return;
    }
    message.success('保存成功');
    done();
    loadData();
  } catch (e: any) {
    message.error(e?.message || '保存失败');
    loadingFn();
  }
}

async function onRowUpdate(row: any, _index: any, done: any, loadingFn: any) {
  try {
    const { error } = await fetchDataEdit(configId.value, row.id, row);
    if (error) {
      message.error(error.message || '更新失败');
      loadingFn();
      return;
    }
    message.success('更新成功');
    done();
    loadData();
  } catch (e: any) {
    message.error(e?.message || '更新失败');
    loadingFn();
  }
}

async function onRowDel(row: any, done: any) {
  try {
    const { error } = await fetchDataRemove(configId.value, [String(row.id)]);
    if (error) {
      message.error(error.message || '删除失败');
      return;
    }
    message.success('删除成功');
    done();
    loadData();
  } catch (e: any) {
    message.error(e?.message || '删除失败');
  }
}

// ===================== 自由流选人（收件人必填、抄送人可选） =====================
const toShow = ref(false);
const ccShow = ref(false);
const targetUsers = ref<any[]>([]);
const ccUsers = ref<any[]>([]);
const pendingRow = ref<any>(null);

function onToClose(v: boolean) {
  if (v) return;
  toShow.value = false;
  if (targetUsers.value.length === 0) {
    message.warning('自由流必须至少选择一名收件人');
    toShow.value = true;
    return;
  }
  ccShow.value = true;
}

function onCcClose(v: boolean) {
  if (v) return;
  ccShow.value = false;
  submitFreeflow();
}

async function submitFreeflow() {
  if (!pendingRow.value) return;
  const { error } = await fetchDataAdd(configId.value, {
    ...pendingRow.value,
    _freeflow: {
      targetUsers: targetUsers.value.map(u => u.id),
      ccUsers: ccUsers.value.map(u => u.id)
    }
  });
  if (error) {
    message.error(error.message || '提交失败');
    return;
  }
  message.success('已提交给收件人');
  pendingRow.value = null;
  targetUsers.value = [];
  ccUsers.value = [];
  loadData();
}

// ===================== 初始化 =====================
async function loadConfig() {
  const { data, error } = await fetchAvueConfigDetail(configId.value);
  if (error || !data) {
    errorMsg.value = error?.message || '配置不存在';
    message.error(errorMsg.value);
    return;
  }
  config.value = data;
}

async function loadBinding() {
  const { data } = await fetchGetBinding(configId.value);
  if (data) binding.value = data;
}

onMounted(async () => {
  await ensureElementPlusReady();
  ready.value = true;
  const cid = route.query.configId as string;
  if (!cid) {
    errorMsg.value = '缺少 configId 参数';
    message.error(errorMsg.value);
    return;
  }
  configId.value = cid;
  await Promise.all([loadConfig(), loadBinding()]);
  // avue-crud 挂载后会自动触发 on-load 加载首屏数据
});
</script>

<template>
  <div class="avue-runtime-page">
    <NCard :bordered="false">
      <template #header>
        <NSpace align="center">
          <span>{{ config?.configName || '数据表格' }}</span>
          <NButton size="small" @click="loadData">刷新</NButton>
        </NSpace>
      </template>

      <NSpin :show="loading">
        <div v-if="ready && config && option.column.length > 0" class="avue-crud-container">
          <component
            :is="AvueCrud"
            :data="tableData"
            :option="option"
            :page="page"
            @on-load="onLoad"
            @search-change="onSearch"
            @row-save="onRowSave"
            @row-update="onRowUpdate"
            @row-del="onRowDel"
          />
        </div>
        <div v-else-if="errorMsg" class="avue-empty">
          <p style="color: #d03050">{{ errorMsg }}</p>
        </div>
        <div v-else class="avue-empty"><p>加载中...</p></div>
      </NSpin>
    </NCard>

    <!-- 自由流选人：收件人（必填）-->
    <UserSelectorModal v-model="targetUsers" :visible="toShow" @update:visible="onToClose" />
    <!-- 自由流选人：抄送人（可选）-->
    <UserSelectorModal v-model="ccUsers" :visible="ccShow" @update:visible="onCcClose" />
  </div>
</template>

<style scoped>
.avue-runtime-page {
  padding: 16px;
}
.avue-crud-container {
  min-height: 400px;
}
.avue-empty {
  text-align: center;
  padding: 60px 0;
  color: #999;
}
</style>
