/**
 * 批量迁移 @vicons/ionicons5 到 @iconify/vue
 * 运行: node scripts/fix-vicons.mjs
 */
import fs from 'fs';
import path from 'path';

const srcDir = './src';

// 常用 ionicons5 图标名称映射
const iconMapping = {
  AddCircleOutline: 'ion:add-circle-outline',
  RemoveCircleOutline: 'ion:remove-circle-outline',
  RefreshOutline: 'ion:refresh-outline',
  CopyOutline: 'ion:copy-outline',
  TrashOutline: 'ion:trash-outline',
  CreateOutline: 'ion:create-outline',
  AddOutline: 'ion:add-outline',
  RemoveOutline: 'ion:remove-outline',
  CloseOutline: 'ion:close-outline',
  CheckmarkOutline: 'ion:checkmark-outline',
  ChevronForwardOutline: 'ion:chevron-forward-outline',
  ChevronBackOutline: 'ion:chevron-back-outline',
  ChevronDownOutline: 'ion:chevron-down-outline',
  ChevronUpOutline: 'ion:chevron-up-outline',
  MenuOutline: 'ion:menu-outline',
  PersonOutline: 'ion:person-outline',
  PeopleOutline: 'ion:people-outline',
  SearchOutline: 'ion:search-outline',
  SettingsOutline: 'ion:settings-outline',
  CloudUploadOutline: 'ion:cloud-upload-outline',
  CloudDownloadOutline: 'ion:cloud-download-outline',
  DownloadOutline: 'ion:download-outline',
  UploadOutline: 'ion:upload-outline',
  EyeOutline: 'ion:eye-outline',
  EyeOffOutline: 'ion:eye-off-outline',
  DocumentTextOutline: 'ion:document-text-outline',
  DocumentOutline: 'ion:document-outline',
  FolderOutline: 'ion:folder-outline',
  FolderOpenOutline: 'ion:folder-open-outline',
  CameraOutline: 'ion:camera-outline',
  ImageOutline: 'ion:image-outline',
  PlayCircleOutline: 'ion:play-circle-outline',
  PauseCircleOutline: 'ion:pause-circle-outline',
  StopCircleOutline: 'ion:stop-circle-outline',
  PlayOutline: 'ion:play-outline',
  PauseOutline: 'ion:pause-outline',
  ServerOutline: 'ion:server-outline',
  DesktopOutline: 'ion:desktop-outline',
  LockClosedOutline: 'ion:lock-closed-outline',
  LockOpenOutline: 'ion:lock-open-outline',
  KeyOutline: 'ion:key-outline',
  ShieldCheckmarkOutline: 'ion:shield-checkmark-outline',
  AlertCircleOutline: 'ion:alert-circle-outline',
  AlertOutline: 'ion:alert-outline',
  InformationCircleOutline: 'ion:information-circle-outline',
  WarningOutline: 'ion:warning-outline',
  CheckmarkCircleOutline: 'ion:checkmark-circle-outline',
  CloseCircleOutline: 'ion:close-circle-outline',
  TimeOutline: 'ion:time-outline',
  TimerOutline: 'ion:timer-outline',
  CalendarOutline: 'ion:calendar-outline',
  MailOutline: 'ion:mail-outline',
  PaperPlaneOutline: 'ion:paper-plane-outline',
  ChatbubblesOutline: 'ion:chatbubbles-outline',
  CallOutline: 'ion:call-outline',
  GlobeOutline: 'ion:globe-outline',
  WifiOutline: 'ion:wifi-outline',
  BluetoothOutline: 'ion:bluetooth-outline',
  ConstructOutline: 'ion:construct-outline',
  HammerOutline: 'ion:hammer-outline',
  BuildOutline: 'ion:build-outline',
  CodeSlashOutline: 'ion:code-slash-outline',
  TerminalOutline: 'ion:terminal-outline',
  RocketOutline: 'ion:rocket-outline',
  FlashOutline: 'ion:flash-outline',
  BusinessOutline: 'ion:business-outline',
  SpeedometerOutline: 'ion:speedometer-outline',
  AnalyticsOutline: 'ion:analytics-outline',
  BarChartOutline: 'ion:bar-chart-outline',
  PieChartOutline: 'ion:pie-chart-outline',
  StatsChartOutline: 'ion:stats-chart-outline',
  FileTrayFullOutline: 'ion:file-tray-full-outline',
  FileTrayOutline: 'ion:file-tray-outline',
  CloudyOutline: 'ion:cloudy-outline',
  SunnyOutline: 'ion:sunny-outline',
  ArrowForwardOutline: 'ion:arrow-forward-outline',
  ArrowBackOutline: 'ion:arrow-back-outline',
  ArrowUpOutline: 'ion:arrow-up-outline',
  ArrowDownOutline: 'ion:arrow-down-outline',
  LogInOutline: 'ion:log-in-outline',
  LogOutOutline: 'ion:log-out-outline',
  ExitOutline: 'ion:exit-outline',
  HomeOutline: 'ion:home-outline',
  GridOutline: 'ion:grid-outline',
  ListOutline: 'ion:list-outline',
  AppsOutline: 'ion:apps-outline',
  LinkOutline: 'ion:link-outline',
  PushOutline: 'ion:push-outline',
  PullRequestOutline: 'ion:pull-request-outline',
  GitMergeOutline: 'ion:git-merge-outline',
  GitBranchOutline: 'ion:git-branch-outline',
  StarOutline: 'ion:star-outline',
  HeartOutline: 'ion:heart-outline',
  BookmarkOutline: 'ion:bookmark-outline',
  FlagOutline: 'ion:flag-outline',
  FilterOutline: 'ion:filter-outline',
  FunnelOutline: 'ion:funnel-outline',
  SwapVertOutline: 'ion:swap-vert-outline',
  SyncOutline: 'ion:sync-outline',
  RepeatOutline: 'ion:repeat-outline',
  ShuffleOutline: 'ion:shuffle-outline',
  ExtensionPuzzleOutline: 'ion:extension-puzzle-outline',
  DiceOutline: 'ion:dice-outline',
  GameControllerOutline: 'ion:game-controller-outline',
  ColorPaletteOutline: 'ion:color-palette-outline',
  HappyOutline: 'ion:happy-outline',
  SadOutline: 'ion:sad-outline',
  PersonCircleOutline: 'ion:person-circle-outline',
  PeopleCircleOutline: 'ion:people-circle-outline',
  AccessibilityOutline: 'ion:accessibility-outline',
  AirplaneOutline: 'ion:airplane-outline',
  CarOutline: 'ion:car-outline',
  TrainOutline: 'ion:train-outline',
  WalkOutline: 'ion:walk-outline',
  BicycleOutline: 'ion:bicycle-outline',
  NutritionOutline: 'ion:nutrition-outline',
  MedicalOutline: 'ion:medical-outline',
  BandageOutline: 'ion:bandage-outline',
  FitnessOutline: 'ion:fitness-outline',
  WaterOutline: 'ion:water-outline',
  FlameOutline: 'ion:flame-outline',
  LeafOutline: 'ion:leaf-outline',
  FlowerOutline: 'ion:flower-outline',
  TreeOutline: 'ion:tree-outline',
  PawOutline: 'ion:paw-outline',
  FootballOutline: 'ion:football-outline',
  BasketballOutline: 'ion:basketball-outline',
  TennisballOutline: 'ion:tennisball-outline',
  BaseballOutline: 'ion:baseball-outline',
  GolfOutline: 'ion:golf-outline',
  MusicalNotesOutline: 'ion:musical-notes-outline',
  MicOutline: 'ion:mic-outline',
  VolumeHighOutline: 'ion:volume-high-outline',
  VolumeLowOutline: 'ion:volume-low-outline',
  VolumeMuteOutline: 'ion:volume-mute-outline',
  HeadsetOutline: 'ion:headset-outline',
  RadioOutline: 'ion:radio-outline',
  LayersOutline: 'ion:layers-outline',
  CodeWorkingOutline: 'ion:code-working-outline',
  BranchesOutline: 'ion:branches-outline',
  CutOutline: 'ion:cut-outline',
  PasteOutline: 'ion:paste-outline',
  AttachmentOutline: 'ion:attachment-outline',
  ResizeOutline: 'ion:resize-outline',
  ContractOutline: 'ion:contract-outline',
  ExpandOutline: 'ion:expand-outline',
  TextOutline: 'ion:text-outline',
  LanguageOutline: 'ion:language-outline',
  CashOutline: 'ion:cash-outline',
  CardOutline: 'ion:card-outline',
  CalculatorOutline: 'ion:calculator-outline',
  PricetagOutline: 'ion:pricetag-outline',
  BagOutline: 'ion:bag-outline',
  BasketOutline: 'ion:basket-outline',
  CartOutline: 'ion:cart-outline',
  BoolOutline: 'ion:bool-outline',
  ReaderOutline: 'ion:reader-outline',
  SchoolOutline: 'ion:school-outline',
  LibraryOutline: 'ion:library-outline',
  BookOutline: 'ion:book-outline',
  BookmarksOutline: 'ion:bookmarks-outline',
  JournalOutline: 'ion:journal-outline',
  RecycleOutline: 'ion:recycle-outline',
  LocationOutline: 'ion:location-outline',
  MapOutline: 'ion:map-outline',
  NavigateOutline: 'ion:navigate-outline',
  PinOutline: 'ion:pin-outline',
  CompassOutline: 'ion:compass-outline',
  InfiniteOutline: 'ion:infinite-outline',
  SparklesOutline: 'ion:sparkles-outline',
  MoonOutline: 'ion:moon-outline',
  PartlySunnyOutline: 'ion:partly-sunny-outline',
  CloudyNightOutline: 'ion:cloudy-night-outline',
  RainyOutline: 'ion:rainy-outline',
  SnowOutline: 'ion:snow-outline',
  ThunderstormOutline: 'ion:thunderstorm-outline',
  WaterDropOutline: 'ion:water-drop-outline',
  FishOutline: 'ion:fish-outline',
  BonfireOutline: 'ion:bonfire-outline',
  NuclearOutline: 'ion:nuclear-outline',
  HardwareChipOutline: 'ion:hardware-chip-outline',
  CellularOutline: 'ion:cellular-outline',
  SIMOutline: 'ion:sim-outline',
};

