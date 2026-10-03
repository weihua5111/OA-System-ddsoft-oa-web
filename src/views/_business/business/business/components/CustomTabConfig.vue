<script setup lang="ts">
/**
 * 自定义Tab配置组件
 * @author chenweihua
 * 功能：配置自定义Tab页签、动态表格列、组合动态表格
 */
import { h, ref, watch } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NDivider,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  NText,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';

interface Props {
  visible: boolean;
  /** 业务配置ID */
  businessId?: string;
  /** 已配置的Tab列表 */
  tabList?: TabItem[];
}

interface TabItem {
  /** Tab ID */
  id: string;
  /** Tab名称 */
  name: string;
  /** Tab标识 */
  code: string;
  /** Tab类型: main-主表, sub-副表, custom-自定义 */
  type: 'main' | 'sub' | 'custom';
  /** 关联的表单/表格ID */
  sourceId?: string;
  /** 关联的表单/表格名称 */
  sourceName?: string;
  /** Tab图标 */
  icon?: string;
  /** 是否启用 */
  enabled?: boolean;
  /** 排序 */
  order?: number;
  /** 列配置 */
  columns?: ColumnItem[];
}

interface ColumnItem {
  /** 列ID */
  id: string;
  /** 列名称 */
  label: string;
  /** 列字段 */
  fieldName: string;
  /** 是否显示 */
  visible?: boolean;
  /** 列宽度 */
  width?: number;
  /** 排序 */
  order?: number;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  businessId: '',
  tabList: () => []
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'confirm', data: { tabList: TabItem[] }): void;
  (e: 'cancel'): void;
  (e: 'selectSource', tab: TabItem): void;
}>();

const message = useMessage();
const loading = ref(false);

// Tab列表
const tabData = ref<TabItem[]>([]);

// Tab类型选项
const tabTypeOptions = [
  { label: '主表', value: 'main' },
  { label: '副表', value: 'sub' },
  { label: '自定义', value: 'custom' }
];

// 当前编辑的Tab
const currentTab = ref<Partial<TabItem>>({});
const showTabEditor = ref(false);

// Tab表格列
const columns: DataTableColumns<TabItem> = [
  {
    title: '排序',
    key: 'order',
    width: 70,
    render: row => h('span', { class: 'order-index' }, row.order || 1)
  },
  {
    title: 'Tab名称',
    key: 'name',
    width: 140,
    ellipsis: { tooltip: true }
  },
  {
    title: '标识',
    key: 'code',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '类型',
    key: 'type',
    width: 100,
    render: row => {
      const typeMap: Record<string, string> = {
        main: '主表',
        sub: '副表',
        custom: '自定义'
      };
      return h(
        NTag,
        { type: row.type === 'main' ? 'success' : row.type === 'sub' ? 'info' : 'warning', size: 'small' },
        {
          default: () => typeMap[row.type] || row.type
        }
      );
    }
  },
  {
    title: '数据源',
    key: 'sourceName',
    width: 160,
    ellipsis: { tooltip: true },
    render: row => row.sourceName || h(NText, { depth: 3 }, { default: () => '（未设置）' })
  },
  {
    title: '启用',
    key: 'enabled',
    width: 80,
    render: row =>
      h(NSwitch, {
        value: row.enabled,
        'onUpdate:value': (val: boolean) => {
          const tab = tabData.value.find(t => t.id === row.id);
          if (tab) tab.enabled = val;
        }
      })
  },
  {
    title: '操作',
    key: 'actions',
    width: 160,
    fixed: 'right',
    render: row =>
      h(
        NSpace,
        { size: 8 },
        {
          default: () => [
            h(
              NButton,
              {
                size: 'tiny',
                type: 'primary',
                text: true,
                onClick: () => openTabEditor(row)
              },
              { default: () => '编辑' }
            ),
            h(
              NButton,
              {
                size: 'tiny',
                text: true,
                onClick: () => moveTab(row.id, -1),
                disabled: tabData.value.findIndex(t => t.id === row.id) === 0
              },
              { default: () => '上移' }
            ),
            h(
              NButton,
              {
                size: 'tiny',
                text: true,
                onClick: () => moveTab(row.id, 1),
                disabled: tabData.value.findIndex(t => t.id === row.id) === tabData.value.length - 1
              },
              { default: () => '下移' }
            ),
            h(
              NPopconfirm,
              {
                onPositiveClick: () => deleteTab(row.id)
              },
              {
                trigger: () => h(NButton, { size: 'tiny', type: 'error', text: true }, { default: () => '删除' }),
                default: () => `确认删除「${row.name}」？`
              }
            )
          ]
        }
      )
  }
];

