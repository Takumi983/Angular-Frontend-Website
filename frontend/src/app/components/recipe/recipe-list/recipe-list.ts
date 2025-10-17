import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { RecipeService } from '../../../services/recipe.service';
import { NgbModal, NgbModalModule } from '@ng-bootstrap/ng-bootstrap';
import type { Recipe, Ingredient } from '../../../models/recipe';

const SID = '00000001';
const RECIPES_BASE = `/recipes-${SID}`;

@Component({
  selector: 'app-recipe-list',
  standalone: true,
  imports: [CommonModule, NgbModalModule],
  templateUrl: './recipe-list.html',
  styleUrls: ['./recipe-list.css']
})
export class RecipeList {
  // === Dependency injection ===
  private readonly router = inject(Router);
  private readonly rs = inject(RecipeService);
  private readonly modal = inject(NgbModal);

  constructor() {
    // Load all recipes from the server when the component is constructed
    this.rs.loadAll();
  }

  // === Current user helpers ===
  private get currentUser(): any | null {
    // Parse the currently logged-in user from localStorage (token/session saved by AuthenticationService)
    try {
      const raw = localStorage.getItem('ckp_user') ?? localStorage.getItem('user');
      const u = raw ? JSON.parse(raw) : null;
      return u?.user ?? u ?? null;
    } catch {
      return null;
    }
  }

  private get currentUserId(): string | null {
    // Return the userId or _id as a string if available
    const id = this.currentUser?.userId ?? this.currentUser?._id ?? null;
    return typeof id === 'string' ? id : null;
  }

  /** Check whether the current user is allowed to manage (edit/delete) the given recipe */
  public canManageRecipe(r: Recipe): boolean {
    return !!r && r.userId === this.currentUserId;
  }

  // === Recipes list (shared model) ===
  /** Directly expose the Recipe[] array from the RecipeService signal */
  get recipes(): Recipe[] {
    return this.rs.recipes();  // Signal getter
  }

  // === UI state ===
  deleting = false;
  private pendingDeleteId: string | null = null;

  // === Actions (CRUD navigation + deletion) ===
  /** Navigate to the recipe creation page */
  addNew(): void {
    this.router.navigate([`${RECIPES_BASE}/add`]);
  }

  /** Navigate to the recipe detail page */
  view(id: string): void {
    this.router.navigate([id ? `${RECIPES_BASE}/${id}` : `${RECIPES_BASE}`]);
  }

  /** Navigate to the recipe edit page if the user owns the recipe */
  edit(id: string): void {
    const rec = this.recipes.find(x => x.recipeId === id);
    if (!rec || !this.canManageRecipe(rec)) {
      alert('You can only edit your own recipes.');
      return;
    }
    this.router.navigate([`${RECIPES_BASE}/${id}/edit`]);
  }

  /** Show confirmation modal and then trigger deletion if confirmed */
  remove(id: string, title: string, tpl?: any): void {
    const rec = this.recipes.find(x => x.recipeId === id);
    if (!rec || !this.canManageRecipe(rec)) {
      alert('You can only delete your own recipes.');
      return;
    }
    this.pendingDeleteId = id;

    // If a modal template is provided, use NgbModal for confirmation
    if (tpl) {
      this.modal.open(tpl, {
        ariaLabelledBy: 'confirm-delete-title',
        backdrop: 'static',
        keyboard: false,
        centered: true
      }).result
        .then((r: 'delete'|'cancel') => {
          if (r === 'delete') this.doDelete();
          else this.pendingDeleteId = null;
        })
        .catch(() => this.pendingDeleteId = null);
    } else {
      // Fallback: simple confirm dialog
      if (confirm(`Delete "${title}"? This action cannot be undone.`)) this.doDelete();
      else this.pendingDeleteId = null;
    }
  }

  /** Perform actual delete request through the service */
  private doDelete(): void {
    const id = this.pendingDeleteId;
    if (!id) return;

    this.deleting = true;
    this.rs.delete(id).subscribe({
      next: ({ deleted }) => {
        this.deleting = false;
        this.pendingDeleteId = null;
        if (deleted) {
          alert('Recipe deleted successfully!');
          // Refresh the list to make sure UI is up-to-date
          this.rs.refresh();
        } else {
          alert('Delete failed. Please try again.');
        }
      },
      error: () => {
        this.deleting = false;
        this.pendingDeleteId = null;
        alert('Delete failed. Please try again.');
      }
    });
  }

  // === Template helpers ===
  /** Track by recipeId for efficient ngFor rendering */
  trackById(_: number, r: Recipe) {
    return r.recipeId;
  }

  /** Count the number of items in ingredients or instructions */
  countItems(v: Ingredient[] | string[] | string): number {
    if (Array.isArray(v)) return v.length;
    return String(v).split(/\r?\n|,|;/g).map(t => t.trim()).filter(Boolean).length;
  }

  // Base route for router links
  base = RECIPES_BASE;
}
