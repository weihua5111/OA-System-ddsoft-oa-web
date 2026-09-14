<template>
  <div class="business-container-wrapper">
    <!-- 悬浮工具栏 - 使用 Teleport 挂载到 body -->
    <Teleport to="body">
      <Toolbar
        ref="toolbarRef"
        :container="hoverContainer"
        @openSettings="openSettingsDialog"
        @openTitle="openTitleDialog"
        @deleted="onContainerDeleted"
      />
    </Teleport>

    <!-- 设置弹框 -->
    <el-dialog
      v-model="settingsDialogVisible"
      :width="settingsDialogWidth"
      :close-on-click-modal="false"
      :modal="false"
      draggable
      append-to-body
      destroy-on-close
      class="settings-dialog"
    >
      <template #header>
        <div class="dialog-header">
          <span class="dialog-title">设置</span>
          <div class="dialog-name-input">
            <span class="name-label">容器名称：</span>
            <el-input
              v-model="containerDisplayName"
              placeholder="输入容器名称"
              size="small"
              style="width: 200px;"
              @input="onContainerNameChange"
            />
          </div>
        </div>
      </template>
      <SettingsContent
        ref="settingsContentRef"
        v-if="hoverContainer"
        :container="hoverContainer"
        @loadPage="handleLoadPage"
        @openUrl="handleOpenUrl"
        @configChanged="patchCurrentOverlay"
      />
      <template #footer>
        <el-button @click="closeSettingsDialog">关闭</el-button>
        <el-button type="primary" @click="saveToLocal">保存</el-button>
      </template>
    </el-dialog>

    <!-- 标题设置弹框 -->
    <el-dialog
      v-model="titleDialogVisible"
      title="标题设置"
      width="600px"
      :close-on-click-modal="false"
      :modal="false"
      draggable
      append-to-body
      destroy-on-close
    >
      <TitleConfigPanel
        v-if="hoverContainer"
        ref="titleConfigPanelRef"
        :container="hoverContainer"
        @configChanged="patchCurrentOverlay"
      />
      <template #footer>
        <el-button @click="titleDialogVisible = false">关闭</el-button>
        <el-button type="primary" @click="saveToLocal">保存</el-button>
      </template>
    </el-dialog>

    <!-- 编辑器内的内容覆盖层 -->
    <!-- 2026-09-14 chenweihua：变换中内容区保持显示（藏了会透出蓝底/变透明）；靠直写 DOM transform 减残影 -->
    <div ref="overlaysRootRef" class="bc-editor-overlays">
      <div
        v-for="overlay in containerOverlays"
        :key="overlay.id"
        class="bc-overlay-item"
        :data-bc-id="overlay.id"
        :class="{
          'bc-overlay-carousel': overlay.type === 'carousel',
          'bc-overlay-has-title': overlay.titleHeight > 0
        }"
        :style="overlay.style"
      >
        <!-- 2026-09-14 chenweihua：HTML 标题（选中/移动时 canvas 不再画标题，从源头去掉标题下蓝条） -->
        <div
          v-if="overlay.titleHeight > 0"
          class="bc-overlay-title-shield"
          :style="{
            height: `${overlay.titleHeight}px`,
            top: `${-overlay.titleHeight}px`,
            background: overlay.titleBg || '#ffffff',
            color: overlay.titleColor || '#333333',
            fontSize: `${overlay.titleFontSize || 14}px`
          }"
        >
          <span class="bc-overlay-title-text">{{ overlay.titleText || '我是标题' }}</span>
        </div>
        <div class="bc-overlay-body">
        <!-- 页面类型：有 URL 就加载 iframe -->
        <iframe
          v-if="overlay.type === 'page' && overlay.url"
          :src="overlay.url"
          frameborder="0"
          class="bc-overlay-iframe"
        ></iframe>

        <!-- 轮播图类型：启用事件以支持自动轮播和点击 -->
        <CarouselViewer
          v-else-if="overlay.type === 'carousel' && overlay.config"
          :config="overlay.config"
          :width="parseFloat(overlay.style.width)"
          :height="parseFloat(overlay.style.height)"
          class="bc-carousel-viewer"
        />

        <!-- 菜单类型：使用 HTML 渲染清晰的菜单 -->
        <LeftMenu
          v-else-if="overlay.type === 'menu' && overlay.menuConfig?.layout === 'left'"
          :config="overlay.menuConfig"
          class="bc-menu-viewer"
        />
        <TopMenu
          v-else-if="overlay.type === 'menu' && overlay.menuConfig?.layout === 'top'"
          :config="overlay.menuConfig"
          class="bc-menu-viewer"
        />

        <!-- 应用类型：使用 HTML 渲染清晰的应用列表 -->
        <AppViewer
          v-else-if="overlay.type === 'app' && overlay.appConfig"
          :config="overlay.appConfig"
          :width="parseFloat(overlay.style.width)"
          :height="parseFloat(overlay.style.height)"
          class="bc-app-viewer"
        />

        <!-- 文件夹类型：使用 FolderViewer 渲染文件夹Tab和网格 -->
        <FolderViewer
          v-else-if="overlay.type === 'folder' && overlay.folderConfig"
          :config="overlay.folderConfig"
          :width="parseFloat(overlay.style.width)"
          :height="parseFloat(overlay.style.height)"
          class="bc-folder-viewer"
        />

        <!-- 20260914-chenweihua-布局容器 -->
        <LayoutContainerViewer
          v-else-if="overlay.type === 'layoutContainer' && overlay.layoutContainerConfig"
          :config="overlay.layoutContainerConfig"
          :width="parseFloat(overlay.style.width)"
          :height="parseFloat(overlay.style.height)"
          :interactive="false"
          class="bc-layout-container-viewer"
        />

        <!-- 20260915-chenweihua-办事通：编辑态只看效果 -->
        <BanShiTongViewer
          v-else-if="overlay.type === 'banShiTong' && overlay.banShiTongConfig"
          :config="overlay.banShiTongConfig"
          :width="parseFloat(overlay.style.width)"
          :height="parseFloat(overlay.style.height)"
          :interactive="false"
          class="bc-banshitong-viewer"
        />

        <!-- 文章列表类型：使用 ArticleViewer 渲染文章列表 -->
        <ArticleViewer
          v-else-if="overlay.type === 'articleList' && overlay.articleListConfig"
          :config="overlay.articleListConfig"
          :width="parseFloat(overlay.style.width)"
          :height="parseFloat(overlay.style.height)"
          class="bc-article-viewer"
        />

        <!-- 搜索类型：使用 SearchViewer 渲染搜索框 -->
        <SearchViewer
          v-else-if="overlay.type === 'search' && overlay.searchConfig"
          :config="overlay.searchConfig"
          :width="parseFloat(overlay.style.width)"
          :height="parseFloat(overlay.style.height)"
          class="bc-search-viewer"
        />

        <!-- 办事平台/政务服务大厅类型 -->
        <ServiceHallViewer
          v-else-if="overlay.type === 'serviceHall' || overlay.type === 'procurement'"
          class="bc-service-hall-viewer"
        />

        <!-- 自助平台类型 -->
        <EmployeeServiceViewer
          v-else-if="overlay.type === 'employeeService'"
          class="bc-employee-service-viewer"
        />

        <!-- 应用工作台类型 -->
        <AppCenterViewer
          v-else-if="overlay.type === 'appWorkbench'"
          class="bc-app-workbench-viewer"
        />

        <!-- 帮助中心类型 -->
        <HelpCenterViewer
          v-else-if="overlay.type === 'helpCenter'"
          class="bc-help-center-viewer"
        />

        <!-- 项目管理类型 -->
        <ProjectViewer
          v-else-if="overlay.type === 'projectManage'"
          class="bc-project-viewer"
        />

        <!-- 合同管理类型 -->
        <ContractViewer
          v-else-if="overlay.type === 'contractManage'"
          class="bc-contract-viewer"
        />

        <!-- 人事系统类型 -->
        <HumanResourcesViewer
          v-else-if="overlay.type === 'hrManage'"
          class="bc-hr-manage-viewer"
        />

        <!-- 应用中心类型 -->
        <AppCenter2Viewer
          v-else-if="overlay.type === 'appCenter'"
          class="bc-app-center-viewer"
        />

        <!-- 首页模板类型 -->
        <HomeTemplateViewer
          v-else-if="overlay.type === 'homeTemplate'"
          class="bc-home-template-viewer"
        />

        <!-- 登录页面类型 -->
        <LoginPageViewer
          v-else-if="overlay.type === 'loginPage'"
          class="bc-login-page-viewer"
        />

        <!-- 培训平台类型 -->
        <TrainingPlatformViewer
          v-else-if="overlay.type === 'trainingPlatform'"
          class="bc-training-platform-viewer"
        />

        <!-- 20260428-首页面板业务组件渲染 -->

        <!-- 用户信息类 -->
        <UserInfoOneViewer v-else-if="overlay.type === 'userInfoOne'" class="bc-user-info-one-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
        />
        <UserInfoTwoViewer v-else-if="overlay.type === 'userInfoTwo'" class="bc-user-info-two-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
        />
        <UserInfoThreeViewer v-else-if="overlay.type === 'userInfoThree'" class="bc-user-info-three-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
        />

        <!-- 快捷入口类 -->
        <QuickAppViewer
          v-else-if="overlay.type === 'quickApp'"
          class="bc-quick-app-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />
        <QuickApp2Viewer v-else-if="overlay.type === 'quickApp2'" class="bc-quick-app-2-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />
        <QuickApp3Viewer v-else-if="overlay.type === 'quickApp3'" class="bc-quick-app-3-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />
        <RecentAppViewer
          v-else-if="overlay.type === 'recentApp'"
          class="bc-recent-app-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />

        <!-- 业务流程类 -->
        <BusinessPanelViewer v-else-if="overlay.type === 'businessPanel'" class="bc-business-panel-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />
        <ProcessStartViewer v-else-if="overlay.type === 'processStart'" class="bc-process-start-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />
        <FlowReportViewer v-else-if="overlay.type === 'flowReport'" class="bc-flow-report-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />

        <!-- 交互面板类 -->
        <CommentViewer v-else-if="overlay.type === 'comment'" class="bc-comment-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />
        <MessagePanel1Viewer v-else-if="overlay.type === 'messagePanel1'" class="bc-message-panel-1-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />
        <MessagePanel2Viewer v-else-if="overlay.type === 'messagePanel2'" class="bc-message-panel-2-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />

        <!-- 资讯类 -->
        <NewsPanelViewer v-else-if="overlay.type === 'newsPanel'" class="bc-news-panel-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />
        <NewsPanel2Viewer v-else-if="overlay.type === 'newsPanel2'" class="bc-news-panel-2-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />
        <NoticePanelViewer v-else-if="overlay.type === 'noticePanel'" class="bc-notice-panel-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />
        <NoticePanel2Viewer v-else-if="overlay.type === 'noticePanel2'" class="bc-notice-panel-2-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />

        <!-- 日程类 -->
        <CalendarPanelViewer v-else-if="overlay.type === 'calendar'" class="bc-calendar-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />
        <Calendar1Viewer v-else-if="overlay.type === 'calendar1'" class="bc-calendar-1-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />
        <Calendar2Viewer v-else-if="overlay.type === 'calendar2'" class="bc-calendar-2-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />

        <!-- 会议类 -->
        <ConferencePanelViewer v-else-if="overlay.type === 'conferencePanel'" class="bc-conference-panel-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />
        <ConferencePanel2Viewer v-else-if="overlay.type === 'conferencePanel2'" class="bc-conference-panel-2-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />

        <!-- 项目管理类 -->
        <ProjectPanelViewer v-else-if="overlay.type === 'projectPanel'" class="bc-project-panel-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />
        <ProjectPanel2Viewer v-else-if="overlay.type === 'projectPanel2'" class="bc-project-panel-2-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />

        <!-- 任务类 -->
        <TaskPanelViewer v-else-if="overlay.type === 'taskPanel'" class="bc-task-panel-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />
        <TaskPanel1Viewer v-else-if="overlay.type === 'taskPanel1'" class="bc-task-panel-1-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />
        <TaskPanel2Viewer v-else-if="overlay.type === 'taskPanel2'" class="bc-task-panel-2-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />
        <TaskPanel3Viewer
          v-else-if="overlay.type === 'taskPanel3'"
          class="bc-task-panel-3-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />
        <BacklogPanelViewer v-else-if="overlay.type === 'backlogPanel'" class="bc-backlog-panel-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />
        <BacklogPanel2Viewer v-else-if="overlay.type === 'backlogPanel2'" class="bc-backlog-panel-2-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />
        <WorkGroupViewer v-else-if="overlay.type === 'workGroup'" class="bc-work-group-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />
        <KeyTaskPanelViewer v-else-if="overlay.type === 'keyTask'" class="bc-key-task-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />

        <!-- 文件类 -->
        <FliePanelViewer v-else-if="overlay.type === 'fliePanel'" class="bc-flie-panel-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />

        <!-- 考勤类 -->
        <CheckInPanelViewer v-else-if="overlay.type === 'checkIn'" class="bc-check-in-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />
        <CheckIn2PanelViewer v-else-if="overlay.type === 'checkIn2'" class="bc-check-in-2-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />
        <CheckIn3PanelViewer v-else-if="overlay.type === 'checkIn3'" class="bc-check-in-3-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />
        <CheckIn4PanelViewer v-else-if="overlay.type === 'checkIn4'" class="bc-check-in-4-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />
        <CheckInPanel1Viewer v-else-if="overlay.type === 'checkInPanel1'" class="bc-check-in-panel-1-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
        />

        <!-- 数据展示类 -->
        <WeatherPanelViewer v-else-if="overlay.type === 'weather'" class="bc-weather-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />
        <DataSelectorPanelViewer v-else-if="overlay.type === 'dataSelector'" class="bc-data-selector-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />
        <TablePanelViewer v-else-if="overlay.type === 'tableComponent'" class="bc-table-component-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />
        <RankingPanelViewer v-else-if="overlay.type === 'rankingList'" class="bc-ranking-list-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />
        <DataCenterPanelViewer v-else-if="overlay.type === 'dataCenter'" class="bc-data-center-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />
        <StatisticalPanelViewer v-else-if="overlay.type === 'statistical'" class="bc-statistical-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />

        <!-- 轮播类 -->
        <SlideshowPanelViewer v-else-if="overlay.type === 'slideshow'" class="bc-slideshow-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />
        <CarouselPanelViewer v-else-if="overlay.type === 'carouselPanel'" class="bc-carousel-panel-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />

        <!-- 图表类 -->
        <MindMapViewer v-else-if="overlay.type === 'mindmap'" class="bc-mindmap-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />

        <!-- 通讯录类 -->
        <AddressBookPanelViewer v-else-if="overlay.type === 'addressBook'" class="bc-address-book-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />
        <AddressBook2PanelViewer v-else-if="overlay.type === 'addressBook2'" class="bc-address-book-2-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />
        <AddressBook3PanelViewer v-else-if="overlay.type === 'addressBook3'" class="bc-address-book-3-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />

        <!-- 用餐类 -->
        <MealPanelViewer v-else-if="overlay.type === 'mealPanel'" class="bc-meal-panel-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />
        <DutyManagementPanelViewer v-else-if="overlay.type === 'dutyManagement'" class="bc-duty-management-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />

        <!-- 专题类 -->
        <AffairsTopicPanelViewer v-else-if="overlay.type === 'affairsTopic'" class="bc-affairs-topic-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />
        <NewFlowPanelViewer v-else-if="overlay.type === 'newFlow'" class="bc-new-flow-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />
        <AffairsPlatformNavPanelViewer v-else-if="overlay.type === 'affairsPlatformNav'" class="bc-affairs-platform-nav-viewer"
          :showBuiltinTitle="overlay.titleConfig?.showBuiltinTitle"
          :builtinTitle="overlay.titleConfig?.builtinTitle"
          :builtinMore="overlay.titleConfig?.builtinMore"
        />

        <!-- 20260822-工作台卡片业务组件（/wecom/workbench 各卡片，接收 workbenchConfig） -->
        <CarouselBannerViewer v-else-if="overlay.type === 'carouselBanner'" class="bc-wb-card-viewer"
          :config="overlay.config?.workbenchConfig"
        />
        <SolidBannerViewer v-else-if="overlay.type === 'solidBanner'" class="bc-wb-card-viewer"
          :config="overlay.config?.workbenchConfig"
        />
        <DynamicDataViewer v-else-if="overlay.type === 'dynamicData'" class="bc-wb-card-viewer"
          :config="overlay.config?.workbenchConfig"
        />
        <TodoDataViewer v-else-if="overlay.type === 'todoData'" class="bc-wb-card-viewer"
          :config="overlay.config?.workbenchConfig"
        />
        <NoticeColumnViewer v-else-if="overlay.type === 'noticeColumn'" class="bc-wb-card-viewer"
          :config="overlay.config?.workbenchConfig"
        />
        <QuickEntryViewer v-else-if="overlay.type === 'quickEntry'" class="bc-wb-card-viewer"
          :config="overlay.config?.workbenchConfig"
        />
        <SystemAppsViewer v-else-if="overlay.type === 'systemApps'" class="bc-wb-card-viewer"
          :config="overlay.config?.workbenchConfig"
        />
        <CommonMaterialsViewer v-else-if="overlay.type === 'commonMaterials'" class="bc-wb-card-viewer"
          :config="overlay.config?.workbenchConfig"
        />

        <!-- 2026-09-14 chenweihua：无内容时给有色占位底，便于在灰画布上识别 -->
        <div
          v-else
          class="bc-overlay-placeholder"
          :style="{ background: overlay.emptyBg || '#E8F3FF' }"
        >
          {{ overlay.placeholder || '请配置内容' }}
        </div>
        <!-- 遮罩层，防止 iframe 捕获鼠标事件影响编辑（轮播图和菜单类型不需要遮罩） -->
        <div v-if="overlay.type !== 'carousel' && overlay.type !== 'menu'" class="bc-overlay-mask" @mousedown.stop></div>
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import { ref, computed, onMounted, onUnmounted, nextTick, shallowRef, toRaw } from 'vue'
import { util } from 'fabric'
import { ElMessage } from 'element-plus'
import { BusinessContainer } from '@/views/design/extension/object/BusinessContainer'
import { ElementNames } from '@/views/design/types/elements'
import useCanvas from '@/views/design/views/Canvas/useCanvas'
import { useTemplatesStore } from '@/views/design/store'
import Toolbar from './Toolbar.vue'
import SettingsContent from './SettingsContent.vue'
import TitleConfigPanel from './TitleConfigPanel.vue'
import CarouselViewer from './viewers/CarouselViewer.vue'
import AppViewer from './viewers/AppViewer.vue'
import FolderViewer from './viewers/FolderViewer.vue'
import LayoutContainerViewer from './viewers/LayoutContainerViewer.vue'
import BanShiTongViewer from './viewers/BanShiTongViewer.vue'
import ArticleViewer from './viewers/ArticleViewer.vue'
import SearchViewer from './viewers/SearchViewer.vue'
import { defaultBanShiTongConfig } from '@/views/design/types/businessContainer'
import ServiceHallViewer from './viewers/ServiceHallViewer.vue'
import EmployeeServiceViewer from './viewers/EmployeeServiceViewer.vue'
import AppCenterViewer from './viewers/AppCenterViewer.vue'
import HelpCenterViewer from './viewers/HelpCenterViewer.vue'
import ProjectViewer from './viewers/ProjectViewer.vue'
import ContractViewer from './viewers/ContractViewer.vue'
import HumanResourcesViewer from './viewers/HumanResourcesViewer.vue'
import AppCenter2Viewer from './viewers/AppCenter2Viewer.vue'
import HomeTemplateViewer from './viewers/HomeTemplateViewer.vue'
import LoginPageViewer from './viewers/LoginPageViewer.vue'
import TrainingPlatformViewer from './viewers/TrainingPlatformViewer.vue'
// 20260428-首页面板业务组件导入
import UserInfoOneViewer from './viewers/UserInfoOneViewer.vue'
import UserInfoTwoViewer from './viewers/UserInfoTwoViewer.vue'
import UserInfoThreeViewer from './viewers/UserInfoThreeViewer.vue'
import QuickAppViewer from './viewers/QuickAppViewer.vue'
import QuickApp2Viewer from './viewers/QuickApp2Viewer.vue'
import QuickApp3Viewer from './viewers/QuickApp3Viewer.vue'
import RecentAppViewer from './viewers/RecentAppViewer.vue'
import BusinessPanelViewer from './viewers/BusinessPanelViewer.vue'
import ProcessStartViewer from './viewers/ProcessStartViewer.vue'
import FlowReportViewer from './viewers/FlowReportViewer.vue'
import CommentViewer from './viewers/CommentViewer.vue'
import MessagePanel1Viewer from './viewers/MessagePanel1Viewer.vue'
import MessagePanel2Viewer from './viewers/MessagePanel2Viewer.vue'
import NewsPanelViewer from './viewers/NewsPanelViewer.vue'
import NewsPanel2Viewer from './viewers/NewsPanel2Viewer.vue'
import NoticePanelViewer from './viewers/NoticePanelViewer.vue'
import NoticePanel2Viewer from './viewers/NoticePanel2Viewer.vue'
import CalendarPanelViewer from './viewers/CalendarPanelViewer.vue'
import Calendar1Viewer from './viewers/Calendar1Viewer.vue'
import Calendar2Viewer from './viewers/Calendar2Viewer.vue'
import ConferencePanelViewer from './viewers/ConferencePanelViewer.vue'
import ConferencePanel2Viewer from './viewers/ConferencePanel2Viewer.vue'
import ProjectPanelViewer from './viewers/ProjectPanelViewer.vue'
import ProjectPanel2Viewer from './viewers/ProjectPanel2Viewer.vue'
import TaskPanelViewer from './viewers/TaskPanelViewer.vue'
import TaskPanel1Viewer from './viewers/TaskPanel1Viewer.vue'
import TaskPanel2Viewer from './viewers/TaskPanel2Viewer.vue'
import TaskPanel3Viewer from './viewers/TaskPanel3Viewer.vue'
import BacklogPanelViewer from './viewers/BacklogPanelViewer.vue'
import BacklogPanel2Viewer from './viewers/BacklogPanel2Viewer.vue'
import WorkGroupViewer from './viewers/WorkGroupViewer.vue'
import KeyTaskPanelViewer from './viewers/KeyTaskPanelViewer.vue'
import FliePanelViewer from './viewers/FliePanelViewer.vue'
import CheckInPanelViewer from './viewers/CheckInPanelViewer.vue'
import CheckIn2PanelViewer from './viewers/CheckIn2PanelViewer.vue'
import CheckIn3PanelViewer from './viewers/CheckIn3PanelViewer.vue'
import CheckIn4PanelViewer from './viewers/CheckIn4PanelViewer.vue'
import CheckInPanel1Viewer from './viewers/CheckInPanel1Viewer.vue'
import WeatherPanelViewer from './viewers/WeatherPanelViewer.vue'
import DataSelectorPanelViewer from './viewers/DataSelectorPanelViewer.vue'
import TablePanelViewer from './viewers/TablePanelViewer.vue'
import RankingPanelViewer from './viewers/RankingPanelViewer.vue'
import DataCenterPanelViewer from './viewers/DataCenterPanelViewer.vue'
import StatisticalPanelViewer from './viewers/StatisticalPanelViewer.vue'
import SlideshowPanelViewer from './viewers/SlideshowPanelViewer.vue'
import CarouselPanelViewer from './viewers/CarouselPanelViewer.vue'
import AddressBookPanelViewer from './viewers/AddressBookPanelViewer.vue'
import AddressBook2PanelViewer from './viewers/AddressBook2PanelViewer.vue'
import AddressBook3PanelViewer from './viewers/AddressBook3PanelViewer.vue'
import MealPanelViewer from './viewers/MealPanelViewer.vue'
import DutyManagementPanelViewer from './viewers/DutyManagementPanelViewer.vue'
import AffairsTopicPanelViewer from './viewers/AffairsTopicPanelViewer.vue'
import NewFlowPanelViewer from './viewers/NewFlowPanelViewer.vue'
import AffairsPlatformNavPanelViewer from './viewers/AffairsPlatformNavPanelViewer.vue'
// 20260429-思维导图组件导入
import MindMapViewer from './viewers/MindMapViewer.vue'
// 20260822-工作台卡片业务组件导入（/wecom/workbench 8 张卡片）
import CarouselBannerViewer from './viewers/CarouselBannerViewer.vue'
import SolidBannerViewer from './viewers/SolidBannerViewer.vue'
import DynamicDataViewer from './viewers/DynamicDataViewer.vue'
import TodoDataViewer from './viewers/TodoDataViewer.vue'
import NoticeColumnViewer from './viewers/NoticeColumnViewer.vue'
import QuickEntryViewer from './viewers/QuickEntryViewer.vue'
import SystemAppsViewer from './viewers/SystemAppsViewer.vue'
import CommonMaterialsViewer from './viewers/CommonMaterialsViewer.vue'
import LeftMenu from '@/views/design/components/Preview/LeftMenu.vue'
import TopMenu from '@/views/design/components/Preview/TopMenu.vue'

