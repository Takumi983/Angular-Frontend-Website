import { Component, computed, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { DashboardService } from '../../services/dashboard.service';
import { AuthenticationService } from '../../services/authentication.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  templateUrl: './dashboard.html',
  styleUrls: ['./dashboard.css']
})
export class Dashboard implements OnInit {
  readonly studentName = 'Takumi Watanabe';
  readonly studentId = '00000001';

  private readonly router = inject(Router);
  readonly ds = inject(DashboardService);
  private readonly auth = inject(AuthenticationService);

  totalUsers = computed(() => this.ds.stats().totalUsers);
  totalRecipes = computed(() => this.ds.stats().totalRecipes);
  totalInventory = computed(() => this.ds.stats().totalInventoryItems);

  userName = computed(() => this.ds.user()?.fullname ?? '');
  userRole = computed(() => this.ds.user()?.role ?? '');
  userEmail = computed(() => this.ds.user()?.email ?? '');

  ngOnInit(): void {
    this.ds.refreshAll();
  }

  refresh(): void {
    this.ds.refreshAll();
  }

  goTo(path: string): void {
    this.router.navigate([path]);
  }

  onLogout(): void {
    this.auth.logout(); 
    this.router.navigate(['/users-00000001/login']);
  }
}
