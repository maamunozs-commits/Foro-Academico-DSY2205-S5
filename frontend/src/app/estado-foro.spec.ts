import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { EstadoForo, mensajeApi } from './estado-foro';
import { ContenidoModerable, Cuenta } from './modelo';

const usuario: Cuenta = { id: 7, nombre: 'Ada', correo: 'ada@foro.test', rol: 'USUARIO' };
const sesion = 'foro-academico-s8-sesion';

describe('Estado del foro y contratos HTTP', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    sessionStorage.removeItem(sesion);
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    sessionStorage.removeItem(sesion);
  });

  async function autenticar(foro: EstadoForo) {
    const ingreso = foro.ingresar(' ada@foro.test ', 'ClaveForo2026!');
    const solicitud = http.expectOne({ method: 'POST', url: '/api/sesiones' });
    expect(solicitud.request.body).toEqual({ correo: usuario.correo, contrasena: 'ClaveForo2026!' });
    solicitud.flush({ usuario, token: 'sesion-prueba' });
    await ingreso;
    expect(foro.cuenta()).toEqual(usuario);
  }

  function aceptar(url: string, metodo: string, respuesta: object | null, cuerpo?: object) {
    const solicitud = http.expectOne({ url, method: metodo });
    expect(solicitud.request.headers.get('Authorization')).toBe('Bearer sesion-prueba');
    if (cuerpo) expect(solicitud.request.body).toEqual(cuerpo);
    solicitud.flush(respuesta);
  }

  it('restaura la sesión y permite cerrarla sin persistir la contraseña', async () => {
    sessionStorage.setItem(sesion, 'sesion-prueba');
    const foro = TestBed.inject(EstadoForo);
    const restaurada = foro.restaurar();
    aceptar('/api/usuarios/actual', 'GET', usuario);
    await restaurada;
    expect(foro.cuenta()).toEqual(usuario);
    foro.salir();
    expect(foro.cuenta()).toBeUndefined();
    expect(sessionStorage.getItem(sesion)).toBeNull();
    await foro.restaurar();
    http.expectNone('/api/usuarios/actual');
    await expectAsync(foro.historial()).toBeRejected();
  });

  it('limpia la sesión local cuando el servidor rechaza la restauración', async () => {
    sessionStorage.setItem(sesion, 'sesion-prueba');
    const foro = TestBed.inject(EstadoForo);
    const restaurada = foro.restaurar();
    http.expectOne('/api/usuarios/actual').flush({}, { status: 401, statusText: 'Unauthorized' });
    await restaurada;
    expect(sessionStorage.getItem(sesion)).toBeNull();
    expect(foro.cuenta()).toBeUndefined();
  });

  it('registra, solicita recuperación y confirma el cambio por la API de usuarios', async () => {
    const foro = TestBed.inject(EstadoForo);
    const registro = foro.registrar(' Ada ', ' ada@foro.test ', 'ClaveForo2026!');
    const solicitud = http.expectOne({ method: 'POST', url: '/api/usuarios/registro' });
    expect(solicitud.request.body).toEqual({ nombre: 'Ada', correo: usuario.correo, contrasena: 'ClaveForo2026!' });
    solicitud.flush(usuario);
    await expectAsync(registro).toBeResolvedTo(usuario);
    const codigo = foro.solicitarCodigo(usuario.correo);
    http.expectOne('/api/usuarios/recuperacion').flush(null, { status: 202, statusText: 'Accepted' });
    await codigo;
    const confirmacion = foro.actualizarClave(usuario.correo, '042137', 'ClaveNueva2026!');
    const cambio = http.expectOne('/api/usuarios/recuperacion/confirmar');
    expect(cambio.request.body.codigo).toBe('042137');
    cambio.flush(null, { status: 204, statusText: 'No Content' });
    await confirmacion;
  });

  it('modifica y elimina su usuario con autorización', async () => {
    const foro = TestBed.inject(EstadoForo);
    await autenticar(foro);
    const perfil = foro.actualizarPerfil(7, ' Ada Vega ', usuario.correo);
    aceptar('/api/usuarios/7', 'PUT', { ...usuario, nombre: 'Ada Vega' }, { nombre: 'Ada Vega', correo: usuario.correo });
    await perfil;
    expect(foro.cuenta()?.nombre).toBe('Ada Vega');
    const borrado = foro.eliminarCuenta(7);
    aceptar('/api/usuarios/7', 'DELETE', null);
    await borrado;
    expect(foro.cuenta()).toBeUndefined();
  });

  it('consulta categorías, páginas, tema y comentarios sin credenciales', async () => {
    const foro = TestBed.inject(EstadoForo);
    const categorias = foro.categorias();
    const solicitud = http.expectOne('/api/categorias');
    expect(solicitud.request.headers.has('Authorization')).toBeFalse();
    solicitud.flush([]);
    await expectAsync(categorias).toBeResolvedTo([]);
    foro.buscar(' Java ', 2, 1).subscribe();
    const filtrada = http.expectOne(request => request.url === '/api/temas');
    expect(filtrada.request.params.get('texto')).toBe('Java');
    expect(filtrada.request.params.get('categoriaId')).toBe('2');
    expect(filtrada.request.params.get('pagina')).toBe('1');
    filtrada.flush({});
    foro.buscar('', null, 0).subscribe();
    const general = http.expectOne(request => request.url === '/api/temas');
    expect(general.request.params.has('categoriaId')).toBeFalse();
    general.flush({});
    const detalle = foro.tema(8);
    http.expectOne('/api/temas/8').flush({ id: 8 });
    expect((await detalle).id).toBe(8);
    const comentarios = foro.comentarios(8);
    http.expectOne('/api/temas/8/comentarios').flush([]);
    await comentarios;
  });

  it('realiza altas, cambios y eliminaciones de temas y comentarios', async () => {
    const foro = TestBed.inject(EstadoForo);
    await autenticar(foro);
    const datos = { categoriaId: 2, titulo: ' Una pregunta ', contenido: ' Texto ' };
    const cuerpo = { categoriaId: 2, titulo: 'Una pregunta', contenido: 'Texto' };
    const tema = foro.publicar(datos);
    aceptar('/api/temas', 'POST', { id: 8 }, cuerpo);
    expect((await tema).id).toBe(8);
    const cambio = foro.publicar(datos, 8);
    aceptar('/api/temas/8', 'PUT', { id: 8 }, cuerpo);
    await cambio;
    const comentario = foro.enviarComentario(8, ' Una respuesta ');
    aceptar('/api/temas/8/comentarios', 'POST', { id: 9 }, { contenido: 'Una respuesta' });
    expect((await comentario).id).toBe(9);
    const cambioComentario = foro.enviarComentario(8, ' Cambio ', 9);
    aceptar('/api/temas/8/comentarios/9', 'PUT', { id: 9 }, { contenido: 'Cambio' });
    await cambioComentario;
    const borradoComentario = foro.eliminarComentario(8, 9);
    aceptar('/api/temas/8/comentarios/9', 'DELETE', null);
    await borradoComentario;
    const borrado = foro.eliminarTema(8);
    aceptar('/api/temas/8', 'DELETE', null);
    await borrado;
  });

  it('consulta y modera temas y comentarios a través del tercer servicio', async () => {
    const foro = TestBed.inject(EstadoForo);
    await autenticar(foro);
    const raiz = '/api/moderacion/temas';
    const item: ContenidoModerable = { id: 8, temaId: null, texto: 'Tema', autor: 'Ada', oculto: false };
    const temas = foro.contenidoModerable('Tema', 0);
    aceptar(raiz + '?pagina=0', 'GET', [item]);
    await temas;
    const comentarios = foro.contenidoModerable('Comentario', 1);
    aceptar(raiz + '/comentarios?pagina=1', 'GET', []);
    await comentarios;
    const historial = foro.historial();
    aceptar(raiz + '/historial', 'GET', []);
    await historial;
    const ocultar = foro.moderar(item, ' Fuera de tema ');
    aceptar(raiz + '/8', 'PUT', null, { oculto: true, motivo: 'Fuera de tema' });
    await ocultar;
    const restaurar = foro.moderar({ ...item, id: 9, temaId: 8, oculto: true }, 'Revisado');
    aceptar(raiz + '/8/comentarios/9', 'PUT', null, { oculto: false, motivo: 'Revisado' });
    await restaurar;
  });

  it('distingue errores recuperables y cierra una sesión caducada', async () => {
    const foro = TestBed.inject(EstadoForo);
    await autenticar(foro);
    const rechazado = foro.historial();
    http.expectOne('/api/moderacion/temas/historial').flush({ mensaje: 'Sin permisos' }, { status: 403, statusText: 'Forbidden' });
    await expectAsync(rechazado).toBeRejected();
    expect(foro.cuenta()).toEqual(usuario);
    const vencido = foro.historial();
    http.expectOne('/api/moderacion/temas/historial').flush({}, { status: 401, statusText: 'Unauthorized' });
    await expectAsync(vencido).toBeRejected();
    expect(foro.cuenta()).toBeUndefined();
    expect(mensajeApi(new HttpErrorResponse({ status: 409, error: { mensaje: 'Duplicado' } }), 'Fallo')).toBe('Duplicado');
    expect(mensajeApi(new HttpErrorResponse({ status: 400 }), 'Fallo')).toBe('Fallo');
    expect(mensajeApi(new HttpErrorResponse({ status: 500, error: { mensaje: 'Detalle interno' } }), 'Fallo')).toBe('Fallo');
    expect(mensajeApi(new Error(), 'Fallo')).toBe('Fallo');
  });

  it('consume las APIs de catálogo y pedidos con autenticación', async () => {
    const foro = TestBed.inject(EstadoForo);
    const catalogo = foro.productos();
    http.expectOne('/api/tienda/productos').flush([]);
    await catalogo;
    await autenticar(foro);
    const compra = foro.comprar(1, 2);
    aceptar('/api/tienda/pedidos', 'POST', {}, {productoId: 1, cantidad: 2});
    await compra;
    const propios = foro.pedidos(false);
    aceptar('/api/tienda/pedidos', 'GET', []);
    await propios;
    const todos = foro.pedidos(true);
    aceptar('/api/tienda/administracion/pedidos', 'GET', []);
    await todos;
    const entrega = foro.entregar(2);
    aceptar('/api/tienda/administracion/pedidos/2/entregar', 'PUT', {}, {});
    await entrega;
  });
});
