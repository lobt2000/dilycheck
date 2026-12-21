export const DPS_CAPTURE_SCRIPT = `
(function () {
  if (window.__dilycheckCapture) return;
  window.__dilycheckCapture = true;
  function report(url, body) {
    if (String(url).indexOf('chkAllWeb') === -1) return;
    if (window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage(JSON.stringify({ url: String(url), body: String(body || '') }));
    }
  }
  var open = XMLHttpRequest.prototype.open;
  var send = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (method, url) {
    this.__dilycheckUrl = url;
    return open.apply(this, arguments);
  };
  XMLHttpRequest.prototype.send = function () {
    this.addEventListener('load', function () {
      report(this.__dilycheckUrl, this.responseText);
    });
    return send.apply(this, arguments);
  };
  var origFetch = window.fetch;
  if (origFetch) {
    window.fetch = function () {
      var args = arguments;
      return origFetch.apply(this, args).then(function (response) {
        var url = typeof args[0] === 'string' ? args[0] : (args[0] && args[0].url) || '';
        response.clone().text().then(function (text) { report(url, text); });
        return response;
      });
    };
  }
})();
true;
`;
