import { AbstractControl, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';

/** Misma regla que `RegistroDto` / `ChangePassDto` del backend: 8 a 100 caracteres. */
export const VALIDADORES_CLAVE = [
  Validators.required,
  Validators.minLength(8),
  Validators.maxLength(100),
];

/** Documento argentino sin puntos: 6 a 10 dígitos (regla de `RegistroDto`). */
export const VALIDADORES_DOCUMENTO = [Validators.required, Validators.pattern(/^\d{6,10}$/)];

/** Código de verificación de 6 dígitos. */
export const VALIDADORES_CODIGO = [Validators.required, Validators.pattern(/^\d{6}$/)];

/** Error `distintas` en el grupo cuando `pass` y `confirmar` no coinciden. */
export function clavesIguales(pass = 'pass', confirmar = 'confirmar'): ValidatorFn {
  return (grupo: AbstractControl): ValidationErrors | null => {
    const a = grupo.get(pass)?.value;
    const b = grupo.get(confirmar)?.value;
    return a && b && a !== b ? { distintas: true } : null;
  };
}