// 新建Tab
function addTab() {
  currentTab.value = {
    id: `tab_${Date.now()}`,
    name: '',
    code: '',
    type: 'custom',
    enabled: true,
    order: tabData.value.length + 1
  };
  showTabEditor.value = true;
}

// 编辑Tab
function openTabEditor(tab: TabItem) {
  currentTab.value = { ...tab };
  showTabEditor.value = true;
}

// 保存Tab编辑
function saveTab() {
  if (!currentTab.value.name) {
    message.warning('请输入Tab名称');
    return;
  }
  if (!currentTab.value.code) {
    message.warning('请输入Tab标识');
    return;
  }

  const existingIndex = tabData.value.findIndex(t => t.id === currentTab.value.id);
  if (existingIndex >= 0) {
    tabData.value[existingIndex] = { ...tabData.value[existingIndex], ...currentTab.value };
  } else {
    tabData.value.push(currentTab.value as TabItem);
  }
  showTabEditor.value = false;
  message.success('保存成功');
}

// 取消Tab编辑
function cancelTabEdit() {
  showTabEditor.value = false;
  currentTab.value = {};
}

// 删除Tab
function deleteTab(tabId: string) {
  tabData.value = tabData.value.filter(t => t.id !== tabId);
  // 更新排序
  tabData.value.forEach((t, i) => {
    t.order = i + 1;
  });
  message.success('删除成功');
}

// 上移/下移Tab
function moveTab(tabId: string, direction: number) {
  const index = tabData.value.findIndex(t => t.id === tabId);
  const newIndex = index + direction;
  if (newIndex >= 0 && newIndex < tabData.value.length) {
    const temp = tabData.value[index];
    tabData.value[index] = tabData.value[newIndex];
    tabData.value[newIndex] = temp;
    // 更新排序
    tabData.value.forEach((t, i) => {
      t.order = i + 1;
    });
  }
}

// 选择数据源
function handleSelectSource() {
  emit('selectSource', currentTab.value as TabItem);
}

// 确认保存
function handleConfirm() {
  loading.value = true;
  try {
    emit('confirm', {
      tabList: [...tabData.value]
    });
    emit('update:visible', false);
    message.success('自定义Tab配置保存成功');
  } finally {
    loading.value = false;
  }
}

// 关闭
function handleClose() {
  emit('update:visible', false);
  emit('cancel');
}

