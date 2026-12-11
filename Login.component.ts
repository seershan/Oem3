import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="login-backdrop">
      <div class="login-card">
        <div class="login-logo">OEM</div>
        <h2>OEM Parameter Matrix</h2>
        <p class="login-sub">Sign in to access the comparison workspace</p>

        @if (auth.sessionMessage()) {
          <div class="msg-warn">{{ auth.sessionMessage() }}</div>
        }

        @if (error()) {
          <div class="msg-error">{{ error() }}</div>
        }

        <form (ngSubmit)="onSubmit()">
          <div class="input-group">
            <label>Username</label>
            <input
              type="text"
              name="username"
              [(ngModel)]="username"
              required
              autocomplete="username"
              placeholder="Enter username"
            />
          </div>

          <div class="input-group">
            <label>Password</label>
            <input
              type="password"
              name="password"
              [(ngModel)]="password"
              required
              autocomplete="current-password"
              placeholder="Enter password"
            />
          </div>

          <button type="submit" [disabled]="loading() || !username.trim() || !password">
            {{ loading() ? 'Signing in...' : 'Sign In' }}
          </button>
        </form>
      </div>
    </div>
  `,
  styles: [`
    .login-backdrop {
      min-height: 100vh;
      display: grid;
      place-items: center;
      background: linear-gradient(135deg, #0f172a, #1e3a8a);
      padding: 20px;
    }
    .login-card {
      width: 100%;
      max-width: 390px;
      background: #fff;
      border-radius: 16px;
      padding: 32px 28px;
      box-shadow: 0 20px 50px rgba(15, 23, 42, 0.35);
      text-align: center;
    }
    .login-logo {
      width: 52px;
      height: 52px;
      margin: 0 auto 14px;
      border-radius: 14px;
      background: linear-gradient(135deg, #2563eb, #1d4ed8);
      color: #fff;
      font-weight: 800;
      font-size: 16px;
      display: grid;
      place-items: center;
    }
    h2 { margin: 0; font-size: 21px; color: #0f172a; }
    .login-sub { margin: 6px 0 22px; font-size: 13px; color: #64748b; }
    .input-group { text-align: left; margin-bottom: 14px; }
    label { display: block; font-size: 12px; font-weight: 600; color: #475569; margin-bottom: 6px; }
    input {
      width: 100%;
      padding: 10px 12px;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      font-size: 14px;
    }
    button {
      width: 100%;
      margin-top: 8px;
      padding: 11px;
      border: none;
      border-radius: 8px;
      background: #2563eb;
      color: #fff;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
    }
    button:disabled { opacity: 0.55; cursor: not-allowed; }
    .msg-error {
      background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca;
      padding: 10px; border-radius: 8px; font-size: 13px; margin-bottom: 14px;
    }
    .msg-warn {
      background: #fffbeb; color: #92400e; border: 1px solid #fde68a;
      padding: 10px; border-radius: 8px; font-size: 13px; margin-bottom: 14px;
    }
  `]
})
export class LoginComponent {
  username = '';
  password = '';
  loading = signal(false);
  error = signal('');

  constructor(public auth: AuthService) {}

  onSubmit(): void {
    this.error.set('');
    this.loading.set(true);

    this.auth.login(this.username.trim(), this.password).subscribe({
      next: () => {
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(err?.error?.message || 'Invalid username or password.');
        this.loading.set(false);
      }
    });
  }
}
