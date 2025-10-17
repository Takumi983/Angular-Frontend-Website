import { Injectable, Signal, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of, map, tap, catchError } from 'rxjs';
import { Inventory } from '../models/inventory';

const SID = '00000001';
const API = `/api/${SID}/inventory`;

@Injectable({ providedIn: 'root' })
export class InventoryService {
  // Reactive state using Angular Signals
  private readonly itemsSig   = signal<Inventory[]>([]);
  private readonly itemSig    = signal<Inventory | null>(null);
  private readonly loadingSig = signal<boolean>(false);
  private readonly errorSig   = signal<string | null>(null);

  // Read-only signals for components
  public readonly items:    Signal<Inventory[]>      = this.itemsSig.asReadonly();
  public readonly selected: Signal<Inventory | null> = this.itemSig.asReadonly();
  public readonly loading                                = this.loadingSig.asReadonly();
  public readonly error                                  = this.errorSig.asReadonly();

  constructor(private http: HttpClient) {}

  // -------- Auth helpers --------

  /** Read current userId from localStorage */
  private getCurrentUserId(): string | null {
    try {
      const raw = localStorage.getItem('ckp_user') ?? localStorage.getItem('user');
      if (!raw) return null;
      const parsed: any = JSON.parse(raw);
      const u: any = parsed?.user ?? parsed;
      return typeof u?.userId === 'string' ? u.userId : null;
    } catch {
      return null;
    }
  }

  /** Attach userId as HttpParams for GET calls */
  private withUser(params?: HttpParams): HttpParams {
    const uid = this.getCurrentUserId();
    let p = params ?? new HttpParams();
    return uid ? p.set('userId', uid) : p;
  }

  // -------- Read --------

  /** Load all inventory items for the current user */
  public loadAll(): void {
    this.loadingSig.set(true);
    this.errorSig.set(null);

    this.http.get<{ items?: Inventory[] } | Inventory[]>(
      `${API}/view`,
      { params: this.withUser() }
    ).pipe(
      // Accept both `{items: []}` and raw `[]` shapes
      map(res => {
        const list = Array.isArray(res) ? res : (res?.items ?? []);
        return (list ?? []).map(i => ({
          ...i,
          purchaseDate: i.purchaseDate ? String(i.purchaseDate) : undefined,
          expirationDate: i.expirationDate ? String(i.expirationDate) : undefined,
          createdDate: i.createdDate ? String(i.createdDate) : undefined
        }));
      }),
      catchError(err => {
        this.errorSig.set(this.msg(err));
        return of<Inventory[]>([]);
      })
    ).subscribe(list => {
      this.itemsSig.set(list);
      this.loadingSig.set(false);
    });
  }

  /** Load a single inventory item by inventoryId */
  public loadOne(id: string): void {
    this.loadingSig.set(true);
    this.errorSig.set(null);

    this.http.get<{ item?: Inventory } | Inventory>(
      `${API}/view/${encodeURIComponent(id)}`,
      { params: this.withUser() }
    ).pipe(
      map(res => {
        const item = (res as any)?.item ?? res;
        return item
          ? {
              ...item,
              purchaseDate: item.purchaseDate ? String(item.purchaseDate) : undefined,
              expirationDate: item.expirationDate ? String(item.expirationDate) : undefined,
              createdDate: item.createdDate ? String(item.createdDate) : undefined
            }
          : null;
      }),
      catchError(err => {
        this.errorSig.set(this.msg(err));
        return of<Inventory | null>(null);
      })
    ).subscribe(item => {
      this.itemSig.set(item);
      this.loadingSig.set(false);
    });
  }

  // -------- Create / Update / Delete --------

  /** Create a new inventory item */
  public create(payload: Partial<Inventory>): Observable<Inventory | null> {
    this.errorSig.set(null);
    const body = { ...payload, userId: this.getCurrentUserId() };

    return this.http.post<{ success?: boolean; item?: Inventory } | Inventory>(
      `${API}/add`,
      body
    ).pipe(
      map(res => (res as any)?.item ?? (res as Inventory)),
      tap(item => {
        if (item) {
          this.itemsSig.update(list => [item, ...list]);
          this.itemSig.set(item);
        }
      }),
      catchError(err => {
        this.errorSig.set(this.msg(err));
        return of<Inventory | null>(null);
      })
    );
  }

  /** Update an existing item by inventoryId */
  public update(id: string, patch: Partial<Inventory>): Observable<Inventory | null> {
    this.errorSig.set(null);
    const body = { ...patch, userId: this.getCurrentUserId() };

    return this.http.post<{ success?: boolean; item?: Inventory } | Inventory>(
      `${API}/edit/${encodeURIComponent(id)}`,
      body
    ).pipe(
      map(res => (res as any)?.item ?? (res as Inventory)),
      tap(updated => {
        if (!updated) return;
        this.itemSig.set(updated);
        this.itemsSig.update(list =>
          list.map(x => (x.inventoryId === id ? updated : x))
        );
      }),
      catchError(err => {
        this.errorSig.set(this.msg(err));
        return of<Inventory | null>(null);
      })
    );
  }
  
  /** Delete an inventory item by ID */
  public delete(id: string): Observable<{ deleted: boolean }> {
    return this.http
        .post<{ success?: boolean; deleted?: boolean }>(
        `${API}/delete/${encodeURIComponent(id)}`,
        { userId: this.getCurrentUserId() }
        )
        .pipe(
        map(res => {
            const hasFlags = res && (Object.prototype.hasOwnProperty.call(res, 'deleted') ||
                                    Object.prototype.hasOwnProperty.call(res, 'success'));
            const deleted = hasFlags ? Boolean(res?.deleted ?? res?.success) : true;
            return { deleted };
        }),
        tap(({ deleted }) => {
            if (deleted) {
            this.itemsSig.update(items => items.filter(i => i.inventoryId !== id));
            }
        }),
        catchError(err => {
            this.errorSig.set(this.msg(err));
            return of({ deleted: false });
        })
        );
    }

  // -------- Local helpers --------

  /** Get an item from the current list by id  */
  public getById(id: string): Inventory | undefined {
    return this.items().find(i => i.inventoryId === id);
  }

  /** Check if an inventoryId is already present locally  */
  public isInventoryIdTaken(inventoryId: string, excludeId?: string): boolean {
    return this.items().some(i => i.inventoryId === inventoryId && i.inventoryId !== excludeId);
  }

  /** Clear the currently selected item */
  public clearSelected(): void { this.itemSig.set(null); }

  /** Extract a user-friendly error message */
  private msg(err: any): string {
    const fromArray = err?.error?.errors?.[0];
    return fromArray ?? err?.error?.message ?? err?.message ?? 'Request failed';
  }
}
