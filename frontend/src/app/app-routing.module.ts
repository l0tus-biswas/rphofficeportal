import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AuthGuard } from './guards/auth.guard';
import { LoginComponent } from './components/login/login.component';
import { ApplyComponent } from './components/apply/apply.component';
import { DashboardComponent } from './components/dashboard/dashboard.component';
import { ProfileComponent } from './components/profile/profile.component';
import { RecruitsComponent } from './components/recruits/recruits.component';
import { DownlineComponent } from './components/downline/downline.component';
import { TrainingComponent } from './components/training/training.component';
import { UserManagementComponent } from './components/admin/user-management/user-management.component';
import { HierarchyComponent } from './components/admin/hierarchy/hierarchy.component';
import { TrainingManagementComponent } from './components/admin/training-management/training-management.component';
import { CouponManagementComponent } from './components/admin/coupon-management/coupon-management.component';
import { ForgotPasswordComponent } from './components/forgot-password/forgot-password.component';
import { ResetPasswordComponent } from './components/reset-password/reset-password.component';
import { OnboardingUploadComponent } from './components/onboarding/onboarding-upload/onboarding-upload.component';
import { OnboardingStatusComponent } from './components/onboarding/onboarding-status/onboarding-status.component';
import { ApaApplicationEditComponent } from './components/onboarding/apa-application-edit/apa-application-edit.component';
import { SystemConfigComponent } from './components/admin/system-config/system-config.component';
import { OneTimePaymentComponent } from './components/payment/one-time-payment/one-time-payment.component';
import { SubscriptionPaymentComponent } from './components/payment/subscription-payment/subscription-payment.component';
import { PaymentSuccessComponent as ApaPaymentSuccessComponent } from './components/payment/payment-success.component';
import { UserTransactionsComponent } from './components/user/user-transactions/user-transactions.component';
import { AdminPaymentManagementComponent } from './components/admin/admin-payment-management/admin-payment-management.component';
import { LicensingComponent } from './components/licensing/licensing.component';
import { ProductionComponent } from './components/production/production.component';
import { IncomePaidComponent } from './components/production/income-paid/income-paid.component';
import { RankingComponent } from './components/production/ranking/ranking.component';
import { CarriersComponent } from './components/admin/carriers/carriers.component';
import { ProductManagementComponent } from './components/admin/product-management/product-management.component';
import { BrandingComponent } from './components/admin/branding/branding.component';
import { SignApaComponent } from './components/sign-apa/sign-apa.component';
import { ApaPaymentComponent } from './components/payment/apa-payment.component';
import { AdminApaListComponent } from './components/admin/admin-apa-list/admin-apa-list.component';
import { AdminApaDetailComponent } from './components/admin/admin-apa-detail/admin-apa-detail.component';
import { TranslationComponent } from './components/user/translation.component';
import { NotificationsComponent } from './components/user/notifications.component';
import { BroadcastsComponent } from './components/broadcasts/broadcasts.component';
import { BroadcastManagementComponent } from './components/admin/broadcast-management/broadcast-management.component';
import { ApplicationSuccessComponent } from './components/apply/application-success.component';
import { AgentCarriersComponent } from './components/carriers/agent-carriers/agent-carriers.component';
import { CarrierAppointmentsComponent } from './components/admin/carrier-appointments/carrier-appointments.component';
import { CommissionsComponent } from './components/commissions/commissions/commissions.component';
import { CommissionStatementsComponent } from './components/admin/commission-statements/commission-statements.component';
import { OnboardingHubComponent } from './components/onboarding/onboarding-hub/onboarding-hub.component';
import { DocumentHubComponent } from './components/document-hub/document-hub.component';
import { OnboardingDocTypesComponent } from './components/admin/onboarding-doc-types/onboarding-doc-types.component';
import { AdminOnboardingListComponent } from './components/admin/onboarding-management/admin-onboarding-list/admin-onboarding-list.component';
import { AdminOnboardingDetailComponent } from './components/admin/onboarding-management/admin-onboarding-detail/admin-onboarding-detail.component';
import { AcaManagementComponent } from './components/admin/aca-management/aca-management.component';
import { BusinessCardsComponent } from './components/business-cards/business-cards.component';
import { VistaprintConfigComponent } from './components/admin/vistaprint-config/vistaprint-config.component';
import { PrintfulOrdersComponent } from './components/admin/printful-orders/printful-orders.component';
import { PromotionLevelsComponent } from './components/admin/promotion-levels/promotion-levels.component';
import { MyTeamComponent } from './components/my-team/my-team.component';
import { ExamfxProgressComponent } from './components/examfx-progress/examfx-progress.component';
import { WelcomeMessageComponent } from './components/admin/welcome-message/welcome-message.component';
import { QuotesApplicationsComponent } from './components/ipipeline/quotes-applications/quotes-applications.component';
import { IpipelineAdminComponent } from './components/ipipeline/ipipeline-admin/ipipeline-admin.component';
import { IpipelineAdminGuard } from './guards/ipipeline-admin.guard';
import { SystemMonitoringComponent } from './components/admin/system-monitoring/system-monitoring.component';
import { NotFoundComponent } from './components/not-found/not-found.component';
import { SupportComponent } from './components/support/support.component';
import { IncomePaidApprovalsComponent } from './components/admin/income-paid-approvals/income-paid-approvals.component';
import { LoginRedirectGuard } from './guards/login-redirect.guard';

