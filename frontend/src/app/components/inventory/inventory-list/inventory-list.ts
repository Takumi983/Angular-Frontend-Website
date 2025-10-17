import { Component, inject, output } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';     
import { InventoryService } from '../../../services/inventory.service';
import { NgbModal, NgbModalModule } from '@ng-bootstrap/ng-bootstrap';

export interface InventoryItem {
  inventoryId: string;
  userId: string;
  ingredientName: string;
  category?: string;
  location?: string;
  quantity: number;
  unit?: string;
  cost?: number;
  lowStockThreshold?: number;
  purchaseDate?: string | Date;
  expirationDate?: string | Date;
  createdDate?: string | Date;
}

type SortKey =
  | 'inventoryId' | 'ingredientName' | 'category' | 'location'
  | 'quantity' | 'unit' | 'cost' | 'total'
  | 'purchaseDate' | 'expirationDate' | 'createdDate';

interface Filters {
  q: string;              // free text search (id/name/category/location)
  category: string;       // exact match, '' = all
  location: string;       // exact match, '' = all
  statusExpired: boolean; // only expired
  statusSoon: boolean;    // only expiring soon (<=7 days)
  statusLow: boolean;     // only low stock
}

@Component({
  selector: 'app-inventory-list',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe, NgbModalModule],
  templateUrl: './inventory-list.html',
  styleUrls: ['./inventory-list.css']
})
export class InventoryList {
  // --- Dependencies ---
  private inventoryService = inject(InventoryService);
  private router = inject(Router);
  private modal = inject(NgbModal);

  // --- UI state ---
  public deleting = false;
  private pendingDeleteId: string | null = null;
  public editItem = output<string>();

  // ---- Filtering & sorting state (persisted) ----
  private readonly STORE_KEY = 'inv_filters_v1';
  public filters: Filters = {
    q: '',
    category: '',
    location: '',
    statusExpired: false,
    statusSoon: false,
    statusLow: false,
  };
  public sortKey: SortKey = 'ingredientName';
  public sortDir: 'asc' | 'desc' = 'asc';

  // ---- Lifecycle ----
  ngOnInit(): void {
    // restore filters once 
    try {
      const saved = localStorage.getItem(this.STORE_KEY);
      if (saved) this.filters = { ...this.filters, ...(JSON.parse(saved)) };
    } catch {}
    this.inventoryService.loadAll();
  }

  // Reactive getter for service items
  public get items(): InventoryItem[] {
    return this.inventoryService.items();
  }

  // Persist filters to localStorage
  private persistFilters(): void {
    try { localStorage.setItem(this.STORE_KEY, JSON.stringify(this.filters)); } catch {}
  }

  // Distinct option lists for selects (derived from current items)
  public get categories(): string[] {
    return Array.from(new Set(this.items.map(i => i.category || '').filter(Boolean))).sort();
  }
  public get locations(): string[] {
    return Array.from(new Set(this.items.map(i => i.location || '').filter(Boolean))).sort();
  }

  // ---------- Aggregation (for low stock) ----------
  private ingredientKey(it: InventoryItem): string {
    return `${it.userId}::${it.ingredientName.trim().toLowerCase()}::${it.unit ?? ''}`;
  }
  private _lastItemsRef: InventoryItem[] | null = null;
  private _agg = new Map<string, { qty: number; threshold: number | null }>();
  private get agg(): Map<string, { qty: number; threshold: number | null }> {
    const list = this.items;
    if (list !== this._lastItemsRef) {
      this._agg = this.buildAgg(list);
      this._lastItemsRef = list;
    }
    return this._agg;
  }
  private buildAgg(list: InventoryItem[]): Map<string, { qty: number; threshold: number | null }> {
    const m = new Map<string, { qty: number; threshold: number | null }>();
    for (const it of list) {
      const key = this.ingredientKey(it);
      const e = m.get(key) ?? { qty: 0, threshold: null };
      e.qty += Number(it.quantity || 0);
      if (it.lowStockThreshold != null) {
        const th = Number(it.lowStockThreshold);
        e.threshold = e.threshold == null ? th : Math.max(e.threshold, th);
      }
      m.set(key, e);
    }
    return m;
  }

  // ---------- Status helpers ----------
  public isExpired(it: InventoryItem): boolean {
    const exp = this.toDate(it.expirationDate);
    if (!exp) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return exp.getTime() < today.getTime();
  }
  public daysToExpire(it: InventoryItem): number | null {
    const exp = this.toDate(it.expirationDate);
    if (!exp) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diff = exp.getTime() - today.getTime();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  }
  public isExpiringSoon(it: InventoryItem): boolean {
    const d = this.daysToExpire(it);
    return d !== null && d >= 0 && d <= 7;
  }
  public isLowStock(it: InventoryItem): boolean {
    const e = this.agg.get(this.ingredientKey(it));
    if (!e || e.threshold == null) return false;
    return e.qty <= e.threshold;
  }
  public getRowClass(it: InventoryItem): string {
    if (this.isExpired(it)) return 'row-expired';
    if (this.isExpiringSoon(it)) return 'row-soon';
    if (this.isLowStock(it)) return 'row-low';
    return '';
  }