const templatesStore = useTemplatesStore()

// 容器覆盖层接口
interface ContainerOverlay {
  id: string
  type: string
  config: any
  titleConfig: any  // 20260428-标题配置
  menuConfig: any  // 菜单配置
  appConfig: any   // 应用配置
  folderConfig: any // 文件夹配置
  layoutContainerConfig: any // 20260914-chenweihua-布局容器配置
  banShiTongConfig: any // 20260915-chenweihua-办事通配置
  articleListConfig: any // 文章列表配置
  searchConfig: any // 搜索配置
  serviceHallConfig: any // 政务服务大厅配置
  employeeServiceConfig: any // 自助平台配置
  appWorkbenchConfig: any // 应用工作台配置
  helpCenterConfig: any // 帮助中心配置
  projectManageConfig: any // 项目管理配置
  contractManageConfig: any // 合同管理配置
  hrManageConfig: any // 人事系统配置
  appCenterConfig: any // 应用中心配置
  homeTemplateConfig: any // 首页模板配置
  loginPageConfig: any // 登录页面配置
  trainingPlatformConfig: any // 培训平台配置
  url: string
  placeholder: string
  /** 无内容占位底色 */
  emptyBg?: string
  /** 标题栏高度（HTML 盾） */
  titleHeight?: number
  titleBg?: string
  titleColor?: string
  titleFontSize?: number
  titleText?: string
  /** 2026-09-14 chenweihua：拉角非等比时标题盾反缩放，保持标题不歪 */
  titleInvScale?: string
  style: any
}

