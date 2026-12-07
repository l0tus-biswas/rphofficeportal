import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { environment } from '../../environments/environment';

export interface IpipelineTool {
  id: string;
  name: string;
  description: string;
  icon: string;
  url: string;
}

@Injectable({ providedIn: 'root' })
export class IpipelineService {
  private apiUrl = `${environment.apiUrl}/ipipeline`;

  constructor(private http: HttpClient) {}

  getTools(): Observable<IpipelineTool[]> {
    return this.http.get<{ data: IpipelineTool[] }>(`${this.apiUrl}/tools`).pipe(map(r => r.data));
  }

  /** UI hint only; the backend independently enforces access on /admin. */
  hasAdminAccess(): Observable<boolean> {
    return this.http.get<{ allowed: boolean }>(`${this.apiUrl}/admin-access`).pipe(
      map(r => !!r.allowed),
      catchError(() => of(false))
    );
  }

  getAdminLink(): Observable<{ name: string; url: string }> {
    return this.http.get<{ data: { name: string; url: string } }>(`${this.apiUrl}/admin`).pipe(map(r => r.data));
  }
}
