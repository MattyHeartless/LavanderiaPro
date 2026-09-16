import { Component } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService, ChangePasswordRequest, UpdateRequest } from '../../services/auth.service';
import { FormsModule } from '@angular/forms';
import { UtilService } from '../../shared/util';
import { NotificationService } from '../../shared/notification.service';
import { AccountMenuComponent } from '../../shared/account-menu/account-menu.component';

@Component({
  selector: 'app-profile',
  imports: [RouterLink, FormsModule, AccountMenuComponent],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.css'
})
export class ProfileComponent {
  readonly minPasswordLength = 10;
  isSaving = false;
  isChangingPassword = false;
  isMobileMenuOpen = false;
  showCurrentPassword = false;
  showNewPassword = false;
  isNewPasswordFocused = false;
  isPhoneRequired = false;
  passwordErrorMessage = '';
  model: UpdateRequest = {
    id: '',
    email: '',
    fullName: '',
    phoneNumber: ''
  };

  passwordModel : ChangePasswordRequest = {
    currentPassword: '',
    newPassword: ''
  };
  public user_session: any = null;

  constructor(
     private authService: AuthService,
    private router: Router,
    private route: ActivatedRoute,
    public util: UtilService,
    private notifications: NotificationService
  ) {}

  
  ngOnInit() {
    this.isPhoneRequired = this.route.snapshot.queryParamMap.get('requiredField') === 'phone';
    this.loadUserData();
  }

  get newPasswordChecks() {
    const password = this.passwordModel.newPassword ?? '';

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

  get isNewPasswordValid() {
    return this.newPasswordChecks.every((rule) => rule.passed);
  }

  get isPasswordChangeRequested() {
    return !!this.passwordModel.currentPassword || !!this.passwordModel.newPassword;
  }

  get canSubmitPasswordChange() {
    return !!this.passwordModel.currentPassword && !!this.passwordModel.newPassword && this.isNewPasswordValid;
  }

  get canChangePassword() {
    return this.user_session?.authenticationProvider === 'Password';
  }

  toggleCurrentPassword() {
    this.showCurrentPassword = !this.showCurrentPassword;
  }

  toggleNewPassword() {
    this.showNewPassword = !this.showNewPassword;
  }

  onNewPasswordFocus() {
    this.isNewPasswordFocused = true;
  }

  onNewPasswordBlur() {
    this.isNewPasswordFocused = false;
  }

  toggleMobileMenu() {
    this.isMobileMenuOpen = !this.isMobileMenuOpen;
  }

  closeMobileMenu() {
    this.isMobileMenuOpen = false;
  }

  loadUserData() {
    const data = this.authService.getStoredUserSession();
    
    if (data) {
      try {
        this.user_session = data;
        this.model.fullName = this.user_session.fullName;
        this.model.email = this.user_session.email;
        this.model.phoneNumber = this.user_session.phoneNumber;
        this.model.id = this.user_session.id;
        console.log('Datos cargados:', this.model);
      } catch (error) {
        console.error('Error al recuperar la sesión del usuario', error);
      }
    }

    this.authService.getCurrentUser().subscribe({
      next: (user) => {
        this.user_session = { ...this.user_session, ...user };
        this.model.fullName = user.fullName;
        this.model.email = user.email;
        this.model.phoneNumber = user.phoneNumber;
        this.model.id = user.id ?? this.model.id;
      },
      error: (error) => console.error('No fue posible actualizar el tipo de acceso de la cuenta', error)
    });
  }

  updateUserData() {
    if (this.isPhoneRequired && !this.hasValidPhone(this.model.phoneNumber)) {
      this.notifications.warning('Captura un celular válido de 10 dígitos para recibir actualizaciones de tu pedido.');
      return;
    }

    this.isSaving = true;
    this.authService.update(this.model).subscribe({
      next: (response) => {
         this.isSaving = false;
        this.user_session = { ...this.user_session, ...response };
        console.log('Usuario actualizado:', response);
       this.isPhoneRequired = false;
       this.notifications.success('Tus datos se actualizaron correctamente.');
      },
      error: (error) => {
        this.isSaving = false;
        console.error('Error al actualizar usuario:', error);
        this.notifications.error(error, 'No fue posible actualizar tus datos.');
      }
    });
  }

  changePassword() {
    if (!this.canChangePassword || this.isChangingPassword) {
      return;
    }

    if (!this.canSubmitPasswordChange) {
      this.passwordErrorMessage = 'Para cambiar la contraseña, captura la actual y una nueva contraseña válida.';
      this.notifications.warning(this.passwordErrorMessage);
      return;
    }

    this.passwordErrorMessage = '';
    this.isChangingPassword = true;
    this.authService.changePassword(this.passwordModel).subscribe({
      next: () => {
        this.passwordModel = { currentPassword: '', newPassword: '' };
        this.isChangingPassword = false;
        this.notifications.success('Tu contraseña se actualizó correctamente.');
      },
      error: (error) => {
        this.isChangingPassword = false;
        this.notifications.error(error, 'No fue posible cambiar la contraseña.');
      }
    });
  }

  private hasValidPhone(phoneNumber?: string): boolean {
    const digits = (phoneNumber ?? '').replace(/\D/g, '');
    const localNumber = digits.startsWith('52') && digits.length === 12 ? digits.slice(2) : digits;
    return /^[1-9]\d{9}$/.test(localNumber);
  }
}
