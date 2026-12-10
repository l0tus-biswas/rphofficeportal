import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { PublicService } from '../../services/public.service';
import { BrandingService, BrandingConfig } from '../../services/branding.service';

@Component({
  selector: 'app-forgot-password',
  templateUrl: './forgot-password.component.html',
  styleUrls: ['../apply/public-shell.css', './forgot-password.component.css']
})
export class ForgotPasswordComponent implements OnInit {
  forgotPasswordForm!: FormGroup;
  branding: BrandingConfig = { appName: 'RHP Office', appLogo: null };
  logoFailed = false;
  loading = false;
  success = false;
  error = '';
  successMessage = '';

  constructor(
    private fb: FormBuilder,
    private publicService: PublicService,
    private brandingService: BrandingService
  ) {}

  ngOnInit(): void {
    this.branding = this.brandingService.getCurrentBranding();
    this.brandingService.branding$.subscribe(b => this.branding = b);
    this.forgotPasswordForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]]
    });
  }

  onSubmit(): void {
    if (this.forgotPasswordForm.invalid) {
      this.forgotPasswordForm.markAllAsTouched();
      return;
    }

    this.loading = true;
    this.error = '';
    this.success = false;

    this.publicService.forgotPassword(this.forgotPasswordForm.value.email).subscribe({
      next: (response) => {
        this.success = true;
        this.successMessage = response.message || 'Password reset link sent to your email';
        this.loading = false;
        this.forgotPasswordForm.reset();
      },
      error: (error) => {
        this.error = error.error?.message || 'Failed to send reset email. Please try again.';
        this.loading = false;
      }
    });
  }

  isFieldInvalid(fieldName: string): boolean {
    const field = this.forgotPasswordForm.get(fieldName);
    return !!(field && field.invalid && field.touched);
  }
}
