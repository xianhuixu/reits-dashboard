(function (root) {
  "use strict";

  function formatPercentile(value) {
    return Number.isFinite(value) ? value.toFixed(1) + "%" : "—";
  }

  function escHtml(value) {
    return String(value == null ? "" : value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function averagePercentile(values) {
    if (!Array.isArray(values)) return null;

    var validValues = values.filter(function (value) {
      return Number.isFinite(value);
    });

    if (!validValues.length) return null;

    return validValues.reduce(function (sum, value) {
      return sum + value;
    }, 0) / validValues.length;
  }

  var keyboardBoundGroups = typeof WeakSet === "function" ? new WeakSet() : null;

  function bindSegmentKeys(group) {
    if (!group || typeof group.addEventListener !== "function") return;
    if (keyboardBoundGroups) {
      if (keyboardBoundGroups.has(group)) return;
      keyboardBoundGroups.add(group);
    }

    group.addEventListener("keydown", function (event) {
      if (!event || event.defaultPrevented) return;
      if (event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;

      var key = event.key;
      if (key !== "ArrowLeft" && key !== "ArrowRight" && key !== "Home" && key !== "End") return;

      var buttons = [];
      var nodes = group.querySelectorAll ? group.querySelectorAll("button") : [];
      for (var i = 0; i < nodes.length; i += 1) {
        var node = nodes[i];
        if (node.disabled || node.hidden || node.getAttribute("aria-hidden") === "true") continue;
        if (typeof node.offsetParent !== "undefined" && node.offsetParent === null && node.getClientRects && !node.getClientRects().length) continue;
        buttons.push(node);
      }

      if (!buttons.length) return;

      var current = event.target;
      var index = -1;
      for (var j = 0; j < buttons.length; j += 1) {
        if (buttons[j] === current || buttons[j].contains && buttons[j].contains(current)) {
          index = j;
          break;
        }
      }

      if (index < 0) return;
      var nextIndex;
      if (key === "Home") nextIndex = 0;
      else if (key === "End") nextIndex = buttons.length - 1;
      else if (key === "ArrowLeft") nextIndex = index <= 0 ? buttons.length - 1 : index - 1;
      else nextIndex = index >= buttons.length - 1 ? 0 : index + 1;

      var targetButton = buttons[nextIndex];
      if (!targetButton) return;

      event.preventDefault();
      if (typeof targetButton.focus === "function") targetButton.focus();
      if (typeof targetButton.click === "function") targetButton.click();
    });
  }

  var _assetPromises = {};
  function loadStylesheet(href) {
    if (typeof document === "undefined") return Promise.resolve();
    var key = "css:" + href;
    if (_assetPromises[key]) return _assetPromises[key];
    var existing = document.querySelector('link[rel="stylesheet"][href="' + href + '"]');
    if (existing) return (_assetPromises[key] = Promise.resolve());
    _assetPromises[key] = new Promise(function (resolve, reject) {
      var link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = href;
      link.onload = function () { resolve(); };
      link.onerror = function () { delete _assetPromises[key]; reject(new Error("stylesheet " + href)); };
      document.head.appendChild(link);
    });
    return _assetPromises[key];
  }
  function loadScript(src) {
    if (typeof document === "undefined") return Promise.resolve();
    var key = "js:" + src;
    if (_assetPromises[key]) return _assetPromises[key];
    var existing = document.querySelector('script[src="' + src + '"]');
    if (existing) return (_assetPromises[key] = Promise.resolve());
    _assetPromises[key] = new Promise(function (resolve, reject) {
      var el = document.createElement("script");
      el.src = src;
      el.async = false;
      el.onload = function () { resolve(); };
      el.onerror = function () { delete _assetPromises[key]; reject(new Error("script " + src)); };
      document.body.appendChild(el);
    });
    return _assetPromises[key];
  }

  var api = {
    averagePercentile: averagePercentile,
    bindSegmentKeys: bindSegmentKeys,
    escHtml: escHtml,
    formatPercentile: formatPercentile,
    loadStylesheet: loadStylesheet,
    loadScript: loadScript
  };

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }

  if (root) {
    root.averagePercentile = averagePercentile;
    root.bindSegmentKeys = bindSegmentKeys;
    root.escHtml = escHtml;
    root.formatPercentile = formatPercentile;
    root.loadStylesheet = loadStylesheet;
    root.loadScript = loadScript;
  }
})(typeof window === "undefined" ? null : window);
