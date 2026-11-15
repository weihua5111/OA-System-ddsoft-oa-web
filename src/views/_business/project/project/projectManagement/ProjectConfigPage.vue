<script setup lang="ts">
/**
 * 项目配置页
 *
 * 用途：集中管理「新建项目」时可用的三类资源绑定 —— 表单、表格、流程。
 * 背景：新建项目原先用写死的静态表单，无法复用「表单设计器」里已经画好的表单。
 *      本页把「用哪张表单」变成可配置项，新建项目时按此处配置动态渲染。
 *
 * 本轮范围（用户明确要求）：
 *   1. 只实现「绑定表单」的完整交互（弹窗选择器 → 选中 → 确认 → 回显 → 解绑）；
 *   2. 「绑定表格」「绑定流程」只留入口与占位，点击提示暂未开放，避免误以为已可用；
 *   3. 纯前端：绑定结果先存组件本地状态 + localStorage，后端接口待页面定稿后再接。
 *
 * 之所以先落 localStorage：用户要「先看到效果」，而配置项需要刷新后仍在，
 * 否则每次热更新都要重新绑定一遍，无法判断交互是否做对。后续接后端时
 * 只需把 saveBindings/loadBindings 换成接口调用，视图层无需改动。
 */
import { onMounted, ref } from 'vue';
import { NAlert, NButton, NCard, NEmpty, NIcon, NPopconfirm, NSpace, NTag, useMessage } from 'naive-ui';
import { CloseOutline, CreateOutline, GitNetworkOutline, GridOutline, LinkOutline } from '@vicons/ionicons5';
import { getFormDesignIsAdmin } from '@/service/api/formDesign/formDesign';
import FormSelectorModal from '@/views/_business/project/project/projectManagement/components/FormSelectorModal.vue';

/** 绑定资源的类型，后续表格/流程接入时共用同一套展示结构 */
type BindType = 'form' | 'table' | 'flow';

/** 单个已绑定资源的展示模型 */
interface BindingItem {
  /** 与表单设计接口保持一致用 string，避免回显时 prop 类型校验告警 */
  id: string;
  name: string;
  extra?: string;
}

/** 三类绑定的本地存储键；按项目维度预留了 projectId 参数，当前无项目上下文先留空 */
const STORAGE_KEY = 'project-config-bindings';

const message = useMessage();

/** 表单选择器显隐 */
const formSelectorVisible = ref(false);

/**
 * 当前用户是否管理员。
 *
 * 取值来自后端（不靠前端角色推断），仅用于在页面上说明可见范围；
 * 真正的数据过滤在后端 SQL 层完成，前端传什么都绕不过去。
 * null 表示尚未拿到结果，此时不提示，避免提示文案与实际范围不符。
 */
const isAdmin = ref<boolean | null>(null);

/** 已绑定的表单（本轮唯一真实可用的绑定项） */
const boundForm = ref<BindingItem | null>(null);

/** 表格/流程占位状态：先固定为空，接入后端后替换为真实数据 */
const boundTable = ref<BindingItem | null>(null);
const boundFlow = ref<BindingItem | null>(null);

/** 从本地读取绑定结果，刷新后依然可见 */
function loadBindings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    boundForm.value = parsed.form ?? null;
    boundTable.value = parsed.table ?? null;
    boundFlow.value = parsed.flow ?? null;
  } catch (error) {
    // 存储内容损坏不应阻断页面渲染，清掉脏数据重新开始即可
    console.error('读取项目配置绑定失败:', error);
    localStorage.removeItem(STORAGE_KEY);
  }
}

/** 持久化绑定结果 */
function saveBindings() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ form: boundForm.value, table: boundTable.value, flow: boundFlow.value })
    );
  } catch (error) {
    console.error('保存项目配置绑定失败:', error);
    message.error('保存失败，请检查浏览器存储权限');
  }
}

/** 表单选择器确认回调；form.id 来自 FormOption，保持 string 类型 */
function handleFormSelected(form: { id: string; name: string; version: number }) {
  boundForm.value = {
    id: form.id,
    name: form.name,
    extra: `v${form.version}`
  };
  saveBindings();
  message.success(`已绑定表单：${form.name}`);
}

/** 解绑表单 */
function handleUnbindForm() {
  boundForm.value = null;
  saveBindings();
  message.success('已解除表单绑定');
}

/** 表格/流程入口暂未开放，明确告知而不是静默无响应 */
function handleNotReady(type: BindType) {
  const label = type === 'table' ? '表格' : '流程';
  message.info(`绑定${label}功能正在开发中，后续版本开放`);
}

/**
 * 拉取当前用户的管理员标记，用于页面上的可见范围提示。
 * 失败时保持 null（不提示），不让提示区成为页面报错的来源。
 */
async function loadAdminFlag() {
  try {
    const res: any = await getFormDesignIsAdmin();
    // request 包装层通常已解出 data，两种结构都兼容
    const value = res?.data ?? res;
    isAdmin.value = value === true || value === 'true';
  } catch (error) {
    console.error('获取表单可见范围身份失败:', error);
    isAdmin.value = null;
  }
}

