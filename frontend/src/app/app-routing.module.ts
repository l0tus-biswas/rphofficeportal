import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { SelectivePreloadStrategy } from './guards/selective-preload.strategy';
import { AuthGuard } from './guards/auth.guard';
import { LoginComponent } from './components/login/login.component';
import { ApplyComponent } from './components/apply/apply.component';
import { DashboardComponent } from './components/dashboard/dashboard.component';
import { ProfileComponent } from './components/profile/profile.component';
import { RecruitsComponent } from './components/recruits/recruits.component';
import { DownlineComponent } from './components/downline/downline.component';
import { TrainingComponent } from './components/training/training.component';
import { ForgotPasswordComponent } from './components/forgot-password/forgot-password.component';
import { ResetPasswordComponent } from './components/reset-password/reset-password.component';
import { LicensingComponent } from './components/licensing/licensing.component';
import { ProductionComponent } from './components/production/production.component';
import { IncomePaidComponent } from './components/production/income-paid/income-paid.component';
import { RankingComponent } from './components/production/ranking/ranking.component';
import { SignApaComponent } from './components/sign-apa/sign-apa.component';
import { TranslationComponent } from './components/user/translation.component';
import { NotificationsComponent } from './components/user/notifications.component';
import { BroadcastsComponent } from './components/broadcasts/broadcasts.component';
import { ApplicationSuccessComponent } from './components/apply/application-success.component';
import { AgentCarriersComponent } from './components/carriers/agent-carriers/agent-carriers.component';
import { CommissionsComponent } from './components/commissions/commissions/commissions.component';
import { DocumentHubComponent } from './components/document-hub/document-hub.component';
import { BusinessCardsComponent } from './components/business-cards/business-cards.component';
import { MyTeamComponent } from './components/my-team/my-team.component';
import { ExamfxProgressComponent } from './components/examfx-progress/examfx-progress.component';
import { QuotesApplicationsComponent } from './components/ipipeline/quotes-applications/quotes-applications.component';
import { IpipelineAdminComponent } from './components/ipipeline/ipipeline-admin/ipipeline-admin.component';
import { IpipelineAdminGuard } from './guards/ipipeline-admin.guard';
import { NotFoundComponent } from './components/not-found/not-found.component';
import { SupportComponent } from './components/support/support.component';
import { LoginRedirectGuard } from './guards/login-redirect.guard';

const routes: Routes = [
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  { path: 'login', component: LoginComponent, canActivate: [LoginRedirectGuard] },
  { path: 'apply', component: ApplyComponent },
  { path: 'application-success', component: ApplicationSuccessComponent },
  { path: 'forgot-password', component: ForgotPasswordComponent },
  { path: 'reset-password', component: ResetPasswordComponent },
  { 
    path: 'dashboard', 
    component: DashboardComponent, 
    canActivate: [AuthGuard] 
  },
  { 
    path: 'profile', 
    component: ProfileComponent, 
    canActivate: [AuthGuard] 
  },
  { 
    path: 'translation', 
    component: TranslationComponent, 
    canActivate: [AuthGuard] 
  },
  { 
    path: 'notifications', 
    component: NotificationsComponent, 
    canActivate: [AuthGuard] 
  },
  {
    path: 'broadcasts',
    component: BroadcastsComponent,
    canActivate: [AuthGuard]
  },
  { 
    path: 'recruits', 
    component: RecruitsComponent, 
    canActivate: [AuthGuard],
    data: { roles: ['agent', 'admin'] }
  },
  { 
    path: 'downline', 
    component: DownlineComponent, 
    canActivate: [AuthGuard],
    data: { roles: ['agent', 'admin'] }
  },
  { 
    path: 'my-team', 
    component: MyTeamComponent, 
    canActivate: [AuthGuard],
    data: { roles: ['agent', 'admin'] }
  },
  { 
    path: 'training', 
    component: TrainingComponent, 
    canActivate: [AuthGuard] 
  },
  { 
    path: 'licensing', 
    component: LicensingComponent, 
    canActivate: [AuthGuard]
  },
  {
    path: 'production',
    component: ProductionComponent,
    canActivate: [AuthGuard]
  },
  {
    path: 'production/income-paid',
    component: IncomePaidComponent,
    canActivate: [AuthGuard]
  },
  {
    path: 'production/ranking',
    component: RankingComponent,
    canActivate: [AuthGuard]
  },
  { 
    path: 'sign-apa', 
    component: SignApaComponent
    // No auth - public signature page
  },
  // TIER 3 — Agent routes
  {
    path: 'carriers',
    component: AgentCarriersComponent,
    canActivate: [AuthGuard]
  },
  {
    path: 'commissions',
    component: CommissionsComponent,
    canActivate: [AuthGuard]
  },
  {
    path: 'document-hub',
    component: DocumentHubComponent,
    canActivate: [AuthGuard]
  },
  // TIER 3 — Admin routes
  // TIER 4 — ACA Client Volume
  // TASK 025 — Printful Business Cards
  {
    path: 'business-cards',
    component: BusinessCardsComponent,
    canActivate: [AuthGuard]
  },
  // Backend promotion_eligible notifications link to /admin/user-management; the real route is admin/users
  { path: 'admin/user-management', redirectTo: 'admin/users', pathMatch: 'full' },
  // TASK 022 — Promotion Levels Admin Config
  // Admin Licensing Overview
  {
    path: 'admin/licensing',
    component: LicensingComponent,
    canActivate: [AuthGuard],
    data: { roles: ['admin'] }
  },
  // Admin ExamFX Management (CSV upload, manage agents)
  {
    path: 'admin/examfx',
    component: ExamfxProgressComponent,
    canActivate: [AuthGuard],
    data: { roles: ['admin'] }
  },
  // Agent ExamFX Progress (own + downline view)
  {
    path: 'examfx-progress',
    component: ExamfxProgressComponent,
    canActivate: [AuthGuard]
  },
  {
    path: 'quotes-applications',
    component: QuotesApplicationsComponent,
    canActivate: [AuthGuard],
    data: { roles: ['agent', 'admin'] }
  },
  {
    path: 'ipipeline-admin',
    component: IpipelineAdminComponent,
    canActivate: [AuthGuard, IpipelineAdminGuard]
  },
  {
    path: 'support',
    component: SupportComponent,
    canActivate: [AuthGuard]
  },
  // Lazy-loaded feature areas (own bundles)
  { path: 'admin', loadChildren: () => import('./components/admin/admin.module').then(m => m.AdminModule) },
  { path: '', data: { preload: true }, loadChildren: () => import('./components/onboarding/onboarding.module').then(m => m.OnboardingModule) },
  { path: '', data: { preload: true }, loadChildren: () => import('./components/payment/payment.module').then(m => m.PaymentModule) },
  { path: '**', component: NotFoundComponent }
];

@NgModule({
  imports: [RouterModule.forRoot(routes, { preloadingStrategy: SelectivePreloadStrategy })],
  exports: [RouterModule]
})
export class AppRoutingModule { }
