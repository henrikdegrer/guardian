/*
 * Standalone player for the GuitAIr mockup screens (*.dc.html).
 *
 * The screens were made on a claude.ai design canvas, which brings its own
 * runtime. This small script lets the same files open in any browser, for
 * example from GitHub Pages on the iPad. It supports what the screens use:
 * {{ holes }} in text and attributes, <sc-for>, <sc-if>, onClick handlers,
 * a Component class with renderVals() and setState(), and scale-to-fit.
 */
(function () {
  'use strict';

  var hide = document.createElement('style');
  hide.textContent = 'x-dc{visibility:hidden}';
  document.head.appendChild(hide);

  [
    ['viewport', 'width=device-width, initial-scale=1'],
    ['apple-mobile-web-app-capable', 'yes'],
    ['mobile-web-app-capable', 'yes'],
    ['apple-mobile-web-app-status-bar-style', 'black'],
    ['apple-mobile-web-app-title', 'GuitAIr']
  ].forEach(function (pair) {
    var meta = document.createElement('meta');
    meta.name = pair[0];
    meta.content = pair[1];
    document.head.appendChild(meta);
  });

  // The Home Screen icon and the browser tab icon.
  [
    ['apple-touch-icon', 'brand/apple-touch-icon.png', ''],
    ['icon', 'brand/logo.svg', 'image/svg+xml']
  ].forEach(function (item) {
    var link = document.createElement('link');
    link.rel = item[0];
    link.href = item[1];
    if (item[2]) link.type = item[2];
    document.head.appendChild(link);
  });

  var BOOLEAN_ATTRS = { disabled: 1, checked: 1, hidden: 1, selected: 1, readonly: 1, required: 1 };
  var HOLE = /\{\{\s*([^}]+?)\s*\}\}/g;
  var WHOLE = /^\s*\{\{\s*([^}]+?)\s*\}\}\s*$/;

  function lookup(path, scope) {
    if (path === 'true') return true;
    if (path === 'false') return false;
    if (path === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(path)) return Number(path);
    var quoted = /^(['"])(.*)\1$/.exec(path);
    if (quoted) return quoted[2];
    var value = scope;
    var parts = path.split('.');
    for (var i = 0; i < parts.length; i++) {
      if (value == null) return undefined;
      value = value[parts[i]];
    }
    return value;
  }

  function interpolate(text, scope) {
    return text.replace(HOLE, function (_, path) {
      var v = lookup(path, scope);
      return v == null ? '' : String(v);
    });
  }

  function holePath(node, name) {
    var m = WHOLE.exec(node.getAttribute(name) || '');
    return m ? m[1] : '';
  }

  function renderChildren(node, scope) {
    var out = [];
    node.childNodes.forEach(function (child) {
      out.push.apply(out, renderNode(child, scope));
    });
    return out;
  }

  function renderNode(node, scope) {
    if (node.nodeType === 3) return [document.createTextNode(interpolate(node.nodeValue, scope))];
    if (node.nodeType !== 1) return [];
    var tag = node.localName;

    if (tag === 'sc-if') {
      return lookup(holePath(node, 'value'), scope) ? renderChildren(node, scope) : [];
    }
    if (tag === 'sc-for') {
      var list = lookup(holePath(node, 'list'), scope) || [];
      var as = node.getAttribute('as') || 'item';
      var out = [];
      list.forEach(function (item, index) {
        var inner = Object.create(scope);
        inner[as] = item;
        inner.$index = index;
        out.push.apply(out, renderChildren(node, inner));
      });
      return out;
    }

    var el = document.createElementNS(node.namespaceURI, node.localName);
    Array.prototype.forEach.call(node.attributes, function (attr) {
      var name = attr.name;
      var raw = attr.value;
      if (name.indexOf('hint-') === 0) return;
      if (raw.indexOf('{{') === -1) {
        el.setAttribute(name, raw);
        return;
      }
      var whole = WHOLE.exec(raw);
      if (!whole) {
        el.setAttribute(name, interpolate(raw, scope));
        return;
      }
      var value = lookup(whole[1], scope);
      if (name.indexOf('on') === 0) {
        if (typeof value === 'function') {
          el.addEventListener(name.slice(2), function (event) { value(event); });
        }
        return;
      }
      if (value == null) return;
      if (typeof value === 'boolean') {
        if (BOOLEAN_ATTRS[name]) {
          if (value) el.setAttribute(name, '');
        } else {
          el.setAttribute(name, String(value));
        }
        return;
      }
      el.setAttribute(name, String(value));
    });
    renderChildren(node, scope).forEach(function (child) { el.appendChild(child); });
    return [el];
  }

  var mount = null;
  var template = null;
  var component = null;
  var queued = false;

  class DCLogic {
    constructor(props) {
      this.props = props || {};
      this.state = null;
    }
    setState(patch) {
      var prev = this.state || {};
      var next = typeof patch === 'function' ? patch(prev, this.props) : patch;
      this.state = Object.assign({}, prev, next);
      schedule();
    }
    forceUpdate() {
      schedule();
    }
  }
  window.DCLogic = DCLogic;

  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () {
      queued = false;
      render();
    });
  }

  function render() {
    var vals = component && component.renderVals ? component.renderVals() : {};
    var nodes = renderChildren(template, vals);
    while (mount.firstChild) mount.removeChild(mount.firstChild);
    nodes.forEach(function (n) { mount.appendChild(n); });
    fit();
  }

  function fit() {
    var root = mount.firstElementChild;
    if (!root) return;
    var w = root.offsetWidth;
    var h = root.offsetHeight;
    if (!w || !h) return;
    var scale = Math.min(window.innerWidth / w, window.innerHeight / h, 1);
    mount.style.transform = 'scale(' + scale + ')';
    mount.style.left = Math.max(0, (window.innerWidth - w * scale) / 2) + 'px';
    mount.style.top = Math.max(0, (window.innerHeight - h * scale) / 2) + 'px';
  }

  function init() {
    mount = document.querySelector('x-dc');
    if (!mount) return;

    var helmet = mount.querySelector('helmet');
    if (helmet) {
      while (helmet.firstChild) document.head.appendChild(helmet.firstChild);
      helmet.parentNode.removeChild(helmet);
    }

    template = document.createDocumentFragment();
    while (mount.firstChild) template.appendChild(mount.firstChild);

    var script = document.querySelector('script[data-dc-script]');
    if (script) {
      var props = {};
      try {
        var declared = JSON.parse(script.getAttribute('data-props') || '{}');
        Object.keys(declared).forEach(function (key) {
          if (key.charAt(0) !== '$' && declared[key] && 'default' in declared[key]) props[key] = declared[key].default;
        });
      } catch (e) { /* no declared props */ }
      var Component = new Function('DCLogic', script.textContent + '\n;return typeof Component === "undefined" ? null : Component;')(DCLogic);
      if (Component) component = new Component(props);
    }

    mount.style.display = 'block';
    mount.style.position = 'absolute';
    mount.style.transformOrigin = '0 0';
    document.body.style.margin = '0';
    document.body.style.overflow = 'hidden';

    render();
    hide.parentNode.removeChild(hide);
    if (component && typeof component.componentDidMount === 'function') component.componentDidMount();

    window.addEventListener('resize', fit);
    document.addEventListener('submit', function (event) { event.preventDefault(); });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
