import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { MenuItem } from '../model/interfaces/menu';

@Injectable({
  providedIn: 'root',
})
export class MenuService {
  private router = inject(Router);

  public getMenuItems(): MenuItem[] {
    const routerConfig = this.router.config;

    return routerConfig[0]
      .children!.filter((route) => route.data && route.data['title'])
      .map((route) => ({
        title: route.data?.['title'],
        icon: route.data?.['icon'],
        subtitle: route.data?.['subtitle'],
        path: route.path!,
        action: () => this.router.navigateByUrl(route.path!),
      }));
  }
}
