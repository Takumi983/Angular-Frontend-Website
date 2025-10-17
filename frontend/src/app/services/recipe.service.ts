import { Injectable, Signal, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of, map, tap, catchError } from 'rxjs';
import type { Recipe, Ingredient } from '../models/recipe';

const SID = '00000001';
const API = `/api/${SID}/recipes`;

/** Utility: normalize string | IngredientObject[] into Ingredient[] (always array) */
function toIngredientArray(src: string | Ingredient[] | undefined | null): Ingredient[] {
  if (!src) return [];
  if (Array.isArray(src)) return src;
  // split string by newline/comma/semicolon
  return src
    .split(/\r?\n|,|;/g)
    .map(s => s.trim())
    .filter(Boolean);
}

/** Utility: normalize instructions to string[] */
function toStringArray(src: string | string[] | undefined | null): string[] {
  if (!src) return [];
  return Array.isArray(src)
    ? src
    : src
        .split(/\r?\n|,|;/g)
        .map(s => s.trim())
        .filter(Boolean);
}

/** Ensure dates are plain strings (yyyy-MM-dd or ISO) for binding */
function normalizeDate(d?: string | Date | null): string | undefined {
  return d ? String(d) : undefined;
}

@Injectable({ providedIn: 'root' })
export class RecipeService {
  // ---------- Reactive state (Signals) ----------
  private readonly listSig     = signal<Recipe[]>([]);
  private readonly selectedSig = signal<Recipe | null>(null);
  private readonly loadingSig  = signal<boolean>(false);
  private readonly errorSig    = signal<string | null>(null);

  // Public read-only views
  public readonly recipes:  Signal<Recipe[]>      = this.listSig.asReadonly();
  public readonly selected: Signal<Recipe | null> = this.selectedSig.asReadonly();
  public readonly loading                              = this.loadingSig.asReadonly();
  public readonly error                                = this.errorSig.asReadonly();

  constructor(private http: HttpClient) {}

  // ---------- Auth / params helpers ----------
  private getCurrentUserId(): string | null {
    try {
      const raw = localStorage.getItem('ckp_user') ?? localStorage.getItem('user');
      if (!raw) return null;
      const parsed: unknown = JSON.parse(raw);
      const u = (parsed as any)?.user ?? parsed;
      return typeof u?.userId === 'string' ? (u.userId as string) : null;
    } catch {
      return null;
    }
  }

  private withUser(params?: HttpParams): HttpParams {
    const uid = this.getCurrentUserId();
    let p = params ?? new HttpParams();
    return uid ? p.set('userId', uid) : p;
  }

  // ---------- Read ----------
  /** Load all recipes for current user */
  public loadAll(): void {
    this.loadingSig.set(true);
    this.errorSig.set(null);

    this.http
      .get<{ recipes?: Recipe[] } | { items?: Recipe[] } | Recipe[]>(
        `${API}/view`,
        { params: this.withUser() }
      )
      .pipe(
        map(res => {
          const rawList =
            Array.isArray(res) ? res :
            (res as any)?.recipes ??
            (res as any)?.items ??
            [];
          const list: Recipe[] = (rawList ?? []).map((r: any) => ({
            recipeId: String(r.recipeId),
            userId: String(r.userId ?? this.getCurrentUserId() ?? ''),
            title: String(r.title ?? ''),
            chef: String(r.chef ?? ''),
            ingredients: toIngredientArray(r.ingredients),
            instructions: toStringArray(r.instructions),
            mealType: String(r.mealType ?? ''),
            cuisineType: String(r.cuisineType ?? ''),
            prepTime: Number(r.prepTime ?? 0),
            difficulty: String(r.difficulty ?? ''),
            servings: Number(r.servings ?? 0),
            createdDate: normalizeDate(r.createdDate) ?? ''
          }));
          return list;
        }),
        catchError(err => {
          this.errorSig.set(this.msg(err));
          return of<Recipe[]>([]);
        })
      )
      .subscribe(list => {
        this.listSig.set(list);
        this.loadingSig.set(false);
      });
  }

  public refresh(): void {
    this.loadAll();
  }

