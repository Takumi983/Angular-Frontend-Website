import { Component, signal, inject } from '@angular/core';
import { Router, NavigationEnd, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs/operators';
import { Header } from './components/layout/header/header';
import { Footer } from './components/layout/footer/footer';

const SID = '00000001';
// Paths where we want to hide (Header + Footer)
const AUTH_PATHS = [`/users-${SID}/login`, `/users-${SID}/register`];

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, Header, Footer],
  templateUrl: './app.html',
  styleUrls: ['./app.css']
})
export class App {
  // App title 
  protected readonly title = signal('frontend');

  // Whether to show (Header & Footer)
  readonly showChrome = signal(true);

  // Inject the Router to react to navigation changes
  private readonly router = inject(Router);

  constructor() {
    // Apply visibility on initial load/refresh
    this.updateChromeVisibility(this.router.url);

    // Update visibility after each successful navigation
    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe(e => this.updateChromeVisibility(e.urlAfterRedirects || e.url));
  }

  // Hide chrome on auth pages (login/register), show it elsewhere
  private updateChromeVisibility(url: string): void {
    const shouldHide = AUTH_PATHS.some(p => url.startsWith(p));
    this.showChrome.set(!shouldHide);
  }
}