const routes: Routes = [
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  { path: 'login', component: LoginComponent, canActivate: [LoginRedirectGuard] },
  { path: 'apply', component: ApplyComponent },
  { path: 'application-success', component: ApplicationSuccessComponent },
  { path: 'payment-success', component: ApaPaymentSuccessComponent },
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
    path: 'onboarding-upload', 
    component: OnboardingUploadComponent, 
    canActivate: [AuthGuard],
    data: { roles: ['agent', 'admin'] }
  },
  {
    path: 'onboarding',
    component: OnboardingStatusComponent,
    canActivate: [AuthGuard],
    data: { roles: ['agent', 'admin'] }
  },
  {
    path: 'onboarding/edit',
    component: ApaApplicationEditComponent,
    canActivate: [AuthGuard],
    data: { roles: ['agent', 'admin'] }
  },
  { 
    path: 'admin/users', 
    component: UserManagementComponent, 
    canActivate: [AuthGuard],
    data: { roles: ['admin'] }
  },
  { 
    path: 'admin/hierarchy', 
    component: HierarchyComponent, 
    canActivate: [AuthGuard],
    data: { roles: ['admin'] }
  },
  { 
    path: 'admin/training', 
    component: TrainingManagementComponent, 
    canActivate: [AuthGuard],
    data: { roles: ['admin'] }
  },
  { 
    path: 'admin/coupons', 
    component: CouponManagementComponent, 
    canActivate: [AuthGuard],
    data: { roles: ['admin'] }
  },
  { 
    path: 'admin/config', 
    component: SystemConfigComponent, 
    canActivate: [AuthGuard],
    data: { roles: ['admin'] }
  },
  { 
    path: 'admin/welcome-message', 
    component: WelcomeMessageComponent, 
    canActivate: [AuthGuard],
    data: { roles: ['admin'] }
  },
  { 
    path: 'admin/carriers', 
    component: CarriersComponent, 
    canActivate: [AuthGuard],
    data: { roles: ['admin'] }
  },
  { 
    path: 'admin/products', 
    component: ProductManagementComponent, 
    canActivate: [AuthGuard],
    data: { roles: ['admin'] }
  },
  { 
    path: 'admin/branding', 
    component: BrandingComponent, 
    canActivate: [AuthGuard],
    data: { roles: ['admin'] }
  },
  { 
    path: 'admin/payments', 
    component: AdminPaymentManagementComponent, 
    canActivate: [AuthGuard],
    data: { roles: ['admin'] }
  },
  { 
    path: 'one-time-payment', 
    component: OneTimePaymentComponent,
    canActivate: [AuthGuard]
  },
  { 
    path: 'subscription-payment', 
    component: SubscriptionPaymentComponent, 
    canActivate: [AuthGuard]
  },
  { 
    path: 'transactions', 
    component: UserTransactionsComponent, 
    canActivate: [AuthGuard]
  },
  { 
    path: 'sign-apa', 
    component: SignApaComponent
    // No auth - public signature page
  },
  { 
    path: 'apa-payment', 
    component: ApaPaymentComponent
    // No auth - public payment page
  },
  { 
    path: 'admin/apa-applications', 
    component: AdminApaListComponent, 
    canActivate: [AuthGuard],
    data: { roles: ['admin'] }
  },
  { 
    path: 'admin/apa-applications/:id', 
    component: AdminApaDetailComponent, 
    canActivate: [AuthGuard],
    data: { roles: ['admin'] }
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
    path: 'onboarding-hub',
    component: OnboardingHubComponent,
    canActivate: [AuthGuard]
  },
  {
    path: 'document-hub',
    component: DocumentHubComponent,
    canActivate: [AuthGuard]
  },
  // TIER 3 — Admin routes
  {
    path: 'admin/carrier-appointments',
    component: CarrierAppointmentsComponent,
    canActivate: [AuthGuard],
    data: { roles: ['admin'] }
  },
  {
    path: 'admin/commission-statements',
    component: CommissionStatementsComponent,
    canActivate: [AuthGuard],
    data: { roles: ['admin'] }
  },
  {
    path: 'admin/onboarding-doc-types',
    component: OnboardingDocTypesComponent,
    canActivate: [AuthGuard],
    data: { roles: ['admin'] }
  },
  {
    path: 'admin/onboarding',
    component: AdminOnboardingListComponent,
    canActivate: [AuthGuard],
    data: { roles: ['admin'] }
  },
  {
    path: 'admin/onboarding/:userId',
    component: AdminOnboardingDetailComponent,
    canActivate: [AuthGuard],
    data: { roles: ['admin'] }
  },
  // TIER 4 — ACA Client Volume
  {
    path: 'admin/aca-management',
    component: AcaManagementComponent,
    canActivate: [AuthGuard],
    data: { roles: ['admin'] }
  },
  // TASK 025 — Printful Business Cards
  {
    path: 'business-cards',
    component: BusinessCardsComponent,
    canActivate: [AuthGuard]
  },
  {
    path: 'admin/vistaprint-config',
    component: VistaprintConfigComponent,
    canActivate: [AuthGuard],
    data: { roles: ['admin'] }
  },
  {
    path: 'admin/printful-orders',
    component: PrintfulOrdersComponent,
    canActivate: [AuthGuard],
    data: { roles: ['admin'] }
  },
  // Backend promotion_eligible notifications link to /admin/user-management; the real route is admin/users
  { path: 'admin/user-management', redirectTo: 'admin/users', pathMatch: 'full' },
  // TASK 022 — Promotion Levels Admin Config
  {
    path: 'admin/promotion-levels',
    component: PromotionLevelsComponent,
    canActivate: [AuthGuard],
    data: { roles: ['admin'] }
  },
  {
    path: 'admin/broadcasts',
    component: BroadcastManagementComponent,
    canActivate: [AuthGuard],
    data: { roles: ['admin'] }
  },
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
    path: 'admin/monitoring',
    component: SystemMonitoringComponent,
    canActivate: [AuthGuard],
    data: { roles: ['admin'] }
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
  {
    path: 'admin/income-paid-approvals',
    component: IncomePaidApprovalsComponent,
    canActivate: [AuthGuard],
    data: { roles: ['admin'] }
  },
  { path: '**', component: NotFoundComponent }
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule { }
