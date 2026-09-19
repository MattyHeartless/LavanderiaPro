
import { AfterViewInit, Component, ElementRef, NgZone, ViewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService, RegisterRequest } from '../services/auth.service';
import { FormsModule } from '@angular/forms';
import { NotificationService } from '../shared/notification.service';
import { environment } from '../../environments/environment';

interface GoogleCredentialResponse {
  credential: string;
}

interface GoogleIdentityApi {
  accounts: {
    id: {
      initialize: (configuration: {
        client_id: string;
        callback: (response: GoogleCredentialResponse) => void;
        auto_select?: boolean;
      }) => void;
      renderButton: (parent: HTMLElement, options: Record<string, string | number>) => void;
    };
  };
}

declare global {
  interface Window {
    google?: GoogleIdentityApi;
  }
}

@Component({
  selector: 'app-register',
  imports: [RouterLink,FormsModule],
   standalone: true,
  templateUrl: './register.component.html',
  styleUrl: './register.component.css'
})
export class RegisterComponent implements AfterViewInit {
    @ViewChild('googleSignUpButton') googleSignUpButton?: ElementRef<HTMLDivElement>;

    readonly minPasswordLength = 10;
    readonly googleClientId = environment.googleClientId;
    showPassword = false;
    googleLoading = false;

     model: RegisterRequest = {
        email: '',
        password: '',
        fullName: '',
        phoneNumber: ''
    };
    loading = false;
    errorMessage = '';

  constructor(
    private authService: AuthService,
    private router: Router,
    private notifications: NotificationService,
    private zone: NgZone
  ) {}

  ngAfterViewInit(): void {
    if (!this.googleClientId || !this.googleSignUpButton) {
      return;
    }

    this.loadGoogleIdentityService()
      .then(() => {
        window.google?.accounts.id.initialize({
          client_id: this.googleClientId,
          callback: (response) => this.zone.run(() => this.registerWithGoogle(response))
        });

        const buttonContainer = this.googleSignUpButton!.nativeElement;
        const availableWidth = buttonContainer.parentElement?.clientWidth ?? 400;

        window.google?.accounts.id.renderButton(buttonContainer, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: 'signup_with',
          shape: 'rectangular',
          width: Math.min(400, Math.floor(availableWidth))
        });
      })
      .catch(() => {
        this.errorMessage = 'No fue posible cargar el registro con Google.';
      });
  }

  get passwordChecks() {
    const password = this.model.password ?? '';

    return [
      {
        label: `Mínimo ${this.minPasswordLength} caracteres`,
        passed: password.length >= this.minPasswordLength
      },
      {
        label: 'Al menos una mayúscula',
        passed: /[A-Z]/.test(password)
      },
      {
        label: 'Al menos una minúscula',
        passed: /[a-z]/.test(password)
      },
      {
        label: 'Al menos un número',
        passed: /\d/.test(password)
      },
      {
        label: 'Al menos un caracter especial',
        passed: /[^A-Za-z0-9]/.test(password)
      }
    ];
  }

  get isPasswordValid() {
    return this.passwordChecks.every((rule) => rule.passed);
  }

  togglePassword() {
    this.showPassword = !this.showPassword;
  }

  private registerWithGoogle(response: GoogleCredentialResponse): void {
    if (!response.credential) {
      this.errorMessage = 'Google no proporcionó una credencial válida.';
      return;
    }

    this.googleLoading = true;
    this.errorMessage = '';

    this.authService.loginWithGoogle({ credential: response.credential }).subscribe({
      next: (loginResponse) => {
        this.authService.setStoredUserSession(loginResponse, true);
        this.notifications.success('Cuenta creada. Bienvenido.');
        this.router.navigate(['/new-recollection']);
      },
      error: (error) => {
        this.errorMessage = error?.error?.message ?? 'No fue posible crear tu cuenta con Google.';
        this.notifications.error(error, this.errorMessage);
        this.googleLoading = false;
      }
    });
  }

  private loadGoogleIdentityService(): Promise<void> {
    if (window.google?.accounts?.id) {
      return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
      const existingScript = document.getElementById('google-identity-services');
      if (existingScript) {
        existingScript.addEventListener('load', () => resolve(), { once: true });
        existingScript.addEventListener('error', () => reject(), { once: true });
        return;
      }

      const script = document.createElement('script');
      script.id = 'google-identity-services';
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => reject();
      document.head.appendChild(script);
    });
  }

   register() {
    if (!this.isPasswordValid) {
      this.errorMessage = 'La contraseña no cumple con los requisitos mínimos.';
      return;
    }

    this.loading = true;
    this.errorMessage = '';

    this.authService.register(this.model).subscribe({
      next: () => {
        this.notifications.success('Cuenta creada. Ya puedes iniciar sesión.');
        this.router.navigate(['/login']);
      },
      error: err => {
        this.errorMessage = err?.error?.message ?? 'Error al registrar usuario';
        this.notifications.error(err, 'No fue posible crear tu cuenta.');
        this.loading = false;
      }
    });
  }
}
