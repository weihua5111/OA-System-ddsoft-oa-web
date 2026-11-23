<script setup lang="ts">
/**
 * 项目配置组件
 * 用于配置项目的基本信息和高级设置
 *
 * 功能说明：
 * 1. 项目基本信息展示
 * 2. 高级设置
 * 3. 权限配置
 */
import { computed, ref, watch } from 'vue';
import { NButton, NCard, NForm, NFormItem, NIcon, NInput, NSelect, NSpace, NSwitch, NTag, useMessage } from 'naive-ui';
import { SaveOutline, SettingsOutline } from '@vicons/ionicons5';
import type { DictItem, ProjectDetail } from '../types';
import { fetchDictData, saveProjectManagement } from '../api';

interface Props {
  /** 项目详情数据 */
  projectData?: ProjectDetail | null;
  /** 是否加载中 */
  loading?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  projectData: null,
  loading: false
});

const emit = defineEmits<{
  (e: 'update', data: Partial<ProjectDetail>): void;
  (e: 'save-success'): void;
}>();

const message = useMessage();

/** 配置表单数据 */
const configForm = ref({
  commentFlag: false,
  reportFlag: true,
  stageFlag: true,
  childProjectFlag: true,
  childTaskFlag: true
});

/** 紧急程度选项 */
const emergencyOptions = [
  { label: '一般', value: '1' },
  { label: '紧急', value: '2' },
  { label: '紧急重要', value: '3' }
];

/** 状态选项 */
const statusOptions = [
  { label: '未开始', value: '0' },
  { label: '进行中', value: '1' },
  { label: '已超时', value: '2' },
  { label: '已完成', value: '3' },
  { label: '已暂停', value: '4' }
];

/** 项目类型选项 */
const projectTypeOptions = ref<DictItem[]>([]);

/** 是否编辑模式 */
const isEditMode = ref(false);

/** 加载字典数据 */
async function loadDictData() {
  try {
    const res = await fetchDictData('addProject');
    if (res?.code === '0') {
      projectTypeOptions.value = res.data || [];
    }
  } catch (error) {
    console.error('加载字典数据失败:', error);
  }
}

/** 初始化配置 */
function initConfig() {
  if (props.projectData) {
    configForm.value = {
      commentFlag: props.projectData.commentFlag === '1',
      reportFlag: true,
      stageFlag: true,
      childProjectFlag: true,
      childTaskFlag: true
    };
  }
}

/** 切换编辑模式 */
function toggleEditMode() {
  isEditMode.value = !isEditMode.value;
  if (!isEditMode.value) {
    initConfig();
  }
}

/** 保存配置 */
async function handleSave() {
  try {
    if (!props.projectData) return;

    const saveData = {
      id: props.projectData.id,
      commentFlag: configForm.value.commentFlag ? '1' : '0',
      stageFlag: configForm.value.stageFlag ? '1' : '0',
      childProjectFlag: configForm.value.childProjectFlag ? '1' : '0',
      childTaskFlag: configForm.value.childTaskFlag ? '1' : '0'
    };

    await saveProjectManagement(saveData);
    message.success('保存成功');
    isEditMode.value = false;
    emit('save-success');
  } catch (error) {
    console.error('保存配置失败:', error);
    message.error('保存配置失败');
  }
}

/** 监听项目数据变化 */
watch(
  () => props.projectData,
  () => {
    initConfig();
  },
  { immediate: true, deep: true }
);

/** 组件挂载时加载数据 */
loadDictData();
</script>

<template>
  <div class="project-config">
    <NCard title="项目配置" :bordered="false">
      <template #header-extra>
        <NSpace>
          <NButton v-if="!isEditMode" size="small" @click="toggleEditMode">
            <template #icon>
              <NIcon :component="SettingsOutline" aria-hidden="true" />
            </template>
            编辑配置
          </NButton>
          <NButton v-else size="small" @click="toggleEditMode">取消</NButton>
        </NSpace>
      </template>

      <NForm v-if="projectData" :model="configForm" label-placement="left" label-width="120" :disabled="!isEditMode">
        <NFormItem label="项目ID">
          <span class="config-value">{{ projectData.id }}</span>
        </NFormItem>

        <NFormItem label="流水号">
          <span class="config-value">{{ projectData.serialNo || '-' }}</span>
        </NFormItem>

        <NFormItem label="项目名称">
          <span class="config-value" :style="{ color: projectData.color || '#333' }">
            {{ projectData.name || projectData.title || '-' }}
          </span>
        </NFormItem>

        <NFormItem label="项目类型">
          <span class="config-value">{{ projectData.type || '-' }}</span>
        </NFormItem>

        <NFormItem label="紧急程度">
          <NTag :type="projectData.emergency === '3' ? 'error' : projectData.emergency === '2' ? 'warning' : 'info'">
            {{
              projectData.emergency === '1'
                ? '一般'
                : projectData.emergency === '2'
                  ? '紧急'
                  : projectData.emergency === '3'
                    ? '紧急重要'
                    : '-'
            }}
          </NTag>
        </NFormItem>

        <NFormItem label="优先级">
          <NSpace>
            <NTag v-for="i in 5" :key="i" :type="i <= (projectData.priority || 0) ? 'warning' : 'default'" size="small">
              ★
            </NTag>
          </NSpace>
        </NFormItem>

        <NDivider />

        <div class="config-section-title">高级设置</div>

        <NFormItem label="开启评论">
          <NSwitch v-model:value="configForm.commentFlag" :disabled="!isEditMode" />
          <span class="config-hint">开启后，项目成员可以发表评论</span>
        </NFormItem>

        <NFormItem label="需要汇报">
          <NSwitch v-model:value="configForm.reportFlag" :disabled="!isEditMode" />
          <span class="config-hint">开启后，项目需要定期提交工作汇报</span>
        </NFormItem>

        <NFormItem label="启用阶段管理">
          <NSwitch v-model:value="configForm.stageFlag" :disabled="!isEditMode" />
          <span class="config-hint">开启后，项目可以设置多个阶段</span>
        </NFormItem>

        <NFormItem label="显示子项目">
          <NSwitch v-model:value="configForm.childProjectFlag" :disabled="!isEditMode" />
          <span class="config-hint">开启后，详情页显示子项目列表</span>
        </NFormItem>

        <NFormItem label="显示子任务">
          <NSwitch v-model:value="configForm.childTaskFlag" :disabled="!isEditMode" />
          <span class="config-hint">开启后，详情页显示子任务列表</span>
        </NFormItem>
      </NForm>

      <div v-else class="config-empty">
        <NEmpty description="暂无项目数据" />
      </div>

      <template v-if="isEditMode" #footer>
        <div class="config-footer">
          <NButton @click="toggleEditMode">取消</NButton>
          <NButton type="primary" @click="handleSave">
            <template #icon>
              <NIcon :component="SaveOutline" aria-hidden="true" />
            </template>
            保存配置
          </NButton>
        </div>
      </template>
    </NCard>
  </div>
</template>

<style scoped>
.project-config {
  padding: 16px;
}

.config-value {
  font-size: 14px;
  color: var(--text-1);
}

.config-hint {
  margin-left: 12px;
  font-size: 12px;
  color: var(--text-3);
}

.config-empty {
  padding: 40px;
  text-align: center;
}

.config-section-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 16px;
  padding-left: 8px;
  border-left: 3px solid rgb(var(--primary-color));
}

.config-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

:deep(.n-card) {
  border-radius: 8px;
}

:deep(.n-divider:not(.n-divider--vertical)) {
  margin: 16px 0;
}
</style>
