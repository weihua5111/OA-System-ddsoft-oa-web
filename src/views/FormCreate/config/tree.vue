<template>
  <div>
    <el-form-item label="占位内容">
      <el-input v-model="data.placeholder" placeholder="占位内容"></el-input>
    </el-form-item>
    <el-form-item label="默认值">
      <el-input v-model="data.valueDefault" placeholder="默认值"></el-input>
    </el-form-item>
    <el-form-item label="字典配置">
      <br />
      <el-tabs v-model="dicOption" stretch @tab-click="handleTabClick">
        <el-tab-pane label="静态数据" name="1">
          <el-tree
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
                  <el-button link icon="el-icon-plus" @click.stop="handleNodeAdd(data)"></el-button>
                  <el-button link class="danger" icon="el-icon-delete" @click.stop="handleNodeRemove(node, data)"></el-button>
                </span>
              </span>
            </template>
          </el-tree>
          <div style="margin-left: 22px;">
            <el-button link @click="handleParentNodeAdd">添加父级</el-button>
          </div>
        </el-tab-pane>
        <el-tab-pane label="远端数据" name="2">
          <el-button style="margin-left: 22px;" link @click="handleDicDataSource">数据来源设置</el-button>
        </el-tab-pane>
      </el-tabs>
    </el-form-item>
    <el-form-item label="当有子级时,是否可选择父级">
      <el-switch v-model="data.parent"></el-switch>
    </el-form-item>
    <el-form-item label="是否多选">
      <el-switch v-model="data.multiple"></el-switch>
    </el-form-item>
    <el-form-item label="是否只读">
      <el-switch v-model="data.readonly"></el-switch>
    </el-form-item>
    <el-form-item label="是否禁用">
      <el-switch v-model="data.disabled"></el-switch>
    </el-form-item>
    <el-form-item label="是否可见">
      <el-switch v-model="data.display"></el-switch>
    </el-form-item>
    <el-form-item label="是否必填">
      <el-switch v-model="data.required"></el-switch>
    </el-form-item>
       <el-form-item label="是否动态显示">
      <el-switch v-model="data.isShowCondition"></el-switch>
    </el-form-item>
    <el-form-item v-if="data.isShowCondition">
      <div>
        显隐字段
      </div>
      <div v-for="(item, index) in data.condition" :key="index">
        <el-input v-model="item.conditionValue" placeholder="条件值" style="width: 89%;margin-bottom:5px"></el-input>
        <el-select v-model="item.controlFields" value-key="key" style="width: 89%;margin-bottom:5px" multiple placeholder="请选择显隐字段" @change="handleChange(item.controlFields)">
          <el-option v-for="i in controlElement" :key="i.key" :label="i.value" :value="i"></el-option>
        </el-select>
        <a-icon type="plus-circle" style="margin-left: 5px" theme="twoTone" @click="copyCondition()" />
        <a-icon
          type="minus-circle"
          style="margin-left: 5px"
          theme="twoTone"
          twoToneColor="red"
          v-if="data.condition.length > 1"
          @click="delCondition(index)"
        />
      </div>
    </el-form-item>
    <el-dialog :model-value="dialogVisible" :rules="dialogRules" :before-close="beforeClose">
      <el-form ref="dialogFormRef" :model="dialogForm" label-width="80px">
        <el-form-item label="label">
          <el-input v-model="dialogForm.label" placeholder="label"></el-input>
        </el-form-item>
        <el-form-item label="value">
          <el-input v-model="dialogForm.value" placeholder="value" :type="dialogInputType">
            <template #append>
              <el-select
                v-model="dialogInputType"
                placeholder="数据类型"
                style="width: 100px"
              >
                <el-option label="String" value="text"></el-option>
                <el-option label="Number" value="number"></el-option>
              </el-select>
            </template>
          </el-input>
        </el-form-item>
      </el-form>
      <template #footer>
        <span class="dialog-footer">
          <el-button @click="dialogVisible = false">取 消</el-button>
          <el-button type="primary" @click="handleDialogAdd" v-if="dialogStatus == 'add'">确 定</el-button>
        </span>
      </template>
    </el-dialog>
    <dic-data-source ref="dicDataSourceRef" @ok="handleDicDataSourceOk"></dic-data-source>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, watch } from 'vue';
import { ElMessage } from 'element-plus';
import DicDataSource from './dicDataSource.vue';
import { resetControlData } from '../widget/index';

const props = defineProps<{ data: any }>();

const tree = ref();
const dicDataSourceRef = ref();
const dialogFormRef = ref();
const validator = reactive({
  type: null as any,
  required: null as any,
  pattern: null as any,
  length: null as any,
});
const dicOption = ref('1');
const dicCopy = ref<any[]>([]);
const dialogForm = ref<any>({});
const dialogVisible = ref(false);
const dialogRules = {
  label: { required: true, message: '请输入label' },
  value: { required: true, message: '请输入value' },
};
const dialogStatus = ref('add');
const selectData = ref<any>(undefined);
const dialogInputType = ref('text');
const controlElement = ref<any[]>([]);

const generateRule = () => {
  const rules: any[] = [];
  Object.keys(validator).forEach((key) => {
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
          value: dialogInputType.value == 'number' ? new Number(value) : value,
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
    controlFields: [],
  });
};

const delCondition = (index: number) => {
  props.data.condition.splice(index, 1);
};

const handleChange = (controlFields: any) => {
  emit('changeCondition', controlFields);
};

const emit = defineEmits(['changeCondition']);

onMounted(() => {
  resetData();
  const obj = resetControlData(props.data.condition, { data: props.data });
  controlElement.value = obj.controlElement;
  props.data.condition = obj.condition;
});

watch(() => props.data.required, (val) => {
  if (val) validator.required = { required: true, message: `请选择${props.data.label}` };
  else validator.required = null;
  generateRule();
});

watch(() => props.data.dicData, (val) => {
  if (val && val.length > 0 && !Object.is(val, dicCopy.value)) dicCopy.value = deepClone(val);
}, { deep: true });

watch(() => props.data.multiple, (val) => {
  if (val) props.data.defaultValue = [];
  else delete props.data.defaultValue;
});

watch(() => props.data.prop, () => {
  resetData();
});
</script>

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
