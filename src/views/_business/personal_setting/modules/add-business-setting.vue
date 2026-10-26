<script setup lang="ts">
/**
 * 业务入口配置组件 - 100%对照j前端实现
 * j前端: D:\20250122\oa\旧tr\src\views\personal\generalSettingComponent\addBusiness.vue
 */
import { computed, onMounted, ref, shallowReactive, shallowRef } from 'vue';
import { h } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NColorPicker,
  NDataTable,
  NDivider,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NImage,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NScrollbar,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NTag,
  NTreeSelect,
  NUpload,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, TreeSelectOption, UploadFileInfo } from 'naive-ui';
import { request } from '@/service/request';
import {
  fetchDeleteBusinessEntrance,
  fetchGetBusinessEntranceList,
  fetchSaveBusinessEntrance
} from '@/service/api/system/personal-setting';
import type { FlowDefinition } from '@/service/api/workflow/types';
import FlowSelector from '@/views/_business/workflow/workflow/components/FlowSelector.vue';
import { $t } from '@/locales';

const PlusIcon = () => h('span', { class: 'i-ant-design-plus-outlined' });

defineOptions({
  name: 'AddBusinessSetting',
  components: { FlowSelector }
});

const message = useMessage();
const loading = ref(false);
const saving = ref(false);
const businessList = shallowRef<any[]>([]);
const columnList = shallowRef<any[]>([]);
const groupSelect = shallowRef<TreeSelectOption[]>([]);
const modalVisible = ref(false);
const editingItem = shallowReactive<any>(createEmptyItem());
const isEdit = computed(() => Boolean(editingItem.id));
const flowSelectorVisible = ref(false);

const predefineColors = [
  '#ffffff',
  '#f5222d',
  '#fa8c16',
  '#fadb14',
  '#52c41a',
  '#1890ff',
  '#722ed1',
  '#eb2f96',
  '#000000',
  '#260000',
  '#003700',
  '#002800'
];

function createEmptyItem() {
  return {
    id: undefined as number | undefined,
    title: '',
    color: '',
    fontSize: '',
    blurb: '',
    blurbColor: '',
    style: '1',
    flowName: '',
    flowList: [] as any[],
    rotationProgram: undefined as number | undefined,
    informationColumn: [] as any[],
    applicationClassification: [] as any[],
    columnList: [
      { title: $t('page.personalSetting.addBusiness.title'), show: true, dataIndex: 'name' },
      { title: $t('page.personalSetting.addBusiness.text18'), show: true, dataIndex: 'deptName' },
      { title: $t('page.personalSetting.addBusiness.text19'), show: true, dataIndex: 'catename' },
      { title: $t('page.personalSetting.addBusiness.text20'), show: true, dataIndex: 'description' }
    ],
    fileList: [] as any[],
    imgList: '',
    sort: 0,
    status: true
  };
}

const styleOptions = [
  { label: $t('page.personalSetting.addBusiness.text21'), value: '1' },
  { label: $t('page.personalSetting.addBusiness.text22'), value: '2' }
];

const columns: DataTableColumns<any> = [
  { title: $t('page.personalSetting.addBusiness.text23'), key: 'index', width: 60, render: (_, index) => index + 1 },
  { title: $t('page.personalSetting.addBusiness.title'), key: 'title', width: 120, ellipsis: { tooltip: true } },
  {
    title: $t('page.personalSetting.addBusiness.titleColor'),
    key: 'color',
    width: 100,
    render: row =>
      row.color
        ? h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } }, [
            h('div', {
              style: {
                width: '20px',
                height: '20px',
                backgroundColor: row.color,
                borderRadius: '4px',
                border: '1px solid #ddd'
              }
            }),
            h('span', {}, row.color)
          ])
        : '-'
  },
  {
    title: $t('page.personalSetting.addBusiness.image'),
    key: 'imgList',
    width: 100,
    render: row => {
      if (row.fileList && row.fileList.length > 0) {
        return h(NImage, { src: row.fileList[0].url, width: 40, height: 40, previewDisabled: true });
      }
      return '-';
    }
  },
  {
    title: $t('page.personalSetting.menu.styles'),
    key: 'style',
    width: 80,
    render: row => styleOptions.find(o => o.value === row.style)?.label || '-'
  },
  { title: $t('page.personalSetting.addBusiness.sort'), key: 'sort', width: 60 },
  {
    title: $t('page.personalSetting.flowSetting.actions'),
    key: 'actions',
    width: 180,
    fixed: 'right',
    render: (row, index) =>
      h(NSpace, { size: 'small' }, () => [
        h(NButton, { size: 'small', type: 'primary', onClick: () => handleEdit(row) }, { default: () => '编辑' }),
        row.id
          ? h(
              NButton,
              { size: 'small', type: 'info', onClick: () => copyBusinessUrl(row) },
              { default: () => '复制URL' }
            )
          : null,
        h(
          NPopconfirm,
          {
            onPositiveClick: () => handleDelete(row, index)
          },
          {
            trigger: () => h(NButton, { size: 'small', type: 'error' }, { default: () => '删除' }),
            positiveText: '确认',
            negativeText: '取消'
          }
        )
      ])
  }
];

