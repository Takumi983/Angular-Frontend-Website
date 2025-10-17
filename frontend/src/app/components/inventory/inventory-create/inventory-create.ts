import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { InventoryService } from '../../../services/inventory.service';

type Unit =
  | 'pieces' | 'kg' | 'g' | 'liters' | 'ml'
  | 'cups' | 'tbsp' | 'tsp' | 'dozen';

type Category =
  | 'Vegetables' | 'Fruits' | 'Meat' | 'Dairy' | 'Grains'
  | 'Spices' | 'Beverages' | 'Frozen' | 'Canned' | 'Other';

type Location = 'Fridge' | 'Freezer' | 'Pantry' | 'Counter' | 'Cupboard';

// UI form model 
interface CreateInventoryForm {
  ingredientName: string;           
  quantity: number | null;           
  unit: Unit | '';                   
  category: Category | '';           
  purchaseDate: string;            
  expirationDate: string;            
  location: Location | '';          
  cost: number | null;               
  lowStockThreshold: number | null; 
  createdDate: string;              
}

// Payload actually sent to the server (no nulls/placeholders for required fields)
interface CreateInventoryRequest {
  ingredientName: string;
  quantity: number;
  unit: Unit;
  category: Category;
  purchaseDate: string;
  expirationDate: string;
  location: Location;
  cost: number;
  // Optional fields are omitted when not provided
  lowStockThreshold?: number;
  createdDate: string; // required by rule on this form
}

const SID = '00000001';
const LIST_ROUTE = `inventory-${SID}`;

@Component({
  selector: 'app-inventory-create',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './inventory-create.html',
  styleUrls: ['./inventory-create.css'],
})
export class InventoryCreate {
  private readonly router = inject(Router);
  private readonly inv = inject(InventoryService);

  // Reactive UI state 
  public readonly errors = signal<string[]>([]);
  public readonly submitting = signal<boolean>(false);

  // Select options for the template
  readonly units: Unit[] = ['pieces','kg','g','liters','ml','cups','tbsp','tsp','dozen'];
  readonly categories: Category[] = [
    'Vegetables','Fruits','Meat','Dairy','Grains','Spices','Beverages','Frozen','Canned','Other'
  ];
  readonly locations: Location[] = ['Fridge','Freezer','Pantry','Counter','Cupboard'];

  // Default form values (createdDate defaults to today)
  public form: CreateInventoryForm = {
    ingredientName: '',
    quantity: null,
    unit: '',
    category: '',
    purchaseDate: '',
    expirationDate: '',
    location: '',
    cost: null,
    lowStockThreshold: null, // optional
    createdDate: this.todayStr()
  };

  // ===== Utilities =====