  /** Load single recipe by id, set selected */
  public loadOne(id: string): void {
    this.loadingSig.set(true);
    this.errorSig.set(null);

    this.http
      .get<{ recipe?: Recipe } | Recipe>(
        `${API}/view/${encodeURIComponent(id)}`,
        { params: this.withUser() }
      )
      .pipe(
        map(res => {
          const r: any = (res as any)?.recipe ?? res;
          if (!r) return null;
          const normalized: Recipe = {
            recipeId: String(r.recipeId ?? id),
            userId: String(r.userId ?? this.getCurrentUserId() ?? ''),
            title: String(r.title ?? ''),
            chef: String(r.chef ?? ''),
            ingredients: toIngredientArray(r.ingredients),
            instructions: toStringArray(r.instructions),
            mealType: String(r.mealType ?? ''),
            cuisineType: String(r.cuisineType ?? ''),
            prepTime: Number(r.prepTime ?? 0),
            difficulty: String(r.difficulty ?? ''),
            servings: Number(r.servings ?? 0),
            createdDate: normalizeDate(r.createdDate) ?? ''
          };
          return normalized;
        }),
        catchError(err => {
          this.errorSig.set(this.msg(err));
          return of<Recipe | null>(null);
        })
      )
      .subscribe(item => {
        this.selectedSig.set(item);
        this.loadingSig.set(false);
      });
  }

  // ---------- Create / Update / Delete ----------
  /** Create a new recipe */
  public create(payload: Partial<Recipe>): Observable<Recipe | null> {
    this.errorSig.set(null);
    const body = { ...payload, userId: this.getCurrentUserId() };

    return this.http
      .post<{ success?: boolean; recipe?: Recipe } | Recipe>(
        `${API}/add`,
        body
      )
      .pipe(
        map(res => (res as any)?.recipe ?? (res as Recipe)),
        map(r => (r
          ? {
              ...r,
              ingredients: toIngredientArray(r.ingredients),
              instructions: toStringArray(r.instructions),
              createdDate: normalizeDate(r.createdDate) ?? ''
            }
          : null)),
        tap(created => {
          if (created) {
            this.listSig.update(list => [created, ...list]);
            this.selectedSig.set(created);
          }
        }),
        catchError(err => {
          this.errorSig.set(this.msg(err));
          return of<Recipe | null>(null);
        })
      );
  }

  /** Update an existing recipe by id */
  public update(id: string, patch: Partial<Recipe>): Observable<Recipe | null> {
    this.errorSig.set(null);
    const body = { ...patch, userId: this.getCurrentUserId() };

    return this.http
      .post<{ success?: boolean; recipe?: Recipe } | Recipe>(
        `${API}/edit/${encodeURIComponent(id)}`,
        body
      )
      .pipe(
        map(res => (res as any)?.recipe ?? (res as Recipe)),
        map(r => (r
          ? {
              ...r,
              ingredients: toIngredientArray(r.ingredients),
              instructions: toStringArray(r.instructions),
              createdDate: normalizeDate(r.createdDate) ?? ''
            }
          : null)),
        tap(updated => {
          if (!updated) return;
          this.selectedSig.set(updated);
          this.listSig.update(list =>
            list.map(x => (x.recipeId === id ? updated : x))
          );
        }),
        catchError(err => {
          this.errorSig.set(this.msg(err));
          return of<Recipe | null>(null);
        })
      );
  }

  /** Delete by id; updates local state if backend confirms */
  public remove(id: string): Observable<{ deleted: boolean }> {
    this.errorSig.set(null);

    return this.http
      .post<{ success?: boolean; deleted?: boolean } | { deleted?: boolean }>(
        `${API}/delete/${encodeURIComponent(id)}`,
        { userId: this.getCurrentUserId() }
      )
      .pipe(
        map(res => {
          const deleted = Boolean((res as any)?.deleted ?? (res as any)?.success);
          return { deleted };
        }),
        tap(({ deleted }) => {
          if (deleted) {
            this.listSig.update(list => list.filter(r => r.recipeId !== id));
            if (this.selectedSig()?.recipeId === id) this.selectedSig.set(null);
          }
        }),
        catchError(err => {
          this.errorSig.set(this.msg(err));
          return of({ deleted: false });
        })
      );
  }

  /** Alias for components that might call delete() */
  public delete(id: string): Observable<{ deleted: boolean }> {
    return this.remove(id);
  }

  // ---------- Local helpers ----------
  public getById(id: string): Recipe | undefined {
    return this.recipes().find(r => r.recipeId === id);
  }

  public isRecipeIdTaken(recipeId: string, excludeId?: string): boolean {
    return this.recipes().some(r => r.recipeId === recipeId && r.recipeId !== excludeId);
  }

  public clearSelected(): void {
    this.selectedSig.set(null);
  }

  private msg(err: unknown): string {
    const e = err as any;
    const fromArray = e?.error?.errors?.[0];
    return fromArray ?? e?.error?.message ?? e?.message ?? 'Request failed';
  }
}
