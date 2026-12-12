import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, of, switchMap, timer } from 'rxjs';
import { EstadoForo, mensajeApi } from './estado-foro';
import { Categoria, estiloCategoria, fechaUtc } from './modelo';

@Component({
  imports: [DatePipe, RouterLink],
  templateUrl: './portada.html',
})
export class Portada {
  private readonly foro = inject(EstadoForo);
  protected readonly categorias = signal<Categoria[]>([]);
  protected readonly consulta = signal({ texto: '', categoria: null as number | null, pagina: 0 });
  protected readonly avisoCategorias = signal('');
  protected readonly estilo = estiloCategoria;
  protected readonly fechaUtc = fechaUtc;
  protected readonly listado = toSignal(toObservable(this.consulta).pipe(
    switchMap(({ texto, categoria, pagina }) => timer(200).pipe(
      switchMap(() => this.foro.buscar(texto, categoria, pagina)),
      catchError(error => of({ error: mensajeApi(error, 'No se pudieron cargar los temas.') })),
    )),
  ));

  constructor() {
    void this.foro.categorias().then(categorias => this.categorias.set(categorias),
      error => this.avisoCategorias.set(mensajeApi(error, 'No se pudieron cargar las categorías.')));
  }

  buscar(texto: string) {
    this.consulta.update(consulta => ({ ...consulta, texto, pagina: 0 }));
  }

  filtrar(categoria: number | null) {
    this.consulta.update(consulta => ({ ...consulta, categoria, pagina: 0 }));
  }

  paginar(pagina: number) {
    this.consulta.update(consulta => ({ ...consulta, pagina }));
  }

  limpiar() {
    this.consulta.set({ texto: '', categoria: null, pagina: 0 });
  }
}
