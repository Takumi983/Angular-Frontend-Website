import { Injectable, signal } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { User, LoginRequest, RegisterRequest, AuthResponse } from '../models/user';

const SID = '00000001';
const API_BASE = `/api/${SID}`;
const USERS_BASE = `${API_BASE}/users`;

const TOKEN_KEY = 'ckp_token';
const USER_KEY = 'ckp_user';

@Injectable({ providedIn: 'root' })
export class AuthenticationService {
  private _isAuthed = signal<boolean>(!!localStorage.getItem(TOKEN_KEY) || !!localStorage.getItem(USER_KEY)); // persist auth by user
  private _currentUser = signal<User | null>(
    (() => {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? (JSON.parse(raw) as User) : null;
    })()
  );

  public readonly isAuthed = this._isAuthed.asReadonly();
  public readonly currentUser = this._currentUser.asReadonly();

  private readonly jsonHeaders = new HttpHeaders({
    'Accept': 'application/json',
    'Content-Type': 'application/json'
  });

  constructor(private http: HttpClient) {}

  login(body: LoginRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${USERS_BASE}/login`, body, { headers: this.jsonHeaders });
  }

  register(body: RegisterRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${USERS_BASE}/register`, body, { headers: this.jsonHeaders });
  }

  // Send userId so backend can mark logout
  logoutRequest(): Observable<void> {
    const uid = this._currentUser()?.userId; // include current user id
    return this.http.post<void>(`${USERS_BASE}/logout`, { userId: uid }, { headers: this.jsonHeaders });
  }

  saveSession(token?: string, user?: User) {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    if (user) {
      localStorage.setItem(USER_KEY, JSON.stringify(user));
      this._currentUser.set(user);
    }
    this._isAuthed.set(true);
  }

  clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    this._isAuthed.set(false);
    this._currentUser.set(null);
  }

  logout() {
    try { this.logoutRequest().subscribe({ next: () => {}, error: () => {} }); } catch {}
    this.clearSession();
  }

  get token(): string {
    return localStorage.getItem(TOKEN_KEY) ?? '';
  }
}
