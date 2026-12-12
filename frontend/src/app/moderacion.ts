import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { EstadoForo, mensajeApi } from './estado-foro';
import { ContenidoModerable, Decision, fechaUtc, TipoContenido } from './modelo';
import { conTexto, error, maximoBytes } from './validacion';

@Component({
  imports: [ReactiveFormsModule, DatePipe],
  templateUrl: './moderacion.html',
})
export class Moderacion {
  private readonly foro = inject(EstadoForo);
  protected readonly lista = signal<TipoContenido>('Tema');
  protected readonly seleccionado = signal<ContenidoModerable | undefined>(undefined);
  protected readonly aviso = signal('');
  protected readonly fallo = signal('');
  protected readonly error = error;
  protected readonly fechaUtc = fechaUtc;
  protected readonly contenido = signal<ContenidoModerable[]>([]);
  protected readonly acciones = signal<Decision[]>([]);
  protected readonly pagina = signal(0);
  protected readonly siguiente = signal(false);
  protected readonly cargando = signal(false);
  protected readonly ocupado = signal(false);
  protected readonly formulario = inject(FormBuilder).nonNullable.group({
    motivo: ['', [conTexto, Validators.maxLength(300), maximoBytes(300)]],
    confirmar: [false, Validators.requiredTrue],
  });

  constructor() {
    void this.cargar(0);
    void this.cargarHistorial();
  }

  seleccionar(item: ContenidoModerable) {
    this.aviso.set('');
    this.fallo.set('');
    this.formulario.reset();
    this.seleccionado.set(item);
  }

  ver(tipo: TipoContenido) {
    if (this.cargando() || this.ocupado()) return;
    this.lista.set(tipo);
    this.seleccionado.set(undefined);
    this.contenido.set([]);
    this.pagina.set(0);
    this.siguiente.set(false);
    return this.cargar(0);
  }

  async cargar(pagina: number) {
    if (this.cargando() || pagina < 0) return;
    this.cargando.set(true);
    this.fallo.set('');
    try {
      const lista = await this.foro.contenidoModerable(this.lista(), pagina);
      this.siguiente.set(lista.length === 25);
      if (lista.length || pagina === 0) {
        this.contenido.set(lista);
        this.pagina.set(pagina);
        this.seleccionado.set(undefined);
      }
    } catch (error) {
      this.fallo.set(mensajeApi(error, 'No se pudo cargar el contenido de moderación.'));
    } finally {
      this.cargando.set(false);
    }
  }

  private async cargarHistorial() {
    try {
      this.acciones.set(await this.foro.historial());
    } catch (error) {
      this.fallo.set(mensajeApi(error, 'No se pudo recuperar el historial de decisiones.'));
    }
  }

  async aplicar() {
    this.formulario.markAllAsTouched();
    const item = this.seleccionado();
    if (this.formulario.invalid || !item || this.ocupado() || this.cargando()) return;
    this.ocupado.set(true);
    this.fallo.set('');
    try {
      await this.foro.moderar(item, this.formulario.controls.motivo.value);
      this.contenido.update(lista => lista.map(actual => actual.id === item.id ? { ...actual, oculto: !item.oculto } : actual));
      this.aviso.set(item.oculto ? 'Contenido restituido.' : 'Contenido ocultado.');
      this.seleccionado.set(undefined);
      this.formulario.reset();
      await this.cargarHistorial();
    } catch (error) {
      this.fallo.set(mensajeApi(error, 'No se pudo aplicar la decisión.'));
    } finally {
      this.ocupado.set(false);
    }
  }
}
