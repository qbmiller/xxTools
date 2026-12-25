// ==UserScript==
// @name         跳板机账号簿
// @namespace    https://github.com/qbmiller/xxTools
// @version      1.0.0
// @description  为跳板机原有登录字段补充 Bitwarden 自动填充标记。
// @match        https://10.1.11.64/index.php/om*
// @grant        none
// @run-at       document-idle
// @license      MIT
// ==/UserScript==

(() => {
  'use strict';

  if (location.pathname !== '/index.php/om' && location.pathname !== '/index.php/om/') return;

  function markLoginFields() {
    for (const modal of document.querySelectorAll('.modal-body')) {
      const account = modal.querySelector('input#acctname');
      const password = modal.querySelector('input[type="password"]#pwd');
      if (!account || !password) continue;

      for (const [field, autocomplete] of [[account, 'username'], [password, 'current-password']]) {
        if (field.autocomplete !== autocomplete) field.autocomplete = autocomplete;
        const label = field.closest('.form-row')?.querySelector('label');
        if (label && !label.htmlFor) label.htmlFor = field.id;
      }
    }
  }

  markLoginFields();
  new MutationObserver(markLoginFields).observe(document.body, { childList: true, subtree: true });
})();
