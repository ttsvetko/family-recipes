export const recipeCategories = ['soups', 'main', 'salads', 'desserts', 'pastries', 'side-dishes', 'sauces', 'other'] as const;
export type RecipeCategory = typeof recipeCategories[number];

export const categoryLabels: Record<RecipeCategory, string> = {
  soups: 'Супи',
  main: 'Основни',
  salads: 'Салати',
  desserts: 'Десерти',
  pastries: 'Печива',
  'side-dishes': 'Гарнитури',
  sauces: 'Сосове',
  other: 'Други',
};

export const categoryOptions = recipeCategories.map(value => ({ value, label: categoryLabels[value] }));

export const categoryIcons: Record<RecipeCategory, string> = {
  soups: 'soup_kitchen', main: 'dinner_dining', salads: 'eco', desserts: 'cake',
  pastries: 'bakery_dining', 'side-dishes': 'tapas', sauces: 'water_drop', other: 'restaurant_menu',
};
