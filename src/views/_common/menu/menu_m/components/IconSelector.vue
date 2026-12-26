<script setup lang="ts">
import { computed, markRaw, ref, watch } from 'vue';
import { NGi, NGrid, NInput, NModal, NPagination, NSpace, NSpin, useMessage } from 'naive-ui';

// 从 vicons 导入所有图标
import * as vicons from '@vicons/ionicons5';
const props = defineProps<{
  show: boolean;
  selected?: string;
  iconList?: string[];
}>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'confirm', icon: string): void;
}>();

defineOptions({ name: 'IconSelector' });

const message = useMessage();

/** show 双向代理（v-model 不能直接绑 prop） */
const showModel = computed({
  get: () => props.show,
  set: (val: boolean) => emit('update:show', val)
});

// 所有可用图标
const allIcons = [
  'HomeOutline',
  'PersonOutline',
  'SettingsOutline',
  'NotificationsOutline',
  'SearchOutline',
  'AddOutline',
  'CloseOutline',
  'TrashOutline',
  'CreateOutline',
  'EyeOutline',
  'EyeOffOutline',
  'ChevronForwardOutline',
  'ChevronBackOutline',
  'MenuOutline',
  'ListOutline',
  'GridOutline',
  'DocumentsOutline',
  'DocumentTextOutline',
  'ImageOutline',
  'VideocamOutline',
  'CameraOutline',
  'MusicNoteOutline',
  'FolderOutline',
  'CloudUploadOutline',
  'CloudDownloadOutline',
  'DownloadOutline',
  'UploadOutline',
  'RefreshOutline',
  'SyncOutline',
  'LockClosedOutline',
  'LockOpenOutline',
  'KeyOutline',
  'ShieldOutline',
  'CheckmarkCircleOutline',
  'AlertCircleOutline',
  'InformationCircleOutline',
  'HelpCircleOutline',
  'ChatbubbleOutline',
  'MailOutline',
  'SendOutline',
  'CallOutline',
  'CalculatorOutline',
  'constructOutline',
  'construct',
  'BarChartOutline',
  'PieChartOutline',
  'TrendingUpOutline',
  'TimeOutline',
  'CalendarOutline',
  'AlarmOutline',
  'FlagOutline',
  'BookmarkOutline',
  'StarOutline',
  'HeartOutline',
  'ShareOutline',
  'LinkOutline',
  'CopyOutline',
  'ClipboardOutline',
  'AttachOutline',
  'FilterOutline',
  'FunnelOutline',
  'OptionsOutline',
  'CodeSlashOutline',
  'TerminalOutline',
  'HardwareChipOutline',
  'ServerOutline',
  'ServerOutline',
  'CloudOutline',
  'WifiOutline',
  'BluetoothOutline',
  'RocketOutline',
  'PlanetOutline',
  'GlobeOutline',
  'EarthOutline',
  'MapOutline',
  'LocationOutline',
  'PinOutline',
  'AirplaneOutline',
  'CarOutline',
  'WalkOutline',
  'BicycleOutline',
  'FitnessOutline',
  'MedicalOutline',
  'BandageOutline',
  'VaccineOutline',
  'LeafOutline',
  'FlowerOutline',
  'SunnyOutline',
  'MoonOutline',
  'PartlySunnyOutline',
  'CloudyOutline',
  'RainyOutline',
  'SnowOutline',
  'ThunderstormOutline',
  'WaterOutline',
  'FlameOutline',
  'NuclearOutline',
  'RadioOutline',
  'TvOutline',
  'HeadsetOutline',
  'VolumeHighOutline',
  'VolumeMuteOutline',
  'MicOutline',
  'PlayOutline',
  'PauseOutline',
  'SquareOutline',
  'PlayCircleOutline',
  'StopCircleOutline',
  'SkipForwardOutline',
  'SkipBackOutline',
  'PlaySkipForwardOutline',
  'PlaySkipBackOutline',
  'RepeatOutline',
  'ShuffleOutline'
];

// 状态
const loading = ref(false);
const searchKeyword = ref('');
const currentPage = ref(1);
const pageSize = 40;
const selectedIcon = ref('');

