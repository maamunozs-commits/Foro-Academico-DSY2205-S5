import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, from, map, of, switchMap, tap } from 'rxjs';
import { EstadoForo, mensajeApi } from './estado-foro';
import { Comentario, estiloCategoria, fechaUtc, Tema } from './modelo';
import { conTexto, error, maximoBytes } from './validacion';

@Component({
  imports: [RouterLink, DatePipe, ReactiveFormsModule],
  templateUrl: './detalle.html',
})
export class Detalle {
  private readonly ruta = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly foro = inject(EstadoForo);
  protected readonly tema = signal<Tema | undefined>(undefined);
  protected readonly categoria = computed(() => estiloCategoria(this.tema()?.categoria ?? ''));
  protected readonly comentarios = signal<Comentario[]>([]);
  protected readonly editando = signal<number | undefined>(undefined);
  protected readonly eliminar = signal<number | undefined>(undefined);
  protected readonly borrarTema = signal(false);
  protected readonly estado = signal('');
  protected readonly aviso = signal('');
  protected readonly cargando = signal(true);
  protected readonly ocupado = signal(false);
  protected readonly comentario = new FormControl('', { nonNullable: true, validators: [conTexto, Validators.maxLength(2000), maximoBytes(2000)] });
  protected readonly error = error;
  protected readonly fechaUtc = fechaUtc;

  constructor() {
    this.ruta.paramMap.pipe(
      tap(() => {
        this.cargando.set(true);
        this.aviso.set('');
        this.estado.set('');
        this.tema.set(undefined);
        this.eliminar.set(undefined);
        this.borrarTema.set(false);
        this.cancelar();
      }),
      map(parametros => Number(parametros.get('id'))),
      switchMap(id => Number.isSafeInteger(id) && id > 0
        ? from(Promise.all([this.foro.tema(id), this.foro.comentarios(id)]))
            .pipe(catchError(error => {
              this.aviso.set(mensajeApi(error, 'No se pudo cargar el tema.'));
              return of(undefined);
            }))
        : of(undefined)),
      takeUntilDestroyed(),
    ).subscribe(datos => {
      this.cargando.set(false);
      if (datos) {
        this.tema.set(datos[0]);
        this.comentarios.set(datos[1]);
      }
    });
  }

  editar(item: Comentario) {
    this.estado.set('');
    this.editando.set(item.id);
    this.comentario.setValue(item.contenido);
  }

  cancelar() {
    this.editando.set(undefined);
    this.comentario.reset();
  }

  enviar() {
    this.comentario.markAsTouched();
    const tema = this.tema();
    if (this.comentario.invalid || !tema) return;
    return this.operar(async () => {
      const id = this.editando();
      const guardado = await this.foro.enviarComentario(tema.id, this.comentario.value, id);
      if (this.tema()?.id !== tema.id) return;
      this.comentarios.update(lista => id === undefined ? [...lista, guardado] : lista.map(item => item.id === id ? guardado : item));
      this.cancelar();
      this.estado.set(id === undefined ? 'Comentario publicado.' : 'Comentario actualizado.');
    });
  }

  confirmar(item: Comentario) {
    return this.operar(async () => {
      await this.foro.eliminarComentario(item.temaId, item.id);
      if (this.tema()?.id !== item.temaId) return;
      this.comentarios.update(lista => lista.filter(comentario => comentario.id !== item.id));
      if (this.editando() === item.id) this.cancelar();
      this.eliminar.set(undefined);
      this.estado.set('Comentario eliminado.');
    });
  }

  confirmarTema() {
    const tema = this.tema();
    if (!tema || !this.borrarTema()) return;
    return this.operar(async () => {
      await this.foro.eliminarTema(tema.id);
      if (this.tema()?.id === tema.id) await this.router.navigateByUrl('/');
    });
  }

  private async operar(accion: () => Promise<void>) {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.aviso.set('');
    this.estado.set('');
    try {
      await accion();
    } catch (error) {
      this.aviso.set(mensajeApi(error, 'No se pudo completar la operación.'));
    } finally {
      this.ocupado.set(false);
    }
  }
}
