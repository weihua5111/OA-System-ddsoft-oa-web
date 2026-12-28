<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 单段表单设计器：包装项目全局 FcDesigner，按 serviceId + formType 加载/保存一段表单。
 *
 * 真实后端契约见 FeRsvFormDef：formContent 存 rule JSON、formOption 存 options JSON，
 * 两者分开存是因为「改下拉选项」不应让表单版本号递增（否则历史订单表单版本失效）。
 * 保存时若 formContent 与当前不同，后端自动 insert 新版本（旧版本原样保留给存量订单还原），
 * 前端不传 version——这是手册 P4-30「保存时版本号+1」的真正落地方式。
 *
 * 装载规则抄 dataForm.vue 的 applyContentToDesigner：fc-designer 的 dragRuleList 是异步注册的，
 * 必须在它就绪后才 setRule，否则画布渲染出空配置（但 getJson 能读出 rule，极难排查）。
 */
import { nextTick, onMounted, ref, watch } from 'vue';
import { NButton, NCard, NEmpty, NPopconfirm, NSpace, NTag, useMessage } from 'naive-ui';
import { formDefApi } from '@/service/api/reservation';
import { usePortalText } from '@/hooks/reservation';

const props = defineProps<{
  serviceId: number | null;
  formType: 'apply' | 'service' | 'review';
  formTypeName: string;
}>();

const { t } = usePortalText();

const message = useMessage();
// FcDesigner 是全局组件，其方法（setRule/getJson/setOption/getOptionsJson/dragRuleList）不在 TS 类型里
const designerRef = ref<Record<string, any> | null>(null);
const loading = ref(false);
const saving = ref(false);
const current = ref<Api.Reservation.FormDef | null>(null);

function safeParse<T>(s: string | undefined, fallback: T): T {
  if (!s) return fallback;
  try {
    return JSON.parse(s) as T;
  } catch {
    return fallback;
  }
}

/**
 * 把后端存的 rule/options 灌回设计器。dragRuleList 就绪判定 + 双重 setRule 是避免画布空白的关键。
 */
function applyToDesigner(content: string | undefined, option: string | undefined) {
  const designer = designerRef.value;
  if (!designer || typeof designer.setRule !== 'function') return;
  const ruleArr = safeParse<unknown[]>(content, []);
  const optObj = safeParse<Record<string, unknown>>(option, {});
  const tryApply = (retries: number) => {
    const dragRuleList = designer.dragRuleList;
    const ready = dragRuleList && typeof dragRuleList === 'object' && Object.keys(dragRuleList).length > 0;
    if (ready) {
      designer.setRule(ruleArr);
      if (typeof designer.setOption === 'function') designer.setOption(optObj);
      // 二次 setRule：强制画布 vuedraggable 重新挂载，解决「保存后切版本再切回显示空」的边界
      setTimeout(() => {
        if (typeof designer.setRule === 'function') {
          designer.setRule([]);
          nextTick(() => designer.setRule(ruleArr));
        }
      }, 50);
    } else if (retries > 0) {
      setTimeout(() => tryApply(retries - 1), 100);
    } else {
      designer.setRule(ruleArr);
    }
  };
  tryApply(20); // 最多重试 20 次 × 100ms = 2 秒
}

async function load() {
  if (!props.serviceId) {
    current.value = null;
    return;
  }
  loading.value = true;
  try {
    const res = await formDefApi.getByType(props.serviceId, props.formType);
    current.value = res.data ?? null;
    await nextTick();
    applyToDesigner(current.value?.formContent, current.value?.formOption);
  } catch (e) {
    // 20261228-chenweihua：补 catch，真实接口 reject 时不再冒出未处理异常
    // eslint-disable-next-line no-console
    console.error('[FormDesigner] load failed:', e);
    current.value = null;
  } finally {
    loading.value = false;
  }
}

async function save() {
  if (!props.serviceId) {
    message.warning(t('action', 'select_service_first'));
    return;
  }
  if (saving.value) return;
  saving.value = true;
  try {
    // 20261009-audit：先等一次渲染再取设计器。
    // serviceId 与 FcDesigner 是 v-if / v-else 同源的，正常点击时设计器必然已挂载；
    // 但「切服务的同一 tick 内点了保存」会取到空引用，此时应当放弃本次提交，
    // 而不是往下走 designer.getJson 抛 TypeError（表现为一次 Uncaught (in promise)）。
    await nextTick();
    const designer = designerRef.value;
    if (!designer) return;
    // getJson 返回 rule 数组的 JSON 字符串；getOptionsJson 返回 options JSON
    const formContent = designer.getJson ? designer.getJson() : '[]';
    const formOption = designer.getOptionsJson ? designer.getOptionsJson() : '{}';
    const payload: Record<string, unknown> = {
      id: current.value?.id,
      serviceId: props.serviceId,
      formType: props.formType,
      formName: current.value?.formName || `${props.formTypeName}`,
      formContent,
      formOption
    };
    const res = await formDefApi.save(payload);
    if (!res.error) {
      message.success(t('action', 'saved_version_note'));
      await load();
    } else {
      message.error(t('action', 'save_failed'));
    }
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('[FormDesigner] save failed:', e);
    message.error(t('action', 'save_failed'));
  } finally {
    saving.value = false;
  }
}

async function removeForm() {
  if (!current.value?.id) return;
  try {
    const res = await formDefApi.remove(current.value.id);
    if (!res.error) {
      message.success(t('action', 'deleted_tip'));
      current.value = null;
      applyToDesigner('[]', '{}');
    } else {
      message.error((res.error as Error).message || '删除失败');
    }
  } catch (e) {
    // 20261228-chenweihua：补 try/catch，真实后端业务错误 reject 时给出提示而不是静默
    // eslint-disable-next-line no-console
    console.error('[FormDesigner] remove failed:', e);
    message.error((e as Error)?.message || '删除失败');
  }
}

onMounted(load);
// 切服务或切段时重新加载；formType 在实例内恒定，这里主要响应 serviceId 变化
watch(
  () => [props.serviceId, props.formType],
  () => load()
);
</script>

<template>
  <NCard size="small" :title="formTypeName">
    <template #header-extra>
      <NSpace size="small" align="center">
        <NTag v-if="current?.version" :bordered="false" type="info">
          {{ t('action', 'current_version') }} V{{ current.version }}
        </NTag>
        <NButton type="primary" size="small" :loading="saving" @click="save">{{ t('action', 'save') }}</NButton>
        <NPopconfirm v-if="current?.id" @positive-click="removeForm">
          <template #trigger>
            <NButton size="small" quaternary type="error">{{ t('action', 'delete') }}</NButton>
          </template>
          {{ t('nav', 'f_confirm_delete_form') }}
        </NPopconfirm>
      </NSpace>
    </template>

    <NEmpty v-if="!serviceId" :description="t('action', 'select_service_first')" />
    <div v-else class="fd-designer">
      <FcDesigner
        ref="designerRef"
        :config="{ exitConfirm: false, showSaveBtn: false, showPreviewBtn: true, showInputData: false }"
      />
    </div>
  </NCard>
</template>

<style scoped>
.fd-designer {
  height: calc(100vh - 240px);
  background: var(--surface-bg-color);
}
</style>
