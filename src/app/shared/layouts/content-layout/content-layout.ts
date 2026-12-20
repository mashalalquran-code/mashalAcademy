import { Component, DestroyRef, HostListener, inject, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthorizationInitializerService } from '../../authorization/services/authorization-initializer.service';

@Component({selector:'app-content-layout',standalone:false,templateUrl:'./content-layout.html',styleUrl:'./content-layout.scss'})
export class ContentLayout {
  private readonly router=inject(Router);
  private readonly destroy=inject(DestroyRef);
  // Maintain authorization initialization used by route guards and navigation.
  private readonly authorization=inject(AuthorizationInitializerService);
  readonly mobile=signal(window.innerWidth<=992);
  readonly mobileOpen=signal(false);
  readonly collapsed=signal(false);
  constructor(){
    void this.authorization;
    this.router.events.pipe(filter(e=>e instanceof NavigationEnd),takeUntilDestroyed(this.destroy)).subscribe(()=>{
      this.closeMobile(); window.scrollTo({top:0,behavior:'auto'});
    });
  }
  toggleSidebar(){if(this.mobile())this.mobileOpen.update(v=>!v);else this.collapsed.update(v=>!v);}
  closeMobile(){this.mobileOpen.set(false);}
  @HostListener('window:resize') onResize(){const next=window.innerWidth<=992;if(next!==this.mobile()){this.mobile.set(next);this.closeMobile();}}
  @HostListener('document:keydown.escape') onEscape(){this.closeMobile();}
}
