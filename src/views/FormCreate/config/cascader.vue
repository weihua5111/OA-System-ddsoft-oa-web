<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import type { FormInstance } from 'element-plus';
import { resetControlData } from '../widget/index';

const props = defineProps<{
  data: any;
}>();

const emit = defineEmits<{
  (e: 'changeCondition', value: any): void;
}>();

const validator = ref<any>({
  type: null,
  required: null,
  pattern: null,
  length: null
});

const dicOption = ref('1');
const dicCopy = ref<any[]>(JSON.parse(JSON.stringify(props.data.dicData)));
const dialogForm = ref<any>({});
const dialogVisible = ref(false);
const dialogRules = reactive({
  label: { required: true, message: '请输入label' },
  value: { required: true, message: '请输入value' }
});
const dialogStatus = ref('add');
const selectData = ref<any>(undefined);
const dialogInputType = ref('text');
const controlElement = ref<any[]>([]);
const treeRef = ref<any>(null);
const dialogFormRef = ref<FormInstance | null>(null);

onMounted(() => {
  const obj = resetControlData(props.data.condition, { forceUpdate });
  controlElement.value = obj.controlElement;
  forceUpdate();
  props.data.condition = obj.condition;
});

const forceUpdate = () => {
  // Force reactive update
};

const generateRule = () => {
  const rules: any[] = [];
  Object.keys(validator.value).forEach(key => {
    if ((validator.value as any)[key]) rules.push((validator.value as any)[key]);
  });
  props.data.rules = rules;
};

const handleTabClick = (tab: any) => {
  const { name } = tab;
  if (name == '1') {
    delete props.data.dicUrl;
    delete props.data.dicMethod;
    if (props.data.dicData.length == 0) props.data.dicData = JSON.parse(JSON.stringify(dicCopy.value));
  } else {
    props.data.dicData = [];
    props.data.dicUrl = '';
  }
};

const handleParentNodeAdd = () => {
  selectData.value = undefined;
  dialogStatus.value = 'add';
  dialogVisible.value = true;
};

const handleNodeAdd = (data: any) => {
  selectData.value = data;
  dialogStatus.value = 'add';
  dialogVisible.value = true;
};

const handleNodeRemove = (node: any, data: any) => {
  const parent = node.parent;
  const children = parent.data.children || parent.data;
  const index = children.findIndex((d: any) => d.id === data.id);
  children.splice(index, 1);
};

const handleDialogAdd = async () => {
  const valid = await dialogFormRef.value?.validate().catch(() => false);
  if (valid) {
    const { label, value } = dialogForm.value;
    const node = treeRef.value?.getNode(value);
    if (node) {
      ElMessage.error('value重复');
    } else {
      const data = selectData.value;
      const newNode: any = {
        label,
        value: dialogInputType.value == 'number' ? Number(value) : value
      };
      if (data) {
        if (!data.children) data.children = [];
        data.children.push(newNode);
      } else {
        props.data.dicData.push(newNode);
      }
      beforeClose();
    }
  }
};

const beforeClose = () => {
  dialogFormRef.value?.clearValidate();
  dialogForm.value = {};
  dialogVisible.value = false;
};

const copyCondition = () => {
  props.data.condition.push({
    conditionValue: '',
    controlFields: []
  });
};

const delCondition = (index: number | string) => {
  props.data.condition.splice(Number(index), 1);
  forceUpdate();
};

const handleChange = (controlFields: any) => {
  emit('changeCondition', controlFields);
};

watch(
  () => props.data.required,
  val => {
    if (val) validator.value.required = { required: true, message: `请选择${props.data.label}` };
    else validator.value.required = null;
    generateRule();
  }
);

watch(
  () => props.data.dicData,
  val => {
    if (val && val.length > 0 && !Object.is(val, dicCopy.value)) dicCopy.value = JSON.parse(JSON.stringify(val));
  },
  { deep: true }
);
</script>