const containerOverlays = ref<ContainerOverlay[]>([])
/**
 * 2026-09-14 chenweihua：
 * - transformingOverlayId：当前拖/缩放的容器 id，用于轻量同步；内容区始终显示（避免移动变透明/露蓝）
 * - 其它容器 Overlay 始终显示，避免「动 A 导致 B 变透明」
 */
const transformingOverlayId = ref<string | null>(null)
let rafPending = false
/** 2026-09-14 chenweihua：Overlay 根节点，变换中直写 DOM style，避开 Vue 响应式每帧重渲染 */
const overlaysRootRef = ref<HTMLElement | null>(null)
/** 2026-09-14 chenweihua：当前拖动 Overlay 的 DOM，避免每帧 querySelector */
let transformingOverlayEl: HTMLElement | null = null
/** Overlay DOM 缓存，避免每帧 querySelector；updateOverlays 重建列表时清空 */
const overlayElById = new Map<string, HTMLElement>()

const toolbarRef = ref<InstanceType<typeof Toolbar> | null>(null)
const settingsContentRef = ref<InstanceType<typeof SettingsContent> | null>(null)
const titleConfigPanelRef = ref<InstanceType<typeof TitleConfigPanel> | null>(null)
const settingsDialogVisible = ref(false)
/** 20260915-chenweihua-办事通字段多，设置弹框略加宽 */
const settingsDialogWidth = computed(() => {
  const t = hoverContainer.value?.businessContainerData?.businessConfig?.contentType
  return t === 'banShiTong' ? '1200px' : '960px'
})
const titleDialogVisible = ref(false)
const hoverContainer = ref<BusinessContainer | null>(null)
const containerDisplayName = ref('')

