<script setup lang="ts">
/**
 * 任务配置中心（P2-01 自定义字段 / P2-02 状态工作流 / P2-05 标签 / P2-06 任务集 /
 * P2-12 自动化 / P2-03 模板 / P2-15 收集表单）
 */
import { h, onMounted, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NForm,
  NFormItem,
  NInput,
  NModal,
  NSelect,
  NSpace,
  NSwitch,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import {
  deleteAutomation,
  deleteFieldDef,
  deleteForm,
  deleteTag,
  deleteTaskSet,
  deleteTemplate,
  fetchAutomations,
  fetchFieldDefs,
  fetchForms,
  fetchStatusConfig,
  fetchTags,
  fetchTaskSets,
  fetchTemplates,
  instantiateTemplate,
  saveAutomation,
  saveFieldDef,
  saveForm,
  saveStatusConfig,
  saveTag,
  saveTaskSet
} from '@/service/api/collab-task';
import { useAuth } from '@/hooks/business/auth';
import type { TaskAutomation, TaskFieldDef, TaskForm, TaskStatusConfig, TaskTag } from '@/types/api/collab-task';
import { TASK_PERMS } from '@/views/collab-task/perms';

defineOptions({ name: 'CollabTaskConfig' });

const message = useMessage();
const { hasAuth } = useAuth();
const canEdit = hasAuth(TASK_PERMS.update.code);

/* ---- 自定义字段 ---- */
const fields = ref<TaskFieldDef[]>([]);
const showField = ref(false);
const fieldForm = ref<TaskFieldDef>({ fieldKey: '', fieldName: '', fieldType: 'text', required: 0, options: '[]' });

async function loadFields() {
  fields.value = (await fetchFieldDefs()).data;
}
function openField(f?: TaskFieldDef) {
  fieldForm.value = f ? { ...f } : { fieldKey: '', fieldName: '', fieldType: 'text', required: 0, options: '[]' };
  showField.value = true;
}
async function saveField() {
  await saveFieldDef(fieldForm.value);
  showField.value = false;
  loadFields();
}

/* ---- 状态工作流 ---- */
const statusConfigs = ref<TaskStatusConfig[]>([]);
const showStatus = ref(false);
const statusJson = ref('');

async function loadStatus() {
  statusConfigs.value = (await fetchStatusConfig('0')).data;
}
function openStatus() {
  statusJson.value = JSON.stringify(
    statusConfigs.value.length
      ? statusConfigs.value
      : [
          { statusCode: 1, statusName: '草稿', transitions: '2,8,9', sortOrder: 1 },
          { statusCode: 2, statusName: '待开始', transitions: '3,8,9', sortOrder: 2 },
          { statusCode: 3, statusName: '进行中', transitions: '4,7,8,9', sortOrder: 3 },
          { statusCode: 4, statusName: '待提交', transitions: '5,3,9', sortOrder: 4 },
          { statusCode: 5, statusName: '待验收', transitions: '6,3,9', sortOrder: 5 },
          { statusCode: 6, statusName: '已完成', transitions: '3', sortOrder: 6 },
          { statusCode: 7, statusName: '已暂停', transitions: '3,9', sortOrder: 7 },
          { statusCode: 8, statusName: '已取消', transitions: '', sortOrder: 8 },
          { statusCode: 9, statusName: '已结束', transitions: '', sortOrder: 9 }
        ],
    null,
    2
  );
  showStatus.value = true;
}
async function saveStatus() {
  try {
    const configs = JSON.parse(statusJson.value) as TaskStatusConfig[];
    await saveStatusConfig(configs.map(c => ({ ...c, projectId: '0' })));
    showStatus.value = false;
    loadStatus();
  } catch {
    message.error('JSON 格式不合法');
  }
}

/* ---- 标签 ---- */
const tags = ref<TaskTag[]>([]);
const showTag = ref(false);
const tagForm = ref<TaskTag>({ name: '', color: '#2080f0' });

async function loadTags() {
  tags.value = (await fetchTags()).data;
}
async function saveTagItem() {
  await saveTag(tagForm.value);
  showTag.value = false;
  loadTags();
}

/* ---- 任务集 ---- */
const sets = ref<{ id?: string; projectId: string; name: string }[]>([]);
const showSet = ref(false);
const setForm = ref({ projectId: '', name: '' });

async function loadSets() {
  sets.value = (await fetchTaskSets()).data;
}
async function saveSetItem() {
  await saveTaskSet(setForm.value);
  showSet.value = false;
  loadSets();
}

/* ---- 自动化 ---- */
const automations = ref<TaskAutomation[]>([]);
const showAuto = ref(false);
const autoForm = ref<TaskAutomation>({
  name: '',
  triggerType: 'status_change',
  triggerConfig: '{"to": 5}',
  actionType: 'notify',
  actionConfig: '{"title": "待验收提醒", "content": "有任务进入待验收，请及时处理"}'
});

async function loadAutomations() {
  automations.value = (await fetchAutomations()).data;
}
async function saveAuto() {
  await saveAutomation(autoForm.value);
  showAuto.value = false;
  loadAutomations();
}

/* ---- 模板 ---- */
const templates = ref<{ id?: string; name: string; description?: string; createTime?: string }[]>([]);
async function loadTemplates() {
  templates.value = (await fetchTemplates()).data;
}
async function useTemplate(id: string) {
  await instantiateTemplate(id);
}

/* ---- 收集表单 ---- */
const forms = ref<TaskForm[]>([]);
const showForm = ref(false);
const formForm = ref<TaskForm>({ name: '', projectId: '' });

async function loadForms() {
  forms.value = (await fetchForms()).data;
}
async function saveFormItem() {
  await saveForm(formForm.value);
  showForm.value = false;
  loadForms();
}

onMounted(() => {
  loadFields();
  loadStatus();
  loadTags();
  loadSets();
  loadAutomations();
  loadTemplates();
  loadForms();
});
</script>

<template>
  <div>
    <NCard size="small" :bordered="true" title="任务配置中心">
      <NTabs type="line" animated>
        <!-- 自定义字段 -->
        <NTabPane name="field" tab="自定义字段">
          <NSpace justify="end" style="margin-bottom: 8px">
            <NButton v-if="canEdit" size="small" type="primary" secondary @click="openField()">新增字段</NButton>
          </NSpace>
          <NDataTable
            :columns="[
              { title: '标识', key: 'fieldKey', width: 140 },
              { title: '名称', key: 'fieldName', width: 140 },
              { title: '类型', key: 'fieldType', width: 90 },
              {
                title: '必填',
                key: 'required',
                width: 70,
                render: (r: TaskFieldDef) => (r.required === 1 ? '是' : '否')
              },
              { title: '选项', key: 'options', ellipsis: { tooltip: true } },
              {
                title: '操作',
                key: 'op',
                width: 120,
                render: (r: TaskFieldDef) =>
                  canEdit
                    ? h(
                        NSpace,
                        { size: 4 },
                        {
                          default: () => [
                            h(
                              NButton,
                              { size: 'tiny', text: true, type: 'primary', onClick: () => openField(r) },
                              { default: () => '编辑' }
                            ),
                            h(
                              NButton,
                              {
                                size: 'tiny',
                                text: true,
                                type: 'error',
                                onClick: () => deleteFieldDef(r.id!).then(loadFields)
                              },
                              { default: () => '删除' }
                            )
                          ]
                        }
                      )
                    : '-'
              }
            ]"
            :data="fields"
            :row-key="(r: TaskFieldDef) => r.id || r.fieldKey"
            :pagination="false"
            size="small"
          />
        </NTabPane>

        <!-- 状态工作流 -->
        <NTabPane name="status" tab="状态工作流">
          <NSpace justify="space-between" style="margin-bottom: 8px">
            <NTag size="small" :bordered="false">默认模板（project_id=0）；项目级配置可在项目内覆盖</NTag>
            <NButton v-if="canEdit" size="small" type="primary" secondary @click="openStatus">编辑配置</NButton>
          </NSpace>
          <NDataTable
            :columns="[
              { title: '状态码', key: 'statusCode', width: 80 },
              { title: '名称', key: 'statusName', width: 120 },
              { title: '允许流转到', key: 'transitions' },
              { title: '排序', key: 'sortOrder', width: 70 }
            ]"
            :data="statusConfigs"
            :row-key="(r: TaskStatusConfig) => r.statusCode"
            :pagination="false"
            size="small"
          />
          <NEmpty
            v-if="!statusConfigs.length"
            description="未配置自定义工作流，使用默认 9 态状态机"
            style="padding: 24px 0"
          />
        </NTabPane>

        <!-- 标签 -->
        <NTabPane name="tag" tab="标签字典">
          <NSpace justify="end" style="margin-bottom: 8px">
            <NButton v-if="canEdit" size="small" type="primary" secondary @click="showTag = true">新增标签</NButton>
          </NSpace>
          <NDataTable
            :columns="[
              { title: '名称', key: 'name', width: 160 },
              {
                title: '颜色',
                key: 'color',
                width: 100,
                render: (r: TaskTag) => h('span', { style: `color:${r.color}` }, r.color)
              },
              { title: '使用次数', key: 'useCount', width: 90 },
              {
                title: '操作',
                key: 'op',
                width: 80,
                render: (r: TaskTag) =>
                  canEdit
                    ? h(
                        NButton,
                        { size: 'tiny', text: true, type: 'error', onClick: () => deleteTag(r.id!).then(loadTags) },
                        { default: () => '删除' }
                      )
                    : '-'
              }
            ]"
            :data="tags"
            :row-key="(r: TaskTag) => r.id || r.name"
            :pagination="false"
            size="small"
          />
        </NTabPane>

        <!-- 任务集 -->
        <NTabPane name="set" tab="任务集">
          <NSpace justify="end" style="margin-bottom: 8px">
            <NButton v-if="canEdit" size="small" type="primary" secondary @click="showSet = true">新增任务集</NButton>
          </NSpace>
          <NDataTable
            :columns="[
              { title: '名称', key: 'name' },
              { title: '项目ID', key: 'projectId', width: 140 },
              {
                title: '操作',
                key: 'op',
                width: 80,
                render: (r: { id?: string }) =>
                  canEdit
                    ? h(
                        NButton,
                        { size: 'tiny', text: true, type: 'error', onClick: () => deleteTaskSet(r.id!).then(loadSets) },
                        { default: () => '删除' }
                      )
                    : '-'
              }
            ]"
            :data="sets"
            :row-key="(r: { id?: string }) => r.id || ''"
            :pagination="false"
            size="small"
          />
        </NTabPane>

        <!-- 自动化 -->
        <NTabPane name="auto" tab="自动化规则">
          <NSpace justify="end" style="margin-bottom: 8px">
            <NButton v-if="canEdit" size="small" type="primary" secondary @click="showAuto = true">新增规则</NButton>
          </NSpace>
          <NDataTable
            :columns="[
              { title: '名称', key: 'name', width: 160 },
              { title: '触发器', key: 'triggerType', width: 120 },
              { title: '触发条件', key: 'triggerConfig', ellipsis: { tooltip: true } },
              { title: '动作', key: 'actionType', width: 110 },
              { title: '动作配置', key: 'actionConfig', ellipsis: { tooltip: true } },
              {
                title: '启用',
                key: 'enabled',
                width: 70,
                render: (r: TaskAutomation) => (r.enabled === 1 ? '是' : '否')
              },
              {
                title: '操作',
                key: 'op',
                width: 80,
                render: (r: TaskAutomation) =>
                  canEdit
                    ? h(
                        NButton,
                        {
                          size: 'tiny',
                          text: true,
                          type: 'error',
                          onClick: () => deleteAutomation(r.id!).then(loadAutomations)
                        },
                        { default: () => '删除' }
                      )
                    : '-'
              }
            ]"
            :data="automations"
            :row-key="(r: TaskAutomation) => r.id || r.name"
            :pagination="false"
            size="small"
          />
        </NTabPane>

        <!-- 模板 -->
        <NTabPane name="tpl" tab="任务模板">
          <NDataTable
            :columns="[
              { title: '名称', key: 'name', width: 180 },
              { title: '描述', key: 'description', ellipsis: { tooltip: true } },
              { title: '创建时间', key: 'createTime', width: 160 },
              {
                title: '操作',
                key: 'op',
                width: 140,
                render: (r: { id?: string }) =>
                  h(
                    NSpace,
                    { size: 4 },
                    {
                      default: () => [
                        h(
                          NButton,
                          { size: 'tiny', text: true, type: 'primary', onClick: () => useTemplate(r.id!) },
                          { default: () => '使用' }
                        ),
                        canEdit
                          ? h(
                              NButton,
                              {
                                size: 'tiny',
                                text: true,
                                type: 'error',
                                onClick: () => deleteTemplate(r.id!).then(loadTemplates)
                              },
                              { default: () => '删除' }
                            )
                          : null
                      ]
                    }
                  )
              }
            ]"
            :data="templates"
            :row-key="(r: { id?: string }) => r.id || ''"
            :pagination="false"
            size="small"
          />
          <NEmpty
            v-if="!templates.length"
            description="暂无模板：在任务列表「复制」旁可保存为模板"
            style="padding: 24px 0"
          />
        </NTabPane>

        <!-- 收集表单 -->
        <NTabPane name="form" tab="收集表单">
          <NSpace justify="end" style="margin-bottom: 8px">
            <NButton v-if="canEdit" size="small" type="primary" secondary @click="showForm = true">新增表单</NButton>
          </NSpace>
          <NDataTable
            :columns="[
              { title: '名称', key: 'name', width: 160 },
              { title: '访问令牌', key: 'token', ellipsis: { tooltip: true } },
              { title: '提交地址', key: 'url', render: (r: TaskForm) => `/oa/task/config/form/submit/${r.token}` },
              {
                title: '操作',
                key: 'op',
                width: 80,
                render: (r: TaskForm) =>
                  canEdit
                    ? h(
                        NButton,
                        { size: 'tiny', text: true, type: 'error', onClick: () => deleteForm(r.id!).then(loadForms) },
                        { default: () => '删除' }
                      )
                    : '-'
              }
            ]"
            :data="forms"
            :row-key="(r: TaskForm) => r.id || r.name"
            :pagination="false"
            size="small"
          />
        </NTabPane>
      </NTabs>
    </NCard>

    <!-- 字段编辑 -->
    <NModal
      :show="showField"
      preset="card"
      title="自定义字段"
      style="width: 460px"
      @update:show="(v: boolean) => (showField = v)"
    >
      <NForm label-placement="left" label-width="90">
        <NFormItem label="标识" required>
          <NInput
            :value="fieldForm.fieldKey"
            placeholder="字母开头，如 customer_name"
            @update:value="(v: any) => (fieldForm.fieldKey = v)"
          />
        </NFormItem>
        <NFormItem label="名称" required>
          <NInput :value="fieldForm.fieldName" @update:value="(v: any) => (fieldForm.fieldName = v)" />
        </NFormItem>
        <NFormItem label="类型">
          <NSelect
            :value="fieldForm.fieldType"
            :options="[
              { label: '文本', value: 'text' },
              { label: '数字', value: 'number' },
              { label: '日期', value: 'date' },
              { label: '下拉', value: 'select' },
              { label: '成员', value: 'member' }
            ]"
            @update:value="(v: any) => (fieldForm.fieldType = v)"
          />
        </NFormItem>
        <NFormItem label="必填">
          <NSwitch :value="fieldForm.required === 1" @update:value="(v: boolean) => (fieldForm.required = v ? 1 : 0)" />
        </NFormItem>
        <NFormItem v-if="fieldForm.fieldType === 'select'" label="选项(JSON)">
          <NInput
            :value="fieldForm.options"
            type="textarea"
            :rows="2"
            placeholder='["选项A","选项B"]'
            @update:value="(v: any) => (fieldForm.options = v)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showField = false">取消</NButton>
          <NButton type="primary" @click="saveField">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 工作流编辑 -->
    <NModal
      :show="showStatus"
      preset="card"
      title="状态工作流（JSON）"
      style="width: 640px"
      @update:show="(v: boolean) => (showStatus = v)"
    >
      <NInput :value="statusJson" type="textarea" :rows="16" @update:value="(v: any) => (statusJson = v)" />
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showStatus = false">取消</NButton>
          <NButton type="primary" @click="saveStatus">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 标签编辑 -->
    <NModal
      :show="showTag"
      preset="card"
      title="新增标签"
      style="width: 380px"
      @update:show="(v: boolean) => (showTag = v)"
    >
      <NForm label-placement="left" label-width="70">
        <NFormItem label="名称" required>
          <NInput :value="tagForm.name" @update:value="(v: any) => (tagForm.name = v)" />
        </NFormItem>
        <NFormItem label="颜色">
          <NInput :value="tagForm.color" placeholder="#2080f0" @update:value="(v: any) => (tagForm.color = v)" />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showTag = false">取消</NButton>
          <NButton type="primary" @click="saveTagItem">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 任务集编辑 -->
    <NModal
      :show="showSet"
      preset="card"
      title="新增任务集"
      style="width: 380px"
      @update:show="(v: boolean) => (showSet = v)"
    >
      <NForm label-placement="left" label-width="70">
        <NFormItem label="项目ID" required>
          <NInput :value="setForm.projectId" @update:value="(v: any) => (setForm.projectId = v)" />
        </NFormItem>
        <NFormItem label="名称" required>
          <NInput :value="setForm.name" @update:value="(v: any) => (setForm.name = v)" />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showSet = false">取消</NButton>
          <NButton type="primary" @click="saveSetItem">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 自动化编辑 -->
    <NModal
      :show="showAuto"
      preset="card"
      title="自动化规则"
      style="width: 560px"
      @update:show="(v: boolean) => (showAuto = v)"
    >
      <NForm label-placement="left" label-width="90">
        <NFormItem label="名称" required>
          <NInput :value="autoForm.name" @update:value="(v: any) => (autoForm.name = v)" />
        </NFormItem>
        <NFormItem label="触发器">
          <NSelect
            :value="autoForm.triggerType"
            :options="[
              { label: '状态变更', value: 'status_change' },
              { label: '任务创建', value: 'created' },
              { label: '任务到期', value: 'due' }
            ]"
            @update:value="(v: any) => (autoForm.triggerType = v)"
          />
        </NFormItem>
        <NFormItem label="触发条件">
          <NInput
            :value="autoForm.triggerConfig"
            type="textarea"
            :rows="2"
            placeholder='{"to": 5} 表示流转到待验收时触发'
            @update:value="(v: any) => (autoForm.triggerConfig = v)"
          />
        </NFormItem>
        <NFormItem label="动作">
          <NSelect
            :value="autoForm.actionType"
            :options="[
              { label: '发通知', value: 'notify' },
              { label: '改字段(优先级/风险)', value: 'set_field' },
              { label: '指派', value: 'assign' },
              { label: '建子任务', value: 'create_subtask' }
            ]"
            @update:value="(v: any) => (autoForm.actionType = v)"
          />
        </NFormItem>
        <NFormItem label="动作配置">
          <NInput
            :value="autoForm.actionConfig"
            type="textarea"
            :rows="3"
            @update:value="(v: any) => (autoForm.actionConfig = v)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showAuto = false">取消</NButton>
          <NButton type="primary" @click="saveAuto">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 表单编辑 -->
    <NModal
      :show="showForm"
      preset="card"
      title="收集表单"
      style="width: 420px"
      @update:show="(v: boolean) => (showForm = v)"
    >
      <NForm label-placement="left" label-width="80">
        <NFormItem label="名称" required>
          <NInput :value="formForm.name" @update:value="(v: any) => (formForm.name = v)" />
        </NFormItem>
        <NFormItem label="项目ID">
          <NInput
            :value="formForm.projectId"
            placeholder="提交的任务归属项目（可选）"
            @update:value="(v: any) => (formForm.projectId = v)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showForm = false">取消</NButton>
          <NButton type="primary" @click="saveFormItem">保存</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>
