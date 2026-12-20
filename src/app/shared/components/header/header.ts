import { Component, DestroyRef, HostListener, computed, inject, input, output, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter, finalize } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { AcademyAuthService } from '../../services/academy-auth.service';
import { AppStateService } from '../../services/app-state.service';
import { NavService, type Menu } from '../../services/nav.service';
import { DASHBOARD_ROUTES } from '../../constants/dashboard-routes';
import { ROLE_NAMES } from '../../constants/workspace-links';

@Component({selector:'app-header',standalone:false,templateUrl:'./header.html',styleUrl:'./header.scss'})
export class Header {
  private readonly auth=inject(AcademyAuthService);
  private readonly appState=inject(AppStateService);
  private readonly nav=inject(NavService);
  private readonly router=inject(Router);
  private readonly destroy=inject(DestroyRef);
  readonly currentUser=this.auth.currentUser;
  readonly menuExpanded=input(true);
  readonly menuToggle=output<void>();
  readonly theme=signal(this.appState.getState('theme')==='dark'?'dark':'light');
  readonly roleName=computed(()=>{const role=this.auth.role();return role?ROLE_NAMES[role]:'';});
  readonly dashboardUrl=computed(()=>{const role=this.auth.role();return role?DASHBOARD_ROUTES[role]:'/';});
  readonly initials=computed(()=>{const name=this.currentUser()?.username??'M';return name.slice(0,2).toUpperCase();});
  readonly popup=signal<'search'|'profile'|null>(null);
  readonly query=signal('');
  readonly links=signal<Menu[]>([]);
  readonly results=computed(()=>{const q=this.query().trim().toLowerCase();return this.links().filter(m=>m.path&&m.title&&(!q||m.title.toLowerCase().includes(q))).slice(0,8);});
  readonly isLoggingOut=signal(false);
  readonly logoutError=signal('');
  constructor(){
    this.nav.items.pipe(takeUntilDestroyed(this.destroy)).subscribe(items=>{this.links.set(items.filter(i=>i.type==='link'));});
    this.appState.state$.pipe(takeUntilDestroyed(this.destroy)).subscribe(s=>this.theme.set(s.theme==='dark'?'dark':'light'));
    this.router.events.pipe(filter(e=>e instanceof NavigationEnd),takeUntilDestroyed(this.destroy)).subscribe(()=>this.close());
  }
  toggle(which:'search'|'profile'){this.popup.update(v=>v===which?null:which);if(which==='search')this.query.set('');}
  close(){this.popup.set(null);this.query.set('');}
  @HostListener('document:keydown.escape') escape(){this.close();}
  toggleTheme(){const theme=this.theme()==='dark'?'light':'dark';this.appState.updateState({theme,menuColor:theme,headerColor:theme,themeBackground:''});for(const property of ['--color-bodybg','--color-darkbg','--color-light','--color-inputborder'])document.documentElement.style.removeProperty(property);}
  logout(){
    if(this.isLoggingOut())return;
    this.isLoggingOut.set(true);this.logoutError.set('');
    this.auth.logout().pipe(takeUntilDestroyed(this.destroy),finalize(()=>this.isLoggingOut.set(false))).subscribe({
      next:()=>{this.auth.clearSession();localStorage.removeItem('selectedItem');void this.router.navigateByUrl('/auth/login',{replaceUrl:true});},
      error:(error:HttpErrorResponse)=>{if(error.status===401&&!this.auth.isAuthenticated()){localStorage.removeItem('selectedItem');void this.router.navigateByUrl('/auth/login',{replaceUrl:true});return;}this.logoutError.set('Unable to confirm logout. Please try again.');}
    });
  }
}