// 容器名称变更
const onContainerNameChange = () => {
  if (hoverContainer.value) {
    hoverContainer.value.businessContainerData.displayName = containerDisplayName.value
  }
}

/**
 * 2026-09-14 chenweihua：无内容占位底色（浅色，便于识别且不刺眼）
 */
const EMPTY_PLACEHOLDER_BG: Record<string, string> = {
  page: '#E8F5E9',
  menu: '#E3F2FD',
  carousel: '#F3E5F5',
  app: '#FFF3E0',
  folder: '#EFEBE9',
  layoutContainer: '#E3F2FD',
  banShiTong: '#F3EFFF',
  articleList: '#FCE4EC',
  search: '#ECEFF1',
  serviceHall: '#E6F4FF',
  procurement: '#FDF6EC',
  employeeService: '#E8F3FF',
  appWorkbench: '#E8F0FF',
  helpCenter: '#E8F3FF',
  projectManage: '#E3F2FD',
  contractManage: '#E8F8EF',
  hrManage: '#F3E8FF',
  appCenter: '#E8F0FF',
  homeTemplate: '#E8F3FF',
  loginPage: '#E6F4FF',
  trainingPlatform: '#E8F0FE'
}

const getEmptyPlaceholderBg = (contentType: string) =>
  EMPTY_PLACEHOLDER_BG[contentType] || '#E8F3FF'

/** 2026-09-14 chenweihua：标题盾尺寸/样式，与 canvas 标题栏对齐 */
const getTitleShieldMeta = (titleConfig: any) => {
  if (!titleConfig?.enabled) {
    return { titleHeight: 0, titleBg: '#ffffff', titleColor: '#333333', titleFontSize: 14, titleText: '' }
  }
  const titleHeight = titleConfig.height?.mode === 'default' ? 41 : Number(titleConfig.height?.value) || 41
  const bg = titleConfig.background
  let titleBg = '#ffffff'
  if (bg?.mode === 'hidden') titleBg = 'transparent'
  else if (bg?.mode === 'custom' && bg?.type === 'color') titleBg = bg.color || '#ffffff'
  const textStyle = titleConfig.titleText || {}
  const titleColor = textStyle.mode === 'hidden' ? 'transparent' : (textStyle.color || '#333333')
  const titleFontSize = Number(textStyle.fontSize) || 14
  const titleText = String(titleConfig.title || '我是标题')
  return { titleHeight, titleBg, titleColor, titleFontSize, titleText }
}

/**
 * 2026-09-14 chenweihua：updateOverlays 深拷贝兜底。
 * searchConfig 等业务配置里可能混入 Vue Proxy / 函数 / 不可 clone 引用，
 * 直接 structuredClone 会抛 DataCloneError 并在 object:modified 时刷屏。
 */
const safeCloneConfig = <T>(value: T): T => {
  const raw = toRaw(value as any)
  try {
    return structuredClone(raw)
  } catch {
    try {
      return JSON.parse(JSON.stringify(raw))
    } catch {
      return raw as T
    }
  }
}

const normalizeBusinessContainer = (container: BusinessContainer) => {
  // 2026-09-14 chenweihua：刷新/入画时把残留 scale 折进宽高并刷新坐标，否则 Overlay 首帧歪、要点一下才正
  ;(container as any).objectCaching = false
  ;(container as any)._cacheCanvas = null
  if (typeof (container as any).bakeScaleIntoDimensions === 'function') {
    ;(container as any).bakeScaleIntoDimensions()
  }
  if (container.fill && container.fill !== 'rgba(0,0,0,0)' && container.fill !== 'transparent') {
    container.set('fill', 'rgba(0,0,0,0)')
  }
}

/**
 * 20260914-chenweihua-从单个业务容器构建 Overlay 数据
 * 意图：全量 rebuild 与单容器 patch 共用同一构建，避免两套逻辑漂移
 */
const buildOverlayFromContainer = (
  container: BusinessContainer,
  vpt: number[]
): ContainerOverlay | null => {
  if (container.visible === false) return null

  normalizeBusinessContainer(container)

  const containerData = container.businessContainerData
  if (!containerData?.businessConfig) return null

  const contentType = containerData.businessConfig.contentType || 'page'

  let url = ''
  let placeholder = ''
  let config = null

  if (contentType === 'page') {
    const pageConfig = containerData.businessConfig.pageConfig?.primary
    if (pageConfig) {
      if (pageConfig.url) {
        url = pageConfig.url
        if (!/^https?:\/\//i.test(url)) {
          url = 'https://' + url
        }
      } else {
        placeholder = '未配置 URL'
      }
    }
  } else if (contentType === 'carousel') {
    const carouselConfig = containerData.businessConfig.carouselConfig
    if (carouselConfig && carouselConfig.images && carouselConfig.images.length > 0) {
      config = safeCloneConfig(carouselConfig)
    } else {
      placeholder = '请配置轮播图'
    }
  } else if (contentType === 'menu') {
    const menuConfig = containerData.businessConfig.menuConfig
    if (menuConfig) {
      config = safeCloneConfig(menuConfig)
    } else {
      placeholder = '请配置菜单'
    }
  } else if (contentType === 'app') {
    const appConfig = containerData.businessConfig.appConfig
    if (appConfig && appConfig.customApps && appConfig.customApps.length > 0) {
      config = safeCloneConfig(appConfig)
    } else {
      placeholder = '请配置应用'
    }
  } else if (contentType === 'folder') {
    const folderConfig = containerData.businessConfig.folderConfig
    if (folderConfig && (folderConfig.localFolders?.length > 0 || folderConfig.folderIds?.length > 0)) {
      config = safeCloneConfig(folderConfig)
    } else {
      placeholder = '请配置文件夹'
    }
  } else if (contentType === 'layoutContainer') {
    const lc = containerData.businessConfig.layoutContainerConfig
    config = safeCloneConfig(lc || {})
    if (!lc?.menuId) placeholder = '请绑定菜单来源'
  } else if (contentType === 'banShiTong') {
    // 20260915-chenweihua-办事通始终有默认配置可渲染
    const bst = containerData.businessConfig.banShiTongConfig
    config = safeCloneConfig(bst && Object.keys(bst).length ? bst : defaultBanShiTongConfig)
  } else if (contentType === 'articleList') {
    const articleListConfig = containerData.businessConfig.articleListConfig
    config = safeCloneConfig(articleListConfig || {})
  } else if (contentType === 'search') {
    const searchConfig = containerData.businessConfig.searchConfig
    if (searchConfig) {
      config = safeCloneConfig(searchConfig)
    } else {
      placeholder = '请配置搜索'
    }
  } else if (contentType === 'serviceHall' || contentType === 'procurement') {
    config = safeCloneConfig(containerData.businessConfig)
  } else if (['employeeService', 'appWorkbench', 'helpCenter', 'projectManage', 'contractManage', 'hrManage', 'appCenter', 'homeTemplate', 'loginPage', 'trainingPlatform', 'userInfoOne', 'userInfoTwo', 'userInfoThree', 'quickApp', 'quickApp2', 'quickApp3', 'recentApp', 'businessPanel', 'processStart', 'flowReport', 'comment', 'messagePanel1', 'messagePanel2', 'newsPanel', 'newsPanel2', 'noticePanel', 'noticePanel2', 'calendar', 'calendar1', 'calendar2', 'conferencePanel', 'conferencePanel2', 'projectPanel', 'projectPanel2', 'taskCenter', 'taskCenter1', 'taskCenter2', 'taskCenter3', 'backlogPanel', 'backlogPanel2', 'workGroup', 'keyTask', 'fliePanel', 'checkIn', 'checkIn2', 'checkIn3', 'checkIn4', 'checkInPanel1', 'weather', 'dataSelector', 'tableComponent', 'rankingList', 'dataCenter', 'statistical', 'slideshow', 'carouselPanel', 'mindmap', 'addressBook', 'addressBook2', 'addressBook3', 'mealPanel', 'dutyManagement', 'affairsTopic', 'newFlow', 'affairsPlatformNav', 'carouselBanner', 'solidBanner', 'dynamicData', 'todoData', 'noticeColumn', 'quickEntry', 'systemApps', 'commonMaterials'].includes(contentType)) {
    config = safeCloneConfig(containerData.businessConfig)
  }

  const width = Math.abs(container.width || 0)
  const height = Math.abs(container.height || 0)
  const fullM = util.multiplyTransformMatrices(vpt, container.calcTransformMatrix())
  const transformStr =
    `matrix(${fullM[0]}, ${fullM[1]}, ${fullM[2]}, ${fullM[3]}, ${fullM[4]}, ${fullM[5]}) ` +
    `translate(-50%, -50%)`

  const br = (containerData.borderRadius || {}) as {
    topLeft?: number
    topRight?: number
    bottomLeft?: number
    bottomRight?: number
  }
  const borderRadiusCss = `${br.topLeft ?? 0}px ${br.topRight ?? 0}px ${br.bottomRight ?? 0}px ${br.bottomLeft ?? 0}px`

  return {
    id: container.id as string,
    type: contentType,
    config,
    titleConfig: safeCloneConfig(containerData.titleConfig),
    menuConfig: contentType === 'menu' ? config : null,
    appConfig: contentType === 'app' ? config : null,
    folderConfig: contentType === 'folder' ? config : null,
    layoutContainerConfig: contentType === 'layoutContainer' ? config : null,
    banShiTongConfig: contentType === 'banShiTong' ? config : null,
    articleListConfig: contentType === 'articleList' ? config : null,
    searchConfig: contentType === 'search' ? config : null,
    serviceHallConfig: contentType === 'serviceHall' || contentType === 'procurement' ? config : null,
    employeeServiceConfig: contentType === 'employeeService' ? config : null,
    appWorkbenchConfig: contentType === 'appWorkbench' ? config : null,
    helpCenterConfig: contentType === 'helpCenter' ? config : null,
    projectManageConfig: contentType === 'projectManage' ? config : null,
    contractManageConfig: contentType === 'contractManage' ? config : null,
    hrManageConfig: contentType === 'hrManage' ? config : null,
    appCenterConfig: contentType === 'appCenter' ? config : null,
    homeTemplateConfig: contentType === 'homeTemplate' ? config : null,
    loginPageConfig: contentType === 'loginPage' ? config : null,
    trainingPlatformConfig: contentType === 'trainingPlatform' ? config : null,
    url,
    placeholder,
    emptyBg: getEmptyPlaceholderBg(contentType),
    ...getTitleShieldMeta(containerData.titleConfig),
    style: {
      position: 'absolute',
      left: '0px',
      top: '0px',
      width: `${width}px`,
      height: `${height}px`,
      transformOrigin: '0 0',
      transform: transformStr,
      borderRadius: borderRadiusCss,
      overflow: 'visible',
      pointerEvents: 'none'
    }
  }
}

