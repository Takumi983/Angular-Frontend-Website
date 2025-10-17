import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Router } from '@angular/router'; 

const SID = '00000001';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './header.html',
  styleUrls: ['./header.css']
})
export class Header {

  // Inject Router
  private router = inject(Router);

  // Helper to get current user object from localStorage
  private get currentUser(): any | null {
    try {
      const raw = localStorage.getItem('ckp_user') ?? localStorage.getItem('user');
      const u: any = raw ? JSON.parse(raw) : null;
      return u?.user ?? u;
    } catch {
      return null;
    }
  }
  
  // Display name in the header
  public get userName(): string {
    const user = this.currentUser;
    return user?.fullname || user?.name || 'Guest';
  }

  // Only chefs should see the Recipes dropdown
  public get isChef(): boolean {
    const role = (this.currentUser?.role ?? '').toString().toLowerCase();
    return role === 'chef';
  }

  // Build paths for routerLink bindings
  public paths = {
    dashboard: `/${SID}/dashboard`,
    recipes: `/recipes-${SID}`,
    recipesAdd: `/recipes-${SID}/add`, 
    inventory: `/inventory-${SID}`, 
    inventoryAdd: `/inventory-${SID}/add`,
    login: `/users-${SID}/login`,
    logout: `/users-${SID}/logout`
  };

  // Handle logout: clear storage and go to login
  public onLogout(): void {                          
    // Remove any stored session/user data
    localStorage.removeItem('ckp_user');              // remove custom key
    localStorage.removeItem('user');                  // remove fallback key

    // Navigate to login screen
    this.router.navigate([this.paths.login]);      
  }
}
