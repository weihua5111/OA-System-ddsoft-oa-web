<template>
  <div v-if="childData.show">
    <el-form-item label="打开数据选择器时传递的查询条件" v-if="excelSelectors.length > 0">
      <el-button type="primary" round size="mini" @click="dialogVisible = true">设置条件</el-button>
    </el-form-item>

    <el-dialog title="选择器查询条件" width="700px" v-model="dialogVisible">
      <el-collapse v-model="activeNames">
        <el-collapse-item v-for="(es, index) in excelSelectors" :key="es.orderId" :title="es.name" :name="index">
          <el-switch
            v-model="es.rowSelection"
            active-text="可选择"
            active-color="#13ce66"
            inactive-text="只查看"
            inactive-color="#ff4949"
            style="margin: 5px 20px"
          ></el-switch>
          <div>
            <el-select v-model="es.fuzzyProp" clearable style="width: 300px; margin: 5px 15px">
              <el-option v-for="item in controlElement" :key="item.key" :label="item.value" :value="item.key"></el-option>
            </el-select>
            <span>作为模糊查询条件</span>
          </div>
          <div v-for="(c, cIndex) in es.columnList" :key="cIndex">
            <el-select v-model="c.searchProp" clearable style="width: 300px; margin: 5px 15px">
              <el-option v-for="item in controlElement" :key="item.key" :label="item.value" :value="item.key"></el-option>
            </el-select>
            <span>作为列{{ c.column }}</span>
            <el-select v-model="c.searchType" clearable style="width: 100px; margin: 5px 15px">
              <el-option label="默认" value="默认"></el-option>
              <el-option label="最终" value="最终"></el-option>
            </el-select>
            <span>查询条件</span>
          </div>
        </el-collapse-item>
      </el-collapse>

      <template #footer>
        <el-button @click="handleDialogClose(data.excelSelectors)">取 消</el-button>
        <el-button type="primary" @click="handleExcelSelectorsChange(excelSelectors)">确 定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, watch } from 'vue';
import DataSelectorSelect from '_c/DataSelectorSelect';

const props = defineProps<{ data: any; childData: any }>();

const excelSelectors = ref<any[]>([]);
const controlElement = ref<any[]>([]);
const dialogVisible = ref(false);
const activeNames = ref<any[]>([]);

const deepClone = (obj: any) => JSON.parse(JSON.stringify(obj));

const dataSelectorChange = (value: any) => {
  props.data.selectors = value;
};

const resetData = () => {
  if (!props.childData.show) {
    delete props.data.excelSelectors;
    return;
  }
  const fcFormColumnArr = localStorage.getItem('fc-form-column-arr');
  controlElement.value = [];
  if (fcFormColumnArr != null) {
    controlElement.value = JSON.parse(fcFormColumnArr);
  }

  if (['', null, undefined].includes(props.data.excelSelectors)) {
    props.data.excelSelectors = [];
  }

  handleExcelSelectorsChange(props.data.excelSelectors);
};

const handleDialogClose = (selectors: any[]) => {
  dialogVisible.value = false;
};

const handleExcelSelectorsChange = (selectors: any[]) => {
  dialogVisible.value = false;
  activeNames.value = [0];
  props.data.excelSelectors = selectors.map((s) => {
    let val: any = { orderId: s.orderId, name: s.name, fuzzyProp: s.fuzzyProp || '', rowSelection: s.rowSelection };

    val.columnList = s.columnList
      .filter((c: any) => {
        return c.query;
      })
      .map((c: any) => {
        return { column: c.column, query: c.query, searchProp: c.searchProp || '', searchType: c.searchType || '默认' };
      });
    return val;
  });
  excelSelectors.value = deepClone(props.data.excelSelectors);
};

onMounted(() => {
  resetData();
});

watch(() => props.data.prop, () => {
  resetData();
});
</script>
