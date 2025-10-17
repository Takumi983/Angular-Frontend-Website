export interface IngredientObject {
  name: string;
  quantity: string;
}

export type Ingredient = string | IngredientObject;

export interface Recipe {
  recipeId: string;
  userId: string;
  title: string;
  chef: string;
  ingredients: Ingredient[];
  instructions: string[];
  mealType: string;
  cuisineType: string;
  prepTime: number;
  difficulty: string;
  servings: number;
  createdDate: string; 
}