async function loadGroupSelect() {
  try {
    // 【对齐旧tr addBusiness.vue: getGroupSelect】
    const res = await request<{ code: number; data: any[] }>({
      url: '/system/application/groupTree',
      method: 'get',
      params: { typeStatus: 1 }
    });
    // 剥壳后 res.data 即为应用分类树数组
    if (Array.isArray(res.data)) {
      groupSelect.value = transformTreeData(res.data);
    }
  } catch (error) {
    console.error('加载应用分类失败', error);
  }
}

function transformTreeData(data: any[]): TreeSelectOption[] {
  return data.map(item => ({
    label: item.name || item.title,
    key: item.id,
    children: item.children ? transformTreeData(item.children) : undefined
  }));
}

async function loadColumnList() {
  try {
    // 【对齐旧tr addBusiness.vue: getListColumn】
    const res = await request<{ code: number; data: any[] }>({
      url: '/system/column/list',
      method: 'get'
    });
    // 剥壳后 res.data 即为栏目列表数组
    if (Array.isArray(res.data)) {
      columnList.value = res.data;
    }
  } catch (error) {
    console.error('加载栏目列表失败', error);
  }
}

async function loadData() {
  loading.value = true;
  try {
    const res = await fetchGetBusinessEntranceList();
    // 剥壳后 res.data 即为业务入口数组
    if (Array.isArray(res.data)) {
      businessList.value = res.data.map((item: any) => {
        let flowList = [];
        try {
          flowList = item.flowList ? JSON.parse(item.flowList) : [];
        } catch (e) {
          flowList = [];
        }

        const columnListData = item.columnList
          ? JSON.parse(item.columnList)
          : [
              { title: $t('page.personalSetting.addBusiness.title'), show: true, dataIndex: 'name' },
              { title: $t('page.personalSetting.addBusiness.text24'), show: true, dataIndex: 'deptName' },
              { title: $t('page.personalSetting.addBusiness.text25'), show: true, dataIndex: 'catename' },
              { title: $t('page.personalSetting.addBusiness.text26'), show: true, dataIndex: 'description' }
            ];

        // 【对齐旧tr addBusiness.vue: getBusiness informationColumn解析】
        let informationColumn: any[] = [];
        if (item.informationColumn) {
          try {
            informationColumn = JSON.parse(item.informationColumn);
          } catch (e) {
            informationColumn = [];
          }
        }

        // 【对齐旧tr addBusiness.vue: getBusiness applicationClassification解析】
        let applicationClassification: any[] = [];
        if (item.applicationClassification) {
          try {
            applicationClassification = JSON.parse(item.applicationClassification);
          } catch (e) {
            applicationClassification = [];
          }
        }

        let fileList: any[] = [];
        if (item.imgList) {
          const imgs = item.imgList.split(',').filter(Boolean);
          fileList = imgs.map((imgUrl: string, index: number) => ({
            uid: -index,
            name: imgUrl,
            url: imgUrl,
            status: 'done'
          }));
        }

        return {
          ...item,
          flowList,
          columnList: columnListData,
          informationColumn,
          applicationClassification,
          fileList,
          status: item.status === '1' || item.status === 1
        };
      });

      if (businessList.value.length === 0) {
        addBusiness(0);
      }
    } else {
      businessList.value = [createEmptyItem()];
    }
  } catch (error) {
    console.error('加载业务入口列表失败', error);
    businessList.value = [createEmptyItem()];
  } finally {
    loading.value = false;
  }
}

function handleAdd() {
  addBusiness(businessList.value.length);
}

function addBusiness(index: number) {
  const newItem = createEmptyItem();
  businessList.value.splice(index + 1, 0, newItem);
}

