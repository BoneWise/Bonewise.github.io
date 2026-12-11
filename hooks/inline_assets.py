"""构建时的小优化，在 mkdocs.yml 的 hooks 里登记，本地预览和 GitHub Actions 部署都会用到。

1. 页面里引用的 docs/assets/stylesheets/zh-theme.css 和 docs/assets/javascripts/zh-theme.js
   去掉注释后直接写进 HTML（<style> / <script>）：访客打开网页少两次请求，首屏不用再等外部样式表。
   样式里的 url(...)（字体等）按原来相对样式表的位置改写成相对页面的地址。
2. 去掉 HTML 每一行开头的缩进和空行，显示效果不变。

源文件照常编辑即可，注释想写多少写多少，不会发给访客。
网站上仍保留这两个文件本身：部署后十分钟内，浏览器里缓存着旧页面的访客还会去加载它们。
"""

import os
import posixpath
import re

_CSS = "assets/stylesheets/zh-theme.css"
_JS = "assets/javascripts/zh-theme.js"
_LINK = re.compile(r'<link rel="stylesheet" href="([^"]*' + re.escape(_CSS) + r')">')
_SCRIPT = re.compile(r'<script src="([^"]*' + re.escape(_JS) + r')"></script>')
_URL = re.compile(r"""url\((["']?)([^)"']+)\1\)""")
_ABSOLUTE = re.compile(r"^(?:[a-zA-Z][a-zA-Z0-9+.-]*:|/|#)")


def _read(config, rel):
    with open(os.path.join(config["docs_dir"], rel), encoding="utf-8") as f:
        return f.read()


def minify_css(css):
    """去掉注释和多余的空白。只在 { } ; , > 前后和冒号后面去空格，calc() 里的 + - 两边不动。"""
    out = []
    i, n = 0, len(css)
    pending_space = False

    def emit(text):
        nonlocal pending_space
        if pending_space and out and out[-1][-1] not in "{};,>:(" and text[0] not in "{};,>)!":
            out.append(" ")
        pending_space = False
        if text == "}" and out and out[-1] == ";":
            out.pop()
        out.append(text)

    while i < n:
        c = css[i]
        if c in "\"'":
            j = i + 1
            while j < n and css[j] != c:
                j += 2 if css[j] == "\\" else 1
            emit(css[i:j + 1])
            i = j + 1
        elif css.startswith("/*", i):
            j = css.find("*/", i + 2)
            i = n if j < 0 else j + 2
            pending_space = True
        elif c.isspace():
            while i < n and css[i].isspace():
                i += 1
            pending_space = True
        else:
            emit(c)
            i += 1
    return "".join(out).strip()


def strip_js(js):
    """去掉整行的 // 注释和 /* */ 注释、每行开头的缩进和空行。写在代码后面的注释保留（不影响运行）。"""
    out, in_block = [], False
    for line in js.split("\n"):
        t = line.strip()
        if in_block:
            if "*/" in t:
                in_block = False
                rest = t.split("*/", 1)[1].strip()
                if rest:
                    out.append(rest)
            continue
        if t.startswith("/*"):
            if "*/" in t[2:]:
                rest = t[2:].split("*/", 1)[1].strip()
                if rest:
                    out.append(rest)
            else:
                in_block = True
            continue
        if not t or t.startswith("//"):
            continue
        out.append(t)
    return "\n".join(out)


def _inline(html, config):
    def css(match):
        base = posixpath.dirname(match.group(1))
        text = minify_css(_read(config, _CSS))

        def rebase(u):
            quote, path = u.group(1), u.group(2)
            if _ABSOLUTE.match(path):
                return u.group(0)
            return "url(%s%s%s)" % (quote, posixpath.normpath(posixpath.join(base, path)), quote)

        return "<style>" + _URL.sub(rebase, text).replace("</", "<\\/") + "</style>"

    def js(match):
        return "<script>" + strip_js(_read(config, _JS)).replace("</script", "<\\/script") + "</script>"

    return _SCRIPT.sub(js, _LINK.sub(css, html))


def _tidy(html):
    # 有 <pre>、<textarea> 这类保留空白的内容时不动，免得改变显示
    if re.search(r"<(pre|textarea)\b", html, re.IGNORECASE):
        return html
    return "\n".join(line.strip() for line in html.split("\n") if line.strip()) + "\n"


def on_post_page(output, page, config, **kwargs):
    return _tidy(_inline(output, config))


def on_post_template(output_content, template_name, config, **kwargs):
    # 404.html 也是模板生成的；sitemap.xml、robots.txt 不动
    if template_name.endswith(".html"):
        return _tidy(_inline(output_content, config))
    return output_content
