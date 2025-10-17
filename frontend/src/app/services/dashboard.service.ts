import { Injectable, signal, effect } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { DashboardStats } from '../models/stats';
import { catchError, forkJoin, map, of } from 'rxjs';

const API = '/api/00000001';

export interface UserInfo {
  _id: string;
  fullname: string;
  email: string;
  role: string;
}

@Injectable({ providedIn: 'root' })
export class DashboardService {
  // Reactive Signals 
  private statsSig = signal<DashboardStats>({
    totalUsers: 0,
    totalRecipes: 0,
    totalInventoryItems: 0
  });
  private userSig = signal<UserInfo | null>(null);
  private errorSig = signal<string | null>(null);
  private loadingSig = signal<boolean>(false);

  // Expose read-only signals for dashboard component
  readonly stats = this.statsSig.asReadonly();
  readonly user = this.userSig.asReadonly();
  readonly error = this.errorSig.asReadonly();
  readonly loading = this.loadingSig.asReadonly();

  // Refresh interval in milliseconds 
  private readonly REFRESH_INTERVAL = 30000;

  constructor(private http: HttpClient) {
    // Initial data load
    this.refreshAll();

    // Periodic real-time updates using Angular signal effect
    effect(() => {
      const intervalId = setInterval(() => this.refreshAll(), this.REFRESH_INTERVAL);
      return () => clearInterval(intervalId);
    });
  }

  /** Fetch both user info and dashboard statistics */
  refreshAll(): void {
    this.loadingSig.set(true);
    this.errorSig.set(null);

    forkJoin({
      user: this.fetchCurrentUser(),
      stats: this.fetchDashboardStats()
    }).pipe(
      catchError(err => {
        this.errorSig.set(this.extractError(err));
        return of({ user: this.userSig(), stats: this.statsSig() });
      })
    ).subscribe(({ user, stats }) => {
      this.userSig.set(user);
      this.statsSig.set(stats);
      this.loadingSig.set(false);
    });
  }

  /** Fetch logged-in user info */
  private fetchCurrentUser() {
    const raw = localStorage.getItem('ckp_user');
    return of(raw ? JSON.parse(raw) as UserInfo : null);
  }

  /** Fetch statistics from A2 collections (users, recipes, inventory) */
  private fetchDashboardStats() {
    return this.http.get<DashboardStats>(`${API}/metrics`).pipe(
        map(m => ({
            totalUsers: Number(m.totalUsers ?? 0),
            totalRecipes: Number(m.totalRecipes ?? 0),
            totalInventoryItems: Number(m.totalInventoryItems ?? 0),
        }))
    );
 }

  /** Logout helper */
  logout() {
    const uid = this.userSig()?.['_id'] || null; 
    return this.http.post(`${API}/users/logout`, { userId: uid })
        .pipe(catchError(() => of(null)));
  }

  private extractError(err: any): string {
    if (err?.error?.message) return err.error.message;
    if (err?.message) return err.message;
    return 'Failed to load dashboard data.';
  }
}
