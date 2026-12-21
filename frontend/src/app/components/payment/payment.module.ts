import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { OneTimePaymentComponent } from './one-time-payment/one-time-payment.component';
import { SubscriptionPaymentComponent } from './subscription-payment/subscription-payment.component';
import { PaymentSuccessComponent } from './payment-success/payment-success.component';
import { PaymentSuccessComponent as ApaPaymentSuccessComponent } from './payment-success.component';
import { UserTransactionsComponent } from '../user/user-transactions/user-transactions.component';
import { ApaPaymentComponent } from './apa-payment.component';
import { AuthGuard } from '../../guards/auth.guard';

const routes: Routes = [
  { path: 'apa-payment', component: ApaPaymentComponent }, // public: no auth
  { path: 'payment-success', component: ApaPaymentSuccessComponent },
  { path: 'one-time-payment', component: OneTimePaymentComponent, canActivate: [AuthGuard] },
  { path: 'subscription-payment', component: SubscriptionPaymentComponent, canActivate: [AuthGuard] },
  { path: 'transactions', component: UserTransactionsComponent, canActivate: [AuthGuard] }
];

/** Lazy-loaded: only downloaded when one of its routes is first visited. */
@NgModule({
  declarations: [
    OneTimePaymentComponent,
    SubscriptionPaymentComponent,
    PaymentSuccessComponent,
    ApaPaymentSuccessComponent,
    UserTransactionsComponent,
    ApaPaymentComponent
  ],
  imports: [SharedModule, RouterModule.forChild(routes)]
})
export class PaymentModule { }
