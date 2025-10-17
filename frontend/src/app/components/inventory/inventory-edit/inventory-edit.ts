import { Component, effect, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { InventoryService } from '../../../services/inventory.service';
import type { Inventory as InventoryModel } from '../../../models/inventory';

type Unit =
  | 'pieces' | 'kg' | 'g' | 'liters' | 'ml'
  | 'cups' | 'tbsp' | 'tsp' | 'dozen';

type Category =
  | 'Vegetables' | 'Fruits' | 'Meat' | 'Dairy' | 'Grains'
  | 'Spices' | 'Beverages' | 'Frozen' | 'Canned' | 'Other';

type Location = 'Fridge' | 'Freezer' | 'Pantry' | 'Counter' | 'Cupboard';

/** UI form state  */
interface EditInventoryForm {
  ingredientName: string;           
  quantity: number | null;          
  unit: Unit | '';                   
  category: Category | '';           
  purchaseDate: string;             
  expirationDate: string;            
  location: Location | '';          
  cost: number | null;             
  createdDate: string;              
}

@Component({
  selector: 'app-inventory-edit',
  standalone: true,
  imports: [FormsModule, CommonModule],
  templateUrl: './inventory-edit.html',
  styleUrls: ['./inventory-edit.css'],
})
export class InventoryEdit {
  // Dependencies
  private readonly svc = inject(InventoryService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  // Current id from route
  public inventoryId = '';

  // Form model
  public form: EditInventoryForm = {
    ingredientName: '',
    quantity: null,
    unit: '',
    category: '',
    purchaseDate: '',
    expirationDate: '',
    location: '',
    cost: null,
    createdDate: '',
  };

  // Keep the original entity for change detection / reset
  private original: InventoryModel | null = null;

  // Select options for <select>
  public readonly units: Unit[] = ['pieces','kg','g','liters','ml','cups','tbsp','tsp','dozen'];
  public readonly categories: Category[] = [
    'Vegetables','Fruits','Meat','Dairy','Grains','Spices','Beverages','Frozen','Canned','Other'
  ];
  public readonly locations: Location[] = ['Fridge','Freezer','Pantry','Counter','Cupboard'];

  // React to selected() changes from the service and populate the form
  private sync = effect(() => {
    const it = this.svc.selected();
    if (!it) return;
    if (this.inventoryId && it.inventoryId !== this.inventoryId) return;
    this.original = it as InventoryModel;
    this.copyFromInventory(this.original);
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.inventoryId = id;
      this.svc.loadOne(id);
    }
  }

  /** Populate form state from entity */
  private copyFromInventory(i: InventoryModel): void {
    this.form = {
      ingredientName: i.ingredientName ?? '',
      quantity: (i.quantity as number) ?? null,
      unit: (i.unit as Unit) ?? '',
      category: (i.category as Category) ?? '',
      purchaseDate: this.asYmd(i.purchaseDate),
      expirationDate: this.asYmd(i.expirationDate),
      location: (i.location as Location) ?? '',
      cost: (i.cost as number) ?? null,
      createdDate: this.asYmd(i.createdDate),
    };
  }

  // ---------- Validation helpers ----------
  /** Date|string -> 'YYYY-MM-DD' (empty if invalid) */
  private asYmd(v: string | Date | undefined | null): string {
    if (!v) return '';
    const d = typeof v === 'string' ? new Date(v) : v;
    if (Number.isNaN(d.getTime())) return '';
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${mm}-${dd}`;
  }

  /** Strict 'YYYY-MM-DD' parser; returns Date|null */
  private parseYmd(s: string): Date | null {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    const d = new Date(`${s}T00:00:00`);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  private startOfDay(d: Date): Date {
    const x = new Date(d);
    x.setHours(0, 0, 0, 0);
    return x;
  }

  /** Client-side validation */
  private isValid(): boolean {
    const f = this.form;
    const errors: string[] = [];

    // Ingredient Name: 2..50 letters, spaces/hyphens only
    const name = f.ingredientName.trim();
    const NAME_RX = /^[A-Za-z][A-Za-z -]{1,49}$/;
    if (!NAME_RX.test(name)) {
      errors.push('Ingredient Name must be 2–50 letters; spaces and hyphens allowed; no digits or special characters.');
    }

    // Quantity: >0 and ≤9999
    const qty = Number(f.quantity ?? 0);
    if (!Number.isFinite(qty) || qty <= 0 || qty > 9999) {
      errors.push('Quantity must be a positive number > 0 and ≤ 9999.');
    }

    // Required enumerations
    if (!f.unit) errors.push('Unit is required.');
    if (!f.category) errors.push('Category is required.');
    if (!f.location) errors.push('Location is required.');

    // Dates
    const today = this.startOfDay(new Date());

    const p = this.parseYmd(f.purchaseDate.trim());
    if (!p) errors.push('Purchase Date must be a valid date in YYYY-MM-DD format.');
    else if (p > today) errors.push('Purchase Date cannot be in the future.');

    const e = this.parseYmd(f.expirationDate.trim());
    if (!e) errors.push('Expiration Date must be a valid date in YYYY-MM-DD format.');
    else if (p && e <= p) errors.push('Expiration Date must be after Purchase Date.');

    if (!f.createdDate.trim()) {
      errors.push('Created Date is required.');
    } else {
      const c = this.parseYmd(f.createdDate.trim());
      if (!c) errors.push('Created Date must be a valid date in YYYY-MM-DD format.');
      else if (c > today) errors.push('Created Date cannot be in the future.');
    }

    // Cost: $0.01..$999.99 and at most 2 decimals
    const cost = Number(f.cost ?? NaN);
    if (!Number.isFinite(cost) || cost < 0.01 || cost > 999.99) {
      errors.push('Cost must be between $0.01 and $999.99.');
    } else if (!/^\d{1,3}(\.\d{1,2})?$/.test(String(f.cost))) {
      errors.push('Cost must have at most two decimal places.');
    }

    if (errors.length) {
      alert(errors.join('\n'));
      return false;
    }
    return true;
  }

  // ---------- Change detection / actions ----------
  /** Whether the form contains unsaved changes compared to original */
  public hasChanges(): boolean {
    const o = this.original;
    const f = this.form;
    if (!o) return false;

    const y = (v: string | Date | undefined | null) => this.asYmd(v ?? '');

    return (
      f.ingredientName !== (o.ingredientName ?? '') ||
      (f.quantity ?? null) !== (o.quantity ?? null) ||
      f.unit !== ((o.unit as Unit) ?? '') ||
      f.category !== ((o.category as Category) ?? '') ||
      f.location !== ((o.location as Location) ?? '') ||
      f.purchaseDate !== y(o.purchaseDate) ||
      f.expirationDate !== y(o.expirationDate) ||
      f.createdDate !== y(o.createdDate) ||
      (f.cost ?? null) !== (o.cost ?? null) 
    );
  }

  /** Reset form back to loaded entity */
  public resetForm(): void {
    if (this.original) this.copyFromInventory(this.original);
  }

  /** Navigate back to list */
  public cancel(): void {
    this.router.navigate(['/inventory-00000001']);
  }

  /** Submit handler: build Partial<InventoryModel> and send update */
  public save(): void {
    if (!this.inventoryId || !this.isValid()) return;

    // Build payload
    const payload: Partial<InventoryModel> = {
      ingredientName: this.form.ingredientName.trim(),
      quantity: Number(this.form.quantity ?? 0),
      unit: this.form.unit as Unit,
      category: this.form.category as Category,
      location: this.form.location as Location,
      purchaseDate: this.form.purchaseDate.trim(),
      expirationDate: this.form.expirationDate.trim(),
      createdDate: this.form.createdDate.trim(),
      cost: Number(Number(this.form.cost).toFixed(2)),
    };

    this.svc.update(this.inventoryId, payload).subscribe(updated => {
      if (updated) {
        alert('Inventory item updated successfully!');
        this.router.navigate(['/inventory-00000001']);
      } else {
        alert('Update failed. Please try again.');
      }
    });
  }
}
