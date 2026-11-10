<script setup lang="ts">
/**
 * OKR · 计划表单（新建与编辑共用）
 *
 * 开发时间：2026-11-10 作者：chenweihua
 *
 * 【这一层是什么】五级结构 周期 → 目标 → KR → 计划 → 任务，计划是「怎么干」的中间层：
 * 一条 KR 下可以拆多条计划（各有自己的时间窗口与负责人），每条计划下必须至少一个支撑任务。
 * 「至少一个任务」由后端在同一事务里校验，本组件也前置拦一次 ——
 * 不是为了少一次网络往返，而是让人在填表当下就知道缺什么，而不是提交后看到 500。
 *
 * 【为什么不自己发请求】模块约定：表单组件只 emit，写接口由页面调用，
 * 成功后动作（提示 + store.notifyWritten 触发全页重取）集中在页面，两处入口不会分叉。
 *
 * 【任务行只提供标题】任务的起止日期、负责人属于协同任务域（`collab_task`），
 * OKR 侧只读不回写（v3.1 §2 红线）。这里创建时只给标题，
 * 后端委托任务域建任务并回填 `fe_okr_task_link.plan_id`，其余字段走任务域默认值。
 */
import { computed, reactive, ref, watch } from 'vue';
import type { UploadFileInfo } from 'naive-ui';
import FileUpload from '@/components/custom/file-upload.vue';
import OkrWriteDrawer from '@/views/okr/components/OkrWriteDrawer.vue';
import { useOkrUserOptions } from '@/views/okr/composables/useOkrUserOptions';
import { serializeAttachments, toUploadFileList } from '@/views/okr/utils/attach';
import { notifyWarn } from '@/views/okr/utils/notify';
import type { OkrPlan, OkrPlanCmd } from '@/types/api/okr';

const props = withDefaults(
  defineProps<{
    show: boolean;
    title?: string;
    submitting?: boolean;
    /** 可挂载计划的关键结果（label 已带上所属目标，避免同名 KR 分不清） */
    krOptions?: { label: string; value: string }[];
    /** 预选 KR：从 KR 详情页进来时带上 */
    defaultKrId?: string | null;
    /** 传入即为编辑，按这条计划预填 */
    plan?: OkrPlan | null;
  }>(),
  { title: '新建计划', submitting: false, krOptions: () => [], defaultKrId: null, plan: null }
);

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'submit', payload: OkrPlanCmd): void;
}>();

const users = useOkrUserOptions();

/** 支撑任务行：编辑态不展示（任务增删在 KR 详情的计划面板里做，避免一个弹框两套写路径） */
const taskRows = ref<{ title: string }[]>([{ title: '' }]);

/**
 * 计划附件（20261110-chenweihua：四级附件）。
 * 与目标/KR 同一口径：提交时总是回传完整数组，`'[]'` 就是「删光了、请清空」，
 * 这样后端 `cmd.getAttachJson() != null` 的判空覆盖才能既保住没动过的附件、又支持清空。
 */
const attachFiles = ref<UploadFileInfo[]>([]);

const form = reactive({
  krId: null as string | null,
  title: '',
  description: '',
  startDate: '',
  endDate: '',
  ownerId: null as string | null
});

const isEdit = computed(() => props.plan !== null);

const userOptions = computed(() => users.options.value);

/** 日期窗口校验：只有一头为空是合法的（计划可只做单侧约束），两头都有才比大小 */
const dateHint = computed(() =>
  form.startDate && form.endDate && form.startDate > form.endDate ? '开始日期不能晚于结束日期' : ''
);

function addTask(): void {
  taskRows.value.push({ title: '' });
}

function removeTask(index: number): void {
  taskRows.value.splice(index, 1);
}

/** 打开时预填：编辑取 plan，新建清空并带入预选 KR */
watch(
  () => props.show,
  visible => {
    if (!visible) return;
    users.load();
    const plan = props.plan;
    if (plan) {
      form.krId = plan.krId;
      form.title = plan.title;
      form.description = plan.description ?? '';
      form.startDate = plan.startDate ?? '';
      form.endDate = plan.endDate ?? '';
      form.ownerId = plan.ownerId;
      attachFiles.value = toUploadFileList(plan.attachJson);
      return;
    }
    form.krId = props.krOptions.length === 1 ? props.krOptions[0].value : props.defaultKrId;
    form.title = '';
    form.description = '';
    form.startDate = '';
    form.endDate = '';
    form.ownerId = null;
    taskRows.value = [{ title: '' }];
    attachFiles.value = [];
  }
);