// 图标映射
const iconComponents: Record<string, any> = {
  HomeOutline: markRaw(vicons.HomeOutline),
  PersonOutline: markRaw(vicons.PersonOutline),
  SettingsOutline: markRaw(vicons.SettingsOutline),
  NotificationsOutline: markRaw(vicons.NotificationsOutline),
  SearchOutline: markRaw(vicons.SearchOutline),
  AddOutline: markRaw(vicons.AddOutline),
  CloseOutline: markRaw(vicons.CloseOutline),
  TrashOutline: markRaw(vicons.TrashOutline),
  CreateOutline: markRaw(vicons.CreateOutline),
  EyeOutline: markRaw(vicons.EyeOutline),
  EyeOffOutline: markRaw(vicons.EyeOffOutline),
  ChevronForwardOutline: markRaw(vicons.ChevronForwardOutline),
  ChevronBackOutline: markRaw(vicons.ChevronBackOutline),
  MenuOutline: markRaw(vicons.MenuOutline),
  ListOutline: markRaw(vicons.ListOutline),
  GridOutline: markRaw(vicons.GridOutline),
  DocumentsOutline: markRaw(vicons.DocumentsOutline),
  DocumentTextOutline: markRaw(vicons.DocumentTextOutline),
  ImageOutline: markRaw(vicons.ImageOutline),
  VideocamOutline: markRaw(vicons.VideocamOutline),
  CameraOutline: markRaw(vicons.CameraOutline),
  // ionicons5@0.13 已更名为 MusicalNoteOutline，保留原选项键名以兼容已存菜单数据
  MusicNoteOutline: markRaw(vicons.MusicalNoteOutline),
  FolderOutline: markRaw(vicons.FolderOutline),
  CloudUploadOutline: markRaw(vicons.CloudUploadOutline),
  CloudDownloadOutline: markRaw(vicons.CloudDownloadOutline),
  DownloadOutline: markRaw(vicons.DownloadOutline),
  // ionicons5@0.13 无 UploadOutline，使用语义最接近的 CloudUploadOutline，保留原选项键名
  UploadOutline: markRaw(vicons.CloudUploadOutline),
  RefreshOutline: markRaw(vicons.RefreshOutline),
  SyncOutline: markRaw(vicons.SyncOutline),
  LockClosedOutline: markRaw(vicons.LockClosedOutline),
  LockOpenOutline: markRaw(vicons.LockOpenOutline),
  KeyOutline: markRaw(vicons.KeyOutline),
  ShieldOutline: markRaw(vicons.ShieldOutline),
  CheckmarkCircleOutline: markRaw(vicons.CheckmarkCircleOutline),
  AlertCircleOutline: markRaw(vicons.AlertCircleOutline),
  InformationCircleOutline: markRaw(vicons.InformationCircleOutline),
  HelpCircleOutline: markRaw(vicons.HelpCircleOutline),
  ChatbubbleOutline: markRaw(vicons.ChatbubbleOutline),
  MailOutline: markRaw(vicons.MailOutline),
  SendOutline: markRaw(vicons.SendOutline),
  CallOutline: markRaw(vicons.CallOutline),
  CalculatorOutline: markRaw(vicons.CalculatorOutline),
  BarChartOutline: markRaw(vicons.BarChartOutline),
  PieChartOutline: markRaw(vicons.PieChartOutline),
  TrendingUpOutline: markRaw(vicons.TrendingUpOutline),
  TimeOutline: markRaw(vicons.TimeOutline),
  CalendarOutline: markRaw(vicons.CalendarOutline),
  AlarmOutline: markRaw(vicons.AlarmOutline),
  FlagOutline: markRaw(vicons.FlagOutline),
  BookmarkOutline: markRaw(vicons.BookmarkOutline),
  StarOutline: markRaw(vicons.StarOutline),
  HeartOutline: markRaw(vicons.HeartOutline),
  ShareOutline: markRaw(vicons.ShareOutline),
  LinkOutline: markRaw(vicons.LinkOutline),
  CopyOutline: markRaw(vicons.CopyOutline),
  ClipboardOutline: markRaw(vicons.ClipboardOutline),
  AttachOutline: markRaw(vicons.AttachOutline),
  FilterOutline: markRaw(vicons.FilterOutline),
  FunnelOutline: markRaw(vicons.FunnelOutline),
  CodeSlashOutline: markRaw(vicons.CodeSlashOutline),
  TerminalOutline: markRaw(vicons.TerminalOutline),
  HardwareChipOutline: markRaw(vicons.HardwareChipOutline),
  ServerOutline: markRaw(vicons.ServerOutline),
  CloudOutline: markRaw(vicons.CloudOutline),
  WifiOutline: markRaw(vicons.WifiOutline),
  BluetoothOutline: markRaw(vicons.BluetoothOutline),
  RocketOutline: markRaw(vicons.RocketOutline),
  PlanetOutline: markRaw(vicons.PlanetOutline),
  GlobeOutline: markRaw(vicons.GlobeOutline),
  EarthOutline: markRaw(vicons.EarthOutline),
  MapOutline: markRaw(vicons.MapOutline),
  LocationOutline: markRaw(vicons.LocationOutline),
  PinOutline: markRaw(vicons.PinOutline),
  AirplaneOutline: markRaw(vicons.AirplaneOutline),
  CarOutline: markRaw(vicons.CarOutline),
  WalkOutline: markRaw(vicons.WalkOutline),
  BicycleOutline: markRaw(vicons.BicycleOutline),
  FitnessOutline: markRaw(vicons.FitnessOutline),
  MedicalOutline: markRaw(vicons.MedicalOutline),
  BandageOutline: markRaw(vicons.BandageOutline),
  // ionicons5@0.13 无 VaccineOutline，使用医疗类 MedkitOutline，保留原选项键名
  VaccineOutline: markRaw(vicons.MedkitOutline),
  LeafOutline: markRaw(vicons.LeafOutline),
  FlowerOutline: markRaw(vicons.FlowerOutline),
  SunnyOutline: markRaw(vicons.SunnyOutline),
  MoonOutline: markRaw(vicons.MoonOutline),
  PartlySunnyOutline: markRaw(vicons.PartlySunnyOutline),
  CloudyOutline: markRaw(vicons.CloudyOutline),
  RainyOutline: markRaw(vicons.RainyOutline),
  SnowOutline: markRaw(vicons.SnowOutline),
  ThunderstormOutline: markRaw(vicons.ThunderstormOutline),
  WaterOutline: markRaw(vicons.WaterOutline),
  FlameOutline: markRaw(vicons.FlameOutline),
  NuclearOutline: markRaw(vicons.NuclearOutline),
  RadioOutline: markRaw(vicons.RadioOutline),
  TvOutline: markRaw(vicons.TvOutline),
  HeadsetOutline: markRaw(vicons.HeadsetOutline),
  VolumeHighOutline: markRaw(vicons.VolumeHighOutline),
  VolumeMuteOutline: markRaw(vicons.VolumeMuteOutline),
  MicOutline: markRaw(vicons.MicOutline),
  PlayOutline: markRaw(vicons.PlayOutline),
  PauseOutline: markRaw(vicons.PauseOutline),
  SquareOutline: markRaw(vicons.SquareOutline),
  PlayCircleOutline: markRaw(vicons.PlayCircleOutline),
  StopCircleOutline: markRaw(vicons.StopCircleOutline),
  // ionicons5@0.13 更名为 PlaySkip*Outline，保留旧选项键名以兼容已存菜单数据
  SkipForwardOutline: markRaw(vicons.PlaySkipForwardOutline),
  SkipBackOutline: markRaw(vicons.PlaySkipBackOutline),
  PlaySkipForwardOutline: markRaw(vicons.PlaySkipForwardOutline),
  PlaySkipBackOutline: markRaw(vicons.PlaySkipBackOutline),
  RepeatOutline: markRaw(vicons.RepeatOutline),
  ShuffleOutline: markRaw(vicons.ShuffleOutline)
};

