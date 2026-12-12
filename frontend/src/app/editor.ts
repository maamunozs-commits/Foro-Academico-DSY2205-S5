import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EstadoForo, mensajeApi } from './estado-foro';
import { Categoria, Tema } from './modelo';
import { conTexto, error, maximoBytes } from './validacion';

@Component({
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './editor.html',
})
export class Editor {
  private readonly router = inject(Router);
  private readonly foro = inject(EstadoForo);
  protected readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id');
  protected readonly existente = signal<Tema | undefined>(undefined);
  protected readonly categorias = signal<Categoria[]>([]);
  protected readonly error = error;
  protected readonly aviso = signal('');
  protected readonly cargando = signal(true);
  protected readonly ocupado = signal(false);
  protected readonly formulario = inject(FormBuilder).nonNullable.group({
    categoriaId: [0, Validators.min(1)],
    titulo: ['', [conTexto, Validators.maxLength(180), maximoBytes(180)]],
    contenido: ['', [conTexto, Validators.maxLength(4000), maximoBytes(4000)]],
  });

  constructor() {
    void this.cargar();
  }

  private async cargar() {
    try {
      this.categorias.set(await this.foro.categorias());
      if (this.id !== null) {
        const id = Number(this.id);
        if (!Number.isSafeInteger(id) || id < 1) return;
        const tema = await this.foro.tema(id);
        if (tema.autorId !== this.foro.cuenta()?.id) return;
        this.existente.set(tema);
        this.formulario.setValue({ categoriaId: tema.categoriaId, titulo: tema.titulo, contenido: tema.contenido });
      }
    } catch (error) {
      this.aviso.set(mensajeApi(error, 'No se pudo cargar el formulario.'));
    } finally {
      this.cargando.set(false);
    }
  }

  async guardar() {
    this.formulario.markAllAsTouched();
    if (this.formulario.invalid || this.cargando() || this.ocupado()) return;
    const datos = this.formulario.getRawValue();
    if (!this.categorias().some(categoria => categoria.id === datos.categoriaId)) {
      this.aviso.set('Selecciona una categoría del foro.');
      return;
    }
    this.ocupado.set(true);
    this.aviso.set('');
    try {
      const tema = await this.foro.publicar(datos, this.existente()?.id);
      await this.router.navigate(['/temas', tema.id]);
    } catch (error) {
      this.aviso.set(mensajeApi(error, 'No se pudo guardar el tema.'));
    } finally {
      this.ocupado.set(false);
    }
  }
}
