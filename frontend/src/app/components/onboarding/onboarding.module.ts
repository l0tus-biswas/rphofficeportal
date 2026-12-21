import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { OnboardingUploadComponent } from './onboarding-upload/onboarding-upload.component';
import { OnboardingStatusComponent } from './onboarding-status/onboarding-status.component';
import { ApaApplicationEditComponent } from './apa-application-edit/apa-application-edit.component';
import { OnboardingHubComponent } from './onboarding-hub/onboarding-hub.component';
import { AuthGuard } from '../../guards/auth.guard';

const routes: Routes = [
  { path: 'onboarding-upload', component: OnboardingUploadComponent, canActivate: [AuthGuard], data: { roles: ['agent', 'admin'] } },
  { path: 'onboarding', component: OnboardingStatusComponent, canActivate: [AuthGuard], data: { roles: ['agent', 'admin'] } },
  { path: 'onboarding/edit', component: ApaApplicationEditComponent, canActivate: [AuthGuard], data: { roles: ['agent', 'admin'] } },
  { path: 'onboarding-hub', component: OnboardingHubComponent, canActivate: [AuthGuard] }
];

/** Lazy-loaded: only downloaded when one of its routes is first visited. */
@NgModule({
  declarations: [
    OnboardingUploadComponent,
    OnboardingStatusComponent,
    ApaApplicationEditComponent,
    OnboardingHubComponent
  ],
  imports: [SharedModule, RouterModule.forChild(routes)]
})
export class OnboardingModule { }