function submit(): void {
  if (!form.title.trim()) {
    notifyWarn('请填写计划名称');
    return;
  }
  if (!form.krId) {
    notifyWarn('请选择所属关键结果');
    return;
  }
  if (dateHint.value) {
    notifyWarn(dateHint.value);
    return;
  }
  const tasks = taskRows.value.map(item => item.title.trim()).filter(Boolean);
  // 🔴 新建计划必须至少一个支撑任务（与后端 `PlanApplicationService.create` 同口径）
  if (!isEdit.value && !tasks.length) {
    notifyWarn('每条计划至少需要一个支撑任务');
    return;
  }
  const owner = userOptions.value.find(item => item.value === form.ownerId);
  emit('submit', {
    id: props.plan?.planId,
    krId: form.krId,
    title: form.title.trim(),
    description: form.description.trim() || undefined,
    startDate: form.startDate || undefined,
    endDate: form.endDate || undefined,
    ownerId: form.ownerId ?? undefined,
    deptId: owner?.deptId ?? undefined,
    attachJson: serializeAttachments(attachFiles.value),
    tasks: isEdit.value ? undefined : tasks.map(title => ({ title }))
  });
}
</script>

<template>
  <OkrWriteDrawer
    mode="modal"
    width="720px"
    :show="show"
    :title="title"
    :submitting="submitting"
    @update:show="emit('update:show', $event)"
    @submit="submit"
  >
    <NForm label-placement="left" label-width="96" :show-feedback="false">
      <NGrid :cols="2" :x-gap="16" :y-gap="12">
        <NGridItem :span="2">
          <NFormItem label="计划名称">
            <NInput :value="form.title" placeholder="如「华东区域拓展计划」" @update:value="form.title = $event" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="所属 KR">
            <!-- 编辑态后端 update 不覆盖 krId，换归属只能删了重建，故只读展示 -->
            <p v-if="isEdit" class="okr-plan-form__static">
              {{ props.krOptions.find(item => item.value === form.krId)?.label ?? form.krId }}
            </p>
            <NSelect
              v-else
              :value="form.krId"
              :options="krOptions"
              filterable
              placeholder="必填：为该 KR 拆一条计划"
              @update:value="form.krId = $event"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="负责人">
            <NSelect
              :value="form.ownerId"
              :options="userOptions"
              filterable
              clearable
              placeholder="缺省沿用 KR 负责人"
              @update:value="form.ownerId = $event"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="开始日期">
            <NDatePicker
              :formatted-value="form.startDate || null"
              type="date"
              value-format="yyyy-MM-dd"
              clearable
              class="okr-plan-form__field"
              @update:formatted-value="form.startDate = $event ?? ''"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="结束日期">
            <NDatePicker
              :formatted-value="form.endDate || null"
              type="date"
              value-format="yyyy-MM-dd"
              clearable
              class="okr-plan-form__field"
              @update:formatted-value="form.endDate = $event ?? ''"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem :span="2">
          <NFormItem label="计划说明">
            <NInput
              :value="form.description"
              type="textarea"
              :rows="2"
              placeholder="怎么做、范围与验收口径（选填）"
              @update:value="form.description = $event"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem :span="2">
          <!-- 20261110-chenweihua：四级附件（方案文档的落地依据、验收材料等挂这一层） -->
          <NFormItem label="附件（最多 3 个）">
            <FileUpload :file-list="attachFiles" :max="3" @update:file-list="attachFiles = $event" />
          </NFormItem>
        </NGridItem>
      </NGrid>

      <p v-if="dateHint" class="okr-plan-form__warn">{{ dateHint }}</p>

      <!-- 支撑任务：新建必填 ≥1，编辑态由 KR 详情的计划面板负责增删 -->
      <section v-if="!isEdit" class="okr-plan-form__tasks">
        <div v-for="(_, index) in taskRows" :key="index" class="okr-plan-form__task-row">
          <span class="okr-plan-form__task-no">{{ index + 1 }}</span>
          <NInput
            :value="taskRows[index].title"
            placeholder="支撑任务标题，如「新客户拜访」"
            @update:value="taskRows[index].title = $event"
          />
          <NButton v-if="taskRows.length > 1" size="small" quaternary @click="removeTask(index)">删除</NButton>
        </div>
        <NButton size="small" dashed block @click="addTask">+ 再加一个任务</NButton>
      </section>

      <p class="okr-plan-form__foot">
        计划状态由其下任务自动汇总（全部完成=已完成，有超期未完成=已超期），界面不提供手工改状态。
      </p>
    </NForm>
  </OkrWriteDrawer>
</template>

<style scoped>
.okr-plan-form__static {
  margin: 0;
  font-size: 13px;
  color: var(--okr-text-secondary);
}

.okr-plan-form__field {
  width: 100%;
}

.okr-plan-form__warn {
  margin: 0 0 var(--okr-space-field);
  font-size: 12px;
  color: var(--okr-warning);
}

.okr-plan-form__tasks {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-field);
  margin-top: var(--okr-space-gap);
}

.okr-plan-form__task-row {
  display: flex;
  align-items: center;
  gap: var(--okr-space-inline);
}

.okr-plan-form__task-no {
  flex-shrink: 0;
  width: 20px;
  font-size: 12px;
  color: var(--okr-text-tertiary);
  text-align: right;
}

.okr-plan-form__foot {
  margin: var(--okr-space-gap) 0 0;
  font-size: 12px;
  color: var(--okr-text-tertiary);
}
</style>
