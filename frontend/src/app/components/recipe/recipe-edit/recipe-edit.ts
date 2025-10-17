import { Component, effect, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { RecipeService } from '../../../services/recipe.service';
import { Recipe } from '../../../models/recipe';

type Difficulty = 'Easy' | 'Medium' | 'Hard' | '';
type MealType = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack' | '';
type CuisineType =
  | 'American' | 'Italian' | 'Asian' | 'Mexican'
  | 'French' | 'Indian' | 'Mediterranean' | 'Other' | '';

interface EditRecipeForm {
  title: string;
  mealType: MealType;
  cuisineType: CuisineType;
  difficulty: Difficulty;
  prepTime: number | null;   // 1..480
  servings: number | null;   // 1..20
  createdDate: string;       // yyyy-MM-dd
  ingredients: string;       // textarea
  instructions: string;      // textarea 
}

@Component({
  selector: 'app-recipe-edit',
  standalone: true,
  imports: [FormsModule, CommonModule],
  templateUrl: './recipe-edit.html',
  styleUrls: ['./recipe-edit.css']
})
export class RecipeEdit {
  // Inject dependencies
  private rs = inject(RecipeService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  // Current recipe id from route
  public recipeId = '';

  // Form model (editable)
  public form: EditRecipeForm = {
    title: '',
    mealType: '',
    cuisineType: '',
    difficulty: '',
    prepTime: null,
    servings: null,
    createdDate: '',
    ingredients: '',
    instructions: ''
  };

  // Keep original recipe (for change detection and reset)
  private original: Recipe | null = null;

  // Wire signal => whenever selected recipe changes, populate the form
  private sync = effect(() => {
    const r = this.rs.selected();
    if (!r) return;
    if (this.recipeId && r.recipeId !== this.recipeId) return;
    this.original = r;
    this.copyFromRecipe(r);
  });

  ngOnInit(): void {
    // Read id param and load item via service
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.recipeId = id;
      this.rs.loadOne(id);
    }
  }

  // Populate form from a Recipe entity
  private copyFromRecipe(r: Recipe): void {
    this.form = {
      title: r.title ?? '',
      mealType: (r.mealType as MealType) ?? '',
      cuisineType: (r.cuisineType as CuisineType) ?? '',
      difficulty: (r.difficulty as Difficulty) ?? '',
      prepTime: (r.prepTime as any) ?? null,
      servings: (r.servings as any) ?? null,
      createdDate: r.createdDate ? String(r.createdDate).slice(0, 10) : '',
      ingredients: Array.isArray(r.ingredients) ? r.ingredients.join('\n') : '',
      instructions: Array.isArray(r.instructions) ? r.instructions.join('\n') : ''
    };
  }

  // Validation (simple client-side)
  private isValid(): boolean {
    const f = this.form;
    const errors: string[] = [];

    // Title 3..100
    const title = f.title.trim();
    if (!title) errors.push('Title is required');
    else if (title.length < 3 || title.length > 100)
      errors.push('Title must be between 3 and 100 characters');

    // Required
    if (!f.mealType) errors.push('Meal type is required');
    if (!f.cuisineType) errors.push('Cuisine type is required');
    if (!f.difficulty) errors.push('Difficulty is required');

    // PrepTime 1..480
    const prep = Number(f.prepTime ?? 0);
    if (!Number.isFinite(prep) || prep < 1 || prep > 480)
      errors.push('Prep time must be between 1 and 480 minutes');

    // Servings 1..20
    const serv = Number(f.servings ?? 0);
    if (!Number.isFinite(serv) || serv < 1 || serv > 20)
      errors.push('Servings must be between 1 and 20');

    // Ingredients 1..20 / each >=3
    const ingredients = f.ingredients
      .split(/\r?\n|,|;/g).map(s => s.trim()).filter(Boolean);
    if (ingredients.length === 0) errors.push('At least one ingredient is required');
    if (ingredients.length > 20) errors.push('Ingredients cannot exceed 20 items');
    if (ingredients.some(s => s.length < 3))
      errors.push('Each ingredient must be at least 3 characters');

    // Instructions 1..15 / each >=10
    const steps = f.instructions
      .split(/\r?\n|,|;/g).map(s => s.trim()).filter(Boolean);
    if (steps.length === 0) errors.push('At least one instruction step is required');
    if (steps.length > 15) errors.push('Instructions cannot exceed 15 steps');
    if (steps.some(s => s.length < 10))
      errors.push('Each instruction should be at least 10 characters');

    // CreatedDate YYYY-MM-DD & not future
    if (f.createdDate) {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(f.createdDate.trim());
      if (!m) errors.push('Created date must be in YYYY-MM-DD format');
      else {
        const d = new Date(`${m[1]}-${m[2]}-${m[3]}T00:00:00`);
        const today = new Date(); today.setHours(0,0,0,0);
        if (isNaN(d.getTime())) errors.push('Created date is invalid');
        else if (d.getTime() > today.getTime())
          errors.push('Created date cannot be in the future');
      }
    }

    if (errors.length) {
      alert(errors.join('\n'));
      return false;
    }
    return true;
  }

  // Detect if there are unsaved changes
  public hasChanges(): boolean {
    const o = this.original;
    const f = this.form;
    if (!o) return false;

    const join = (x: any) => Array.isArray(x) ? x.join('\n') : (x ?? '');
    return (
      f.title !== (o.title ?? '') ||
      f.mealType !== (o.mealType as any ?? '') ||
      f.cuisineType !== (o.cuisineType as any ?? '') ||
      f.difficulty !== (o.difficulty as any ?? '') ||
      (f.prepTime ?? null) !== (o.prepTime as any ?? null) ||
      (f.servings ?? null) !== (o.servings as any ?? null) ||
      f.createdDate !== (o.createdDate ? String(o.createdDate).slice(0,10) : '') ||
      f.ingredients.trim() !== join(o.ingredients).trim() ||
      f.instructions.trim() !== join(o.instructions).trim()
    );
  }

  // Reset form back to the loaded recipe
  public resetForm(): void {
    if (this.original) this.copyFromRecipe(this.original);
  }

  // Navigate back to list
  public cancel(): void {
    this.router.navigate([`/recipes-00000001`]);
  }

  // Submit handler: map textarea strings back to arrays and send update
  public save(): void {
    if (!this.isValid() || !this.recipeId) return;

    const payload: Partial<Recipe> = {
      title: this.form.title,
      mealType: this.form.mealType,
      cuisineType: this.form.cuisineType,
      difficulty: this.form.difficulty,
      prepTime: this.form.prepTime ?? undefined,
      servings: this.form.servings ?? undefined,
      createdDate: this.form.createdDate || undefined,
      ingredients: this.form.ingredients.split(/\r?\n|,|;/g).map(s => s.trim()).filter(Boolean),
      instructions: this.form.instructions.split(/\r?\n|,|;/g).map(s => s.trim()).filter(Boolean),
    };

    this.rs.update(this.recipeId, payload).subscribe(updated => {
      if (updated) {
        alert('Recipe updated successfully!');
        this.router.navigate([`/recipes-00000001`]);
      } else {
        alert('Update failed. Please try again.');
      }
    });
  }

}
