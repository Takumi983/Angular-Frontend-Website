import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { AuthenticationService } from '../../../services/authentication.service';
import { RegisterRequest } from '../../../models/user';

const PW_RULE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\w\s]).{8,}$/;

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './register.html',
   styleUrls: ['./register.css']    
})

export class Register {
  private authService = inject(AuthenticationService);
  private router = inject(Router);

  // Form data
  public form: RegisterRequest = {
    fullname: '',
    email: '',
    password: '',
    phone: '',
    role: ''
  };

  // Error messages
  public errors: string[] = [];

  // Handle registration
  public submit(): void {
    this.errors = [];

    if (!this.isValid()) return;

    this.authService.register(this.form).subscribe({
      next: () => this.router.navigate(['users-00000001/login']),
      error: (e) => {
        const serverErrors = e?.error?.errors;
        if (Array.isArray(serverErrors) && serverErrors.length) {
          this.errors = serverErrors;
        } else if (typeof e?.error?.message === 'string') {
          this.errors = [e.error.message];
        } else {
          this.errors = ['Registration failed. Please try again.'];
        }
      }
    });
  }

  // Client-side validation
  private isValid(): boolean {
    if (!this.form.fullname.trim() ||
        !this.form.email.trim() ||
        !this.form.password.trim() ||
        !this.form.phone.trim()) {
      this.errors.push('All fields are required.');
      return false;
    }
    if (!PW_RULE.test(this.form.password)) {
      this.errors.push('Password must meet complexity requirements.');
      return false;
    }
    return true;
  }

  // Reset form
  public resetForm(): void {
    this.form = {
      fullname: '',
      email: '',
      password: '',
      phone: '',
      role: ''
    };
    this.errors = [];
  }
}
