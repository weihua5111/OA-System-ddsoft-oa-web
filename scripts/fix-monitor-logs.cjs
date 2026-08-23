// 精准修复 monitor_m/logs/index.vue 的系统性字符替换损坏
// 仅还原被错误替换的关闭标签/引号/括号，并恢复正确中文（保持字节合法 UTF-8）
const fs = require('fs');
const f = 'src/views/_common/monitor/monitor_m/logs/index.vue';
let s = fs.readFileSync(f, 'utf8');

const fixes = [
  // 脚本字符串：关闭单引号被 ? 替换
  ["name: 'OA涓荤郴缁?", "name: 'OA主系统日志'"],
  ["title: '鏂囦欢鍚?", "title: '文件名称'"],
  ["() => '鏂囦欢澶?);", "() => '文件大小');"],
  ["message.success('鍒楄〃宸插埛鏂?)", "message.success('列表已刷新')"],
  // 模板：关闭标签 </ 被 ?/？ 替换
  ["OA涓荤郴缁?/NRadioButton>", "OA主系统日志</NRadioButton>"],
  ['label="鏂囦欢澶?>', 'label="文件大小">'],
  ["'鏍圭洰褰? :", "'根目录' :"],
  // <p> 关闭标签
  ["瀛愮洰褰曘？/p>", "上一级目录。</p>"],
  ["鍒版湰鍦般？/p>", "到本地。</p>"],
  ["鏃剁偣銆?/p>", "时间点。</p>"],
  ["鍒楄〃銆?/p>", "列表。</p>"]
];

let applied = 0;
for (const [from, to] of fixes) {
  if (s.includes(from)) {
    s = s.split(from).join(to);
    applied++;
  } else {
    console.log('NOT FOUND:', JSON.stringify(from));
  }
}
fs.writeFileSync(f, s, 'utf8');
console.log('applied', applied, '/', fixes.length);
