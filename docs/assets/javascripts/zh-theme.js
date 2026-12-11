/* ==========================================================================
   Zhe Hu · 页面脚本（整站只加载这一个脚本）
   - 昼夜切换（代替 Material 的整包脚本；首次显示的昼夜由顶栏里的小脚本先定好）
   - 浏览器地址栏颜色跟随昼夜主题
   - 左栏的邮箱地址
   - 顶栏：滚动后底部出现细线；当前所在的一节在导航里标出来
   页面没有动画；左栏的「滚动时固定」只用 CSS（position: sticky）。
   ========================================================================== */
(function () {
  "use strict";

  var body = document.body;
  var root = document.documentElement;

  /* ---------- 昼夜切换 ---------- */
  var palette = document.querySelector('[data-md-component="palette"]');
  if (palette) {
    var options = Array.prototype.slice.call(palette.querySelectorAll(".md-option"));
    palette.addEventListener("change", function (e) {
      var input = e.target;
      if (!input.checked || options.indexOf(input) < 0) return;
      // 切换的一瞬间关掉过渡，颜色一次换好
      root.setAttribute("data-zh-switching", "");
      var color = {};
      ["media", "scheme", "primary", "accent"].forEach(function (k) {
        var v = input.getAttribute("data-md-color-" + k);
        color[k] = v;
        if (v) body.setAttribute("data-md-color-" + k, v);
      });
      // 只显示「切到另一种」的那个按钮
      options.forEach(function (o) {
        var label = o.nextElementSibling;
        if (label && label.tagName === "LABEL") label.hidden = o !== input;
      });
      requestAnimationFrame(function () {
        requestAnimationFrame(function () { root.removeAttribute("data-zh-switching"); });
      });
      // 记住选择（格式与 Material 相同，以前保存的选择照样有效）；浏览器禁止本地存储时只是记不住，切换照常
      try {
        if (window.__md_set) window.__md_set("__palette", { index: options.indexOf(input), color: color });
      } catch (err) {}
    });
  }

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

  /* ---------- 顶栏：滚动后底部出现细线；当前所在的一节在导航里标出来 ---------- */
  var header = document.querySelector(".zh-header");
  var links = Array.prototype.filter.call(document.querySelectorAll(".zh-nav__link"), function (a) {
    return /^#./.test(a.getAttribute("href") || "");
  });
  var sections = links.map(function (a) { return document.getElementById(a.getAttribute("href").slice(1)); });
  var ticking = false, clicked = -1;
  function update() {
    ticking = false;
    var y = window.scrollY || window.pageYOffset || 0;
    if (header) header.classList.toggle("is-scrolled", y > 2);
    // 在页面顶部时标第一项；往下滚后，标题越过视口上方 30% 的那一节算「当前」；滚到底时标最后一节；
    // 刚点过导航时标点的那一项（页面很短、滚不到那一节时也能标对）
    var current = -1, line = window.innerHeight * 0.3;
    sections.forEach(function (s, i) { if (s && s.getBoundingClientRect().top <= line) current = i; });
    if (y > 2 && y + window.innerHeight >= document.documentElement.scrollHeight - 2) current = sections.length - 1;
    if (y <= 2 && sections.length) current = 0;
    if (clicked >= 0) current = clicked;
    links.forEach(function (a, i) {
      a.classList.toggle("is-active", i === current);
      if (i === current) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current");
    });
  }
  function indexOfHash(hash) {
    for (var i = 0; i < links.length; i++) if (links[i].getAttribute("href") === hash) return i;
    return -1;
  }
  links.forEach(function (a, i) {
    a.addEventListener("click", function () { clicked = i; update(); });
  });
  // 从旧地址（/cv/、/pubs/ 等）跳过来、带着 #research 这类锚点打开时，和点了导航一样标出那一项
  clicked = indexOfHash(location.hash);
  // 自己动手滚动（滚轮、触摸、键盘、按住滚动条）后，改回按位置判断
  ["wheel", "touchmove", "keydown", "pointerdown"].forEach(function (type) {
    window.addEventListener(type, function () { clicked = -1; }, { passive: true });
  });
  // 浏览器「后退/前进」换了锚点时，改标新的那一项（没有对应项就按位置判断）
  window.addEventListener("hashchange", function () {
    if (clicked < 0 || links[clicked].getAttribute("href") !== location.hash) clicked = indexOfHash(location.hash);
    update();
  });
  window.addEventListener("scroll", function () {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }, { passive: true });
  window.addEventListener("resize", update);
  update();
})();
