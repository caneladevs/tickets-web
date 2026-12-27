import { OpcionSelect } from '../../../shared/models/api-response.model';
import { PerfilApi } from '../../../shared/models/sesion.model';

/** Domicilio del comprador tal como viene en `auth/profile` (gest_domicilio + localidad). */
export interface DomicilioPerfil {
  id?: number;
  uuid?: string;
  calle: string;
  numero?: number | null;
  piso?: string | null;
  dpto?: string | null;
  id_localidad: number;
  localidad?: {
    id: number;
    nombre: string;
    id_provincia?: number | null;
    id_departamento?: number | null;
  } | null;
}

/** `records` de `GET auth/profile`: el perfil del núcleo más `domicilio`. */
export interface PerfilCompleto extends PerfilApi {
  domicilio?: DomicilioPerfil | null;
}

/** Cuerpo de `PATCH auth/profile`. */
export interface ActualizarPerfilDto {
  nombre: string;
  apellido: string;
  documento: string;
  celular?: string | null;
  domicilio?: {
    calle: string;
    numero?: number | null;
    piso?: string | null;
    dpto?: string | null;
    id_localidad: number;
  } | null;
}

/** Opción de `GET geo-localidad/select` (filtrable por provincia). */
export interface LocalidadOpcion extends OpcionSelect<number> {
  id_provincia?: number | null;
}

/** La compra del comprador es el modelo compartido con el checkout (`shared/models/compra.model.ts`). */
export type {
  VentaWeb,
  VentaWebUbicacion as UbicacionVentaWeb,
  VentaWebPago as PagoVentaWeb,
} from '../../../shared/models/compra.model';