// 更新覆盖层位置和内容（增删对象 / 选择清空等需要全量对齐画布）
const updateOverlays = () => {
  const [canvas] = useCanvas()
  if (!canvas) return

  const overlays: ContainerOverlay[] = []
  const vpt = canvas.viewportTransform || [1, 0, 0, 1, 0, 0]

  canvas.getObjects().forEach(obj => {
    if (obj.type !== 'BusinessContainer' && obj.type !== 'businesscontainer') return
    const overlay = buildOverlayFromContainer(obj as BusinessContainer, vpt)
    if (overlay) overlays.push(overlay)
  })

  containerOverlays.value = overlays
  // 列表重建后清 DOM 缓存，避免指向已卸载节点
  overlayElById.clear()
  transformingOverlayEl = null
}

/**
 * 20260914-chenweihua-设置改动只 patch 当前容器 Overlay
 * 意图：避免连环刷时深拷贝/重建其它容器；找不到目标时回退全量
 */
const patchOverlay = (containerId?: string | null) => {
  const id = containerId != null ? String(containerId) : ''
  if (!id) {
    updateOverlays()
    return
  }

  const [canvas] = useCanvas()
  if (!canvas) return

  const container = canvas.getObjects().find(obj => String(obj.id) === id) as BusinessContainer | undefined
  if (!container || (container.type !== 'BusinessContainer' && container.type !== 'businesscontainer')) {
    updateOverlays()
    return
  }

  const vpt = canvas.viewportTransform || [1, 0, 0, 1, 0, 0]
  const next = buildOverlayFromContainer(container, vpt)
  const list = containerOverlays.value
  const idx = list.findIndex(o => String(o.id) === id)

  if (!next) {
    if (idx >= 0) {
      list.splice(idx, 1)
      overlayElById.delete(id)
      if (transformingOverlayId.value === id) transformingOverlayEl = null
    }
    return
  }

  if (idx >= 0) {
    // 20260914-chenweihua-splice 替换，确保布局容器配置（含区域背景）触发重渲染
    list.splice(idx, 1, next)
  } else {
    list.push(next)
  }
}

/** 设置弹窗 / 标题弹窗：只刷当前 hover 容器 */
const patchCurrentOverlay = () => {
  patchOverlay(hoverContainer.value?.id as string | undefined)
}

/**
 * 2026-09-14 chenweihua：after:render / 视口变换时立刻跟矩阵。
 * 再套一层 RAF 会让 Overlay 永远慢画布一帧——空格平移时内容留原地、松手才跳过来。
 */
const throttledUpdateOverlays = () => {
  if (rafPending) return
  rafPending = true
  try {
    syncOverlayTransforms({ all: true })
  } finally {
    rafPending = false
  }
}

const getOverlayEl = (id: string): HTMLElement | null => {
  const cached = overlayElById.get(id)
  if (cached && cached.isConnected) return cached
  if (!overlaysRootRef.value) return null
  const el = overlaysRootRef.value.querySelector(
    `.bc-overlay-item[data-bc-id="${CSS.escape(String(id))}"]`
  ) as HTMLElement | null
  if (el) overlayElById.set(id, el)
  return el
}

/**
 * 2026-09-14 chenweihua：把对象矩阵写到 Overlay。
 * 意图：一律直写 DOM + toRaw（拖动/空格平移都跟手）；不走 Vue :style 批更新，避免慢一帧。
 * 内容始终显示，不藏层、不填蓝/白底。
 */
const applyOverlayMatrix = (overlay: ContainerOverlay, container: any, vpt: number[]) => {
  container.objectCaching = false
  if (container.fill && container.fill !== 'rgba(0,0,0,0)' && container.fill !== 'transparent') {
    container.fill = 'rgba(0,0,0,0)'
  }

  const width = Math.abs(container.width || 0)
  const height = Math.abs(container.height || 0)
  const fullM = util.multiplyTransformMatrices(vpt, container.calcTransformMatrix())
  const transformStr =
    `matrix(${fullM[0]}, ${fullM[1]}, ${fullM[2]}, ${fullM[3]}, ${fullM[4]}, ${fullM[5]}) ` +
    `translate(-50%, -50%)`
  const wPx = `${width}px`
  const hPx = `${height}px`

  if (!overlay.style) overlay.style = {} as any
  // toRaw：改数据不触发重渲染；同时直写 DOM 立刻跟手
  const rawStyle = toRaw(overlay.style) as Record<string, string>
  rawStyle.width = wPx
  rawStyle.height = hPx
  rawStyle.transformOrigin = '0 0'
  rawStyle.transform = transformStr

  const el =
    transformingOverlayId.value === overlay.id && transformingOverlayEl
      ? transformingOverlayEl
      : getOverlayEl(String(overlay.id))
  if (transformingOverlayId.value === overlay.id && !transformingOverlayEl && el) {
    transformingOverlayEl = el
  }
  if (el) {
    el.style.width = wPx
    el.style.height = hPx
    el.style.transformOrigin = '0 0'
    el.style.transform = transformStr
    return
  }

  // DOM 尚未挂上时退回响应式，下一帧 updateOverlays 会齐
  overlay.style.width = wPx
  overlay.style.height = hPx
  overlay.style.transformOrigin = '0 0'
  overlay.style.transform = transformStr
}

/**
 * 2026-09-14 chenweihua：轻量跟矩阵。
 * - 对象拖动：默认只同步正在拖的那个，减负
 * - 空格/滚轮视口：all=true 同步全部，内容与画布一起动
 */
const syncOverlayTransforms = (opts?: { all?: boolean }) => {
  const [canvas] = useCanvas()
  if (!canvas) return
  const vpt = canvas.viewportTransform || [1, 0, 0, 1, 0, 0]
  const transformingId = opts?.all ? null : transformingOverlayId.value
  const byId = new Map()
  canvas.getObjects().forEach((obj) => {
    if (obj.type === 'BusinessContainer' || obj.type === 'businesscontainer') {
      byId.set(obj.id, obj)
    }
  })

  containerOverlays.value.forEach((overlay) => {
    if (transformingId && overlay.id !== transformingId) return
    const container = byId.get(overlay.id)
    if (!container || container.visible === false) return
    applyOverlayMatrix(overlay, container, vpt)
  })
}

const markBcTransforming = (target: any, on: boolean) => {
  if (!target) return
  if (target.type === 'BusinessContainer' || target.type === 'businesscontainer') {
    ;(target as any).__bcTransforming = on
  }
}

const clearAllBcTransforming = () => {
  const [canvas] = useCanvas()
  canvas?.getObjects?.().forEach((obj: any) => {
    if (obj?.__bcTransforming) obj.__bcTransforming = false
  })
}

/** 2026-09-14 chenweihua：必须在 mouse:down:before bake——早于 Fabric _setupCurrentTransform。
 * 若在 mouse:down / object:moving 才 bake，会与已保存的 original.scale/width 错位，移动时呈大三角；
 * 先拉角会预先 bake，故再移动就正常——对照点即此。
 */
const bakeBusinessContainersOnTarget = (target: any) => {
  if (!target) return false
  const list = typeof target.getObjects === 'function' ? target.getObjects() : [target]
  let changed = false
  list.forEach((obj: any) => {
    if (
      !obj ||
      (obj.type !== 'BusinessContainer' && obj.type !== 'businesscontainer')
    ) {
      return
    }
    obj.objectCaching = false
    obj.fill = 'rgba(0,0,0,0)'
    if (typeof obj.bakeScaleIntoDimensions === 'function' && obj.bakeScaleIntoDimensions()) {
      changed = true
    }
  })
  return changed
}

const onOverlayMouseDownBefore = (e?: any) => {
  bakeBusinessContainersOnTarget(e?.target)
}

/** 2026-09-14 chenweihua：每次 BC 拖/缩放手势必打一条诊断（有风险标 warn，无风险 debug），避免「出了三角却没日志」 */
let triangleDiagLoggedForDrag = false

