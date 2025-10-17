import { Routes } from '@angular/router';
import { Login } from './components/authentication/login/login';
import { Register } from './components/authentication/register/register';
import { Dashboard } from './components/dashboard/dashboard'; 
// Recipe
import { RecipeList } from './components/recipe/recipe-list/recipe-list';
import { RecipeCreate } from './components/recipe/recipe-create/recipe-create';
import { RecipeDetail } from './components/recipe/recipe-detail/recipe-detail';
import { RecipeEdit } from './components/recipe/recipe-edit/recipe-edit';
// Inventory
import { InventoryList }   from './components/inventory/inventory-list/inventory-list';
import { InventoryCreate } from './components/inventory/inventory-create/inventory-create';
import { InventoryEdit }   from './components/inventory/inventory-edit/inventory-edit';

// 404 Error
import { ErrorPage } from './components/error/error';
// AuthGuard
import { authGuard } from './guards/auth.guard';

const SID = '00000001';  

export const routes: Routes = [
  // Public
  { path: `users-${SID}/login`, component: Login },
  { path: `users-${SID}/register`, component: Register },

  // Protected
  { path: `${SID}/dashboard`, component: Dashboard, canActivate: [authGuard] },

  // Recipes (chef only)
  { path: `recipes-${SID}`, component: RecipeList, canActivate: [authGuard], data: { roles: ['chef'] } },
  { path: `recipes-${SID}/add`, component: RecipeCreate, canActivate: [authGuard], data: { roles: ['chef'] } },
  { path: `recipes-${SID}/:id`, component: RecipeDetail, canActivate: [authGuard], data: { roles: ['chef'] } },
  { path: `recipes-${SID}/:id/edit`, component: RecipeEdit, canActivate: [authGuard], data: { roles: ['chef'] } },

  // Inventory (admin/chef/manager)
  { path: `inventory-${SID}`, component: InventoryList, canActivate: [authGuard], data: { roles: ['admin','chef','manager'] } }, 
  { path: `inventory-${SID}/add`, component: InventoryCreate, canActivate: [authGuard], data: { roles: ['admin','chef','manager'] } },
  { path: `inventory-${SID}/:id/edit`, component: InventoryEdit, canActivate: [authGuard], data: { roles: ['admin','chef','manager'] } },

  // Default redirects
  { path: '', redirectTo: `users-${SID}/login`, pathMatch: 'full' },
  { path: '**', component: ErrorPage },
];