onMounted(() => {
  loadBindings();
  loadAdminFlag();
});
</script>

<template>
  <div class="project-config-page">
    <div class="page-header">
      <h2 class="page-title">项目配置</h2>
      <p class="page-desc">配置新建项目时使用的表单、表格与流程资源</p>
    </div>

    <!-- 表单可见范围提示：结果由后端判定，前端只负责说明，过滤本身在后端强制生效 -->
    <NAlert v-if="isAdmin === true" type="info" :bordered="false" class="scope-alert">
      当前为管理员，可绑定全部表单
    </NAlert>
    <NAlert v-else-if="isAdmin === false" type="warning" :bordered="false" class="scope-alert">
      仅可绑定本人创建的表单
    </NAlert>

    <div class="config-grid">
      <!-- 绑定表单：本轮唯一完整实现的入口 -->
      <NCard class="config-card" :bordered="false">
        <template #header>
          <div class="card-header">
            <NIcon :component="CreateOutline" class="card-icon" aria-hidden="true" />
            <span class="card-title">绑定表单</span>
          </div>
        </template>

        <div class="card-body">
          <div v-if="boundForm" class="bound-item">
            <div class="bound-item-info">
              <div class="bound-item-name">
                {{ boundForm.name }}
                <NTag v-if="boundForm.extra" size="small" type="info" :bordered="false">
                  {{ boundForm.extra }}
                </NTag>
              </div>
              <div class="bound-item-tip">新建项目时将使用该表单</div>
            </div>
            <NSpace :size="8">
              <NButton size="small" @click="formSelectorVisible = true">更换</NButton>
              <NPopconfirm @positive-click="handleUnbindForm">
                <template #trigger>
                  <NButton size="small" type="error" quaternary>
                    <template #icon>
                      <NIcon :component="CloseOutline" aria-hidden="true" />
                    </template>
                    解绑
                  </NButton>
                </template>
                确定解除该表单的绑定吗？
              </NPopconfirm>
            </NSpace>
          </div>

          <NEmpty v-else description="尚未绑定表单" class="card-empty">
            <template #extra>
              <NButton type="primary" @click="formSelectorVisible = true">
                <template #icon>
                  <NIcon :component="LinkOutline" aria-hidden="true" />
                </template>
                绑定表单
              </NButton>
            </template>
          </NEmpty>
        </div>
      </NCard>

      <!-- 绑定表格：占位 -->
      <NCard class="config-card" :bordered="false">
        <template #header>
          <div class="card-header">
            <NIcon :component="GridOutline" class="card-icon" aria-hidden="true" />
            <span class="card-title">绑定表格</span>
            <NTag size="small" :bordered="false">开发中</NTag>
          </div>
        </template>

        <div class="card-body">
          <NEmpty description="尚未绑定表格" class="card-empty">
            <template #extra>
              <NButton disabled @click="handleNotReady('table')">绑定表格</NButton>
            </template>
          </NEmpty>
        </div>
      </NCard>

      <!-- 绑定流程：占位 -->
      <NCard class="config-card" :bordered="false">
        <template #header>
          <div class="card-header">
            <NIcon :component="GitNetworkOutline" class="card-icon" aria-hidden="true" />
            <span class="card-title">绑定流程</span>
            <NTag size="small" :bordered="false">开发中</NTag>
          </div>
        </template>

        <div class="card-body">
          <NEmpty description="尚未绑定流程" class="card-empty">
            <template #extra>
              <NButton disabled @click="handleNotReady('flow')">绑定流程</NButton>
            </template>
          </NEmpty>
        </div>
      </NCard>
    </div>

    <FormSelectorModal
      :visible="formSelectorVisible"
      :selected-id="boundForm?.id ?? null"
      @update:visible="formSelectorVisible = $event"
      @complete="handleFormSelected"
    />
  </div>
</template>

<style scoped>
.project-config-page {
  padding: 16px;
}

.page-header {
  margin-bottom: 20px;
}

.page-title {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1);
  margin: 0;
}

.page-desc {
  margin: 6px 0 0;
  font-size: 13px;
  color: var(--text-3);
}

.scope-alert {
  margin-bottom: 16px;
  border-radius: 6px;
}

.config-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
  gap: 16px;
}

.config-card {
  border-radius: 8px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
}

.card-header {
  display: flex;
  align-items: center;
  gap: 8px;
}

.card-icon {
  font-size: 18px;
  color: rgb(var(--primary-color));
}

.card-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
}

.card-body {
  min-height: 120px;
}

.card-empty {
  padding: 24px 0;
}

.bound-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px;
  border: 1px solid rgb(var(--primary-color) / 0.06);
  border-radius: 6px;
  background: #f7fbff;
}

.bound-item-name {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
}

.bound-item-tip {
  margin-top: 6px;
  font-size: 12px;
  color: var(--text-3);
}
</style>