const diagnoseMoveTriangleRisk = (obj: any, canvas: any, action?: string) => {
  if (!obj || triangleDiagLoggedForDrag) return
  triangleDiagLoggedForDrag = true

  const reasons: string[] = []
  const sx = obj.scaleX || 1
  const sy = obj.scaleY || 1
  const skewX = obj.skewX || 0
  const skewY = obj.skewY || 0
  const fill = obj.fill
  const fillBad =
    fill &&
    fill !== 'rgba(0,0,0,0)' &&
    fill !== 'transparent' &&
    fill !== ''
  const isScaleAction =
    action === 'scale' ||
    action === 'scaleX' ||
    action === 'scaleY' ||
    action === 'resizing' ||
    action === 'changeWidth' ||
    action === 'changeHeight'
  const corner = canvas?._currentTransform?.corner || null

  // 拖动时仍带 scale 才是风险；缩放中 scale≠1 记信息但不算必现三角
  if (!isScaleAction && (Math.abs(sx - 1) > 1e-4 || Math.abs(sy - 1) > 1e-4)) {
    reasons.push(`scale 未 bake: scaleX=${sx}, scaleY=${sy}`)
  }
  if (isScaleAction && (Math.abs(sx - 1) > 1e-4 || Math.abs(sy - 1) > 1e-4)) {
    reasons.push(`缩放中仍带 scale（对角易残留）: scaleX=${sx}, scaleY=${sy}, corner=${corner}`)
  }
  if (Math.abs(skewX) > 1e-4 || Math.abs(skewY) > 1e-4) {
    reasons.push(`存在 skew: skewX=${skewX}, skewY=${skewY}`)
  }
  if (obj.flipX || obj.flipY) {
    reasons.push(`存在 flip: flipX=${!!obj.flipX}, flipY=${!!obj.flipY}`)
  }
  if (fillBad) {
    reasons.push(`canvas fill 非透明: ${typeof fill === 'string' ? fill : '[object]'}`)
  }
  if (obj.objectCaching) {
    reasons.push('objectCaching=true（脏缓存易出三角）')
  }
  if ((obj as any)._cacheCanvas) {
    reasons.push('仍挂着 _cacheCanvas（可能 blit 旧蓝底）')
  }

  // 2026-09-14 chenweihua：矩阵剪切 / 实例类型 — 旧诊断只看 skew 字段会漏
  let matrix: number[] | null = null
  try {
    matrix = typeof obj.calcTransformMatrix === 'function' ? obj.calcTransformMatrix() : null
    if (matrix && (Math.abs(matrix[1]) > 1e-3 || Math.abs(matrix[2]) > 1e-3)) {
      reasons.push(`变换矩阵含剪切分量: b=${matrix[1]}, c=${matrix[2]}`)
    }
  } catch {
    /* ignore */
  }
  const ctorName = obj?.constructor?.name || ''
  if (ctorName && ctorName !== 'BusinessContainer') {
    reasons.push(`非 BusinessContainer 实例: constructor=${ctorName}（可能按 Rect 画蓝底）`)
  }

  // 2026-09-14 chenweihua：抽下画布像素 — 尺寸徽章误 fill 残留路径时 fill/scale 全正常但像素发蓝
  // 20260915-chenweihua：勿对 Fabric 主 ctx 反复 getImageData（会刷 willReadFrequently 警告）；改 1×1 探针画布取样
  try {
    const lowerEl =
      (canvas as any)?.lowerCanvasEl ||
      (typeof canvas?.getElement === 'function' ? canvas.getElement() : null)
    const br = typeof obj.getBoundingRect === 'function' ? obj.getBoundingRect() : null
    if (lowerEl && br && br.width > 4 && br.height > 4) {
      const sx = Math.max(0, Math.floor(br.left + br.width * 0.25))
      const sy = Math.max(0, Math.floor(br.top + br.height * 0.25))
      const probe = document.createElement('canvas')
      probe.width = 1
      probe.height = 1
      const pctx = probe.getContext('2d', { willReadFrequently: true })
      if (pctx) {
        pctx.drawImage(lowerEl, sx, sy, 1, 1, 0, 0, 1, 1)
        const d = pctx.getImageData(0, 0, 1, 1).data
        // #0066ff / #409eff 一类亮蓝
        if (d[3] > 200 && d[2] > 180 && d[0] < 120 && d[1] < 180) {
          reasons.push(
            `下画布 AABB 内检出亮蓝像素 rgba(${d[0]},${d[1]},${d[2]},${d[3]}) @(${sx},${sy}) — 疑尺寸徽章误涂残留路径`
          )
        }
      }
    }
  } catch {
    /* cross-origin / 无像素时忽略 */
  }

  const t = canvas?._currentTransform
  const orig = t?.original
  if (orig && t?.target === obj) {
    const osx = orig.scaleX ?? 1
    const osy = orig.scaleY ?? 1
    const ow = orig.width ?? 0
    const oh = orig.height ?? 0
    if (!isScaleAction && (Math.abs(osx - sx) > 1e-4 || Math.abs(osy - sy) > 1e-4)) {
      reasons.push(
        `拖动中 scale 与 transform.original 不一致: cur(${sx},${sy}) vs original(${osx},${osy})`
      )
    }
    if (isScaleAction) {
      if (Math.abs((ow || 0) - (obj.width || 0)) > 1e-3 && Math.abs(sx - (osx || 1)) > 1e-4) {
        reasons.push(
          `缩放中 width 已被改写且 scale 仍变: curW=${obj.width} origW=${ow} curSX=${sx} origSX=${osx}`
        )
      }
      if (Math.abs((oh || 0) - (obj.height || 0)) > 1e-3 && Math.abs(sy - (osy || 1)) > 1e-4) {
        reasons.push(
          `缩放中 height 已被改写且 scale 仍变: curH=${obj.height} origH=${oh} curSY=${sy} origSY=${osy}`
        )
      }
    } else {
      if (Math.abs((ow || 0) - (obj.width || 0)) > 1e-3 && (Math.abs(osx - 1) > 1e-4 || Math.abs(sx - 1) > 1e-4)) {
        reasons.push(
          `拖动中 width 与 original 不一致且仍带 scale: curW=${obj.width} origW=${ow}`
        )
      }
      if (Math.abs((oh || 0) - (obj.height || 0)) > 1e-3 && (Math.abs(osy - 1) > 1e-4 || Math.abs(sy - 1) > 1e-4)) {
        reasons.push(
          `拖动中 height 与 original 不一致且仍带 scale: curH=${obj.height} origH=${oh}`
        )
      }
    }
  }

  const visualW = Math.abs((obj.width || 0) * sx)
  const visualH = Math.abs((obj.height || 0) * sy)
  const overlay = containerOverlays.value.find((o) => o.id === obj.id)
  let overlayW = 0
  let overlayH = 0
  if (overlay?.style?.width) {
    overlayW = parseFloat(String(overlay.style.width)) || 0
    overlayH = parseFloat(String(overlay.style.height)) || 0
    if (Math.abs(sx - 1) > 1e-4 && Math.abs(overlayW - (obj.width || 0)) > 1e-2 && Math.abs(overlayW - visualW) > 1e-2) {
      reasons.push(
        `Overlay 宽度与对象逻辑/视觉宽都不对齐: overlayW=${overlayW}, logicW=${obj.width}, visualW=${visualW}`
      )
    }
    if (Math.abs(overlayW - visualW) > 2 || Math.abs(overlayH - visualH) > 2) {
      reasons.push(
        `Overlay CSS 与视觉尺寸偏差: overlay(${overlayW}x${overlayH}) vs visual(${visualW}x${visualH})`
      )
    }
  } else {
    reasons.push('未找到对应 Overlay（HTML 层未跟上时易露 canvas 色块）')
  }

  const payload = {
    id: obj.id,
    type: obj.type,
    ctor: ctorName,
    action: action || null,
    corner,
    width: obj.width,
    height: obj.height,
    scaleX: sx,
    scaleY: sy,
    skewX,
    skewY,
    flipX: !!obj.flipX,
    flipY: !!obj.flipY,
    fill,
    objectCaching: !!obj.objectCaching,
    originX: obj.originX,
    originY: obj.originY,
    angle: obj.angle,
    matrix,
    visualSize: { w: visualW, h: visualH },
    overlaySize: { w: overlayW, h: overlayH },
    transformOriginal: orig
      ? {
          scaleX: orig.scaleX,
          scaleY: orig.scaleY,
          width: orig.width,
          height: orig.height,
          left: orig.left,
          top: orig.top
        }
      : null,
    reasons: reasons.length ? reasons : ['（本帧未命中已知风险条件，仍输出快照便于对照）']
  }

  if (reasons.length) {
    console.warn('[BC三角诊断] 交互时检测到可能导致大三角的条件:', payload)
  } else {
    console.info('[BC三角诊断] 交互快照（无已知风险）:', payload)
  }
}

const beginOverlayInteract = (e?: any) => {
  const target = e?.target
  const [canvas] = useCanvas()
  const active = (target || canvas?.getActiveObject?.()) as any
  if (!active) return

  const targets: any[] =
    typeof active.getObjects === 'function' ? active.getObjects() : [active]
  const bcs = targets.filter(
    (obj: any) =>
      obj &&
      (obj.type === 'BusinessContainer' || obj.type === 'businesscontainer')
  )
  if (!bcs.length) return

  // 2026-09-14 chenweihua：每次拖/改边都打诊断快照（有风险 warn，无风险 info），避免无日志
  const action = e?.transform?.action
  bcs.forEach((obj: any) => diagnoseMoveTriangleRisk(obj, canvas, action))

  // 2026-09-14 chenweihua：拖动/缩放中禁止再 bake（会改 width/scale，与 _currentTransform.original 冲突出三角）
  const primary = bcs[0]
  if (transformingOverlayId.value && transformingOverlayId.value !== primary.id) {
    clearAllBcTransforming()
  }
  const firstFrame = transformingOverlayId.value !== primary.id
  transformingOverlayId.value = primary.id || null
  if (firstFrame) transformingOverlayEl = null
  bcs.forEach((obj: any) => markBcTransforming(obj, true))
  // 2026-09-14 chenweihua：moving 当帧立刻跟矩阵（直写 DOM、不藏内容），减残影且不变透明/蓝
  syncOverlayTransforms()
  if (firstFrame) primary.canvas?.requestRenderAll?.()
}