// 计算属性
const displayIcons = computed(() => {
  return props.iconList || allIcons;
});

const filteredIcons = computed(() => {
  let icons = displayIcons.value;
  if (searchKeyword.value) {
    const keyword = searchKeyword.value.toLowerCase();
    icons = icons.filter(icon => icon.toLowerCase().includes(keyword));
  }

  const start = (currentPage.value - 1) * pageSize;
  const end = start + pageSize;
  return icons.slice(start, end);
});

const totalPages = computed(() => {
  let icons = displayIcons.value;
  if (searchKeyword.value) {
    const keyword = searchKeyword.value.toLowerCase();
    icons = icons.filter(icon => icon.toLowerCase().includes(keyword));
  }
  return Math.ceil(icons.length / pageSize);
});

// 监听显示状态
watch(
  () => props.show,
  val => {
    if (val) {
      selectedIcon.value = props.selected || '';
      currentPage.value = 1;
      searchKeyword.value = '';
    }
  }
);

// 搜索
function handleSearch() {
  currentPage.value = 1;
}

// 分页变化
function handlePageChange(page: number) {
  currentPage.value = page;
}

// 选择图标
function handleSelect(icon: string) {
  selectedIcon.value = icon;
}

// 确认选择
function handleConfirm() {
  emit('confirm', selectedIcon.value);
  handleClose();
}

// 关闭
function handleClose() {
  emit('update:show', false);
}
</script>

<template>
  <NModal
    v-model:show="showModel"
    preset="dialog"
    title="选择图标"
    :style="{ width: '800px' }"
    :mask-closable="false"
    positive-text="确认"
    negative-text="取消"
    @positive-click="handleConfirm"
    @negative-click="handleClose"
  >
    <NSpace vertical :size="12">
      <NInput v-model:value="searchKeyword" placeholder="搜索图标..." clearable @update:value="handleSearch" />
      <NSpin :show="loading">
        <div class="icon-grid">
          <div
            v-for="icon in filteredIcons"
            :key="icon"
            class="icon-item"
            :class="[{ active: selectedIcon === icon }]"
            role="button"
            tabindex="0"
            @click="handleSelect(icon)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <component :is="icon" class="icon-component" />
            <span class="icon-name">{{ icon.replace('Icon', '') }}</span>
          </div>
        </div>
      </NSpin>
      <NPagination v-model:page="currentPage" :page-count="totalPages" @update:page="handlePageChange" />
    </NSpace>
  </NModal>
</template>

<style scoped lang="scss">
.icon-grid {
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  gap: 8px;
  max-height: 400px;
  overflow-y: auto;
  padding: 8px;
}

.icon-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 12px 8px;
  border: 1px solid var(--line-color);
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;

  &:hover {
    border-color: #18a058;
    background: var(--hover-bg-color);
  }

  &.active {
    border-color: #18a058;
    background: #e8f8f0;
  }

  .icon-component {
    width: 24px;
    height: 24px;
    margin-bottom: 4px;
  }

  .icon-name {
    font-size: 10px;
    color: var(--text-2);
    text-align: center;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    width: 100%;
  }
}
</style>
