import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { Message } from 'primeng/message';
import { SkeletonModule } from 'primeng/skeleton';
import { TagModule } from 'primeng/tag';
import { LISTA_ESPERA_ESTADOS } from '../../../../common/globals';
import { ListaEsperaWeb } from '../../../shared/models/lista-espera.model';
import { AuthService } from '../../../shared/services/auth.service';
import { ListaEsperaService } from '../../../shared/services/lista-espera.service';
import { SeoService } from '../../../shared/services/seo.service';

/**
 * Mis listas de espera: las anotaciones vigentes del comprador (en espera o avisado), con su
 * puesto en la cola o el plazo del aviso, y la opción de quitarse.
 */
@Component({
  selector: 'app-lista-espera',
  imports: [RouterLink, ButtonModule, TagModule, SkeletonModule, Message],
  templateUrl: './lista-espera.component.html',
  styleUrl: './lista-espera.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ListaEsperaComponent {
  private readonly listaEsperaService = inject(ListaEsperaService);
  private readonly auth = inject(AuthService);
  private readonly confirmation = inject(ConfirmationService);
  private readonly messages = inject(MessageService);
  private readonly seo = inject(SeoService);

  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly listas = signal<ListaEsperaWeb[]>([]);
  /** uuid de la anotación que se está dando de baja. */
  protected readonly quitando = signal<string | null>(null);

  protected readonly AVISADO = LISTA_ESPERA_ESTADOS.AVISADO;

  constructor() {
    this.seo.pagina('Mis listas de espera', 'Las secciones agotadas en las que pediste aviso.');
    this.cargar();
  }

  private cargar() {
    this.listaEsperaService.mias().subscribe({
      next: (res) => {
        this.cargando.set(false);
        if (res.status !== 'success') {
          this.error.set(res.message);
          return;
        }
        this.listas.set(res.records ?? []);
      },
      error: (err: unknown) => {
        this.cargando.set(false);
        this.error.set(this.auth.mensajeError(err, 'No pudimos cargar tus listas de espera.'));
      },
    });
  }

  protected quitar(l: ListaEsperaWeb) {
    this.confirmation.confirm({
      header: 'Salir de la lista de espera',
      message: `Dejás de esperar lugares en ${l.seccionString} para ${l.eventoString}. Si te arrepentís, vas a tener que anotarte de nuevo y pasás al final de la cola.`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Sí, quitarme',
      rejectLabel: 'Volver',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => this.confirmarBaja(l.uuid),
    });
  }

  private confirmarBaja(uuid: string) {
    this.quitando.set(uuid);
    this.listaEsperaService.baja(uuid).subscribe({
      next: (res) => {
        this.quitando.set(null);
        if (res.status !== 'success') {
          this.messages.add({
            severity: 'warn',
            summary: 'No pudimos quitarte',
            detail: res.message,
          });
          return;
        }
        this.listas.update((lista) => lista.filter((l) => l.uuid !== uuid));
        this.messages.add({
          severity: 'info',
          summary: 'Listo',
          detail: res.message || 'Te quitamos de la lista de espera.',
          life: 4000,
        });
      },
      error: (err: unknown) => {
        this.quitando.set(null);
        this.messages.add({
          severity: 'error',
          summary: 'No pudimos quitarte',
          detail: this.auth.mensajeError(err, 'Probá de nuevo en unos segundos.'),
        });
      },
    });
  }
}
