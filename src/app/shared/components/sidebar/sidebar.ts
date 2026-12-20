import { Component, DestroyRef, computed, inject, input, output, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavService, type Menu } from '../../services/nav.service';
import { AcademyAuthService } from '../../services/academy-auth.service';
import { DASHBOARD_ROUTES } from '../../constants/dashboard-routes';
import { ROLE_NAMES } from '../../constants/workspace-links';

@Component({selector:'app-sidebar',standalone:false,templateUrl:'./sidebar.html',styleUrl:'./sidebar.scss'})
export class Sidebar {
  private readonly nav=inject(NavService);
  private readonly auth=inject(AcademyAuthService);
  private readonly router=inject(Router);
  private readonly destroy=inject(DestroyRef);
  readonly collapsed=input(false);
  readonly navigate=output<void>();
  readonly menuItems=signal<Menu[]>([]);
  readonly currentPath=signal(this.router.url);
  readonly dashboardUrl=computed(()=>{const role=this.auth.role();return role?DASHBOARD_ROUTES[role]:'/';});
  readonly roleName=computed(()=>{const role=this.auth.role();return role?ROLE_NAMES[role]:'';});
  readonly activePath=computed(()=>{
    const path=this.currentPath().split(/[?#]/)[0];
    // Prefer the most specific route; preserve highlight for reader child routes.
    const items=this.menuItems().filter(x=>x.path&&(path===x.path||path.startsWith(x.path+'/')));
    if(path.startsWith('/student-management/profile/')||path.startsWith('/student-management/edit/'))return '/student-management/list';
    if(path.startsWith('/academic/qaida/'))return '/academic/qaida/noorani/1';
    return items.sort((a,b)=>(b.path?.length??0)-(a.path?.length??0))[0]?.path??'';
  });
  constructor(){
    this.nav.items.pipe(takeUntilDestroyed(this.destroy)).subscribe(items=>this.menuItems.set(items));
    this.router.events.pipe(filter(e=>e instanceof NavigationEnd),takeUntilDestroyed(this.destroy)).subscribe(e=>{this.currentPath.set((e as NavigationEnd).urlAfterRedirects);});
  }
  select(event:MouseEvent){if(!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey)this.navigate.emit();}
}
