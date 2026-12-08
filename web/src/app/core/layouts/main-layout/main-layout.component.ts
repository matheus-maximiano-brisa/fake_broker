import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { IonSidebarComponent, SidebarItem } from '@brisanet/ion';
import { MenuService } from './services/menu.service';
import { isUrlActiveForMenuPath } from './utils/menu-path-active.util';
import { MenuItem } from './model/interfaces/menu';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [RouterOutlet, IonSidebarComponent],
  templateUrl: './main-layout.component.html',
  styleUrl: './main-layout.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MainLayoutComponent implements OnInit {
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);
  public menuService = inject(MenuService);

  sidebarShrinkMode = true;
  sidebarCloseOnSelect = true;
  isSidebarExpanded = signal(false);

  private baseMenuItems: MenuItem[] = [];
  public sidebarItems = signal<SidebarItem[]>([]);

  ngOnInit(): void {
    this.baseMenuItems = this.menuService.getMenuItems();
    this.refreshSidebarSelection();
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(() => this.refreshSidebarSelection());
  }

  private refreshSidebarSelection(): void {
    const currentUrl = this.router.url;
    this.sidebarItems.set(
      this.baseMenuItems.map((item) => ({
        title: item.title,
        icon: item.icon,
        action: item.action,
        selected: isUrlActiveForMenuPath(currentUrl, item.path),
      }))
    );
  }

  handleSidebarToggle(event: boolean): void {
    this.isSidebarExpanded.set(event);
  }
}
