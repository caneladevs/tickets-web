/** Registro de una cuenta de comprador (`POST auth/registro`). */
export interface RegistroDto {
  email: string;
  pass: string;
  nombre: string;
  apellido: string;
  documento: string;
  celular?: string;
  recaptchaToken?: string;
}

/** `records` de `auth/login-web` y `auth/login-externo`. */
export interface DatosLoginWeb {
  usuario: { id: number; uuid: string; email: string };
  /** `false`: la web tiene que pedir el código antes de dejar comprar. */
  emailVerificado: boolean;
  /** Solo en login con Google: cuenta recién creada (sin documento, pedir completar perfil). */
  nuevo?: boolean;
}

/** `records` de `auth/check-session`. Nunca responde 401. */
export interface EstadoSesion {
  isAuthenticated: boolean;
  hasToken: boolean;
  esAdmin: boolean;
}

/** `records` de `auth/profile` (el mismo registro que `GET auth-usuario/:uuid`), lo que usa la web. */
export interface PerfilApi {
  id: number;
  uuid: string;
  email: string;
  celular?: string | null;
  email_verificado_at?: string | null;
  persona?: {
    uuid?: string;
    email?: string | null;
    telefono?: string | null;
    personaFisica?: {
      nombre?: string | null;
      apellido?: string | null;
      documento?: string | null;
    } | null;
  } | null;
  [extra: string]: unknown;
}
