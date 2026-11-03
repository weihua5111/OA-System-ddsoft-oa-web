<script setup lang="ts">
/**
 * 外部匿名发起流程页（新建流程 URL 的落地页）
 *
 * 20261102-新增，闭环这条链路：
 *   流程定义列表 externalUse 列勾选「外部使用」→ 开关下方显示新建流程 URL
 *   → 外部用户在新标签**未登录**打开 → 填标题/姓名/电话 → 提交 → 后台以 guest
 *   发起人创建流程实例 → 页面回显受理号。
 *
 * 访问口径（为什么这个页面能被匿名打开，改任何一条都会让它重新变成 404/踢登录）：
 *   1) 路由：router/routes/builtin.ts 的 WORKFLOW_EXTERNAL_ANON_START_ROUTE，
 *      path `/workflow/workflow/external/start`，component `layout.blank$view.…`
 *      —— 必须是 builtin 常量路由，否则未登录时动态路由还没注册就命中 not-found；
 *      必须 layout.blank，外部页不该带系统侧边栏/顶栏/页签。
 *   2) 守卫：router/guard/route.ts 的 isPublicFreeAccessPath 按这一条**精确 path**
 *      免登录放行（只放这一条，不放前缀，避免外部任务首页被顺带放开）。
 *   3) 后端：ExternalUseController 的 GET /anon/apply、POST /anon/start 逐方法
 *      `@SaIgnore`（不加 security.excludes 前缀），准入条件由服务层兜：
 *      流程存在 + fe_wf_model.external_use = 1。
 *
 * 安全约束（不要在这里放宽）：
 *   - 只提交 procId / title / applicantName / applicantPhone 四个字段。
 *     匿名通道后端会整体丢弃 variables、loginName、businessKey，发起人固定 guest，
 *     防止外部访客注入流程变量操纵网关分支与审批人解析。
 *   - 后端对文本做了长度收敛（标题 200、姓名 64、电话 32），前端 maxlength 与之对齐，
 *     避免超长直接被数据库打回。
 *   - 未开启外部使用 / 流程不存在 → 后端返回业务失败，这里渲染「链接无效」提示，
 *     不暴露内部实现细节。
 */
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { NAlert, NButton, NCard, NInput, NSpin } from 'naive-ui';
import { fetchAnonExternalApply, fetchAnonExternalStart } from '@/service/api/workflow';
import type { AnonExternalApplyResp } from '@/service/api/workflow';

defineOptions({ name: 'WorkflowExternalAnonStart' });

const route = useRoute();

/** URL 上的流程标识：既可能是 Flowable procdef id，也可能是流程定义列表行的模型 id，后端两种都认 */
const procId = computed(() => String(route.query.procId ?? '').trim());

const loading = ref(false);
/** 申请步骤信息；null 表示还没成功取到（加载中或链接无效） */
const applyInfo = ref<AnonExternalApplyResp | null>(null);
/** 读取失败的原因（链接无效 / 未开启外部使用 / 网络异常），非空即整页降级为提示态 */
const loadError = ref('');

const submitting = ref(false);
const submitError = ref('');
/** 提交成功后的受理号，非空即切到成功态 */
const instId = ref('');

const title = ref('');
const applicantName = ref('');
const applicantPhone = ref('');

/** 标题必填才允许提交（与后端「申请标题不能为空」同口径，少一次无谓的 400 往返） */
const canSubmit = computed(() => Boolean(procId.value) && title.value.trim().length > 0 && !submitting.value);

async function loadApplyStep() {
  if (!procId.value) {
    loadError.value = '链接不完整：缺少流程标识（procId）';
    return;
  }
  loading.value = true;
  loadError.value = '';
  try {
    const { data, error } = await fetchAnonExternalApply(procId.value);
    if (error || !data) {
      loadError.value = error?.message || '该流程链接无效或外部使用已关闭';
      return;
    }
    applyInfo.value = data;
  } catch (e: any) {
    loadError.value = e?.message || '加载失败，请稍后重试';
  } finally {
    loading.value = false;
  }
}

