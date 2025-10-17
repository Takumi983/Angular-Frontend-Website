import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

const SID = '00000001';

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './footer.html',
  styleUrls: ['./footer.css']
})
export class Footer {
  // Read current user from localStorage 
  private get currentUser(): any | null {
    try {
      const raw = localStorage.getItem('ckp_user') ?? localStorage.getItem('user');
      const u = raw ? JSON.parse(raw) : null;
      return u?.user ?? u;
    } catch { return null; }
  }

  // Show Recipes only to chefs
  public get isChef(): boolean {
    const role = (this.currentUser?.role ?? '').toString().toLowerCase();
    return role === 'chef';
  }

  // Router paths used in template
  public paths = {
    dashboard: `/${SID}/dashboard`,
    recipes: `/recipes-${SID}`,
    recipesAdd: `/recipes-${SID}/add`,
    inventory: `/inventory-${SID}`,
    inventoryAdd: `/inventory-${SID}/add`
  };
}
