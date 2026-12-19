/*
 * Live HTML demo engine - Markup and Scripting Languages (0613-305)
 * Each demo page holds its examples in <script type="text/plain" data-example ...> blocks.
 * The engine builds one tab per example, shows the code in an editable box and
 * renders it live in the browser pane on the right. No internet connection needed.
 */
(function () {
  "use strict";

  var examples = Array.prototype.slice.call(
    document.querySelectorAll('script[type="text/plain"][data-example]')
  );
  if (!examples.length) return;

  var tabsEl = document.querySelector(".tabs");
  var noteEl = document.querySelector(".note");
  var codeEl = document.querySelector("textarea.code");
  var gutterEl = document.querySelector(".gutter");
  var frameEl = document.querySelector("iframe.output");
  var titleEl = document.querySelector(".browser-chrome .tabtitle");
  var treeEl = document.querySelector(".tree");
  var toastEl = document.querySelector(".toast");

  // Strip the common leading indentation so examples can be indented in the page source.
  function dedent(text) {
    var lines = text.replace(/\r\n/g, "\n").split("\n");
    while (lines.length && !lines[0].trim()) lines.shift();
    while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
    var min = Infinity;
    lines.forEach(function (l) {
      if (!l.trim()) return;
      var m = l.match(/^ */)[0].length;
      if (m < min) min = m;
    });
    if (min === Infinity) min = 0;
    return lines.map(function (l) { return l.slice(min); }).join("\n");
  }

  var state = examples.map(function (ex) {
    var original = dedent(ex.textContent);
    return {
      title: ex.getAttribute("data-title") || "Example",
      note: ex.getAttribute("data-note") || "",
      original: original,
      current: original
    };
  });
  var active = 0;
  var timer = null;

  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    setTimeout(function () { toastEl.classList.remove("show"); }, 1400);
  }

  function updateGutter() {
    var n = codeEl.value.split("\n").length;
    var out = [];
    for (var i = 1; i <= n; i++) out.push(i);
    gutterEl.textContent = out.join("\n");
    gutterEl.scrollTop = codeEl.scrollTop;
  }

  function pageTitle(html) {
    var m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    return m ? m[1].trim() : "(no title)";
  }

  // Inside a preview frame, "#id" links would load the wrong page, so this small helper
  // (added only to the preview, never shown in the editor) scrolls to the target instead.
  var SHIM = '<script id="__demo_shim">document.addEventListener("click",function(e){' +
    'var a=e.target&&e.target.closest?e.target.closest(\'a[href^="#"]\'):null;if(!a)return;e.preventDefault();' +
    'var id=decodeURIComponent(a.getAttribute("href").slice(1));' +
    'if(!id||id==="top"){window.scrollTo({top:0,behavior:"smooth"});return;}' +
    'var el=document.getElementById(id)||document.getElementsByName(id)[0];' +
    'if(el)el.scrollIntoView({behavior:"smooth"});});<\/script>';

  function forPreview(html) {
    return html + SHIM;
  }

  function forNewTab(html) {
    // keep relative paths (images/..., media/...) working in the new tab
    var base = '<base href="' + location.href.replace(/[#?].*$/, "") + '">';
    if (/<base\s/i.test(html)) return html + SHIM;
    if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, function (m) { return m + base; }) + SHIM;
    return base + html + SHIM;
  }

  function render() {
    var html = codeEl.value;
    state[active].current = html;
    frameEl.removeAttribute("srcdoc");
    frameEl.srcdoc = forPreview(html);
    if (titleEl) titleEl.textContent = pageTitle(html);
    updateGutter();
  }

  function scheduleRender() {
    clearTimeout(timer);
    timer = setTimeout(render, 250);
    updateGutter();
  }

  function esc(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  // Draw the document tree (DOM) of the rendered page.
  function buildTree() {
    if (!treeEl || !treeEl.classList.contains("show")) return;
    var doc;
    try { doc = frameEl.contentDocument; } catch (e) { doc = null; }
    if (!doc || !doc.documentElement) {
      treeEl.innerHTML = "<h4>Document tree</h4><em>Tree view is not available in this browser.</em>";
      return;
    }
    function walk(node) {
      var html = "";
      Array.prototype.forEach.call(node.childNodes, function (ch) {
        if (ch.nodeType === 1 && ch.id === "__demo_shim") return;
        if (ch.nodeType === 1) {
          html += '<li><span class="el">&lt;' + ch.nodeName.toLowerCase() + "&gt;</span>" +
            (ch.childNodes.length ? "<ul>" + walk(ch) + "</ul>" : "") + "</li>";
        } else if (ch.nodeType === 3 && ch.nodeValue.trim()) {
          var t = ch.nodeValue.trim().replace(/\s+/g, " ");
          if (t.length > 40) t = t.slice(0, 40) + "...";
          html += '<li><span class="tx">"' + esc(t) + '"</span></li>';
        } else if (ch.nodeType === 8) {
          html += '<li><span class="cm">&lt;!-- comment --&gt;</span></li>';
        }
      });
      return html;
    }
    treeEl.innerHTML = '<h4>Document tree (DOM) - how the browser sees your page</h4><ul><li><span class="el">&lt;html&gt;</span><ul>' +
      walk(doc.documentElement) + "</ul></li></ul>";
  }

  var started = false;
  function selectTab(i) {
    if (started) state[active].current = codeEl.value; // keep edits of the tab we are leaving
    started = true;
    active = i;
    Array.prototype.forEach.call(tabsEl.children, function (b, j) {
      b.classList.toggle("active", j === i);
    });
    codeEl.value = state[i].current;
    if (noteEl) {
      noteEl.innerHTML = state[i].note;
      noteEl.style.display = state[i].note ? "" : "none";
    }
    codeEl.scrollTop = 0;
    render();
  }

  // Build the tabs.
  state.forEach(function (s, i) {
    var b = document.createElement("button");
    b.type = "button";
    b.innerHTML = '<span class="num">' + (i + 1) + "</span>" + esc(s.title);
    b.addEventListener("click", function () { selectTab(i); });
    tabsEl.appendChild(b);
  });
  if (state.length === 1) tabsEl.style.display = "none";

  // Editor behaviour.
  codeEl.addEventListener("input", scheduleRender);
  codeEl.addEventListener("scroll", function () { gutterEl.scrollTop = codeEl.scrollTop; });
  codeEl.addEventListener("keydown", function (e) {
    if (e.key === "Tab") {
      e.preventDefault();
      var s = codeEl.selectionStart, en = codeEl.selectionEnd;
      codeEl.value = codeEl.value.slice(0, s) + "  " + codeEl.value.slice(en);
      codeEl.selectionStart = codeEl.selectionEnd = s + 2;
      scheduleRender();
    }
  });
  frameEl.addEventListener("load", buildTree);

  // Toolbar buttons.
  function on(sel, fn) {
    var el = document.querySelector(sel);
    if (el) el.addEventListener("click", fn);
    return el;
  }
  on('[data-act="reset"]', function () {
    codeEl.value = state[active].original;
    render();
    toast("Code reset to the original example");
  });
  on('[data-act="copy"]', function () {
    codeEl.select();
    try {
      if (navigator.clipboard) navigator.clipboard.writeText(codeEl.value);
      else document.execCommand("copy");
      toast("Code copied");
    } catch (e) { toast("Select the code and press Ctrl+C"); }
  });
  on('[data-act="open"]', function () {
    var blob = new Blob([forNewTab(codeEl.value)], { type: "text/html" });
    window.open(URL.createObjectURL(blob), "_blank");
  });
  on('[data-act="reload"]', function () { render(); });
  var size = 18;
  function setSize(d) {
    size = Math.max(12, Math.min(32, size + d));
    document.documentElement.style.setProperty("--code-size", size + "px");
  }
  on('[data-act="smaller"]', function () { setSize(-2); });
  on('[data-act="bigger"]', function () { setSize(2); });
  var treeBtn = on('[data-act="tree"]', function () {
    treeEl.classList.toggle("show");
    treeBtn.classList.toggle("on");
    buildTree();
  });

  selectTab(0);
})();
