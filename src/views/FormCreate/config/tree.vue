<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { resetControlData } from '../widget/index';
import DicDataSource from './dicDataSource.vue';

const props = defineProps<{ data: any }>();

const emit = defineEmits(['changeCondition']);
const tree = ref();
const dicDataSourceRef = ref();
const dialogFormRef = ref();
const validator = reactive({
  type: null as any,
  required: null as any,
  pattern: null as any,
  length: null as any
});
const dicOption = ref('1');
const dicCopy = ref<any[]>([]);
const dialogForm = ref<any>({});
const dialogVisible = ref(false);
const dialogRules = {
  label: { required: true, message: '请输入label' },
  value: { required: true, message: '请输入value' }
};
const dialogStatus = ref('add');
const selectData = ref<any>(undefined);
const dialogInputType = ref('text');
const controlElement = ref<any[]>([]);

const generateRule = () => {
  const rules: any[] = [];
  Object.keys(validator).forEach(key => {
    if ((validator as any)[key]) rules.push((validator as any)[key]);
  });
  props.data.rules = rules;
};

const deepClone = (obj: any) => JSON.parse(JSON.stringify(obj));

const resetData = () => {
  dicCopy.value = deepClone(props.data.dicData);
  if (props.data.dicData == 0 && props.data.dicDataSource && props.data.dicDataSource.sourceType) {
    dicOption.value = '2';
  } else {
    dicOption.value = '1';
  }
};

const handleTabClick = (tab: any) => {
  const { name } = tab;
  if (name == '1') {
    delete props.data.dicUrl;
    delete props.data.dicMethod;
    if (props.data.dicData.length == 0) props.data.dicData = dicCopy.value;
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

const handleDialogAdd = () => {
  dialogFormRef.value.validate((valid: boolean) => {
    if (valid) {
      const { label, value } = dialogForm.value;
      const node = tree.value.getNode(value);
      if (node) {
        ElMessage.error('value重复');
      } else {
        const data = selectData.value;
        const newNode = {
          label,
          value: dialogInputType.value == 'number' ? new Number(value) : value
        };
        if (data) {
          if (!data.children) data.children = [];
          data.children.push(newNode);
        } else {
          props.data.dicDataSource = {};
          props.data.dicData[props.data.dicData.length] = newNode;
        }
        beforeClose();
      }
    }
  });
};

const beforeClose = () => {
  dialogFormRef.value.clearValidate();
  dialogForm.value = {};
  dialogVisible.value = false;
};

const handleDicDataSource = () => {
  dicDataSourceRef.value.edit(props.data);
};

const handleDicDataSourceOk = (data: any) => {
  props.data.dicDataSource = data;
};

const copyCondition = () => {
  props.data.condition.push({
    conditionValue: '',
    controlFields: []
  });
};

const delCondition = (index: number | string) => {
  props.data.condition.splice(Number(index), 1);
};

const handleChange = (controlFields: any) => {
  emit('changeCondition', controlFields);
};

onMounted(() => {
  resetData();
  const obj = resetControlData(props.data.condition, { data: props.data });
  controlElement.value = obj.controlElement;
  props.data.condition = obj.condition;
});

watch(
  () => props.data.required,
  val => {
    if (val) validator.required = { required: true, message: `请选择${props.data.label}` };
    else validator.required = null;
    generateRule();
  }
);

watch(
  () => props.data.dicData,
  val => {
    if (val && val.length > 0 && !Object.is(val, dicCopy.value)) dicCopy.value = deepClone(val);
  },
  { deep: true }
);

watch(
  () => props.data.multiple,
  val => {
    if (val) props.data.defaultValue = [];
    else delete props.data.defaultValue;
  }
);

watch(
  () => props.data.prop,
  () => {
    resetData();
  }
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
            ref="tree"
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
                  <ElButton link icon="el-icon-plus" @click.stop="handleNodeAdd(data)"></ElButton>
                  <ElButton
                    link
                    class="danger"
                    icon="el-icon-delete"
                    @click.stop="handleNodeRemove(node, data)"
                  ></ElButton>
                </span>
              </span>
            </template>
          </ElTree>
          <div style="margin-left: 22px">
            <ElButton link @click="handleParentNodeAdd">添加父级</ElButton>
          </div>
        </ElTabPane>
        <ElTabPane label="远端数据" name="2">
          <ElButton style="margin-left: 22px" link @click="handleDicDataSource">数据来源设置</ElButton>
        </ElTabPane>
      </ElTabs>
    </ElFormItem>
    <ElFormItem label="当有子级时,是否可选择父级">
      <ElSwitch v-model="data.parent"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="是否多选">
      <ElSwitch v-model="data.multiple"></ElSwitch>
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
    <ElDialog :model-value="dialogVisible" :rules="dialogRules" :before-close="beforeClose">
      <ElForm ref="dialogFormRef" :model="dialogForm" label-width="80px">
        <ElFormItem label="label">
          <ElInput v-model="dialogForm.label" placeholder="label"></ElInput>
        </ElFormItem>
        <ElFormItem label="value">
          <ElInput v-model="dialogForm.value" placeholder="value" :type="dialogInputType">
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
        </span>
      </template>
    </ElDialog>
    <DicDataSource ref="dicDataSourceRef" @ok="handleDicDataSourceOk"></DicDataSource>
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