/**
 * 2026-09-14 chenweihua：缩放/改边只跟 Overlay，不在帧中 bake。
 * 对照：下边改高时若中途 bake，与 original.scale/height 错位 → 大蓝三角；右边改宽后再拖往往已 bake 干净故不再复现。
 * bake 只放 mouse:down:before / mouse:up。
 */
const onBusinessContainerScaling = (e: any) => {
  beginOverlayInteract(e)
}

const endOverlayInteract = () => {
  if (!transformingOverlayId.value) return
  const movedId = transformingOverlayId.value
  transformingOverlayId.value = null
  transformingOverlayEl = null
  clearAllBcTransforming()
  triangleDiagLoggedForDrag = false
  const [canvas] = useCanvas()
  bakeBusinessContainersOnTarget(canvas?.getActiveObject?.())
  // 2026-09-14 chenweihua：松手前把 DOM 上的 transform 写回响应式，避免下一帧 :style 跳回旧值
  const vpt = canvas?.viewportTransform || [1, 0, 0, 1, 0, 0]
  const overlay = containerOverlays.value.find((o) => o.id === movedId)
  const obj = canvas?.getObjects?.().find(
    (o: any) => o.id === movedId && (o.type === 'BusinessContainer' || o.type === 'businesscontainer')
  )
  if (overlay && obj) {
    const width = Math.abs((obj as any).width || 0)
    const height = Math.abs((obj as any).height || 0)
    const fullM = util.multiplyTransformMatrices(vpt, (obj as any).calcTransformMatrix())
    if (!overlay.style) overlay.style = {} as any
    overlay.style.width = `${width}px`
    overlay.style.height = `${height}px`
    overlay.style.transformOrigin = '0 0'
    overlay.style.transform =
      `matrix(${fullM[0]}, ${fullM[1]}, ${fullM[2]}, ${fullM[3]}, ${fullM[4]}, ${fullM[5]}) ` +
      `translate(-50%, -50%)`
  }
  updateOverlays()
}

/** 2026-09-14 chenweihua：选中时也 bake，避免带着畸变几何进入移动 */
const bakeActiveBusinessContainers = () => {
  const [canvas] = useCanvas()
  bakeBusinessContainersOnTarget(canvas?.getActiveObject?.())
}

/** 2026-09-14 chenweihua：窗外松开鼠标也结束变换标记 */
const onWindowMouseUp = () => {
  endOverlayInteract()
}

const onSelectionChanged = () => {
  bakeActiveBusinessContainers()
  updateOverlays()
}

onMounted(() => {
  // 轮询等待 canvas 初始化
  let canvasCheckCount = 0
  const canvasCheckTimer = setInterval(() => {
    canvasCheckCount++
    const [canvas] = useCanvas()

    if (canvas) {
      clearInterval(canvasCheckTimer)

      canvas.on('after:render', throttledUpdateOverlays)
      canvas.on('object:modified', endOverlayInteract)
      // 2026-09-14 chenweihua：down:before 早于 _setupCurrentTransform，bake 后保存的 original 才是干净几何
      canvas.on('mouse:down:before', onOverlayMouseDownBefore)
      canvas.on('object:moving', beginOverlayInteract)
      canvas.on('object:scaling', onBusinessContainerScaling)
      canvas.on('object:rotating', beginOverlayInteract)
      canvas.on('object:resizing', onBusinessContainerScaling)
      canvas.on('mouse:up', endOverlayInteract)
      canvas.on('mouse:wheel', throttledUpdateOverlays)
      canvas.on('viewport:transform', throttledUpdateOverlays)
      canvas.on('object:added', updateOverlays)
      canvas.on('object:removed', updateOverlays)
      canvas.on('selection:cleared', updateOverlays)
      canvas.on('selection:created', onSelectionChanged)
      canvas.on('selection:updated', onSelectionChanged)
      window.addEventListener('mouseup', onWindowMouseUp)

      updateOverlays()

      // 2026-09-14 chenweihua：视口居中/灌画布常晚于首帧 Overlay，多刷几次避免刷新后标题默认歪
      let checkCount = 0
      const initTimer = setInterval(() => {
        checkCount++
        updateOverlays()
        if (checkCount > 15) {
          clearInterval(initTimer)
        }
      }, 100)
      requestAnimationFrame(() => {
        updateOverlays()
        requestAnimationFrame(() => updateOverlays())
      })

      return
    }

    if (canvasCheckCount > 50) {
      clearInterval(canvasCheckTimer)
      console.error('[BusinessContainer] Canvas 初始化超时')
    }
  }, 100)
})

onUnmounted(() => {
  const [canvas] = useCanvas()
  if (canvas) {
    canvas.off('after:render', throttledUpdateOverlays)
    canvas.off('object:modified', endOverlayInteract)
    canvas.off('mouse:down:before', onOverlayMouseDownBefore)
    canvas.off('object:moving', beginOverlayInteract)
    canvas.off('object:scaling', onBusinessContainerScaling)
    canvas.off('object:rotating', beginOverlayInteract)
    canvas.off('object:resizing', onBusinessContainerScaling)
    canvas.off('mouse:up', endOverlayInteract)
    canvas.off('mouse:wheel', throttledUpdateOverlays)
    canvas.off('viewport:transform', throttledUpdateOverlays)
    canvas.off('object:added', updateOverlays)
    canvas.off('object:removed', updateOverlays)
    canvas.off('selection:cleared', updateOverlays)
    canvas.off('selection:created', onSelectionChanged)
    canvas.off('selection:updated', onSelectionChanged)
  }
  window.removeEventListener('mouseup', onWindowMouseUp)
})

// 打开设置弹框
const openSettingsDialog = () => {
  // 加载容器名称
  if (hoverContainer.value) {
    const defaultName = `业务容器-${hoverContainer.value.id?.slice(0, 6) || ''}`
    containerDisplayName.value = hoverContainer.value.businessContainerData?.displayName || defaultName
  }
  settingsDialogVisible.value = true
}

// 关闭设置弹框时刷新覆盖层
const closeSettingsDialog = () => {
  settingsDialogVisible.value = false
  // 延迟一下再更新，确保数据已经写入容器
  setTimeout(() => {
    updateOverlays()
  }, 100)
}

// 打开标题设置弹框
const openTitleDialog = () => {
  titleDialogVisible.value = true
}

// 保存到后台
// 20260811-陈伟华-修复：保存必须真的落库，不允许前端"假装成功"。
const saveToLocal = async () => {
  if (!hoverContainer.value) return

  try {
    // 1. 先调用子组件的 save 方法，将数据保存到容器对象
    if (settingsContentRef.value) {
      settingsContentRef.value.save()
    }
    if (titleConfigPanelRef.value) {
      titleConfigPanelRef.value.save()
    }

    // 2. 保存到后台（async；返回 boolean 表示是否真的落库）
    const ok = await templatesStore.persistEditorToServer()

    // 3. 刷新覆盖层显示
    updateOverlays()

    if (ok) {
      ElMessage.success('保存成功')
    }
    // 失败时 store 内部已弹 ElMessage.error
  } catch (error) {
    console.error('保存失败:', error)
    ElMessage.error('保存失败')
  }
}

// 容器被删除后的处理
// 2026-09-14 chenweihua：立刻清悬停并刷 Overlay，避免要再点空白才消失
const onContainerDeleted = () => {
  hoverContainer.value = null
  transformingOverlayId.value = null
  updateOverlays()
  const [canvas] = useCanvas()
  canvas?.requestRenderAll?.()
}

// 在业务容器中加载页面
const handleLoadPage = (pageId: string) => {

  if (!hoverContainer.value) return

  // 保存页面配置到业务容器
  const data = hoverContainer.value.businessContainerData
  data.businessConfig.pageConfig.primary.pageId = pageId
  data.businessConfig.pageConfig.primary.mode = 'page'

  // 标记为脏并保存
  hoverContainer.value.dirty = true
  hoverContainer.value.canvas?.requestRenderAll()
  // 20260109-陈伟华-只保存到内存，用户点击右上角保存按钮时才保存到后台

  ElMessage.success('页面配置已更新')
}

// 在业务容器中打开URL
const handleOpenUrl = (url: string) => {

  if (!hoverContainer.value) return

  // 如果没有协议，添加 http://
  let fullUrl = url
  if (!/^https?:\/\//i.test(url)) {
    fullUrl = 'http://' + url
  }

  // 保存URL配置到业务容器
  const data = hoverContainer.value.businessContainerData
  data.businessConfig.pageConfig.primary.url = fullUrl
  data.businessConfig.pageConfig.primary.mode = 'url'

  // 标记为脏并保存
  hoverContainer.value.dirty = true
  hoverContainer.value.canvas?.requestRenderAll()
  // 20260109-陈伟华-只保存到内存，用户点击右上角保存按钮时才保存到后台

  ElMessage.success('URL配置已更新')

  // 在新窗口打开URL预览
  window.open(fullUrl, '_blank')
}

// 判断是否是业务容器
const isBusinessContainer = (target: any): boolean => {
  if (!target) return false
  // 检查 name 或 type 是否匹配（不区分大小写）
  const type = target.type?.toLowerCase()
  return target.name === ElementNames.BUSINESS_CONTAINER ||
         type === 'businesscontainer' ||
         target.constructor?.name === 'BusinessContainer'
}

