import { Injectable, computed, signal } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, tap } from 'rxjs';

interface LoginResponse {
  token: string;
  username: string;
  expiresInMs: number;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  // Stored in memory only -> opening or refreshing the page ALWAYS requires login
  private readonly _token = signal<string | null>(null);
  private readonly _username = signal<string | null>(null);
  readonly sessionMessage = signal<string>('');

  readonly isLoggedIn = computed(() => this._token() !== null);
  readonly username = computed(() => this._username());

  private timeoutMs = 15 * 60 * 1000;
  private inactivityTimer: any = null;
  private activityListener = () => this.resetInactivityTimer();

  constructor(private http: HttpClient) {}

  getToken(): string | null {
    return this._token();
  }

  login(username: string, password: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>('/api/auth/login', { username, password }).pipe(
      tap((res) => {
        this._token.set(res.token);
        this._username.set(res.username);
        this.sessionMessage.set('');
        this.timeoutMs = res.expiresInMs || 15 * 60 * 1000;
        this.startActivityTracking();
      })
    );
  }

  logout(message = ''): void {
    const token = this._token();
    this.stopActivityTracking();
    this._token.set(null);
    this._username.set(null);
    this.sessionMessage.set(message);

    if (token) {
      const headers = new HttpHeaders({ Authorization: `Bearer ${token}` });
      this.http.post('/api/auth/logout', {}, { headers }).subscribe({ error: () => {} });
    }
  }

  private startActivityTracking(): void {
    this.stopActivityTracking();
    ['click', 'keydown', 'mousemove', 'scroll'].forEach((evt) =>
      window.addEventListener(evt, this.activityListener, { passive: true })
    );
    this.resetInactivityTimer();
  }

  private stopActivityTracking(): void {
    ['click', 'keydown', 'mousemove', 'scroll'].forEach((evt) =>
      window.removeEventListener(evt, this.activityListener)
    );
    if (this.inactivityTimer) {
      clearTimeout(this.inactivityTimer);
      this.inactivityTimer = null;
    }
  }

  private resetInactivityTimer(): void {
    if (!this._token()) return;
    if (this.inactivityTimer) clearTimeout(this.inactivityTimer);
    this.inactivityTimer = setTimeout(() => {
      this.logout('Your session timed out due to inactivity. Please log in again.');
    }, this.timeoutMs);
  }
}
