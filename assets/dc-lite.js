/*
 * dc-lite.js — a tiny standalone runtime for the prototype pages in this repo.
 *
 * The prototypes were authored as "Design Component" files: an HTML template
 * with {{ holes }}, <sc-if> / <sc-for> control flow and a logic class
 * (`class Component extends DCLogic`). This file parses that template, compiles
 * it to Preact vnodes and mounts the component, so each page runs as plain
 * static HTML (e.g. on GitHub Pages) with no build step.
 *
 * Supported subset: dotted-path holes in text and attributes, whole-value
 * attribute bindings (handlers, refs, numbers, booleans), <sc-if value>,
 * <sc-for list as> with $index, React-style class lifecycle via Preact.
 */
(function () {
  'use strict';
  var h = preact.h, Fragment = preact.Fragment;

  // ---------- HTML parsing (template source is well-formed: every element closed, attrs quoted)
  var VOID = { area: 1, base: 1, br: 1, col: 1, embed: 1, hr: 1, img: 1, input: 1, link: 1, meta: 1, source: 1, track: 1, wbr: 1 };
  var RAW = { style: 1, script: 1, textarea: 1 };
  var decoder = document.createElement('textarea');
  function decode(s) {
    if (s.indexOf('&') < 0) return s;
    decoder.innerHTML = s;
    return decoder.value;
  }

  function parse(src) {
    var root = { tag: '#root', attrs: [], children: [] }, stack = [root], i = 0, n = src.length;
    function top() { return stack[stack.length - 1]; }
    while (i < n) {
      var lt = src.indexOf('<', i);
      if (lt < 0) lt = n;
      if (lt > i) top().children.push({ text: decode(src.slice(i, lt)) });
      if (lt >= n) break;
      if (src.startsWith('<!--', lt)) { var ce = src.indexOf('-->', lt + 4); i = ce < 0 ? n : ce + 3; continue; }
      if (src[lt + 1] === '/') {
        var gt = src.indexOf('>', lt), name = src.slice(lt + 2, gt).trim().toLowerCase();
        for (var k = stack.length - 1; k > 0; k--) { if (stack[k].tag.toLowerCase() === name) { stack.length = k; break; } }
        i = gt + 1; continue;
      }
      if (!/[A-Za-z]/.test(src[lt + 1] || '')) { top().children.push({ text: '<' }); i = lt + 1; continue; }
      // open tag
      var j = lt + 1, m = /^[A-Za-z][A-Za-z0-9:-]*/.exec(src.slice(j)), tag = m[0];
      j += tag.length;
      var attrs = [], selfClose = false;
      for (;;) {
        while (/\s/.test(src[j])) j++;
        if (src[j] === '>') { j++; break; }
        if (src[j] === '/' && src[j + 1] === '>') { selfClose = true; j += 2; break; }
        var am = /^[^\s=>\/]+/.exec(src.slice(j)); if (!am) { j++; continue; }
        var an = am[0]; j += an.length;
        while (/\s/.test(src[j])) j++;
        var av = null;
        if (src[j] === '=') {
          j++; while (/\s/.test(src[j])) j++;
          var q = src[j];
          if (q === '"' || q === "'") { var e = src.indexOf(q, j + 1); av = decode(src.slice(j + 1, e)); j = e + 1; }
          else { var um = /^[^\s>]+/.exec(src.slice(j)); av = decode(um[0]); j += um[0].length; }
        }
        attrs.push([an, av]);
      }
      var node = { tag: tag, attrs: attrs, children: [] };
      top().children.push(node);
      var lower = tag.toLowerCase();
      if (RAW[lower]) {
        var close = src.toLowerCase().indexOf('</' + lower, j);
        node.children.push({ text: src.slice(j, close), raw: true });
        i = src.indexOf('>', close) + 1; continue;
      }
      if (!selfClose && !VOID[lower]) stack.push(node);
      i = j;
    }
    return root;
  }

  // ---------- template compilation
  var HOLE = /\{\{\s*([^}]*?)\s*\}\}/g, WHOLE = /^\s*\{\{\s*([^}]*?)\s*\}\}\s*$/;
  function lookup(path, scope) {
    if (path === 'true') return true;
    if (path === 'false') return false;
    if (path === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(path)) return Number(path);
    if (/^(['"]).*\1$/.test(path)) return path.slice(1, -1);
    var parts = path.split('.'), v = scope;
    for (var p = 0; p < parts.length; p++) { if (v == null) return undefined; v = v[parts[p]]; }
    return v;
  }
  function str(v) { return v == null || v === false ? '' : String(v); }
  function interp(s, scope) { return s.replace(HOLE, function (_, p) { return str(lookup(p, scope)); }); }

  var NO_WS_PARENT = { table: 1, thead: 1, tbody: 1, tfoot: 1, tr: 1, select: 1, colgroup: 1 };
  function eventName(tag, type, name) {
    if (name.toLowerCase() === 'onchange') {
      var t = (type || 'text').toLowerCase();
      if (tag === 'textarea' || (tag === 'input' && t !== 'checkbox' && t !== 'radio' && t !== 'file')) return 'onInput';
      return 'onChange';
    }
    return 'on' + name.charAt(2).toUpperCase() + name.slice(3);
  }

  function renderChildren(children, scope, parentTag) {
    var out = [];
    for (var c = 0; c < children.length; c++) {
      var r = renderNode(children[c], scope, parentTag);
      if (r == null) continue;
      if (Array.isArray(r)) out.push.apply(out, r); else out.push(r);
    }
    return out;
  }

  function renderNode(node, scope, parentTag) {
    if ('text' in node) {
      if (node.raw) return node.text;
      if (NO_WS_PARENT[parentTag] && !node.text.trim()) return null;
      return node.text.indexOf('{{') >= 0 ? interp(node.text, scope) : node.text;
    }
    var tag = node.tag, lower = tag.toLowerCase(), a = {};
    for (var k = 0; k < node.attrs.length; k++) a[node.attrs[k][0]] = node.attrs[k][1];

    if (lower === 'sc-if') {
      var cond = lookup((WHOLE.exec(a.value || '') || [])[1] || '', scope);
      return cond ? renderChildren(node.children, scope, parentTag) : null;
    }
    if (lower === 'sc-for') {
      var list = lookup((WHOLE.exec(a.list || '') || [])[1] || '', scope) || [], as = a.as || 'item', items = [];
      for (var x = 0; x < list.length; x++) {
        var sub = Object.create(scope); sub[as] = list[x]; sub.$index = x;
        items.push.apply(items, renderChildren(node.children, sub, parentTag));
      }
      return items;
    }

    var props = {};
    for (var q = 0; q < node.attrs.length; q++) {
      var name = node.attrs[q][0], val = node.attrs[q][1];
      if (/^hint-/.test(name)) continue;
      var v;
      if (val == null) v = true;
      else { var wm = WHOLE.exec(val); v = wm ? lookup(wm[1], scope) : (val.indexOf('{{') >= 0 ? interp(val, scope) : val); }
      if (/^on[A-Z]/.test(name) || /^on[a-z]+$/.test(name)) { props[eventName(lower, a.type, name)] = v; continue; }
      if (name === 'class') name = 'class';
      if ((name === 'disabled' || name === 'checked' || name === 'readonly' || name === 'hidden') && typeof v === 'string') v = v !== 'false';
      props[name] = v;
    }
    return h(tag, props, renderChildren(node.children, scope, lower));
  }

  // ---------- component base
  function DCLogic(props) { preact.Component.call(this, props); this.state = this.state || {}; }
  DCLogic.prototype = Object.create(preact.Component.prototype);
  DCLogic.prototype.constructor = DCLogic;
  DCLogic.prototype.renderVals = function () { return {}; };
  DCLogic.prototype.render = function () {
    var vals = this.renderVals() || {};
    var kids = renderChildren(this.constructor.__tpl.children, vals, 'div');
    return kids.length === 1 ? kids[0] : h(Fragment, null, kids);
  };
  window.DCLogic = DCLogic;

  function boot() {
    var tplEl = document.getElementById('dc-template'), logicEl = document.getElementById('dc-logic');
    var tpl = parse(tplEl.textContent);
    // Drop whitespace-only text at the root.
    tpl.children = tpl.children.filter(function (c) { return !('text' in c) || c.text.trim(); });
    var Component = new Function('DCLogic', logicEl.textContent + '\n;return Component;')(DCLogic);
    Component.__tpl = tpl;
    var props = {};
    try {
      var decl = JSON.parse(logicEl.getAttribute('data-props') || '{}');
      Object.keys(decl).forEach(function (k) { if (k[0] !== '$' && decl[k] && 'default' in decl[k]) props[k] = decl[k].default; });
    } catch (e) { /* ignore */ }
    preact.render(h(Component, props), document.getElementById('dc-root'));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