<template>
  <div>
    <ElFormItem label="占位内容">
      <ElInput v-model="data.placeholder" placeholder="占位内容"></ElInput>
    </ElFormItem>
    <ElFormItem label="默认值">
      <ElInput v-model="data.valueDefault" placeholder="默认值"></ElInput>
    </ElFormItem>
    <ElFormItem label="字典配置">
      <br />
      <ElTabs v-model="dicOption" stretch @tab-click="handleTabClick">
        <ElTabPane label="静态数据" name="1">
          <ElTree
            ref="treeRef"
            :data="data.dicData"
            default-expand-all
            draggable
            node-key="value"
            :expand-on-click-node="false"
          >
            <template #default="{ node, data }">
              <span class="custom-tree-node">
                <span>{{ node.label }}</span>
                <span>
                  <ElButton link icon="el-icon-plus" @click="handleNodeAdd(data)"></ElButton>
                  <ElButton link class="danger" icon="el-icon-delete" @click="handleNodeRemove(node, data)"></ElButton>
                </span>
              </span>
            </template>
          </ElTree>
          <div style="margin-left: 22px">
            <ElButton link @click="handleParentNodeAdd">添加父级</ElButton>
          </div>
        </ElTabPane>
        <ElTabPane label="远端数据" name="2">
          网址
          <ElInput v-model="data.dicUrl" placeholder="远端数据字典网址"></ElInput>
          请求方法
          <ElSelect v-model="data.dicMethod" placeholder="请求方法" style="width: 100%">
            <ElOption label="POST" value="post"></ElOption>
            <ElOption label="GET" value="get"></ElOption>
          </ElSelect>
        </ElTabPane>
      </ElTabs>
    </ElFormItem>
    <ElFormItem label="选项分隔符">
      <ElInput v-model="data.separator" placeholder="选项分隔符"></ElInput>
    </ElFormItem>
    <ElFormItem label="是否显示选中值的完整路径">
      <ElSwitch v-model="data.showAllLevels"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="是否可清空">
      <ElSwitch v-model="data.clearable"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="是否可搜索">
      <ElSwitch v-model="data.filterable"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="是否只读">
      <ElSwitch v-model="data.readonly"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="是否禁用">
      <ElSwitch v-model="data.disabled"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="是否可见">
      <ElSwitch v-model="data.display"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="详情是否显示边框">
      <ElSwitch v-model="data.showBorder"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="是否必填">
      <ElSwitch v-model="data.required"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="是否动态显示">
      <ElSwitch v-model="data.isShowCondition"></ElSwitch>
    </ElFormItem>
    <ElFormItem v-if="data.isShowCondition">
      <div>显隐字段</div>
      <div v-for="(item, index) in data.condition" :key="index">
        <ElInput v-model="item.conditionValue" placeholder="条件值" style="width: 89%; margin-bottom: 5px"></ElInput>
        <ElSelect
          v-model="item.controlFields"
          value-key="key"
          style="width: 89%; margin-bottom: 5px"
          multiple
          placeholder="请选择显隐字段"
          @change="handleChange(item.controlFields)"
        >
          <ElOption v-for="i in controlElement" :key="i.key" :label="i.value" :value="i"></ElOption>
        </ElSelect>
        <AIcon type="plus-circle" style="margin-left: 5px" theme="twoTone" @click="copyCondition()" />
        <AIcon
          v-if="data.condition.length > 1"
          type="minus-circle"
          style="margin-left: 5px"
          theme="twoTone"
          two-tone-color="red"
          @click="delCondition(index)"
        />
      </div>
    </ElFormItem>
    <ElDialog v-model="dialogVisible" :rules="dialogRules" :before-close="beforeClose">
      <ElForm ref="dialogFormRef" :model="dialogForm" label-width="80px">
        <ElFormItem label="label">
          <ElInput v-model="dialogForm.label" placeholder="label"></ElInput>
        </ElFormItem>
        <ElFormItem label="value">
          <ElInput v-model="dialogForm.value" placeholder="value" :type="dialogInputType">
            <!-- 20261120-Vue3 修正：Vue2 的 slot="append" 在 Vue3 已废弃，append 插槽不再生效 -->
            <template #append>
              <ElSelect v-model="dialogInputType" placeholder="数据类型" style="width: 100px">
                <ElOption label="String" value="text"></ElOption>
                <ElOption label="Number" value="number"></ElOption>
              </ElSelect>
            </template>
          </ElInput>
        </ElFormItem>
      </ElForm>
      <template #footer>
        <span class="dialog-footer">
          <ElButton @click="dialogVisible = false">取 消</ElButton>
          <ElButton v-if="dialogStatus == 'add'" type="primary" @click="handleDialogAdd">确 定</ElButton>
          <!--        <el-button type="primary" @click="handleDialogUpdate" v-else>确 定</el-button>-->
        </span>
      </template>
    </ElDialog>
  </div>
</template>

<style lang="scss" scoped>
.custom-tree-node {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 14px;
  padding-right: 8px;
}
</style>
