import { Injectable } from '@angular/core';
import { CanActivate, Router } from '@angular/router';
import { Observable, of } from 'rxjs';
import { map } from 'rxjs/operators';
import { AuthService } from '../services/auth.service';
import { IpipelineService } from '../services/ipipeline.service';

/** Convenience guard only. The API (/api/ipipeline/admin) is the real enforcement. */
@Injectable({ providedIn: 'root' })
export class IpipelineAdminGuard implements CanActivate {
  constructor(private auth: AuthService, private ipipeline: IpipelineService, private router: Router) {}

  canActivate(): Observable<boolean> {
    if (!this.auth.isLoggedIn()) {
      this.router.navigate(['/login']);
      return of(false);
    }
    return this.ipipeline.hasAdminAccess().pipe(
      map(allowed => {
        if (!allowed) this.router.navigate(['/dashboard']);
        return allowed;
      })
    );
  }
}
