"""构建后的体积检查。在 mkdocs.yml 的 hooks 里登记，本地预览和 GitHub Actions 部署都会运行。

每次构建报一行实际大小。网页、图片或字体超过下面的上限，或者页面要从其他网站加载资源时，给出警告：
- 本地预览（mkdocs serve）只显示警告，页面照常更新；
- 用 --strict 构建时有警告就停下。GitHub Actions 部署就是这样构建的：停下时不部署，线上网站保持上一版，
  改到上限以内再推送即可。
确实需要放宽时，改下面的数字或 ALLOWED_HOSTS。
"""

import gzip
import logging
import os
import re
from html.parser import HTMLParser
from urllib.parse import urlsplit

log = logging.getLogger("mkdocs.plugins.size_budget")

# 每个网页压缩后的上限（字节），包括写进页面的样式和脚本。新连接的第一个来回大约能送到 14 KB，
# 网页在这以内，首屏只等一个来回；超过了要多等一个来回。
PAGE_LIMIT = 14_000
# 单张图片的上限（字节）。
IMAGE_LIMIT = 50_000
# 全部字体文件合计的上限（字节）。现在三个字体合计约 44 KB，再加一个西文字体或字重通常就会超。
FONT_LIMIT = 50_000
# 允许加载资源的其他网站，写主机名，例如 {"www.youtube-nocookie.com"}。默认一个都不允许。
ALLOWED_HOSTS = set()

_IMAGES = {".webp", ".avif", ".png", ".jpg", ".jpeg", ".gif", ".svg", ".ico"}
_FONTS = {".woff2", ".woff", ".ttf", ".otf"}
# 这些标签的 src、data、poster、srcset 会让浏览器下载东西
_MEDIA_TAGS = {"script", "img", "iframe", "frame", "embed", "object", "video", "audio", "source", "track", "input"}
# <link> 只有 rel 是这些时才下载 href 和 imagesrcset；canonical、preconnect 等不下载，不算
_LINK_RELS = {"stylesheet", "preload", "modulepreload", "prefetch", "icon", "apple-touch-icon", "manifest"}
# 样式里的 url(...) 和 @import "..."
_CSS_URL = re.compile(r"""(?:url\(\s*["']?|@import\s*["'])\s*([^"')\s]+)""", re.I)
# srcset 的一个候选：地址后面紧跟逗号的，没有描述；否则地址到空白为止，描述（1x、640w）到下一个逗号为止
_CANDIDATE = re.compile(r"[\s,]*(?:(\S*?),+(?=\s|$)|(\S+)[^,]*)")
# 只看以 // 或 http(s):// 开头的地址：相对地址从本站下载，data: 地址就在页面里
_ABSOLUTE = re.compile(r"(?:https?:)?//", re.I)


def _kb(n):
    text = "%.1f" % (n / 1000)
    return (text[:-2] if text.endswith(".0") else text) + " KB"


def _bytes(n):
    return "{:,} 字节".format(n)


def _srcset(value):
    return [a or b for a, b in _CANDIDATE.findall(value) if a or b]


class _Resources(HTMLParser):
    """收集页面会让浏览器下载的绝对地址。普通的 <a> 链接、xmlns、注释里的标签都不算。"""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.urls = []
        self._in_style = False

    def _add(self, urls):
        self.urls += [u.strip() for u in urls if _ABSOLUTE.match(u.strip())]

    def handle_starttag(self, tag, attrs):
        a = {}
        for key, value in attrs:
            a.setdefault(key, value or "")
        self._add(_CSS_URL.findall(a.get("style", "")))
        if tag == "link":
            if _LINK_RELS & set(a.get("rel", "").lower().split()):
                self._add([a.get("href", "")] + _srcset(a.get("imagesrcset", "")))
        elif tag in _MEDIA_TAGS:
            self._add([a.get("src", ""), a.get("data", ""), a.get("poster", "")] + _srcset(a.get("srcset", "")))
        self._in_style = tag == "style"

    def handle_endtag(self, tag):
        self._in_style = False

    def handle_data(self, data):
        if self._in_style:
            self._add(_CSS_URL.findall(data))


def _external(html, own_host):
    """页面从其他网站加载的资源：[(地址, 主机名), ...]。"""
    parser = _Resources()
    parser.feed(html)
    parser.close()
    found = []
    for url in parser.urls:
        try:
            host = urlsplit(url).hostname
        except ValueError:  # 写坏的地址（比如方括号不配对）也报出来
            host = None
        if host != own_host and host not in ALLOWED_HOSTS:
            found.append((url, host))
    return found


def on_post_build(config, **kwargs):
    site = config["site_dir"]
    # 本地预览时 site_url 是预览地址，所以写成 https://huzhe3566.com/... 的本站资源只在预览时被当成外部资源
    own = urlsplit(config["site_url"] or "").hostname
    pages, images, fonts, external = [], [], [], {}
    for root, _dirs, files in os.walk(site):
        for name in files:
            path = os.path.join(root, name)
            rel = os.path.relpath(path, site).replace(os.sep, "/")
            ext = os.path.splitext(name)[1].lower()
            if ext == ".html":
                with open(path, "rb") as f:
                    data = f.read()
                pages.append((len(gzip.compress(data, 6)), rel))
                for url, host in _external(data.decode("utf-8", "replace"), own):
                    external.setdefault((url, host), set()).add(rel)
            elif ext in _IMAGES:
                images.append((os.path.getsize(path), rel))
            elif ext in _FONTS:
                fonts.append((os.path.getsize(path), rel))

    page = max(pages, default=(0, "-"))
    image = max(images, default=(0, "-"))
    font_total = sum(size for size, _ in fonts)
    log.info(
        "体积检查：网页压缩后最大 %s（%s，上限 %s）；图片最大 %s（%s，上限 %s）；"
        "字体 %d 个，共 %s（上限 %s）；外部资源 %d 个",
        _kb(page[0]), page[1], _kb(PAGE_LIMIT),
        _kb(image[0]), image[1].rsplit("/", 1)[-1], _kb(IMAGE_LIMIT),
        len(fonts), _kb(font_total), _kb(FONT_LIMIT),
        len(external),
    )
    for size, rel in sorted(pages, reverse=True):
        if size > PAGE_LIMIT:
            log.warning("体积检查：%s 压缩后 %s，超过上限 %s。首屏要多等一个来回；"
                        "可以精简内容，或把长列表拆到单独一页。", rel, _bytes(size), _bytes(PAGE_LIMIT))
    for size, rel in sorted(images, reverse=True):
        if size > IMAGE_LIMIT:
            log.warning("体积检查：图片 %s 有 %s，超过单张上限 %s。可以按显示尺寸的 2–3 倍缩小、存成 WebP；"
                        "确实需要大图时，调高 IMAGE_LIMIT。", rel, _bytes(size), _bytes(IMAGE_LIMIT))
    if font_total > FONT_LIMIT:
        log.warning("体积检查：字体文件 %d 个，合计 %s，超过上限 %s。每多一个字体或字重，每次访问都要多下载；"
                    "确实需要时，调高 FONT_LIMIT。", len(fonts), _bytes(font_total), _bytes(FONT_LIMIT))
    for (url, host), where in sorted(external.items()):
        log.warning("体积检查：%s 从其他网站加载 %s。外部的脚本、样式、字体和嵌入内容要另外连接服务器，容易拖慢网页；"
                    "确实需要时，把 %s 加进 ALLOWED_HOSTS。", "、".join(sorted(where)), url, host or url)
