/* Pure, reusable bakery costing calculations. No UI or persistence dependencies. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.BakeLedgerCalculations = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const finitePositive = (value, label) => {
    const number = Number(value);
    if (!Number.isFinite(number) || number <= 0) throw new RangeError(`${label} must be a positive number.`);
    return number;
  };
  const MASS = { kg: 1000, g: 1 };
  const VOLUME = { l: 1000, ml: 1 };
  function unitFamily(unit) {
    const key = String(unit || '').trim().toLowerCase();
    if (MASS[key]) return { family: 'mass', factor: MASS[key] };
    if (VOLUME[key]) return { family: 'volume', factor: VOLUME[key] };
    if (['each', 'unit', 'piece', 'pcs'].includes(key)) return { family: 'count', factor: 1 };
    return { family: `custom:${key}`, factor: 1 };
  }
  function convertQuantity(quantity, fromUnit, toUnit, options = {}) {
    const amount = Number(quantity);
    if (!Number.isFinite(amount) || amount < 0) throw new RangeError('Quantity must be zero or greater.');
    const from = unitFamily(fromUnit), to = unitFamily(toUnit);
    if (from.family === to.family) return amount * from.factor / to.factor;
    if (from.family === 'volume' && to.family === 'mass' && options.densityGramsPerMl) {
      const density = finitePositive(options.densityGramsPerMl, 'Density');
      const ml = amount * from.factor;
      return ml * density / to.factor;
    }
    if (from.family === 'mass' && to.family === 'volume' && options.densityGramsPerMl) {
      const density = finitePositive(options.densityGramsPerMl, 'Density');
      const grams = amount * from.factor;
      return grams / density / to.factor;
    }
    if (from.family.startsWith('custom:') && to.family.startsWith('custom:')) {
      const map = options.customConversions || {};
      const direct = map[`${fromUnit}->${toUnit}`];
      const inverse = map[`${toUnit}->${fromUnit}`];
      if (direct) return amount * finitePositive(direct, 'Conversion factor');
      if (inverse) return amount / finitePositive(inverse, 'Conversion factor');
    }
    throw new Error(`Cannot convert ${fromUnit} to ${toUnit} without an explicit conversion.`);
  }
  function ingredientBaseCost(ingredient) {
    const price = finitePositive(ingredient.purchasePrice, 'Purchase price');
    const purchaseQuantity = finitePositive(ingredient.purchaseQuantity, 'Purchase quantity');
    const purchaseUnit = ingredient.purchaseUnit || ingredient.baseUnit;
    const baseUnit = ingredient.baseUnit || purchaseUnit;
    const baseQuantity = convertQuantity(purchaseQuantity, purchaseUnit, baseUnit, {
      densityGramsPerMl: ingredient.densityGramsPerMl,
      customConversions: ingredient.customConversions
    });
    if (!baseQuantity) throw new RangeError('Converted purchase quantity must be greater than zero.');
    return price / baseQuantity;
  }
  function costIngredientLine(line, ingredient) {
    const converted = convertQuantity(line.quantity, line.unit || ingredient.baseUnit, ingredient.baseUnit, {
      densityGramsPerMl: ingredient.densityGramsPerMl,
      customConversions: ingredient.customConversions
    });
    return converted * ingredientBaseCost(ingredient);
  }
  function recipeIngredientCost(recipe, ingredientsById) {
    return (recipe.ingredients || []).reduce((total, line) => {
      const ingredient = ingredientsById[line.ingredientId];
      if (!ingredient) throw new Error(`Missing ingredient for recipe line: ${line.ingredientId}`);
      return total + costIngredientLine(line, ingredient);
    }, 0);
  }
  function scaleRecipe(recipe, multiplier) {
    const factor = finitePositive(multiplier, 'Scale multiplier');
    return { ...JSON.parse(JSON.stringify(recipe)), id: undefined, sourceRecipeId: recipe.id, scaleMultiplier: factor,
      name: `${recipe.name} × ${factor}`, ingredients: (recipe.ingredients || []).map(line => ({ ...line, quantity: Number(line.quantity) * factor })),
      yield: Number(recipe.yield || recipe.portions || 1) * factor };
  }
  function scaleToYield(recipe, targetYield) {
    const originalYield = finitePositive(recipe.yield || recipe.portions, 'Original yield');
    return scaleRecipe(recipe, finitePositive(targetYield, 'Target yield') / originalYield);
  }
  function costing(recipe, ingredientsById, expenses = []) {
    const ingredientOnly = recipeIngredientCost(recipe, ingredientsById);
    const productionExpenses = expenses.reduce((sum, expense) => sum + finitePositive(expense.amount, 'Expense amount'), 0);
    const directProduction = ingredientOnly + productionExpenses;
    const yieldCount = finitePositive(recipe.yield || recipe.portions, 'Recipe yield');
    return { ingredientOnly, productionExpenses, directProduction, yield: yieldCount,
      ingredientCostPerPortion: ingredientOnly / yieldCount, directCostPerPortion: directProduction / yieldCount,
      costPerFinishedUnit: directProduction / yieldCount };
  }
  return { convertQuantity, ingredientBaseCost, costIngredientLine, recipeIngredientCost, scaleRecipe, scaleToYield, costing };
});
