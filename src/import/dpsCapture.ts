export const DPS_CAPTURE_SCRIPT = `
(function () {
  if (window.__dilycheckCapture) return;
  window.__dilycheckCapture = true;
  function post(payload) {
    if (window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage(JSON.stringify(payload));
    }
  }
  function report(url, body) {
    if (String(url).indexOf('chkAllWeb') === -1) return;
    var text = String(body || '');
    try {
      var json = JSON.parse(text);
      post({
        url: String(url),
        body: JSON.stringify({
          checkXml: json.checkXml || '',
          check: json.check || '',
          error: json.error,
          error_description: json.error_description
        })
      });
    } catch (err) {
      post({ url: String(url), body: text });
    }
  }
  function readXhrBody(xhr) {
    try {
      if (!xhr.responseType || xhr.responseType === 'text') return xhr.responseText;
    } catch (err) {}
    try {
      if (typeof xhr.response === 'string') return xhr.response;
      if (xhr.response) return JSON.stringify(xhr.response);
    } catch (err) {}
    return '';
  }
  var open = XMLHttpRequest.prototype.open;
  var send = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (method, url) {
    this.__dilycheckUrl = url;
    return open.apply(this, arguments);
  };
  XMLHttpRequest.prototype.send = function () {
    this.addEventListener('load', function () {
      report(this.__dilycheckUrl, readXhrBody(this));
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
