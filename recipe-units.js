(function () {
  'use strict';

  const modalRoot = document.getElementById('modal-root');
  if (!modalRoot) return;

  function addRecipeYieldUnit() {
    const form = modalRoot.querySelector('form[data-collection="recipes"]');
    if (!form || form.querySelector('[name="yieldUnit"]')) return;

    const yieldInput = form.querySelector('[name="yield"]');
    const grid = form.querySelector('.form-grid');
    if (!grid) return;

    const field = document.createElement('div');
    field.className = 'field';

    const label = document.createElement('label');
    label.htmlFor = 'field-yieldUnit';
    label.textContent = 'Yield unit';

    const input = document.createElement('input');
    input.id = 'field-yieldUnit';
    input.name = 'yieldUnit';
    input.type = 'text';
    input.placeholder = 'e.g. portions, cakes, loaves';
    input.value = form.dataset.id
      ? (window.BakeLedgerStore.snapshot().recipes.find(recipe => recipe.id === form.dataset.id)?.yieldUnit || 'portions')
      : 'portions';
    input.setAttribute('aria-describedby', 'yield-unit-hint');

    const hint = document.createElement('span');
    hint.className = 'field-hint';
    hint.id = 'yield-unit-hint';
    hint.textContent = 'What does this recipe make?';

    field.append(label, input, hint);

    const yieldField = yieldInput?.closest('.field');
    if (yieldField?.parentElement === grid) yieldField.insertAdjacentElement('afterend', field);
    else grid.append(field);
  }

  new MutationObserver(addRecipeYieldUnit).observe(modalRoot, { childList: true, subtree: true });
  addRecipeYieldUnit();
})();
