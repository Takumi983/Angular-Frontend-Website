import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { RecipeService } from '../../../services/recipe.service';
import type { Recipe } from '../../../models/recipe';

const SID = '00000001';
const LIST_ROUTE = `recipes-${SID}`;

type Difficulty = 'Easy' | 'Medium' | 'Hard';
type MealType = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack';
type CuisineType =
  | 'American' | 'Italian' | 'Asian' | 'Mexican'
  | 'French' | 'Indian' | 'Mediterranean' | 'Other';

interface CreateRecipeForm {
  title: string;
  mealType: MealType | '';
  cuisineType: CuisineType | '';
  difficulty: Difficulty | '';
  prepTime: number | null;   // 1..480
  servings: number | null;   // 1..20
  createdDate: string;       // yyyy-MM-dd 
  ingredients: string;       // raw text: lines / commas / semicolons
  instructions: string;      // raw text: steps
}

// Payload that matches server expectations after normalization
interface CreateRecipeRequest {
  title: string;
  mealType: MealType;
  cuisineType: CuisineType;
  difficulty: Difficulty;
  prepTime: number;
  servings: number;
  createdDate?: string;
  ingredients: string[];
  instructions: string[];
}

@Component({
  selector: 'app-recipe-create',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './recipe-create.html',
  styleUrls: ['./recipe-create.css'],
})
export class RecipeCreate {
  // Dependencies
  private readonly router = inject(Router);
  private readonly rs = inject(RecipeService);

  // Reactive UI state
  public readonly errors = signal<string[]>([]);
  public readonly submitting = signal<boolean>(false);

  // Initial form values
  public form: CreateRecipeForm = {
    title: '',
    mealType: '',
    cuisineType: '',
    difficulty: '',
    prepTime: null,
    servings: null,
    createdDate: this.todayStr(),
    ingredients: '',
    instructions: '',
  };

  // Convert raw textarea text into an array 
  private toStringArray(v: string): string[] {
    return v
      .split(/\r?\n|,|;/g)
      .map(s => s.trim())
      .filter(Boolean);
  }

  // yyyy-MM-dd string for default date
  private todayStr(): string {
    const d = new Date();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${mm}-${dd}`;
  }

  private validateClient(f: CreateRecipeForm): string[] {
    const errs: string[] = [];

    // Title: 3..100 chars
    const title = f.title.trim();
    if (!title) errs.push('Title is required');
    else if (title.length < 3 || title.length > 100) {
      errs.push('Title must be between 3 and 100 characters');
    }

    // Required selects
    if (!f.mealType) errs.push('Meal type is required');
    if (!f.cuisineType) errs.push('Cuisine type is required');
    if (!f.difficulty) errs.push('Difficulty is required');

    // PrepTime: 1..480
    const prep = Number(f.prepTime ?? 0);
    if (!Number.isFinite(prep) || prep < 1 || prep > 480) {
      errs.push('Prep time must be between 1 and 480 minutes');
    }

    // Servings: 1..20
    const serv = Number(f.servings ?? 0);
    if (!Number.isFinite(serv) || serv < 1 || serv > 20) {
      errs.push('Servings must be between 1 and 20');
    }

    // Ingredients: 1..20, each >= 3 chars
    const ing = this.toStringArray(f.ingredients);
    if (ing.length === 0) {
      errs.push('At least one ingredient is required');
    } else {
      if (ing.length > 20) errs.push('Ingredients cannot exceed 20 items');
      if (ing.some(s => s.length < 3)) {
        errs.push('Each ingredient must be at least 3 characters');
      }
    }

    // Instructions: 1..15, each >= 10 chars
    const steps = this.toStringArray(f.instructions);
    if (steps.length === 0) {
      errs.push('At least one instruction step is required');
    } else {
      if (steps.length > 15) errs.push('Instructions cannot exceed 15 steps');
      if (steps.some(s => s.length < 10)) {
        errs.push('Each instruction should be at least 10 characters');
      }
    }

    // Created date: YYYY-MM-DD and not in the future
    if (f.createdDate) {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(f.createdDate.trim());
      if (!m) {
        errs.push('Created date must be in YYYY-MM-DD format');
      } else {
        const d = new Date(`${m[1]}-${m[2]}-${m[3]}T00:00:00`);
        const today = new Date(); today.setHours(0,0,0,0);
        if (isNaN(d.getTime())) errs.push('Created date is invalid');
        else if (d.getTime() > today.getTime()) {
          errs.push('Created date cannot be in the future');
        }
      }
    }

    return errs;
  }

  // Submit handler
  public submit(formRef: NgForm): void {
    this.errors.set([]);

    // Basic template validity first (required/min/max)
    if (!formRef.valid) {
      this.errors.set(['Please fix the form validation errors']);
      return;
    }

    // Additional semantic checks
    const clientErrors = this.validateClient(this.form);
    if (clientErrors.length) {
      this.errors.set(clientErrors);
      return;
    }

    // Normalize user input into the server payload
    const payload: CreateRecipeRequest = {
      title: this.form.title.trim(),
      mealType: this.form.mealType as any,       
      cuisineType: this.form.cuisineType as any, 
      difficulty: this.form.difficulty as any,   
      prepTime: Number(this.form.prepTime),
      servings: Number(this.form.servings),
      createdDate: this.form.createdDate?.trim() || undefined,
      ingredients: this.toStringArray(this.form.ingredients),
      instructions: this.toStringArray(this.form.instructions),
    };

    this.submitting.set(true);

    // RecipeService#create should POST to /api/<SID>/recipes
    this.rs.create(payload).subscribe({
      next: (_created: Recipe | unknown) => {
        this.submitting.set(false);
        alert('Recipe created successfully!');  
        // Navigate to the list route 
        this.router.navigate([`/${LIST_ROUTE}`]);
      },
      error: (e: unknown) => {
        this.submitting.set(false);
        // Expect { errors: string[] } from server
        const serverErrors =
          typeof e === 'object' && e && 'error' in (e as Record<string, unknown>)
            ? ((e as { error?: { errors?: string[] } }).error?.errors ?? [])
            : [];
        this.errors.set(
          serverErrors.length ? serverErrors : ['Failed to save recipe. Please try again.'],
        );
      },
    });
  }

  // Clear the form and error list
  public resetForm(): void {
    this.form = {
      title: '',
      mealType: '',
      cuisineType: '',
      difficulty: '',
      prepTime: null,
      servings: null,
      createdDate: this.todayStr(),
      ingredients: '',
      instructions: '',
    };
    this.errors.set([]);
  }
}