function handleEdit(row: any) {
  Object.assign(editingItem, createEmptyItem());
  Object.assign(editingItem, JSON.parse(JSON.stringify(row)));
  if (!editingItem.fileList) {
    editingItem.fileList = [];
  }
  modalVisible.value = true;
}

async function handleDelete(row: any, index: number) {
  // 【对齐旧tr addBusiness.vue: deleteBusiness 先splice再调用API】
  businessList.value.splice(index, 1);
  try {
    if (row.id) {
      await fetchDeleteBusinessEntrance(row.id);
      message.success($t('page.personalSetting.addBusiness.text1'));
    }
    if (businessList.value.length === 0) {
      businessList.value = [createEmptyItem()];
    }
  } catch (error) {
    message.error($t('page.personalSetting.addBusiness.text2'));
  }
}

async function handleSave(row: any) {
  // 【对齐旧tr addBusiness.vue: onSaveBusiness title验证】
  if (!row.title || row.title.trim() === '') {
    return message.error($t('page.personalSetting.addBusiness.text3'));
  }
  // 【对齐旧tr addBusiness.vue: onSaveBusiness blurb验证】
  if (!row.blurb || row.blurb.trim() === '') {
    return message.error($t('page.personalSetting.addBusiness.text4'));
  }
  // 【对齐旧tr addBusiness.vue: onSaveBusiness flowName验证】
  if (!row.flowName || row.flowName.trim() === '') {
    return message.error($t('page.personalSetting.addBusiness.text5'));
  }

  saving.value = true;
  try {
    // 【对齐旧tr addBusiness.vue: onSaveBusiness params】
    const params: any = {
      title: row.title || '',
      color: row.color || '',
      fontSize: row.fontSize || '',
      blurb: row.blurb || '',
      blurbColor: row.blurbColor || '',
      style: row.style || '1',
      flowName: row.flowName || '',
      flowList: JSON.stringify(row.flowList || []),
      columnList: JSON.stringify(row.columnList || []),
      imgList: row.imgList || '',
      rotationProgram: row.rotationProgram || '',
      informationColumn: JSON.stringify(row.informationColumn || []),
      applicationClassification: JSON.stringify(row.applicationClassification || [])
    };

    if (row.id) {
      params.id = row.id;
    }

    const res = await fetchSaveBusinessEntrance(params);

    if (res.data && String(res.data.code) === '200') {
      message.success($t('page.personalSetting.addBusiness.text6'));
      loadData();
    } else {
      message.error($t('page.personalSetting.addBusiness.text7'));
    }
  } catch (error) {
    message.error($t('page.personalSetting.addBusiness.text8'));
  } finally {
    saving.value = false;
  }
}

function copyBusinessUrl(row: any) {
  // 【对齐旧tr addBusiness.vue: copyBusinessUrl】
  const link = `${window.location.host}/flow/process/customStart?id=${row.id}`;
  const oInput = document.createElement('input');
  oInput.value = link;
  document.body.appendChild(oInput);
  oInput.select();
  document.execCommand('Copy');
  oInput.remove();
  message.success($t('page.personalSetting.addBusiness.text9'));
}

async function handleModalSave() {
  // 【对齐旧tr addBusiness.vue: onSaveBusiness title验证】
  if (!editingItem.title || editingItem.title.trim() === '') {
    return message.error($t('page.personalSetting.addBusiness.text10'));
  }
  // 【对齐旧tr addBusiness.vue: onSaveBusiness blurb验证】
  if (!editingItem.blurb || editingItem.blurb.trim() === '') {
    return message.error($t('page.personalSetting.addBusiness.text11'));
  }
  // 【对齐旧tr addBusiness.vue: onSaveBusiness flowName验证】
  if (!editingItem.flowName || editingItem.flowName.trim() === '') {
    return message.error($t('page.personalSetting.addBusiness.text12'));
  }

  saving.value = true;
  try {
    // 【对齐旧tr addBusiness.vue: onSaveBusiness params】
    const params: any = {
      title: editingItem.title || '',
      color: editingItem.color || '',
      fontSize: editingItem.fontSize || '',
      blurb: editingItem.blurb || '',
      blurbColor: editingItem.blurbColor || '',
      style: editingItem.style || '1',
      flowName: editingItem.flowName || '',
      flowList: JSON.stringify(editingItem.flowList || []),
      columnList: JSON.stringify(editingItem.columnList || []),
      imgList: editingItem.imgList || '',
      rotationProgram: editingItem.rotationProgram || '',
      informationColumn: JSON.stringify(editingItem.informationColumn || []),
      applicationClassification: JSON.stringify(editingItem.applicationClassification || [])
    };

    if (editingItem.id) {
      params.id = editingItem.id;
    }

    const res = await fetchSaveBusinessEntrance(params);

    if (res.data && String(res.data.code) === '200') {
      message.success($t('page.personalSetting.addBusiness.text13'));
      loadData();
      modalVisible.value = false;
    } else {
      message.error($t('page.personalSetting.addBusiness.text14'));
    }
  } catch (error) {
    message.error($t('page.personalSetting.addBusiness.text15'));
  } finally {
    saving.value = false;
  }
}

