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
