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
  const nonNegative = (value, label) => {
    const number = Number(value);
    if (!Number.isFinite(number) || number < 0) throw new RangeError(`${label} must be zero or greater.`);
    return number;
  };
  const MASS = Object.freeze({ kg: 1000, g: 1 });
  const VOLUME = Object.freeze({ l: 1000, ml: 1 });
  const COUNTS = new Set(['each', 'unit', 'piece', 'pcs']);
  function unitFamily(unit) {
    const key = String(unit || '').trim().toLowerCase();
    if (Object.hasOwn(MASS, key)) return { family: 'mass', factor: MASS[key] };
    if (Object.hasOwn(VOLUME, key)) return { family: 'volume', factor: VOLUME[key] };
    if (COUNTS.has(key)) return { family: 'count', factor: 1 };
    return { family: `custom:${key}`, factor: 1 };
  }
  function convertQuantity(quantity, fromUnit, toUnit, options = {}) {
    const amount = nonNegative(quantity, 'Quantity');
    const from = unitFamily(fromUnit), to = unitFamily(toUnit);
    if (from.family === to.family) return amount * from.factor / to.factor;
    if (from.family === 'volume' && to.family === 'mass' && options.densityGramsPerMl != null) {
      return amount * from.factor * finitePositive(options.densityGramsPerMl, 'Density') / to.factor;
    }
    if (from.family === 'mass' && to.family === 'volume' && options.densityGramsPerMl != null) {
      return amount * from.factor / finitePositive(options.densityGramsPerMl, 'Density') / to.factor;
    }
    if (from.family.startsWith('custom:') && to.family.startsWith('custom:')) {
      const map = options.customConversions || {};
      const direct = map[`${fromUnit}->${toUnit}`], inverse = map[`${toUnit}->${fromUnit}`];
      if (direct != null) return amount * finitePositive(direct, 'Conversion factor');
      if (inverse != null) return amount / finitePositive(inverse, 'Conversion factor');
    }
    throw new Error(`Cannot convert ${fromUnit} to ${toUnit} without an explicit conversion.`);
  }
  function ingredientBaseCost(ingredient) {
    const price = nonNegative(ingredient.purchasePrice ?? ingredient.unitCost, 'Purchase price');
    const purchaseQuantity = finitePositive(ingredient.purchaseQuantity ?? 1, 'Purchase quantity');
    const purchaseUnit = ingredient.purchaseUnit || ingredient.baseUnit || ingredient.unit;
    const baseUnit = ingredient.baseUnit || purchaseUnit;
    const baseQuantity = convertQuantity(purchaseQuantity, purchaseUnit, baseUnit, {
      densityGramsPerMl: ingredient.densityGramsPerMl, customConversions: ingredient.customConversions
    });
    if (!baseQuantity) throw new RangeError('Converted purchase quantity must be greater than zero.');
    return price / baseQuantity;
  }
  function costIngredientLine(line, ingredient, cachedBaseCost) {
    const baseUnit = ingredient.baseUnit || ingredient.purchaseUnit || ingredient.unit;
    const converted = convertQuantity(line.quantity, line.unit || baseUnit, baseUnit, {
      densityGramsPerMl: ingredient.densityGramsPerMl, customConversions: ingredient.customConversions
    });
    return converted * (cachedBaseCost ?? ingredientBaseCost(ingredient));
  }
  function recipeIngredientCost(recipe, ingredientsById, baseCostCache = new WeakMap()) {
    return (recipe.ingredients || []).reduce((total, line) => {
      const ingredient = ingredientsById[line.ingredientId];
      if (!ingredient) throw new Error(`Missing ingredient for recipe line: ${line.ingredientId}`);
      let baseCost = baseCostCache.get(ingredient);
      if (baseCost === undefined) { baseCost = ingredientBaseCost(ingredient); baseCostCache.set(ingredient, baseCost); }
      return total + costIngredientLine(line, ingredient, baseCost);
    }, 0);
  }
  function scaleRecipe(recipe, multiplier) {
    const factor = finitePositive(multiplier, 'Scale multiplier');
    return { ...recipe, ...(recipe.ingredients ? { ingredients: recipe.ingredients.map(line => ({ ...line })) } : {}), id: undefined,
      sourceRecipeId: recipe.id, scaleMultiplier: factor, name: `${recipe.name} × ${factor}`,
      ingredients: (recipe.ingredients || []).map(line => ({ ...line, quantity: Number(line.quantity) * factor })),
      yield: Number(recipe.yield || recipe.portions || 1) * factor };
  }
  function scaleToYield(recipe, targetYield) {
    const originalYield = finitePositive(recipe.yield || recipe.portions, 'Original yield');
    return scaleRecipe(recipe, finitePositive(targetYield, 'Target yield') / originalYield);
  }
  function costing(recipe, ingredientsById, expenses = []) {
    const ingredientOnly = recipeIngredientCost(recipe, ingredientsById);
    const productionExpenses = expenses.reduce((sum, expense) => sum + nonNegative(expense.amount, 'Expense amount'), 0);
    const directProduction = ingredientOnly + productionExpenses;
    const yieldCount = finitePositive(recipe.yield || recipe.portions, 'Recipe yield');
    return { ingredientOnly, productionExpenses, directProduction, yield: yieldCount,
      ingredientCostPerPortion: ingredientOnly / yieldCount, directCostPerPortion: directProduction / yieldCount,
      costPerFinishedUnit: directProduction / yieldCount };
  }
  function priceForMargin(totalCost, targetMargin) {
    const cost = nonNegative(totalCost, 'Total cost'), margin = Number(targetMargin);
    if (!Number.isFinite(margin) || margin < 0 || margin >= 1) throw new RangeError('Target profit margin must be at least 0% and less than 100%.');
    return cost / (1 - margin);
  }
  function profitAtPrice(sellingPrice, totalCost) {
    const price = nonNegative(sellingPrice, 'Selling price'), cost = nonNegative(totalCost, 'Total cost');
    return { profit: price - cost, margin: price > 0 ? (price - cost) / price : 0 };
  }
  function overheadAllocation(expense, directCost, productionQuantity = 1) {
    const amount = nonNegative(expense.amount, 'Overhead amount');
    switch (expense.method || expense.allocationMethod || 'fixed') {
      case 'fixed': return amount;
      case 'percentage': return directCost * amount / 100;
      case 'quantity': return amount / finitePositive(expense.productionQuantity || productionQuantity, 'Overhead production quantity');
      case 'custom': return nonNegative(expense.customPerProduct ?? amount, 'Custom overhead allocation');
      default: throw new Error(`Unknown overhead allocation method: ${expense.method}`);
    }
  }
  function productCosting(product, ingredientsById, recipesById, overheads = []) {
    let recipesCost = 0;
    const recipeLines = (product.recipeComponents || []).map(line => {
      const recipe = recipesById[line.recipeId];
      if (!recipe) throw new Error(`Missing recipe: ${line.recipeId}`);
      const batches = finitePositive(line.quantity ?? 1, 'Recipe quantity');
      const cost = recipeIngredientCost(recipe, ingredientsById) * batches;
      recipesCost += cost;
      return { ...line, name: recipe.name, cost };
    });
    const componentLines = (product.components || []).map(line => {
      const ingredient = line.ingredientId ? ingredientsById[line.ingredientId] : null;
      const quantity = finitePositive(line.quantity ?? 1, 'Component quantity');
      const unitCost = ingredient ? Number(ingredient.unitCost ?? ingredient.purchasePrice) : Number(line.unitCost);
      if (!Number.isFinite(unitCost) || unitCost < 0) throw new RangeError(`Invalid unit cost for ${line.name || 'component'}.`);
      const cost = quantity * unitCost;
      return { ...line, name: line.name || ingredient?.name || 'Component', cost };
    });
    const additions = componentLines.reduce((sum, line) => sum + line.cost, 0);
    const expenses = (product.productionExpenses || []).reduce((sum, expense) => sum + nonNegative(expense.amount, 'Production expense'), 0);
    const directCost = recipesCost + additions + expenses;
    const selected = overheads.filter(overhead => (product.overheadIds || []).includes(overhead.id));
    const overheadCost = selected.reduce((sum, overhead) => sum + overheadAllocation(overhead, directCost, product.productionQuantity || 1), 0);
    return { recipeLines, componentLines, recipesCost, additions, expenses, directCost, overheadCost, fullyLoadedCost: directCost + overheadCost };
  }
  return { convertQuantity, ingredientBaseCost, costIngredientLine, recipeIngredientCost, scaleRecipe, scaleToYield, costing,
    priceForMargin, profitAtPrice, overheadAllocation, productCosting };
});
