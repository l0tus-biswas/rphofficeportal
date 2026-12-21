import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { UserManagementComponent } from './user-management/user-management.component';
import { HierarchyComponent } from './hierarchy/hierarchy.component';
import { TrainingManagementComponent } from './training-management/training-management.component';
import { TrainingFolderNodeComponent } from './training-management/training-folder-node.component';
import { CouponManagementComponent } from './coupon-management/coupon-management.component';
import { SystemConfigComponent } from './system-config/system-config.component';
import { AdminPaymentManagementComponent } from './admin-payment-management/admin-payment-management.component';
import { IncomePaidApprovalsComponent } from './income-paid-approvals/income-paid-approvals.component';
import { CarriersComponent } from './carriers/carriers.component';
import { ProductManagementComponent } from './product-management/product-management.component';
import { BrandingComponent } from './branding/branding.component';
import { AdminApaListComponent } from './admin-apa-list/admin-apa-list.component';
import { AdminApaDetailComponent } from './admin-apa-detail/admin-apa-detail.component';
import { BroadcastManagementComponent } from './broadcast-management/broadcast-management.component';
import { CarrierAppointmentsComponent } from './carrier-appointments/carrier-appointments.component';
import { CommissionStatementsComponent } from './commission-statements/commission-statements.component';
import { OnboardingDocTypesComponent } from './onboarding-doc-types/onboarding-doc-types.component';
import { AdminOnboardingListComponent } from './onboarding-management/admin-onboarding-list/admin-onboarding-list.component';
import { AdminOnboardingDetailComponent } from './onboarding-management/admin-onboarding-detail/admin-onboarding-detail.component';
import { AcaManagementComponent } from './aca-management/aca-management.component';
import { VistaprintConfigComponent } from './vistaprint-config/vistaprint-config.component';
import { TemplateDesignerComponent } from './template-designer/template-designer.component';
import { PrintfulOrdersComponent } from './printful-orders/printful-orders.component';
import { PromotionLevelsComponent } from './promotion-levels/promotion-levels.component';
import { WelcomeMessageComponent } from './welcome-message/welcome-message.component';
import { SystemMonitoringComponent } from './system-monitoring/system-monitoring.component';
import { AuthGuard } from '../../guards/auth.guard';

const routes: Routes = [
  { path: 'users', component: UserManagementComponent, canActivate: [AuthGuard], data: { roles: ['admin'] } },
  { path: 'hierarchy', component: HierarchyComponent, canActivate: [AuthGuard], data: { roles: ['admin'] } },
  { path: 'training', component: TrainingManagementComponent, canActivate: [AuthGuard], data: { roles: ['admin'] } },
  { path: 'coupons', component: CouponManagementComponent, canActivate: [AuthGuard], data: { roles: ['admin'] } },
  { path: 'config', component: SystemConfigComponent, canActivate: [AuthGuard], data: { roles: ['admin'] } },
  { path: 'welcome-message', component: WelcomeMessageComponent, canActivate: [AuthGuard], data: { roles: ['admin'] } },
  { path: 'carriers', component: CarriersComponent, canActivate: [AuthGuard], data: { roles: ['admin'] } },
  { path: 'products', component: ProductManagementComponent, canActivate: [AuthGuard], data: { roles: ['admin'] } },
  { path: 'branding', component: BrandingComponent, canActivate: [AuthGuard], data: { roles: ['admin'] } },
  { path: 'payments', component: AdminPaymentManagementComponent, canActivate: [AuthGuard], data: { roles: ['admin'] } },
  { path: 'apa-applications', component: AdminApaListComponent, canActivate: [AuthGuard], data: { roles: ['admin'] } },
  { path: 'apa-applications/:id', component: AdminApaDetailComponent, canActivate: [AuthGuard], data: { roles: ['admin'] } },
  { path: 'carrier-appointments', component: CarrierAppointmentsComponent, canActivate: [AuthGuard], data: { roles: ['admin'] } },
  { path: 'commission-statements', component: CommissionStatementsComponent, canActivate: [AuthGuard], data: { roles: ['admin'] } },
  { path: 'onboarding-doc-types', component: OnboardingDocTypesComponent, canActivate: [AuthGuard], data: { roles: ['admin'] } },
  { path: 'onboarding', component: AdminOnboardingListComponent, canActivate: [AuthGuard], data: { roles: ['admin'] } },
  { path: 'onboarding/:userId', component: AdminOnboardingDetailComponent, canActivate: [AuthGuard], data: { roles: ['admin'] } },
  { path: 'aca-management', component: AcaManagementComponent, canActivate: [AuthGuard], data: { roles: ['admin'] } },
  { path: 'vistaprint-config', component: VistaprintConfigComponent, canActivate: [AuthGuard], data: { roles: ['admin'] } },
  { path: 'printful-orders', component: PrintfulOrdersComponent, canActivate: [AuthGuard], data: { roles: ['admin'] } },
  { path: 'promotion-levels', component: PromotionLevelsComponent, canActivate: [AuthGuard], data: { roles: ['admin'] } },
  { path: 'broadcasts', component: BroadcastManagementComponent, canActivate: [AuthGuard], data: { roles: ['admin'] } },
  { path: 'monitoring', component: SystemMonitoringComponent, canActivate: [AuthGuard], data: { roles: ['admin'] } },
  { path: 'income-paid-approvals', component: IncomePaidApprovalsComponent, canActivate: [AuthGuard], data: { roles: ['admin'] } }
];

/** Lazy-loaded: only downloaded when one of its routes is first visited. */
@NgModule({
  declarations: [
    UserManagementComponent,
    HierarchyComponent,
    TrainingManagementComponent,
    TrainingFolderNodeComponent,
    CouponManagementComponent,
    SystemConfigComponent,
    AdminPaymentManagementComponent,
    IncomePaidApprovalsComponent,
    CarriersComponent,
    ProductManagementComponent,
    BrandingComponent,
    AdminApaListComponent,
    AdminApaDetailComponent,
    BroadcastManagementComponent,
    CarrierAppointmentsComponent,
    CommissionStatementsComponent,
    OnboardingDocTypesComponent,
    AdminOnboardingListComponent,
    AdminOnboardingDetailComponent,
    AcaManagementComponent,
    VistaprintConfigComponent,
    TemplateDesignerComponent,
    PrintfulOrdersComponent,
    PromotionLevelsComponent,
    WelcomeMessageComponent,
    SystemMonitoringComponent
  ],
  imports: [SharedModule, RouterModule.forChild(routes)]
})
export class AdminModule { }