async function handleSubmit() {
  if (!canSubmit.value) return;
  submitting.value = true;
  submitError.value = '';
  try {
    const { data, error } = await fetchAnonExternalStart({
      procId: procId.value,
      title: title.value.trim(),
      applicantName: applicantName.value.trim() || undefined,
      applicantPhone: applicantPhone.value.trim() || undefined
    });
    if (error || !data) {
      submitError.value = error?.message || '提交失败，请稍后重试';
      return;
    }
    instId.value = data.instId || data.processInstanceId || '';
  } catch (e: any) {
    submitError.value = e?.message || '提交失败，请稍后重试';
  } finally {
    submitting.value = false;
  }
}

/** 再发起一条：只清表单，申请步骤信息无需重新拉取 */
function handleRestart() {
  instId.value = '';
  submitError.value = '';
  title.value = '';
  applicantName.value = '';
  applicantPhone.value = '';
}

onMounted(loadApplyStep);
</script>

<template>
  <div class="anon-start-page">
    <NCard class="anon-start-card" :bordered="false">
      <NSpin :show="loading">
        <!-- 链接无效 / 流程未开启外部使用：整页只留一条提示，不渲染表单 -->
        <NAlert v-if="loadError" type="warning" title="无法发起" :show-icon="true">
          {{ loadError }}
        </NAlert>

        <!-- 提交成功：回显受理号，外部用户凭它联系办理进度 -->
        <div v-else-if="instId" class="anon-start-result">
          <div class="result-title">提交成功</div>
          <div class="result-label">受理号</div>
          <div class="result-value">{{ instId }}</div>
          <p class="result-tip">请保留受理号，后续可凭它向办理部门查询进度。</p>
          <NButton type="primary" @click="handleRestart">再发起一条</NButton>
        </div>

        <!-- 正常发起态 -->
        <template v-else>
          <h2 class="page-title">{{ applyInfo?.procName || '新建流程' }}</h2>
          <p v-if="applyInfo?.firstStepName" class="page-subtitle">首个办理环节：{{ applyInfo.firstStepName }}</p>

          <div class="form-item">
            <label class="form-label">
              <span class="required">*</span>
              申请标题
            </label>
            <NInput
              v-model:value="title"
              placeholder="请输入申请标题"
              maxlength="200"
              show-count
              clearable
              @keyup.enter="handleSubmit"
            />
          </div>

          <div class="form-item">
            <label class="form-label">申请人姓名</label>
            <NInput v-model:value="applicantName" placeholder="选填" maxlength="64" clearable />
          </div>

          <div class="form-item">
            <label class="form-label">联系电话</label>
            <NInput v-model:value="applicantPhone" placeholder="选填" maxlength="32" clearable />
          </div>

          <NAlert v-if="submitError" type="error" class="form-error">{{ submitError }}</NAlert>

          <NButton block type="primary" size="large" :loading="submitting" :disabled="!canSubmit" @click="handleSubmit">
            提交申请
          </NButton>
        </template>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.anon-start-page {
  min-height: 100vh;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 48px 16px;
  background: #f5f7fa;
  box-sizing: border-box;
}

.anon-start-card {
  width: 100%;
  max-width: 520px;
  border-radius: 12px;
  box-shadow: 0 2px 12px rgb(0 0 0 / 8%);
}

.page-title {
  margin: 0 0 4px;
  font-size: 20px;
  font-weight: 600;
  color: #1f2329;
}

.page-subtitle {
  margin: 0 0 24px;
  font-size: 13px;
  color: #8a919f;
}

.form-item {
  margin-bottom: 18px;
}

.form-label {
  display: block;
  margin-bottom: 6px;
  font-size: 14px;
  color: #4e5969;
}

.required {
  color: #d03050;
  margin-right: 2px;
}

.form-error {
  margin-bottom: 16px;
}

.anon-start-result {
  text-align: center;
  padding: 12px 0 4px;
}

.result-title {
  font-size: 18px;
  font-weight: 600;
  color: #18a058;
  margin-bottom: 16px;
}

.result-label {
  font-size: 13px;
  color: #8a919f;
}

.result-value {
  font-size: 22px;
  font-weight: 600;
  color: #1f2329;
  margin: 4px 0 12px;
  word-break: break-all;
}

.result-tip {
  font-size: 13px;
  color: #8a919f;
  margin: 0 0 20px;
}
</style>
