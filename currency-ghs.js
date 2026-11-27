(function () {
  'use strict';

  const formatCedis = value => `GH₵${Number(value || 0).toFixed(2)}`;

  const originalCurrency = window.Intl?.NumberFormat;

  function formatMoneyText() {
    document.querySelectorAll('[data-ghs-money]').forEach(element => {
      const value = Number(element.dataset.ghsMoney);
      if (Number.isFinite(value)) element.textContent = formatCedis(value);
    });

    document.querySelectorAll('[name="unitCost"], [name="packagingCost"], [name="laborMinutes"], [name="hourlyRate"], [name="price"]').forEach(input => {
      const field = input.closest('.field');
      if (!field || field.querySelector('.ghs-suffix')) return;

      const suffix = document.createElement('span');
      suffix.className = 'ghs-suffix';
      suffix.textContent = 'GH₵';
      suffix.style.marginRight = '8px';
      suffix.style.color = '#85877f';
      input.parentElement.insertBefore(suffix, input);
    });
  }

  window.formatCedis = formatCedis;
  new MutationObserver(formatMoneyText).observe(document.body, { childList: true, subtree: true });
  formatMoneyText();
})();
