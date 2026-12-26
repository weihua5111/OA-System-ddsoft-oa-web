<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import DataSelectorSelect from '@/components/DataSelectorSelect.vue';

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
  props.data.excelSelectors = selectors.map(s => {
    const val: any = { orderId: s.orderId, name: s.name, fuzzyProp: s.fuzzyProp || '', rowSelection: s.rowSelection };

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

watch(
  () => props.data.prop,
  () => {
    resetData();
  }
);
</script>

<template>
  <div v-if="childData.show">
    <ElFormItem v-if="excelSelectors.length > 0" label="打开数据选择器时传递的查询条件">
      <ElButton type="primary" round :size="'mini' as any" @click="dialogVisible = true">设置条件</ElButton>
    </ElFormItem>

    <ElDialog v-model="dialogVisible" title="选择器查询条件" width="700px">
      <ElCollapse v-model="activeNames">
        <ElCollapseItem v-for="(es, index) in excelSelectors" :key="es.orderId" :title="es.name" :name="index">
          <ElSwitch
            v-model="es.rowSelection"
            active-text="可选择"
            active-color="#13ce66"
            inactive-text="只查看"
            inactive-color="#ff4949"
            style="margin: 5px 20px"
          ></ElSwitch>
          <div>
            <ElSelect v-model="es.fuzzyProp" clearable style="width: 300px; margin: 5px 15px">
              <ElOption v-for="item in controlElement" :key="item.key" :label="item.value" :value="item.key"></ElOption>
            </ElSelect>
            <span>作为模糊查询条件</span>
          </div>
          <div v-for="(c, cIndex) in es.columnList" :key="cIndex">
            <ElSelect v-model="c.searchProp" clearable style="width: 300px; margin: 5px 15px">
              <ElOption v-for="item in controlElement" :key="item.key" :label="item.value" :value="item.key"></ElOption>
            </ElSelect>
            <span>作为列{{ c.column }}</span>
            <ElSelect v-model="c.searchType" clearable style="width: 100px; margin: 5px 15px">
              <ElOption label="默认" value="默认"></ElOption>
              <ElOption label="最终" value="最终"></ElOption>
            </ElSelect>
            <span>查询条件</span>
          </div>
        </ElCollapseItem>
      </ElCollapse>

      <template #footer>
        <ElButton @click="handleDialogClose(data.excelSelectors)">取 消</ElButton>
        <ElButton type="primary" @click="handleExcelSelectorsChange(excelSelectors)">确 定</ElButton>
      </template>
    </ElDialog>
  </div>
</template>