// 监听画布鼠标事件
let lastHoveredTarget: any = null

const handleContainerEnter = async (target: BusinessContainer) => {
  hoverContainer.value = target
  // 等待 Vue 更新 props 后再显示工具栏
  await nextTick()
  toolbarRef.value?.onContainerMouseEnter()
}

const handleContainerLeave = () => {
  toolbarRef.value?.onContainerMouseLeave()
}

const onCanvasMouseOver = (e: any) => {
  const target = e.target
  if (isBusinessContainer(target) && lastHoveredTarget !== target) {
    lastHoveredTarget = target
    handleContainerEnter(target as BusinessContainer)
  }
}

const onCanvasMouseOut = (e: any) => {
  const target = e.target
  if (isBusinessContainer(target) && lastHoveredTarget === target) {
    lastHoveredTarget = null
    handleContainerLeave()
  }
}

// 延迟绑定事件，等待 canvas 初始化
const bindCanvasEvents = () => {
  const [canvas] = useCanvas()
  if (canvas) {
    canvas.on('mouse:over', onCanvasMouseOver)
    canvas.on('mouse:out', onCanvasMouseOut)
    return true
  }
  return false
}

onMounted(() => {
  // 立即尝试绑定
  if (!bindCanvasEvents()) {
    // 如果 canvas 还没准备好，延迟重试
    const timer = setInterval(() => {
      if (bindCanvasEvents()) {
        clearInterval(timer)
      }
    }, 100)
    // 最多等待 5 秒
    setTimeout(() => clearInterval(timer), 5000)
  }
})

onUnmounted(() => {
  const [canvas] = useCanvas()
  if (canvas) {
    canvas.off('mouse:over', onCanvasMouseOver)
    canvas.off('mouse:out', onCanvasMouseOut)
  }
  lastHoveredTarget = null
})
</script>

<style lang="scss" scoped>
.business-container-wrapper {
  // 绝对定位，填满父容器（canvas-center-wrapper）
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  pointer-events: none; // 整体不响应事件
  z-index: 10; // 在 Canvas 上方
  overflow: hidden; // 防止内容溢出到其他面板
}

.bc-editor-overlays {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  pointer-events: none; // 容器本身不响应事件
}

.bc-overlay-item {
  position: absolute;
  overflow: visible; // 2026-09-14：允许标题盾伸出；内容裁切交给 .bc-overlay-body
  pointer-events: none; // 覆盖层不响应事件，让事件穿透到 Canvas
  // 不要背景和边框
  background: transparent !important;
  border: none !important;
  outline: none !important;
  box-shadow: none !important;
}

.bc-overlay-body {
  position: absolute;
  inset: 0;
  overflow: hidden;
  border-radius: inherit;
  pointer-events: none;
}

.bc-overlay-title-shield {
  position: absolute;
  left: 0;
  width: 100%;
  display: flex;
  align-items: center;
  padding: 0 12px;
  box-sizing: border-box;
  pointer-events: none;
  z-index: 3;
  border: none;
  outline: none;
  box-shadow: none;
}

.bc-overlay-title-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  line-height: 1.2;
}

// 轮播图查看器样式
.bc-carousel-viewer {
  pointer-events: none; // 编辑模式下禁用交互，让工具栏可以显示
  width: 100%;
  height: 100%;
}

// 菜单查看器样式
.bc-menu-viewer {
  pointer-events: none; // 编辑模式下禁用交互，让工具栏可以显示
  width: 100%;
  height: 100%;
}

// 文件夹查看器样式
.bc-folder-viewer {
  pointer-events: none; // 编辑模式下禁用交互，让工具栏可以显示
  width: 100%;
  height: 100%;
}

// 20260914-chenweihua-布局容器
.bc-layout-container-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 文章列表查看器样式
.bc-article-viewer {
  pointer-events: none; // 编辑模式下禁用交互，让工具栏可以显示
  width: 100%;
  height: 100%;
}

// 政务服务大厅查看器样式
.bc-service-hall-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 自助平台查看器样式
.bc-employee-service-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 应用工作台查看器样式
.bc-app-workbench-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 帮助中心查看器样式
.bc-help-center-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 项目管理查看器样式
.bc-project-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 合同管理查看器样式
.bc-contract-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 人事系统查看器样式
.bc-hr-manage-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 应用中心查看器样式
.bc-app-center-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 首页模板查看器样式
.bc-home-template-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 登录页面查看器样式
.bc-login-page-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 培训平台查看器样式
.bc-training-platform-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 20260428-首页面板业务组件样式

// 用户信息类
.bc-user-info-one-viewer,
.bc-user-info-two-viewer,
.bc-user-info-three-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 快捷入口类
.bc-quick-app-viewer,
.bc-quick-app-2-viewer,
.bc-recent-app-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 业务流程类
.bc-business-panel-viewer,
.bc-process-start-viewer,
.bc-flow-report-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 交互面板类
.bc-comment-viewer,
.bc-message-panel-1-viewer,
.bc-message-panel-2-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 资讯类
.bc-news-panel-viewer,
.bc-news-panel-2-viewer,
.bc-notice-panel-viewer,
.bc-notice-panel-2-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 日程类
.bc-calendar-viewer,
.bc-calendar-1-viewer,
.bc-calendar-2-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 会议类
.bc-conference-panel-viewer,
.bc-conference-panel-2-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 项目管理类
.bc-project-panel-viewer,
.bc-project-panel-2-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 任务类
.bc-task-panel-viewer,
.bc-task-panel-1-viewer,
.bc-task-panel-2-viewer,
.bc-backlog-panel-viewer,
.bc-work-group-viewer,
.bc-key-task-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 文件类
.bc-flie-panel-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 考勤类
.bc-check-in-viewer,
.bc-check-in-2-viewer,
.bc-check-in-3-viewer,
.bc-check-in-4-viewer,
.bc-check-in-panel-1-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 数据展示类
.bc-weather-viewer,
.bc-data-selector-viewer,
.bc-table-component-viewer,
.bc-ranking-list-viewer,
.bc-data-center-viewer,
.bc-statistical-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 轮播类
.bc-slideshow-viewer,
.bc-carousel-panel-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 通讯录类
.bc-address-book-viewer,
.bc-address-book-2-viewer,
.bc-address-book-3-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 用餐类
.bc-meal-panel-viewer,
.bc-duty-management-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 专题类
.bc-affairs-topic-viewer,
.bc-new-flow-viewer,
.bc-affairs-platform-nav-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 20260822-工作台卡片业务组件
.bc-wb-card-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

.bc-overlay-iframe {
  width: 100%;
  height: 100%;
  border: none !important;
  outline: none !important;
  box-shadow: none !important;
  pointer-events: none; // iframe 也不响应事件
}

.bc-overlay-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #5a6a7a;
  font-size: 13px;
  // 2026-09-14 chenweihua：无内容时有色底便于识别；不要描边，否则标题下方会出现蓝线
  background: #E8F3FF;
  border: none;
  box-sizing: border-box;
}

.bc-overlay-mask {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  z-index: 2;
  pointer-events: none; // 遮罩层也不响应，确保选中容器
}

// 设置弹窗标题样式
.dialog-header {
  display: flex;
  align-items: center;
  gap: 24px;
}

.dialog-title {
  font-size: 16px;
  font-weight: 500;
  color: #303133;
}

.dialog-name-input {
  display: flex;
  align-items: center;
  gap: 8px;
}

.name-label {
  font-size: 14px;
  color: #606266;
  white-space: nowrap;
}

// 20260428-首页面板业务组件样式

// 用户信息类
.bc-user-info-one-viewer,
.bc-user-info-two-viewer,
.bc-user-info-three-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 快捷入口类
.bc-quick-app-viewer,
.bc-quick-app-2-viewer,
.bc-recent-app-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 业务流程类
.bc-business-panel-viewer,
.bc-process-start-viewer,
.bc-flow-report-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 交互面板类
.bc-comment-viewer,
.bc-message-panel-1-viewer,
.bc-message-panel-2-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 资讯类
.bc-news-panel-viewer,
.bc-news-panel-2-viewer,
.bc-notice-panel-viewer,
.bc-notice-panel-2-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 日程类
.bc-calendar-viewer,
.bc-calendar-1-viewer,
.bc-calendar-2-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 会议类
.bc-conference-panel-viewer,
.bc-conference-panel-2-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 项目管理类
.bc-project-panel-viewer,
.bc-project-panel-2-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 任务类
.bc-task-panel-viewer,
.bc-task-panel-1-viewer,
.bc-task-panel-2-viewer,
.bc-backlog-panel-viewer,
.bc-work-group-viewer,
.bc-key-task-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 文件类
.bc-flie-panel-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 考勤类
.bc-check-in-viewer,
.bc-check-in-2-viewer,
.bc-check-in-3-viewer,
.bc-check-in-4-viewer,
.bc-check-in-panel-1-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 数据展示类
.bc-weather-viewer,
.bc-data-selector-viewer,
.bc-table-component-viewer,
.bc-ranking-list-viewer,
.bc-data-center-viewer,
.bc-statistical-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 轮播类
.bc-slideshow-viewer,
.bc-carousel-panel-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 通讯录类
.bc-address-book-viewer,
.bc-address-book-2-viewer,
.bc-address-book-3-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 用餐类
.bc-meal-panel-viewer,
.bc-duty-management-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 专题类
.bc-affairs-topic-viewer,
.bc-new-flow-viewer,
.bc-affairs-platform-nav-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}

// 20260822-工作台卡片业务组件
.bc-wb-card-viewer {
  pointer-events: none;
  width: 100%;
  height: 100%;
}
</style>
