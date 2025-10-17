import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthenticationService } from '../../../services/authentication.service';
import { LoginRequest, AuthResponse } from '../../../models/user';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrls: ['./login.css']
})
export class Login {
  private auth = inject(AuthenticationService);
  private router = inject(Router);

  // Form data
  public form: LoginRequest = {
    email: '',
    password: ''
  };

  // Error message to show in the template
  public error = '';

  // Submit login
  public login(): void {
    this.error = '';
    if (!this.isValid()) return;

    this.auth.login(this.form).subscribe({
      next: (res: AuthResponse | any) => {
        if (!res?.ok || !res?.user) { this.error = 'Login failed'; return; }
        this.auth.saveSession(res.token, res.user);                   
        this.router.navigate(['/00000001/dashboard']);                             
      },
      error: (e: any) => {
        const msg =
          (e?.error && (e.error.message || (e.error.errors?.[0] as string))) ||
          'Invalid credentials';
        this.error = msg;
      }
    });
  }

  // Simple client-side validation
  private isValid(): boolean {
    const email = this.form.email.trim();
    const pw = this.form.password;
    if (!email || !pw) { this.error = 'Email and password are required.'; return false; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      this.error = 'Please enter a valid email address.'; return false;
    }
    return true;
  }

  // Reset form
  public resetForm(): void {
    this.form = { email: '', password: '' };
    this.error = '';
  }
}