function handleImageUpload(options: { file: UploadFileInfo }) {
  const file = options.file;
  if (file.file) {
    const formData = new FormData();
    formData.append('file', file.file);
    request({
      url: '/api/file/upload',
      method: 'post',
      data: formData,
      headers: { 'Content-Type': 'multipart/form-data' }
    })
      .then((res: any) => {
        if (res.data) {
          const url = res.data.url || res.data.filePath || res.data;
          if (!editingItem.fileList) {
            editingItem.fileList = [];
          }
          editingItem.fileList.push({
            uid: Date.now(),
            name: file.name,
            url,
            status: 'done'
          });
          editingItem.imgList = editingItem.fileList.map((f: any) => f.url).join(',');
          message.success($t('page.personalSetting.addBusiness.text16'));
        }
      })
      .catch(() => {
        message.error($t('page.personalSetting.addBusiness.text17'));
      });
  }
  return false;
}

function handleImageRemove(options: { file: UploadFileInfo }) {
  const file = options.file;
  if (editingItem.fileList) {
    const index = editingItem.fileList.findIndex((f: any) => f.uid === file.uid);
    if (index > -1) {
      editingItem.fileList.splice(index, 1);
      editingItem.imgList = editingItem.fileList.map((f: any) => f.url).join(',');
    }
  }
}

function openFlowSelector() {
  flowSelectorVisible.value = true;
}

function handleFlowConfirm(flow: FlowDefinition | FlowDefinition[]) {
  if (Array.isArray(flow) && flow.length > 0) {
    const flows = flow as FlowDefinition[];
    const nameList = flows.map(f => f.name);
    editingItem.flowName = nameList.join(',');
    editingItem.flowList = flows.map(f => ({
      id: f.id,
      name: f.name
    }));
  } else if (!Array.isArray(flow) && flow) {
    editingItem.flowName = (flow as FlowDefinition).name;
    editingItem.flowList = [
      {
        id: (flow as FlowDefinition).id,
        name: (flow as FlowDefinition).name
      }
    ];
  }
  flowSelectorVisible.value = false;
}

function handleFlowCancel() {
  flowSelectorVisible.value = false;
}

const informationColumnValue = computed({
  get: () => {
    if (!editingItem.informationColumn) return [];
    return editingItem.informationColumn.map((c: any) => c.id || c.key);
  },
  set: val => {
    editingItem.informationColumn = (val as any[]).map(id => ({
      id,
      name: columnList.value.find(c => c.id === id)?.name || ''
    }));
  }
});

onMounted(() => {
  loadData();
  loadColumnList();
  loadGroupSelect();
});
</script>

