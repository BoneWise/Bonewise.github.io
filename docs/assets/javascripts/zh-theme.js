/* ==========================================================================
   Zhe Hu · 页面脚本（只有两件小事）
   - 浏览器地址栏颜色跟随昼夜主题
   - 左栏的邮箱地址
   页面没有动画；左栏的「滚动时固定」只用 CSS（position: sticky）。
   ========================================================================== */
(function () {
  "use strict";

  var body = document.body;

  /* ---------- 地址栏颜色（theme-color）跟随页面底色 ---------- */
  function syncMeta() {
    var bg = getComputedStyle(body).getPropertyValue("--zh-bg").trim();
    if (!bg) return;
    var metas = document.querySelectorAll('meta[name="theme-color"]');
    if (!metas.length) {
      var m = document.createElement("meta");
      m.name = "theme-color";
      document.head.appendChild(m);
      metas = [m];
    }
    Array.prototype.forEach.call(metas, function (m) { m.content = bg; });
  }
  new MutationObserver(function () { setTimeout(syncMeta, 0); })
    .observe(body, { attributes: true, attributeFilter: ["data-md-color-scheme"] });
  syncMeta();
  window.addEventListener("load", syncMeta);

  /* ---------- 邮箱：地址在这里拼出来，页面源码里不出现完整地址 ---------- */
  var mail = document.getElementById("zh-mail");
  if (mail) {
    var user = "huzhe" + "3566", domain = "gmail.com";
    mail.href = "mailto:" + user + "@" + domain;
    mail.lastElementChild.textContent = user + "@" + domain;
  }
})();
