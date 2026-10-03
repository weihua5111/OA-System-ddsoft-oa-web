<script setup>
// 20260109-阙亦淡-新手引导状态改为从后台获取，不再使用localStorage
// 20260109-阙亦淡-暂时禁用新手引导，以后需要时取消注释
import { onMounted, ref } from 'vue';
import { useTemplatesStore } from '@/views/design/store';

const templatesStore = useTemplatesStore();

// 20260109-阙亦淡-从后台获取新手引导状态
// 20260109-阙亦淡-暂时禁用，固定为false不显示
const open = ref(false);

onMounted(() => {
  // 20260109-阙亦淡-暂时禁用新手引导，以后开时取消下面注释
  // if (templatesStore.serverDataLoaded) {
  //   open.value = !templatesStore.getTourCompleted();
  // } else {
  //   open.value = true;
  // }
});

// 20260109-阙亦淡-关闭引导时保存状态到后台
const closeTour = () => {
  open.value = false;
  templatesStore.updateTourCompleted(true);
};
</script>

<template>
  <div>
    <ElTour v-model="open" @close="closeTour()" @finish="closeTour()">
      <ElTourStep target=".left-top-tabs" title="">
        <div>快捷创建设计，上传文件，参考精准定位</div>
      </ElTourStep>
      <ElTourStep
        target="#left-tabs-editor"
        :title="$t('message.edit')"
        description="打造您的图案轶事，轻松编辑，让各种信息可视化操作界面，创意自流淌。"
      />
      <ElTourStep
        target="#left-tabs-template"
        :title="$t('message.template')"
        description="探索推荐模板，整合我的画稿和团队传承，抛洒创意边隅，共创愈趋精品。"
      />
      <ElTourStep
        target="#left-tabs-material"
        :title="$t('message.material')"
        description="发现推荐素材，管理我的收钸，查阅我的购买，一整顿整合，创意无限构筑。"
      />
      <ElTourStep
        target="#left-tabs-text"
        :title="$t('message.text')"
        description="横向配合，纵创新意，文字编排的艺术创作。"
      />
      <ElTourStep
        target="#left-tabs-image"
        :title="$t('message.image')"
        description="上传精美图片，探索优选推介，整理我的收藏，美术自在掌握之中。"
      />
      <ElTourStep
        target="#left-tabs-toolkit"
        :title="$t('message.tool')"
        description="快速生成条码、二维码，AI智能抠图技术，提升效率体验智能之选。"
      />
      <ElTourStep
        target="#left-tabs-layer"
        :title="$t('message.layer')"
        description="拖动弹排序、一键显示或隐藏元素；交点锁定、解锁图层，创意无限，随意删除，掌控您的设计流程。"
      />
      <ElTourStep
        target="#left-tabs-help"
        :title="$t('message.help')"
        description="遇见困难？访问帮助中心，新手指南、使用教程、快捷键助您增效，意见即反馈，在线客服实时应答。"
      />
    </ElTour>
  </div>
</template>

<style lang="scss" scoped></style>