  /** Return today's date formatted as YYYY-MM-DD. */
  private todayStr(): string {
    const d = new Date();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${mm}-${dd}`;
  }

  /** Strict YYYY-MM-DD parser; null if invalid. */
  private parseYmd(s: string): Date | null {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    const dt = new Date(`${s}T00:00:00`);
    return Number.isNaN(dt.getTime()) ? null : dt;
  }

  /** Start-of-day value for 'not in future' checks. */
  private startOfDay(d: Date): Date {
    const x = new Date(d);
    x.setHours(0, 0, 0, 0);
    return x;
  }

  // ===== Client validation =====
  private validateClient(f: CreateInventoryForm): string[] {
    const errs: string[] = [];

    // Ingredient Name: 2..50, letters/spaces/hyphens only, no digits/specials
    const name = f.ingredientName.trim();
    const NAME_RX = /^[A-Za-z][A-Za-z -]{1,49}$/;
    if (!NAME_RX.test(name)) {
      errs.push('Ingredient Name must be 2–50 letters; spaces and hyphens allowed; no digits or special characters.');
    }

    // Quantity: > 0 and ≤ 9999
    const qty = Number(f.quantity ?? 0);
    if (!Number.isFinite(qty) || qty <= 0 || qty > 9999) {
      errs.push('Quantity must be a positive number > 0 and ≤ 9999.');
    }

    // Unit / Category / Location: required, must be one of the predefined options
    if (!f.unit) errs.push('Unit is required.');
    if (!f.category) errs.push('Category is required.');
    if (!f.location) errs.push('Location is required.');

    // Purchase Date: required, valid, not future
    const today = this.startOfDay(new Date());
    const p = this.parseYmd(f.purchaseDate.trim());
    if (!p) errs.push('Purchase Date must be a valid date in YYYY-MM-DD format.');
    else if (p > today) errs.push('Purchase Date cannot be in the future.');

    // Expiration Date: required, valid, after purchase date
    const e = this.parseYmd(f.expirationDate.trim());
    if (!e) errs.push('Expiration Date must be a valid date in YYYY-MM-DD format.');
    else if (p && e <= p) errs.push('Expiration Date must be after Purchase Date.');

    // Created Date: REQUIRED, valid, not future
    if (!f.createdDate.trim()) {
      errs.push('Created Date is required.');
    } else {
      const c = this.parseYmd(f.createdDate.trim());
      if (!c) errs.push('Created Date must be a valid date in YYYY-MM-DD format.');
      else if (c > today) errs.push('Created Date cannot be in the future.');
    }

    // Cost: between 0.01 and 999.99, at most 2 decimals
    const cost = Number(f.cost ?? NaN);
    if (!Number.isFinite(cost) || cost < 0.01 || cost > 999.99) {
      errs.push('Cost must be between $0.01 and $999.99.');
    } else if (!/^\d{1,3}(\.\d{1,2})?$/.test(String(f.cost))) {
      errs.push('Cost must have at most two decimal places.');
    }

    // Low stock threshold: optional; if present must be ≥ 0
    if (f.lowStockThreshold !== null) {
      const th = Number(f.lowStockThreshold);
      if (!Number.isFinite(th) || th < 0) {
        errs.push('Low stock threshold must be ≥ 0 when provided.');
      }
    }

    return errs;
  }

  // ===== Submit (same pattern as RecipeCreate) =====
  public submit(formRef: NgForm): void {
    this.errors.set([]);

    // Always compute semantic errors so we can show field-specific messages
    const clientErrors = this.validateClient(this.form);

    // If template-level validation fails (required/min/max), show semantic errors if we have them
    if (!formRef.valid) {
      this.errors.set(clientErrors.length ? clientErrors : ['Please fix the form validation errors.']);
      return;
    }

    if (clientErrors.length) {
      this.errors.set(clientErrors);
      return;
    }

    // Normalize payload (omit optional lowStockThreshold when not provided)
    const payload: CreateInventoryRequest = {
      ingredientName: this.form.ingredientName.trim(),
      quantity: Number(this.form.quantity),
      unit: this.form.unit as Unit,
      category: this.form.category as Category,
      purchaseDate: this.form.purchaseDate.trim(),
      expirationDate: this.form.expirationDate.trim(),
      location: this.form.location as Location,
      cost: Number(Number(this.form.cost).toFixed(2)),
      createdDate: this.form.createdDate.trim(),
      ...(this.form.lowStockThreshold !== null
        ? { lowStockThreshold: Number(this.form.lowStockThreshold) }
        : {})
    };

    this.submitting.set(true);

    this.inv.create(payload).subscribe({
      next: (_res: unknown) => {
        this.submitting.set(false);
        alert('Inventory item created successfully!');
        this.router.navigate([`/${LIST_ROUTE}`]);
      },
      error: (e: unknown) => {
        this.submitting.set(false);
        // Expect server to possibly return { error: { errors?: string[] } }
        const serverErrors =
          typeof e === 'object' && e !== null && 'error' in (e as Record<string, unknown>)
            ? ((e as { error?: { errors?: string[] } }).error?.errors ?? [])
            : [];
        this.errors.set(
          serverErrors.length ? serverErrors : ['Failed to save inventory item. Please try again.']
        );
      }
    });
  }

  // Reset the form and clear errors
  public resetForm(): void {
    this.form = {
      ingredientName: '',
      quantity: null,
      unit: '',
      category: '',
      purchaseDate: '',
      expirationDate: '',
      location: '',
      cost: null,
      lowStockThreshold: null,
      createdDate: this.todayStr()
    };
    this.errors.set([]);
  }
}