function processFile(filePath) {
  let content = fs.readFileSync(filePath, 'utf-8');
  let modified = false;

  // 检查是否包含 @vicons/ionicons5 导入
  if (!content.includes('@vicons/ionicons5')) {
    return false;
  }

  // 提取导入的图标名称
  const importMatch = content.match(/import\s+\{([^}]+)\}\s+from\s+'@vicons\/ionicons5'/);
  if (!importMatch) {
    return false;
  }

  const importedIcons = importMatch[1].split(',').map(s => s.trim()).filter(Boolean);

  // 检查是否有未映射的图标
  const unmappedIcons = importedIcons.filter(icon => !iconMapping[icon] && !icon.endsWith('Outline'));
  if (unmappedIcons.length > 0) {
    console.log(`  [WARN] 未映射的图标: ${unmappedIcons.join(', ')}`);
  }

  // 替换导入语句
  content = content.replace(
    /import\s+\{[^}]+\}\s+from\s+'@vicons\/ionicons5'/,
    "import { Icon } from '@iconify/vue';"
  );

  // 替换模板中的图标组件
  for (const iconName of importedIcons) {
    const iconPath = iconMapping[iconName] || `ion:${iconName.replace(/([A-Z])/g, '-$1').toLowerCase()}`;

    // 匹配 <NIcon>...</IconName> 或 <IconName />
    content = content.replace(
      new RegExp(`<NIcon[^>]*>\\s*<${iconName}\\s*/>\\s*</NIcon>`, 'g'),
      `<Icon icon="${iconPath}" />`
    );
    content = content.replace(
      new RegExp(`<NIcon[^>]*>\\s*<${iconName}\\s*/>`, 'g'),
      `<Icon icon="${iconPath}" />`
    );
    content = content.replace(
      new RegExp(`<${iconName}\\s*/>`, 'g'),
      `<Icon icon="${iconPath}" />`
    );
  }

  fs.writeFileSync(filePath, content);
  return true;
}

function scanDirectory(dir) {
  const files = fs.readdirSync(dir);
  let processed = 0;

  for (const file of files) {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);

    if (stat.isDirectory()) {
      processed += scanDirectory(filePath);
    } else if (file.endsWith('.vue')) {
      if (processFile(filePath)) {
        console.log(`Fixed: ${filePath}`);
        processed++;
      }
    }
  }

  return processed;
}

const count = scanDirectory(srcDir);
console.log(`\nTotal files processed: ${count}`);
