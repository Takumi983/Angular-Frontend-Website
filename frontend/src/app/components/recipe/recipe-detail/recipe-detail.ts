import { Component, inject, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute, RouterLink } from '@angular/router';
import { RecipeService } from '../../../services/recipe.service';
import { Recipe } from '../../../models/recipe';
import { NgbModal, NgbModalModule } from '@ng-bootstrap/ng-bootstrap';

@Component({
  selector: 'app-recipe-detail',
  standalone: true,
  imports: [CommonModule, RouterLink, NgbModalModule], 
  templateUrl: './recipe-detail.html',
  styleUrls: ['./recipe-detail.css']
})
export class RecipeDetail {
  // Inject dependencies
  private rs = inject(RecipeService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private modal = inject(NgbModal); 

  // ---- ownership helpers ----
  private get currentUser(): any | null {
    try {
      const raw = localStorage.getItem('ckp_user') ?? localStorage.getItem('user');
      const u = raw ? JSON.parse(raw) : null;
      return u?.user ?? u ?? null;
    } catch {
      return null;
    }
  }
  private get currentUserId(): string | null {
    const id = this.currentUser?.userId ?? this.currentUser?._id ?? null;
    return typeof id === 'string' ? id : null;
  }
  /** true if currently logged-in user owns this recipe */
  public canManageCurrent(): boolean {
    const r = this.recipe;
    const uid = this.currentUserId;
    return !!r && !!uid && r.userId === uid;
  }


  // Current recipe id from route
  public recipeId = '';

  // Keep a local reference for template convenience
  public recipe: Recipe | null = null;

  public deleting = false;                     
  private pendingDeleteId: string | null = null;

  // Sync the service "selected" signal into local state
  private sync = effect(() => {
    this.recipe = this.rs.selected();
  });

  ngOnInit(): void {
    // Read ":id" and load the recipe from API
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.recipeId = id;
      this.rs.loadOne(id);
    } else {
      // No id -> go back to list
      this.router.navigate(['/recipes-00000001']);
    }
  }

  // Navigate back to list
  public back(): void {
    this.router.navigate(['/recipes-00000001']);
  }

  // Navigate to edit screen
  public edit(): void {
    if (!this.recipeId) return;
    if (!this.canManageCurrent()) {
      alert('You can only edit your own recipe.');
      return;
    }
    this.router.navigate([`/recipes-00000001/${this.recipeId}/edit`]);
  }

  // Open confirm modal; call doDelete() only when user confirms
  public remove(tpl?: any): void {
    if (!this.recipeId) return;
      if (!this.canManageCurrent()) {
      alert('You can only delete your own recipe.');
      return;
    }
    this.pendingDeleteId = this.recipeId;

    if (!tpl) {                                // fallback (no template passed)
      if (confirm('Delete this recipe? This action cannot be undone.')) {
        this.doDelete();
      } else {
        this.pendingDeleteId = null;
      }
      return;
    }

    this.modal.open(tpl, {
      ariaLabelledBy: 'confirm-delete-title',
      backdrop: 'static',
      keyboard: false,
      centered: true
    }).result.then((r: 'delete' | 'cancel') => {
      if (r === 'delete') this.doDelete();
      else this.pendingDeleteId = null;
    }).catch(() => this.pendingDeleteId = null);
  }

  // Actual delete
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
          this.back();                              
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

  // Helpers for template formatting
  public join(lines?: string[] | null): string {
    return Array.isArray(lines) ? lines.join('\n') : '';
  }
  public count(items?: any[] | null): number {
    return Array.isArray(items) ? items.length : 0;
  }
  public dateOnly(d?: string | Date | null): string {
    return d ? String(d).slice(0, 10) : '';
  }
}