// 监听visible变化，重置/加载数据
watch(
  () => props.visible,
  val => {
    if (val) {
      tabData.value =
        props.tabList.length > 0
          ? [...props.tabList]
          : [
              {
                id: 'tab_default_1',
                name: '主表',
                code: 'main',
                type: 'main',
                sourceName: '主表单',
                enabled: true,
                order: 1
              },
              {
                id: 'tab_default_2',
                name: '副表1',
                code: 'sub_1',
                type: 'sub',
                sourceName: '副表单1',
                enabled: true,
                order: 2
              }
            ];
    }
  }
);
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="自定义Tab配置"
    :style="{ width: '900px' }"
    :bordered="false"
    :segmented="{ content: true, footer: true }"
    @update:show="val => emit('update:visible', val)"
  >
    <template #header-extra>
      <NTag type="info">{{ tabData.length }} 个Tab</NTag>
    </template>

    <NSpace vertical :size="16" style="width: 100%">
      <!-- 说明 -->
      <NAlert type="info" :show-icon="false">
        <template #header>自定义Tab说明</template>
        <div style="font-size: 12px">
          <NText depth="3">1. 配置业务详情页的Tab页签，可以关联主表/副表表单或自定义内容</NText>
          <br />
          <NText depth="3">2. 主表Tab会显示主表单数据，副表Tab会显示关联的副表数据</NText>
          <br />
          <NText depth="3">3. 自定义Tab可以用于显示统计图表、附件列表等自定义内容</NText>
        </div>
      </NAlert>

      <!-- 操作栏 -->
      <NSpace justify="space-between">
        <NSpace>
          <NTag type="success">共 {{ tabData.length }} 个Tab</NTag>
        </NSpace>
        <NButton type="primary" @click="addTab">
          <template #icon>
            <NIcon aria-hidden="true"><i class="i-ant-design-plus-outlined" /></NIcon>
          </template>
          新建Tab
        </NButton>
      </NSpace>

      <!-- Tab列表 -->
      <NDataTable
        :columns="columns"
        :data="tabData"
        :pagination="false"
        :row-key="(row: TabItem) => row.id"
        size="small"
        bordered
      />

      <!-- 空状态 -->
      <NEmpty v-if="tabData.length === 0" description="暂无配置Tab">
        <template #extra>
          <NButton type="primary" @click="addTab">新建第一个Tab</NButton>
        </template>
      </NEmpty>
    </NSpace>

    <!-- Tab编辑弹窗 -->
    <NModal
      v-model:show="showTabEditor"
      preset="card"
      :title="currentTab.id && tabData.find(t => t.id === currentTab.id) ? '编辑Tab' : '新建Tab'"
      :style="{ width: '500px' }"
      :bordered="false"
    >
      <NGrid :cols="1" :y-gap="16">
        <NGi>
          <NCard size="small">
            <NGrid :cols="2" :x-gap="16">
              <NGi>
                <NText depth="3">Tab名称</NText>
                <NInput v-model:value="currentTab.name" placeholder="请输入Tab名称" style="margin-top: 4px" />
              </NGi>
              <NGi>
                <NText depth="3">Tab标识</NText>
                <NInput v-model:value="currentTab.code" placeholder="请输入Tab标识" style="margin-top: 4px" />
              </NGi>
              <NGi>
                <NText depth="3">Tab类型</NText>
                <NSelect
                  v-model:value="currentTab.type"
                  :options="tabTypeOptions"
                  placeholder="选择Tab类型"
                  style="margin-top: 4px"
                />
              </NGi>
              <NGi>
                <NText depth="3">是否启用</NText>
                <NSwitch v-model:value="currentTab.enabled" style="margin-top: 4px" />
              </NGi>
              <NGi span="2">
                <NText depth="3">关联数据源</NText>
                <NSpace style="margin-top: 4px">
                  <NInput
                    v-model:value="currentTab.sourceName"
                    placeholder="请选择关联的表单"
                    readonly
                    style="width: 260px"
                  />
                  <NButton @click="handleSelectSource">
                    <template #icon>
                      <NIcon aria-hidden="true"><i class="i-ant-design-search-outlined" /></NIcon>
                    </template>
                    选择
                  </NButton>
                </NSpace>
              </NGi>
            </NGrid>
          </NCard>
        </NGi>
      </NGrid>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="cancelTabEdit">取消</NButton>
          <NButton type="primary" @click="saveTab">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" :loading="loading" @click="handleConfirm">保存配置</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.order-index {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  background: #667eea;
  color: #fff;
  border-radius: 50%;
  font-size: 12px;
  font-weight: 600;
}
</style>
