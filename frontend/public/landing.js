// 落地页唯一脚本：右上角明暗切换（纯静态页，不含业务）
(function () {
  var b = document.getElementById('theme');
  if (!b) return;
  b.addEventListener('click', function () {
    var next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('theme', next); } catch (e) { /* 隐私模式忽略 */ }
  });
})();
