<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NIcon } from 'naive-ui';
import { getLibraryClasses, getLibraryColumns } from '@/service/api/library';

const router = useRouter();

interface CategoryItem {
  id: string;
  name: string;
  columnId?: string;
  columnName?: string;
}

interface CategoryGroup {
  name: string;
  columnId: string;
  children: CategoryItem[];
  expanded: boolean;
}

const categoryGroups = ref<CategoryGroup[]>([]);

onMounted(() => {
  loadCategories();
});

const loadCategories = async () => {
  try {
    const res = await getLibraryColumns({ moduleId: 7 });
    if (res && res.length > 0) {
      const groups = await Promise.all(
        res.slice(0, 5).map(async (col: any) => {
          const group: CategoryGroup = {
            name: col.name,
            columnId: col.id,
            children: [],
            expanded: false
          };
          try {
            const classRes = await getLibraryClasses({ moduleId: 7, columnId: col.id });
            if (classRes && classRes.length > 0) {
              group.children = classRes.map((c: any) => ({
                id: c.id,
                name: c.name,
                columnId: c.columnId,
                columnName: c.columnName
              }));
            }
          } catch {}
          return group;
        })
      );
      categoryGroups.value = groups;
    }
  } catch (error) {
    // ignore
  }
};

const mouseDoc = () => {
  categoryGroups.value.forEach(g => {
    g.expanded = false;
  });
};

const mouserDoc = () => {
  // Keep expanded state
};

const toggleExpand = (index: number) => {
  categoryGroups.value[index].expanded = !categoryGroups.value[index].expanded;
};

const getList = (columnId: string) => {
  router.push({ path: '/library/list', query: { setid: columnId } });
};

const getListChild = (childId: string, columnId: string) => {
  router.push({ path: '/library/list', query: { setid: columnId, childId } });
};
</script>

<template>
  <div class="doc-title">
    <div class="doc-box">
      <div class="doc-class" @mouseleave="mouseDoc" @mouseenter="mouserDoc">
        <div
          v-for="(item, index) in categoryGroups"
          :key="index"
          class="doc-content"
          role="button"
          tabindex="0"
          @click="getList(item.columnId)"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <div class="doc" style="padding-left: 20px">
            <div class="doc-title-name">
              <span class="icon-wendang"></span>
              <span style="margin-left: 12px">{{ item.name }}</span>
            </div>
            <div class="doc-meg">
              <span
                v-for="(child, i) in item.children.slice(0, item.expanded ? undefined : 6)"
                :key="i"
                class="doc-meg-span"
                role="button"
                tabindex="0"
                @click.stop="getListChild(child.id, item.columnId)"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
              >
                {{ child.name }}
              </span>
              <span
                v-if="item.children.length > 6 && !item.expanded"
                class="doc-meg-span more"
                @click.stop="toggleExpand(index)"
              >
                更多
              </span>
            </div>
          </div>
          <div v-if="index < categoryGroups.length - 1" class="doc-solid"></div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.doc-box {
  position: relative;
}

.doc-class {
  position: absolute;
  width: 1288px;
  z-index: 3;
  background: rgb(var(--container-bg-color));
  border-radius: 10px;
  box-shadow: -9px 0px 18px 18px rgba(219, 214, 214, 0.14);
  top: -50px;
  padding-top: 34px;
  padding-bottom: 20px;
  display: flex;
}

.doc-content {
  width: 262px;
  display: flex;
  justify-content: center;
  cursor: pointer;
}

.doc {
  width: 262px;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.doc-title-name {
  font-size: 18px;
  font-weight: 400;
  text-align: left;
  color: #222222;
  display: flex;
  align-items: center;
}

.icon-wendang {
  display: inline-block;
  width: 16px;
  height: 16px;
  background: #4e80fd;
  border-radius: 2px;
}

.doc-meg {
  font-size: 14px;
  font-weight: 300;
  color: #666666;
  margin-top: 20px;
  display: flex;
  flex-wrap: wrap;
  width: 192px;
}

.doc-meg-span {
  display: inline-block;
  margin-right: 6px;
  margin-bottom: 8px;
  cursor: pointer;
  white-space: nowrap;
}

.doc-meg-span:hover {
  color: #4e80fd;
}

.doc-meg-span.more {
  color: #4e80fd;
}

.doc-solid {
  width: 1px;
  height: 97px;
  background: #eeeeee;
}
</style>
