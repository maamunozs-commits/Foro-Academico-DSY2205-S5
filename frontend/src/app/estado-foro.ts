import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom, Observable } from 'rxjs';
import { Categoria, Comentario, ContenidoModerable, ContenidoTema, Cuenta, Decision, PaginaTemas, Pedido, Producto, Tema, TipoContenido } from './modelo';

interface Sesion {
  token: string;
  usuario: Cuenta;
}

const claveSesion = 'foro-academico-s8-sesion';
const usuarios = '/api/usuarios';
const temas = '/api/temas';
const moderacion = '/api/moderacion/temas';

export function mensajeApi(error: unknown, alternativa: string) {
  if (error instanceof HttpErrorResponse && error.status > 0 && error.status < 500) {
    const mensaje = error.error?.mensaje;
    if (typeof mensaje === 'string') return mensaje;
  }
  return alternativa;
}

@Injectable({ providedIn: 'root' })
export class EstadoForo {
  private readonly http = inject(HttpClient);
  private readonly identidad = signal<Cuenta | undefined>(undefined);
  private token = sessionStorage.getItem(claveSesion);
  readonly cuenta = this.identidad.asReadonly();

  async restaurar() {
    if (!this.token) return;
    try {
      this.identidad.set(await this.privado(headers => this.http.get<Cuenta>(usuarios + '/actual', { headers })));
    } catch {
      this.salir();
    }
  }

  async ingresar(correo: string, contrasena: string) {
    const sesion = await firstValueFrom(this.http.post<Sesion>('/api/sesiones', { correo: correo.trim(), contrasena }));
    this.token = sesion.token;
    sessionStorage.setItem(claveSesion, sesion.token);
    this.identidad.set(sesion.usuario);
  }

  salir() {
    this.token = null;
    sessionStorage.removeItem(claveSesion);
    this.identidad.set(undefined);
  }

  registrar(nombre: string, correo: string, contrasena: string) {
    return firstValueFrom(this.http.post<Cuenta>(usuarios + '/registro', { nombre: nombre.trim(), correo: correo.trim(), contrasena }));
  }

  solicitarCodigo(correo: string) {
    return firstValueFrom(this.http.post<void>(usuarios + '/recuperacion', { correo: correo.trim() }));
  }

  actualizarClave(correo: string, codigo: string, contrasena: string) {
    return firstValueFrom(this.http.post<void>(usuarios + '/recuperacion/confirmar', { correo: correo.trim(), codigo, contrasena }));
  }

  async actualizarPerfil(id: number, nombre: string, correo: string) {
    const cuenta = await this.privado(headers => this.http.put<Cuenta>(usuarios + '/' + id,
      { nombre: nombre.trim(), correo: correo.trim() }, { headers }));
    this.identidad.set(cuenta);
    return cuenta;
  }

  async eliminarCuenta(id: number) {
    await this.privado(headers => this.http.delete<void>(usuarios + '/' + id, { headers }));
    this.salir();
  }

  categorias() {
    return firstValueFrom(this.http.get<Categoria[]>('/api/categorias'));
  }

  buscar(texto: string, categoriaId: number | null, pagina: number) {
    const params = { texto: texto.trim(), pagina, tamano: 12, ...(categoriaId === null ? {} : { categoriaId }) };
    return this.http.get<PaginaTemas>(temas, { params });
  }

  tema(id: number) {
    return firstValueFrom(this.http.get<Tema>(temas + '/' + id));
  }

  comentarios(id: number) {
    return firstValueFrom(this.http.get<Comentario[]>(temas + '/' + id + '/comentarios'));
  }

  publicar(contenido: ContenidoTema, id?: number) {
    const datos = { ...contenido, titulo: contenido.titulo.trim(), contenido: contenido.contenido.trim() };
    return this.privado(headers => id === undefined
      ? this.http.post<Tema>(temas, datos, { headers })
      : this.http.put<Tema>(temas + '/' + id, datos, { headers }));
  }

  eliminarTema(id: number) {
    return this.privado(headers => this.http.delete<void>(temas + '/' + id, { headers }));
  }

  enviarComentario(temaId: number, texto: string, id?: number) {
    const ruta = temas + '/' + temaId + '/comentarios';
    const datos = { contenido: texto.trim() };
    return this.privado(headers => id === undefined
      ? this.http.post<Comentario>(ruta, datos, { headers })
      : this.http.put<Comentario>(ruta + '/' + id, datos, { headers }));
  }

  eliminarComentario(temaId: number, id: number) {
    return this.privado(headers => this.http.delete<void>(temas + '/' + temaId + '/comentarios/' + id, { headers }));
  }

  contenidoModerable(tipo: TipoContenido, pagina: number) {
    const ruta = tipo === 'Tema' ? moderacion : moderacion + '/comentarios';
    return this.privado(headers => this.http.get<ContenidoModerable[]>(ruta, { headers, params: { pagina } }));
  }

  historial() {
    return this.privado(headers => this.http.get<Decision[]>(moderacion + '/historial', { headers }));
  }

  moderar(item: ContenidoModerable, motivo: string) {
    const ruta = item.temaId === null ? moderacion + '/' + item.id
      : moderacion + '/' + item.temaId + '/comentarios/' + item.id;
    return this.privado(headers => this.http.put<void>(ruta, { oculto: !item.oculto, motivo: motivo.trim() }, { headers }));
  }

  productos() {
    return firstValueFrom(this.http.get<Producto[]>('/api/tienda/productos'));
  }

  comprar(productoId: number, cantidad: number) {
    return this.privado(headers => this.http.post<Pedido>('/api/tienda/pedidos', { productoId, cantidad }, { headers }));
  }

  pedidos(administracion: boolean) {
    const ruta = administracion ? '/api/tienda/administracion/pedidos' : '/api/tienda/pedidos';
    return this.privado(headers => this.http.get<Pedido[]>(ruta, { headers }));
  }

  entregar(id: number) {
    return this.privado(headers => this.http.put<Pedido>('/api/tienda/administracion/pedidos/' + id + '/entregar', {}, { headers }));
  }

  private async privado<T>(enviar: (headers: Record<string, string>) => Observable<T>) {
    const token = this.token;
    if (!token) throw new Error('Se requiere una sesión válida.');
    try {
      return await firstValueFrom(enviar({ Authorization: 'Bearer ' + token }));
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 401 && this.token === token) this.salir();
      throw error;
    }
  }
}
