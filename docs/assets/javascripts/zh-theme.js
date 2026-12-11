/* ==========================================================================
   Zhe Hu · 页面脚本（整站只有这一个脚本；构建时去掉注释、直接写进页面末尾）
   - 昼夜切换按钮（首次显示的昼夜由 main.html 里 <head> 中的小脚本先定好）
   - 浏览器地址栏颜色跟随昼夜
   - 左栏的邮箱地址
   - 顶栏：滚动后底部出现细线；当前所在的一节在导航里标出来
   页面没有动画；左栏的「滚动时固定」只用 CSS（position: sticky）。
   ========================================================================== */
(function () {
  "use strict";

  var root = document.documentElement;

  /* ---------- 地址栏颜色（theme-color）跟随页面底色 ---------- */
  function syncMeta() {
    var bg = getComputedStyle(root).getPropertyValue("--zh-bg").trim();
    var metas = document.querySelectorAll('meta[name="theme-color"]');
    for (var i = 0; bg && i < metas.length; i++) metas[i].content = bg;
  }

  /* ---------- 昼夜切换 ---------- */
  // window.__zh 来自 <head> 里的小脚本：p = mkdocs.yml 的 theme.palette（scheme、media、name），
  // k = 本地存储的键名，saved = 访客是否自己选过
  var zh = window.__zh, toggle = document.getElementById("zh-toggle");
  function activeIndex() {
    var scheme = root.getAttribute("data-md-color-scheme");
    for (var i = 0; i < zh.p.length; i++) if (zh.p[i].scheme === scheme) return i;
    return 0;
  }
  // 按钮的提示文字是当前配色的 toggle.name，也就是「点了会切到哪一种」
  function label() {
    var name = zh.p[activeIndex()].name;
    if (name) { toggle.title = name; toggle.setAttribute("aria-label", name); }
  }
  function apply(i) {
    // 切换的一瞬间关掉过渡，颜色一次换好
    root.setAttribute("data-zh-switching", "");
    root.setAttribute("data-md-color-scheme", zh.p[i].scheme);
    label();
    syncMeta();
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { root.removeAttribute("data-zh-switching"); });
    });
  }
  if (zh && zh.p.length > 1 && toggle) {
    label();
    toggle.addEventListener("click", function () {
      var i = (activeIndex() + 1) % zh.p.length, o = zh.p[i];
      apply(i);
      zh.saved = true;
      // 记住选择（格式与以前的 Material 主题相同）；浏览器禁止本地存储时只是记不住，切换照常
      try { localStorage.setItem(zh.k, JSON.stringify({ index: i, color: { media: o.media, scheme: o.scheme } })); } catch (e) {}
    });
    // 访客没自己选过时跟随系统：页面开着的时候系统切换了昼夜（比如傍晚自动变深色），页面也跟着变
    zh.p.forEach(function (o, i) {
      if (!o.media || !window.matchMedia) return;
      var query = matchMedia(o.media);
      var follow = function () { if (query.matches && !zh.saved && activeIndex() !== i) apply(i); };
      if (query.addEventListener) query.addEventListener("change", follow);
      else if (query.addListener) query.addListener(follow);
    });
  }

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
    if (y > 2 && y + window.innerHeight >= root.scrollHeight - 2) current = sections.length - 1;
    if (y <= 2 && sections.length) current = 0;
    if (clicked >= 0) current = clicked;
    links.forEach(function (a, i) {
      a.classList.toggle("is-active", i === current);
      if (i === current) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current");
    });
  }
  function indexOfHash(hash) {
    for (var i = 0; i < links.length; i++) if (links[i].getAttribute("href") === hash) return i;
    // 导航里没有的锚点（如 About Me 里的 #education）算作它所在的那一节
    var el = hash.length > 1 ? document.getElementById(hash.slice(1)) : null;
    var section = el && el.closest ? el.closest(".zh-section") : null;
    return section ? sections.indexOf(section) : -1;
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