<template>
  <NSpin :show="loading">
    <NCard :bordered="false" size="small">
      <template #header>
        <div class="flex items-center justify-between">
          <span class="text-16px font-500">{{ $t('page.personalSetting.addBusiness.text1') }}</span>
          <NButton type="primary" @click="handleAdd">
            <template #icon><PlusIcon /></template>
            {{ $t('common.add') }}
          </NButton>
        </div>
      </template>

      <NDataTable :columns="columns" :data="businessList" :bordered="true" :loading="loading" size="small" />

      <NEmpty v-if="businessList.length === 0" :description="$t('common.noData')" class="mt-16px" />
    </NCard>

    <!-- 编辑/新增模态框 -->
    <NModal
      v-model:show="modalVisible"
      preset="card"
      :title="isEdit ? $t('common.edit') : $t('common.add')"
      :style="{ width: '900px', maxHeight: '85vh' }"
      :mask-closable="false"
    >
      <NScrollbar style="max-height: 70vh">
        <NForm :model="editingItem" label-placement="top">
          <NGrid :cols="2" :x-gap="24" :y-gap="16">
            <NGi :span="2">
              <NDivider>基础信息</NDivider>
            </NGi>
            <NGi>
              <NFormItem label="标题" required>
                <NInput v-model:value="editingItem.title" placeholder="输入标题" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="标题颜色">
                <NColorPicker v-model:value="editingItem.color" :swatches="predefineColors" :show-alpha="true" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="字号">
                <NInput v-model:value="editingItem.fontSize" placeholder="输入字号" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="简介颜色">
                <NColorPicker v-model:value="editingItem.blurbColor" :swatches="predefineColors" :show-alpha="true" />
              </NFormItem>
            </NGi>
            <NGi :span="2">
              <NFormItem label="简介">
                <NInput v-model:value="editingItem.blurb" type="textarea" :rows="2" placeholder="输入简介" />
              </NFormItem>
            </NGi>

            <NGi :span="2">
              <NDivider>业务选择</NDivider>
            </NGi>
            <NGi :span="2">
              <NFormItem label="选择业务" required>
                <NInput v-model:value="editingItem.flowName" placeholder="选择业务" readonly @click="openFlowSelector">
                  <template #suffix>
                    <NButton text size="small" @click.stop="openFlowSelector">
                      <span class="i-ant-design-select-outlined" />
                    </NButton>
                  </template>
                </NInput>
              </NFormItem>
            </NGi>

            <NGi :span="2">
              <NDivider>栏目配置</NDivider>
            </NGi>
            <NGi>
              <NFormItem label="轮播栏目">
                <NSelect
                  v-model:value="editingItem.rotationProgram"
                  :options="columnList.map(c => ({ label: c.name, value: c.id }))"
                  placeholder="请选择轮播栏目"
                  clearable
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="信息栏目">
                <NSelect
                  v-model:value="informationColumnValue"
                  :options="columnList.map(c => ({ label: c.name, value: c.id }))"
                  placeholder="请选择信息栏目"
                  multiple
                  clearable
                />
              </NFormItem>
            </NGi>
            <NGi :span="2">
              <NFormItem label="应用分类">
                <NTreeSelect
                  v-model:value="editingItem.applicationClassification"
                  :options="groupSelect"
                  multiple
                  clearable
                  placeholder="请选择应用分类"
                  :default-expand-all="true"
                />
              </NFormItem>
            </NGi>

            <NGi :span="2">
              <NFormItem label="信息栏目显示">
                <NSpace>
                  <NTag
                    v-for="(col, idx) in editingItem.columnList"
                    :key="idx"
                    :type="col.show ? 'success' : 'default'"
                  >
                    {{ col.title }}
                    <NSwitch v-model:value="col.show" size="small" class="ml-8px" />
                  </NTag>
                </NSpace>
              </NFormItem>
            </NGi>

            <NGi :span="2">
              <NDivider>样式配置</NDivider>
            </NGi>
            <NGi>
              <NFormItem label="样式">
                <NSelect v-model:value="editingItem.style" :options="styleOptions" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="排序">
                <NInputNumber v-model:value="editingItem.sort" :min="0" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="启用状态">
                <NSwitch v-model:value="editingItem.status" />
              </NFormItem>
            </NGi>

            <NGi :span="2">
              <NDivider>图片上传</NDivider>
            </NGi>
            <NGi :span="2">
              <NFormItem label="上传图片">
                <NUpload
                  action="/api/file/upload"
                  :file-list="editingItem.fileList || []"
                  :show-file-list="true"
                  accept="image/*"
                  name="file"
                  :max="3"
                  @finish="handleImageUpload"
                  @remove="handleImageRemove"
                >
                  <NButton size="small">
                    <span class="i-ant-design-upload-outlined" />
                    上传图片
                  </NButton>
                </NUpload>
              </NFormItem>
            </NGi>
          </NGrid>
        </NForm>
      </NScrollbar>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="modalVisible = false">{{ $t('common.cancel') }}</NButton>
          <NButton type="primary" :loading="saving" @click="handleModalSave">{{ $t('common.save') }}</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 流程选择器 -->
    <FlowSelector
      v-model:visible="flowSelectorVisible"
      :multiple="true"
      :selected-ids="editingItem.flowList.map((f: any) => f.id)"
      @confirm="handleFlowConfirm"
      @cancel="handleFlowCancel"
    />
  </NSpin>
</template>

<style scoped>
.mt-16px {
  margin-top: 16px;
}

.mb-16px {
  margin-bottom: 16px;
}

.ml-8px {
  margin-left: 8px;
}

.flow-selector-content {
  min-height: 300px;
}

.flow-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
</style>