  // ---------- Derived counters ----------
  public get expiredCount(): number { return this.items.filter(i => this.isExpired(i)).length; }
  public get expiringSoonCount(): number { return this.items.filter(i => this.isExpiringSoon(i)).length; }
  public get lowStockCount(): number {
    let c = 0; for (const [, e] of this.agg) if (e.threshold != null && e.qty <= e.threshold) c++; return c;
  }
  public get totalValue(): number {
    return this.items.reduce((sum, i) => sum + Number(i.quantity || 0) * Number(i.cost || 0), 0);
  }

  // ---------- Filtering & Sorting ----------
  /** Returns items after applying filters & sorting */
  public get view(): InventoryItem[] {
    let list = this.items.slice();

    // text search across multiple fields
    const q = this.filters.q.trim().toLowerCase();
    if (q) {
      list = list.filter(i => {
        const total = Number(i.quantity || 0) * Number(i.cost || 0);
        return (
          String(i.inventoryId).toLowerCase().includes(q) ||
          String(i.ingredientName ?? '').toLowerCase().includes(q) ||
          String(i.category ?? '').toLowerCase().includes(q) ||
          String(i.location ?? '').toLowerCase().includes(q) ||
          String(total).toLowerCase().includes(q)
        );
      });
    }

    // exact filters
    if (this.filters.category) list = list.filter(i => (i.category || '') === this.filters.category);
    if (this.filters.location) list = list.filter(i => (i.location || '') === this.filters.location);

    // status filters 
    if (this.filters.statusExpired) list = list.filter(i => this.isExpired(i));
    if (this.filters.statusSoon)    list = list.filter(i => this.isExpiringSoon(i));
    if (this.filters.statusLow)     list = list.filter(i => this.isLowStock(i));

    // sorting
    const dir = this.sortDir === 'asc' ? 1 : -1;
    const toNum = (v: any) => Number(v ?? 0);

    list.sort((a, b) => {
      const key = this.sortKey;
      let va: any, vb: any;

      switch (key) {
        case 'total':        va = toNum(a.quantity) * toNum(a.cost); vb = toNum(b.quantity) * toNum(b.cost); break;
        case 'quantity':
        case 'cost':         va = toNum((a as any)[key]); vb = toNum((b as any)[key]); break;
        case 'purchaseDate':
        case 'expirationDate':
        case 'createdDate':  va = this.toDate((a as any)[key])?.getTime() ?? 0;
                             vb = this.toDate((b as any)[key])?.getTime() ?? 0; break;
        default:             va = String((a as any)[key] ?? '').toLowerCase();
                             vb = String((b as any)[key] ?? '').toLowerCase(); break;
      }
      if (va < vb) return -1 * dir;
      if (va > vb) return  1 * dir;
      return 0;
    });

    return list;
  }

  /** Toggle sort (click header) */
  public sortBy(key: SortKey): void {
    if (this.sortKey === key) {
      this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortKey = key;
      this.sortDir = 'asc';
    }
  }

  /** Called from template when any filter input changes */
  public onFiltersChanged(): void {
    this.persistFilters();
  }

  /** Clear all filters */
  public clearFilters(): void {
    this.filters = { q: '', category: '', location: '', statusExpired: false, statusSoon: false, statusLow: false };
    this.onFiltersChanged();
  }

  // ---------- Actions ----------
  public addNew(): void { this.router.navigate(['/inventory-00000001/add']); }
  public onEdit(id: string): void { this.editItem.emit(id); this.router.navigate([`/inventory-00000001/${id}/edit`]); }

  public remove(id: string, name: string, tpl?: any): void {
    this.pendingDeleteId = id;
    if (!tpl) {
      if (confirm(`Delete "${name}"? This action cannot be undone.`)) this.doDelete();
      else this.pendingDeleteId = null;
      return;
    }
    this.modal.open(tpl, { ariaLabelledBy: 'inv-confirm-delete-title', backdrop: 'static', keyboard: false, centered: true })
      .result.then((r: 'delete'|'cancel') => { if (r === 'delete') this.doDelete(); else this.pendingDeleteId = null; })
      .catch(() => this.pendingDeleteId = null);
  }

  private doDelete(): void {
    const id = this.pendingDeleteId;
    if (!id) return;
    this.deleting = true;
    this.inventoryService.delete(id).subscribe({
      next: ({ deleted }) => {
        this.deleting = false; this.pendingDeleteId = null;
        if (deleted) { alert('Inventory item deleted successfully!'); this.inventoryService.loadAll(); }
        else alert('Delete failed. Please try again.');
      },
      error: () => { this.deleting = false; this.pendingDeleteId = null; alert('Delete failed. Please try again.'); }
    });
  }

  // ---------- Formatting helpers ----------
  public money(n?: number): string { return `$${Number(n || 0).toFixed(2)}`; }
  public date(d?: string | Date): string { if (!d) return ''; const dt = this.toDate(d); return dt ? dt.toLocaleDateString() : ''; }
  private toDate(d?: string | Date | null): Date | null {
    if (!d) return null;
    const v = (typeof d === 'string') ? new Date(d) : d;
    return isNaN(v.getTime()) ? null : v;
  }
}
