import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { HttpClientModule, HTTP_INTERCEPTORS } from '@angular/common/http';
import { QuillModule } from 'ngx-quill';

import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { SharedModule } from './shared/shared.module';
import { FeedbackHostComponent } from './ui/feedback-host.component';
import { CommandPaletteComponent } from './ui/command-palette.component';
import { AuthInterceptor } from './interceptors/auth.interceptor';
import { PaymentInterceptor } from './interceptors/payment.interceptor';

// Components
import { LoginComponent } from './components/login/login.component';
import { ApplyComponent } from './components/apply/apply.component';
import { DashboardComponent } from './components/dashboard/dashboard.component';
import { ProfileComponent } from './components/profile/profile.component';
import { RecruitsComponent } from './components/recruits/recruits.component';
import { DownlineComponent } from './components/downline/downline.component';
import { NavbarComponent } from './components/shared/navbar/navbar.component';
import { SidebarComponent } from './components/shared/sidebar/sidebar.component';
import { ForgotPasswordComponent } from './components/forgot-password/forgot-password.component';
import { ResetPasswordComponent } from './components/reset-password/reset-password.component';
import { LicensingComponent } from './components/licensing/licensing.component';
import { ProductionComponent } from './components/production/production.component';
import { IncomePaidComponent } from './components/production/income-paid/income-paid.component';
import { RankingComponent } from './components/production/ranking/ranking.component';
import { SupportComponent } from './components/support/support.component';
import { SignApaComponent } from './components/sign-apa/sign-apa.component';
import { TranslationComponent } from './components/user/translation.component';
import { NotificationsComponent } from './components/user/notifications.component';
import { BroadcastsComponent } from './components/broadcasts/broadcasts.component';
import { BroadcastPopupComponent } from './components/shared/broadcast-popup/broadcast-popup.component';
import { ApplicationSuccessComponent } from './components/apply/application-success.component';
import { AgentCarriersComponent } from './components/carriers/agent-carriers/agent-carriers.component';
import { CommissionsComponent } from './components/commissions/commissions/commissions.component';
import { DocumentHubComponent } from './components/document-hub/document-hub.component';
import { NextStepsChecklistComponent } from './components/dashboard/next-steps-checklist/next-steps-checklist.component';
import { AcaTrackerComponent } from './components/dashboard/aca-tracker/aca-tracker.component';
import { BusinessCardsComponent } from './components/business-cards/business-cards.component';
import { PromotionTrackerComponent } from './components/dashboard/promotion-tracker/promotion-tracker.component';
import { MyTeamComponent } from './components/my-team/my-team.component';
import { ExamfxProgressComponent } from './components/examfx-progress/examfx-progress.component';
import { QuotesApplicationsComponent } from './components/ipipeline/quotes-applications/quotes-applications.component';
import { IpipelineAdminComponent } from './components/ipipeline/ipipeline-admin/ipipeline-admin.component';
import { NotFoundComponent } from './components/not-found/not-found.component';

// Pipes
import { StripHtmlPipe, RichTextPipe } from './pipes/rich-text.pipe';

@NgModule({
  declarations: [
    AppComponent,
    FeedbackHostComponent,
    CommandPaletteComponent,
    LoginComponent,
    ApplyComponent,
    DashboardComponent,
    ProfileComponent,
    RecruitsComponent,
    DownlineComponent,
    NavbarComponent,
    SidebarComponent,
    ForgotPasswordComponent,
    ResetPasswordComponent,
    LicensingComponent,
    ProductionComponent,
    IncomePaidComponent,
    RankingComponent,
    SupportComponent,
    SignApaComponent,
    TranslationComponent,
    NotificationsComponent,
    BroadcastsComponent,
    BroadcastPopupComponent,
    AgentCarriersComponent,
    CommissionsComponent,
    DocumentHubComponent,
    NextStepsChecklistComponent,
    AcaTrackerComponent,
    BusinessCardsComponent,
    PromotionTrackerComponent,
    MyTeamComponent,
    ExamfxProgressComponent,
    QuotesApplicationsComponent,
    IpipelineAdminComponent,
    NotFoundComponent
  ],
  imports: [
    BrowserModule,
    SharedModule,
    AppRoutingModule,
    HttpClientModule,
    ApplicationSuccessComponent,
    QuillModule.forRoot()
  ],
  providers: [
    {
      provide: HTTP_INTERCEPTORS,
      useClass: AuthInterceptor,
      multi: true
    },
    {
      provide: HTTP_INTERCEPTORS,
      useClass: PaymentInterceptor,
      multi: true
    }
  ],
  bootstrap: [AppComponent]
})
export class AppModule { }
