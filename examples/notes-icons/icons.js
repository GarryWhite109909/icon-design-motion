/* icon-design-motion 示例：笔记应用的 8 个图标。
   24 网格 · 1.5 线宽 · 方头 + miter · 只用 0° / 45° / 90°。
   每个图标 = 墨线轮廓（o）+ 一个强调面（v）；带 p1–p4 的部件可动，
   带 d 的路径按 pathLength=1 归一化，供「描线」原子使用。
   动效声明不在这里，在 icons.css。 */
(function (root) {
  'use strict';

  var ICONS = {
    note: '<path class="v p1" d="M15 3.5v4h4z"/>' +
      '<path class="o" d="M6 3.5h9l4 4V20.5H6z"/>' +
      '<path class="o d p2" pathLength="1" d="M9 12h7"/>' +
      '<path class="o d p3" pathLength="1" d="M9 16h5"/>',
    search: '<rect class="v p1" x="10.2" y="7.2" width="3.6" height="3.6" rx="0.6"/>' +
      '<path class="o p2" d="M10.5 4.5h3l3 3v3l-3 3h-3l-3-3v-3z"/>' +
      '<path class="o p3" d="M15 15l5 5"/>',
    tag: '<path class="o p1" d="M4 11.5V4.5h7l9 9-7 7z"/>' +
      '<circle class="v p2" cx="8.5" cy="8.5" r="1.5"/>',
    pin: '<rect class="v p1" x="9.5" y="9" width="5" height="6" rx="0.8"/>' +
      '<path class="o d p2" pathLength="1" d="M12 15v6"/>' +
      '<path class="o p3" d="M7 4.5h10l-1.5 4.5h-7z"/>',
    archive: '<rect class="o" x="4" y="10" width="16" height="10" rx="1"/>' +
      '<path class="o p1" d="M3 6.5h18V10H3z"/>' +
      '<rect class="v p2" x="10" y="14" width="4" height="2.4" rx="0.6"/>',
    trash: '<path class="o p1" d="M4 8.5h16M9.5 8.5V6h5v2.5"/>' +
      '<path class="o p2" d="M6.5 8.5h11l-1 12h-9z"/>' +
      '<rect class="v p3" x="11" y="11.5" width="2" height="6" rx="0.5"/>',
    sync: '<path class="o p1" d="M5 15V8h7M9 5l3 3-3 3"/>' +
      '<path class="o p2" d="M19 9v7h-7M15 19l-3-3 3-3"/>' +
      '<circle class="v p3" cx="12" cy="12" r="1.4"/>',
    share: '<circle class="o p1" cx="6" cy="12" r="2.4"/>' +
      '<circle class="v p2" cx="18" cy="7.5" r="2.4"/>' +
      '<circle class="o p3" cx="18" cy="16.5" r="2.4"/>' +
      '<path class="o d p4" pathLength="1" d="M8.4 11.2l7.2-2.9M8.4 12.8l7.2 2.9"/>'
  };

  var GROUPS = { actions: ['note', 'search', 'tag', 'pin', 'archive', 'trash', 'sync', 'share'] };

  var META = {
    note: { label: '新建笔记', story: '折角亮起 → 两行依次写出' },
    search: { label: '搜索', story: '镜片里的高光亮起 → 镜片转 12° → 手柄外探' },
    tag: { label: '标签', story: '标签绕孔轻摆 → 孔点亮' },
    pin: { label: '置顶', story: '钉身落下 → 钉杆扎进 → 钉帽回弹' },
    archive: { label: '归档', story: '盖子抬起 → 把手亮起' },
    trash: { label: '删除', story: '盖子弹起 → 桶身轻晃 → 竖条亮起' },
    sync: { label: '同步', story: '两支箭头绕中心转半圈 → 中心点点亮' },
    share: { label: '分享', story: '三个点依次亮起 → 连线画出' }
  };

  function svg(name, cls) {
    return '<svg class="ic ic-' + name + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (ICONS[name] || '') + '</svg>';
  }

  root.ICONSET = {
    svg: svg,
    raw: ICONS,
    groups: GROUPS,
    meta: META,
    spec: {
      grid: 24, pad: 2, stroke: 1.5, cap: 'square', join: 'miter', radius: 1,
      beats: [0, 80, 320], detail: 5, naming: 'kebab-case',
      classes: { line: 'o', fill: 'f', accent: 'v', accentLine: 'vs', draw: 'd' },
      parts: ['p1', 'p2', 'p3', 'p4'],
      groupLabels: { actions: '笔记动作' },
      bleed: []
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
