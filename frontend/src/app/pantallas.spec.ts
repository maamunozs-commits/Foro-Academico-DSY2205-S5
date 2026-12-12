import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { Aplicacion } from './aplicacion';
import { PaginaCuenta } from './cuenta';
import { Detalle } from './detalle';
import { Editor } from './editor';
import { EstadoForo } from './estado-foro';
import { Moderacion } from './moderacion';
import { Portada } from './portada';
import { rutas } from './rutas';
import { Comentario, ContenidoModerable, Cuenta, Tema } from './modelo';

const usuario: Cuenta = { id: 7, nombre: 'Ada', correo: 'ada@foro.test', rol: 'USUARIO' };
const admin: Cuenta = { ...usuario, rol: 'ADMINISTRADOR' };
const tema: Tema = {
  id: 10, titulo: 'Foro de prueba', contenido: 'Contenido de prueba', categoriaId: 2, categoria: 'Bases de datos',
  autorId: 7, autorNombre: 'Ada', fechaCreacion: '2026-12-12T12:00:00', cantidadComentarios: 1,
};
const categoria = { id: 2, nombre: 'Bases de datos', descripcion: 'Oracle' };
const comentario: Comentario = {
  id: 8, temaId: 10, contenido: 'Comentario pendiente', autorId: 7, autorNombre: 'Ada', fechaCreacion: tema.fechaCreacion,
};
const moderable: ContenidoModerable = { id: 10, temaId: null, texto: tema.titulo, autor: 'Ada', oculto: false };
const clave = 'ForoSeguro2026!';

describe('Pantallas del Foro Académico', () => {
  let foro: jasmine.SpyObj<EstadoForo>;
  let router: jasmine.SpyObj<Router>;
  let cuenta = signal<Cuenta | undefined>(undefined);
  let parametros = new BehaviorSubject(convertToParamMap({ id: '10' }));
  let snapshot: { data: { modo: string }; paramMap: ReturnType<typeof convertToParamMap>; queryParamMap: ReturnType<typeof convertToParamMap> };

  beforeEach(() => {
    cuenta = signal<Cuenta | undefined>(usuario);
    parametros = new BehaviorSubject(convertToParamMap({ id: '10' }));
    snapshot = { data: { modo: 'ingresar' }, paramMap: parametros.value, queryParamMap: convertToParamMap({}) };
    foro = jasmine.createSpyObj<EstadoForo>('EstadoForo', [
      'ingresar', 'registrar', 'salir', 'solicitarCodigo', 'actualizarClave', 'actualizarPerfil', 'eliminarCuenta',
      'categorias', 'buscar', 'tema', 'comentarios', 'publicar', 'eliminarTema', 'enviarComentario',
      'eliminarComentario', 'contenidoModerable', 'historial', 'moderar',
    ], { cuenta: cuenta.asReadonly() });
    foro.categorias.and.resolveTo([categoria]);
    foro.tema.and.resolveTo(tema);
    foro.comentarios.and.resolveTo([comentario]);
    foro.publicar.and.resolveTo(tema);
    foro.enviarComentario.and.resolveTo(comentario);
    foro.actualizarPerfil.and.resolveTo({ ...usuario, nombre: 'Ada Vega' });
    foro.contenidoModerable.and.resolveTo([moderable]);
    foro.historial.and.resolveTo([]);
    foro.buscar.and.returnValue(of({ contenido: [tema], pagina: 0, totalPaginas: 1, totalElementos: 1 }));
    router = jasmine.createSpyObj<Router>('Router', ['navigate', 'navigateByUrl', 'createUrlTree']);
    router.navigate.and.resolveTo(true);
    router.navigateByUrl.and.resolveTo(true);
    router.createUrlTree.and.returnValue(new UrlTree());
    TestBed.configureTestingModule({ providers: [
      { provide: EstadoForo, useValue: foro },
      { provide: Router, useValue: router },
      { provide: ActivatedRoute, useValue: { snapshot, paramMap: parametros } },
    ] });
  });

  const abrir = <T>(pantalla: new () => T) => TestBed.runInInjectionContext(() => new pantalla());
  const esperar = () => new Promise<void>(resolve => setTimeout(resolve, 0));

  it('protege la navegación por sesión y privilegios', async () => {
    const actual = { url: '/publicar' } as RouterStateSnapshot;
    const protegida = rutas.find(ruta => ruta.path === 'publicar')!;
    const privilegiada = rutas.find(ruta => ruta.path === 'moderacion')!;
    const activar = (ruta: typeof protegida) => TestBed.runInInjectionContext(() => {
      const guardia = ruta.canActivate![0] as (a: unknown, b: RouterStateSnapshot) => unknown;
      return guardia({}, actual);
    });
    expect(activar(protegida)).toBeTrue();
    expect(activar(privilegiada)).toBeInstanceOf(UrlTree);
    expect(router.createUrlTree).toHaveBeenCalledWith(['/']);
    cuenta.set(admin);
    expect(activar(privilegiada)).toBeTrue();
    cuenta.set(undefined);
    expect(activar(protegida)).toBeInstanceOf(UrlTree);
    expect(activar(privilegiada)).toBeInstanceOf(UrlTree);
    expect(router.createUrlTree).toHaveBeenCalledWith(['/ingresar'], { queryParams: { volver: actual.url } });
    for (const ruta of rutas.filter(elemento => elemento.loadComponent)) {
      expect(await ruta.loadComponent!()).toBeDefined();
    }
    abrir(Aplicacion).salir();
    expect(foro.salir).toHaveBeenCalled();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/');
  });

  it('procesa credenciales válidas y vuelve a la ruta solicitada', async () => {
    snapshot.queryParamMap = convertToParamMap({ volver: '/publicar' });
    const pagina = abrir(PaginaCuenta);
    await pagina.iniciar();
    expect(foro.ingresar).not.toHaveBeenCalled();
    pagina.rellenar('USUARIO');
    await pagina.iniciar();
    expect(foro.ingresar).toHaveBeenCalledWith('diego.rojas@foro.cl', 'ForoAcademico2026!');
    expect(router.navigateByUrl).toHaveBeenCalledWith('/publicar');
    snapshot.queryParamMap = convertToParamMap({ volver: '//otro.test' });
    pagina.rellenar('ADMINISTRADOR');
    await pagina.iniciar();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/');
    snapshot.queryParamMap = convertToParamMap({});
    await pagina.iniciar();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/');
    foro.ingresar.and.rejectWith(new HttpErrorResponse({ status: 401, error: { mensaje: 'Credenciales incorrectas' } }));
    await pagina.iniciar();
    expect(pagina['mensaje']()).toBe('Credenciales incorrectas');
  });

  it('registra usuarios y separa un fallo de acceso posterior de un fallo de registro', async () => {
    snapshot.data.modo = 'registro';
    const pagina = abrir(PaginaCuenta);
    await pagina.crear();
    expect(foro.registrar).not.toHaveBeenCalled();
    pagina['registro'].setValue({ nombre: usuario.nombre, correo: usuario.correo, clave, confirmacion: clave });
    foro.registrar.and.resolveTo(usuario);
    await pagina.crear();
    expect(foro.registrar).toHaveBeenCalledWith(usuario.nombre, usuario.correo, clave);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/');
    foro.ingresar.and.rejectWith(new Error('Fallo temporal'));
    await pagina.crear();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/ingresar');
    foro.registrar.and.rejectWith(new Error('Fallo temporal'));
    await pagina.crear();
    expect(pagina['mensaje']()).toBe('No se pudo registrar la cuenta.');
  });

  it('valida el código y guarda la contraseña recuperada por correo', async () => {
    snapshot.data.modo = 'recuperar';
    const pagina = abrir(PaginaCuenta);
    await pagina.generarCodigo();
    expect(foro.solicitarCodigo).not.toHaveBeenCalled();
    pagina['recuperar'].setValue({ correo: usuario.correo });
    foro.solicitarCodigo.and.rejectWith(new Error('Sin conexión'));
    await pagina.generarCodigo();
    expect(pagina['mensaje']()).toBe('No se pudo solicitar el código.');
    foro.solicitarCodigo.and.resolveTo();
    await pagina.generarCodigo();
    expect(pagina['correoRecuperacion']()).toBe(usuario.correo);
    await pagina.guardarClave();
    expect(foro.actualizarClave).not.toHaveBeenCalled();
    pagina['cambio'].setValue({ codigo: '062154', clave, confirmacion: clave });
    await pagina.guardarClave();
    expect(foro.actualizarClave).toHaveBeenCalledWith(usuario.correo, '062154', clave);
    expect(pagina['aviso']()).toContain('Contraseña actualizada');
    pagina['cambio'].setValue({ codigo: '062154', clave, confirmacion: clave });
    await pagina.guardarClave();
    expect(foro.actualizarClave).toHaveBeenCalledTimes(1);
  });

  it('modifica el perfil y solo elimina la cuenta tras confirmar', async () => {
    snapshot.data.modo = 'perfil';
    const pagina = abrir(PaginaCuenta);
    expect(pagina['perfil'].value.nombre).toBe(usuario.nombre);
    await pagina.eliminarCuenta();
    expect(foro.eliminarCuenta).not.toHaveBeenCalled();
    cuenta.set(undefined);
    await pagina.guardarPerfil();
    expect(foro.actualizarPerfil).not.toHaveBeenCalled();
    cuenta.set(usuario);
    pagina['perfil'].controls.nombre.setValue(' ');
    await pagina.guardarPerfil();
    expect(foro.actualizarPerfil).not.toHaveBeenCalled();
    pagina['perfil'].controls.nombre.setValue('Ada Vega');
    pagina['ocupado'].set(true);
    await pagina.guardarPerfil();
    expect(foro.actualizarPerfil).not.toHaveBeenCalled();
    pagina['ocupado'].set(false);
    await pagina.guardarPerfil();
    expect(foro.actualizarPerfil).toHaveBeenCalledWith(7, 'Ada Vega', usuario.correo);
    expect(pagina['aviso']()).toBe('Cambios guardados.');
    pagina['confirmandoBorrado'].set(true);
    await pagina.eliminarCuenta();
    expect(foro.eliminarCuenta).toHaveBeenCalledWith(7);
  });

  it('consulta el buscador y cancela el filtro al limpiar la portada', async () => {
    const pagina = abrir(Portada);
    const actualizar = async () => {
      TestBed.tick();
      await new Promise(resolve => setTimeout(resolve, 230));
    };
    await actualizar();
    expect(foro.buscar).toHaveBeenCalledWith('', null, 0);
    expect(pagina['categorias']()).toEqual([categoria]);
    pagina.buscar('Oracle');
    pagina.filtrar(2);
    pagina.paginar(1);
    await actualizar();
    expect(foro.buscar).toHaveBeenCalledWith('Oracle', 2, 1);
    foro.buscar.and.returnValue(throwError(() => new Error('Desconexión')));
    pagina.limpiar();
    await actualizar();
    expect(pagina['listado']()).toEqual({ error: 'No se pudieron cargar los temas.' });
  });

  it('muestra si las categorías no se pueden cargar', async () => {
    foro.categorias.and.rejectWith(new Error('Sin conexión'));
    const pagina = abrir(Portada);
    await esperar();
    expect(pagina['avisoCategorias']()).toBe('No se pudieron cargar las categorías.');
  });

  it('revisa la propiedad del tema antes de mostrar el formulario de edición', async () => {
    cuenta.set({ ...usuario, id: 2 });
    let pagina = abrir(Editor);
    await esperar();
    expect(pagina['existente']()).toBeUndefined();
    cuenta.set(usuario);
    pagina = abrir(Editor);
    await esperar();
    expect(pagina['existente']()).toEqual(tema);
    await pagina.guardar();
    expect(foro.publicar).toHaveBeenCalledWith({ categoriaId: 2, titulo: tema.titulo, contenido: tema.contenido }, 10);
    expect(router.navigate).toHaveBeenCalledWith(['/temas', 10]);
    snapshot.paramMap = convertToParamMap({ id: 'x' });
    pagina = abrir(Editor);
    await esperar();
    expect(pagina['existente']()).toBeUndefined();
  });

  it('valida la publicación y presenta la respuesta de error al guardar', async () => {
    snapshot.paramMap = convertToParamMap({});
    const pagina = abrir(Editor);
    await pagina.guardar();
    expect(foro.publicar).not.toHaveBeenCalled();
    await esperar();
    pagina['formulario'].setValue({ categoriaId: 3, titulo: 'Nuevo tema', contenido: 'Contenido' });
    await pagina.guardar();
    expect(pagina['aviso']()).toBe('Selecciona una categoría del foro.');
    pagina['formulario'].controls.categoriaId.setValue(2);
    await pagina.guardar();
    expect(foro.publicar).toHaveBeenCalledWith({ categoriaId: 2, titulo: 'Nuevo tema', contenido: 'Contenido' }, undefined);
    foro.publicar.and.rejectWith(new Error('Sin conexión'));
    await pagina.guardar();
    expect(pagina['aviso']()).toBe('No se pudo guardar el tema.');
  });

  it('notifica un fallo al abrir el formulario', async () => {
    foro.categorias.and.rejectWith(new Error('Sin conexión'));
    const pagina = abrir(Editor);
    await esperar();
    expect(pagina['aviso']()).toBe('No se pudo cargar el formulario.');
  });

  it('carga el detalle y opera sobre comentarios propios y el tema', async () => {
    const pagina = abrir(Detalle);
    await esperar();
    expect(pagina['tema']()).toEqual(tema);
    expect(pagina['categoria']().color).toBe('verde');
    await pagina.enviar();
    expect(foro.enviarComentario).not.toHaveBeenCalled();
    pagina['comentario'].setValue('Primera respuesta');
    foro.enviarComentario.and.resolveTo({ ...comentario, id: 9, contenido: 'Primera respuesta' });
    await pagina.enviar();
    expect(pagina['estado']()).toBe('Comentario publicado.');
    expect(pagina['comentarios']().length).toBe(2);
    pagina.editar(comentario);
    pagina['comentario'].setValue('Respuesta editada');
    foro.enviarComentario.and.resolveTo({ ...comentario, contenido: 'Respuesta editada' });
    await pagina.enviar();
    expect(foro.enviarComentario).toHaveBeenCalledWith(10, 'Respuesta editada', 8);
    expect(pagina['comentarios']()[0].contenido).toBe('Respuesta editada');
    pagina.editar(comentario);
    await pagina.confirmar(comentario);
    expect(pagina['estado']()).toBe('Comentario eliminado.');
    expect(pagina['editando']()).toBeUndefined();
    await pagina.confirmarTema();
    expect(foro.eliminarTema).not.toHaveBeenCalled();
    pagina['borrarTema'].set(true);
    await pagina.confirmarTema();
    expect(foro.eliminarTema).toHaveBeenCalledWith(10);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/');
  });

  it('gestiona rutas inválidas, errores de carga y errores al comentar', async () => {
    parametros.next(convertToParamMap({ id: 'invalido' }));
    const pagina = abrir(Detalle);
    expect(pagina['tema']()).toBeUndefined();
    await pagina.enviar();
    expect(foro.tema).not.toHaveBeenCalled();
    foro.tema.and.rejectWith(new Error('Sin conexión'));
    parametros.next(convertToParamMap({ id: '10' }));
    await esperar();
    expect(pagina['aviso']()).toBe('No se pudo cargar el tema.');
    foro.tema.and.resolveTo(tema);
    parametros.next(convertToParamMap({ id: '11' }));
    await esperar();
    foro.enviarComentario.and.rejectWith(new Error('Sin conexión'));
    pagina['comentario'].setValue('Prueba');
    await pagina.enviar();
    expect(pagina['aviso']()).toBe('No se pudo completar la operación.');
  });

  it('confirma y registra el ocultamiento y la restitución', async () => {
    const pagina = abrir(Moderacion);
    await esperar();
    expect(pagina['contenido']()).toEqual([moderable]);
    await pagina.aplicar();
    pagina.seleccionar(moderable);
    await pagina.aplicar();
    expect(foro.moderar).not.toHaveBeenCalled();
    pagina['formulario'].setValue({ motivo: 'Comentario fuera de tema', confirmar: true });
    await pagina.aplicar();
    expect(foro.moderar).toHaveBeenCalledWith(moderable, 'Comentario fuera de tema');
    expect(pagina['contenido']()[0].oculto).toBeTrue();
    expect(pagina['aviso']()).toBe('Contenido ocultado.');
    expect(foro.historial).toHaveBeenCalledTimes(2);
    const otro = { ...moderable, id: 8, temaId: 10, oculto: true };
    foro.contenidoModerable.and.resolveTo([otro]);
    await pagina.ver('Comentario');
    pagina.seleccionar(otro);
    pagina['formulario'].setValue({ motivo: 'Contenido revisado', confirmar: true });
    await pagina.aplicar();
    expect(pagina['aviso']()).toBe('Contenido restituido.');
  });

  it('maneja el paginado y los errores de la cola de moderación', async () => {
    foro.contenidoModerable.and.resolveTo(Array.from({ length: 25 }, (_, id) => ({ ...moderable, id })));
    const pagina = abrir(Moderacion);
    await pagina.ver('Comentario');
    await esperar();
    expect(pagina['lista']()).toBe('Tema');
    expect(pagina['siguiente']()).toBeTrue();
    foro.contenidoModerable.and.resolveTo([]);
    await pagina.cargar(1);
    expect(pagina['pagina']()).toBe(0);
    expect(pagina['siguiente']()).toBeFalse();
    await pagina.cargar(-1);
    expect(foro.contenidoModerable).toHaveBeenCalledTimes(2);
    foro.contenidoModerable.and.rejectWith(new Error('Sin conexión'));
    await pagina.ver('Tema');
    expect(pagina['fallo']()).toBe('No se pudo cargar el contenido de moderación.');
    pagina.seleccionar(moderable);
    pagina['formulario'].setValue({ motivo: 'Motivo válido', confirmar: true });
    foro.moderar.and.rejectWith(new Error('Sin conexión'));
    await pagina.aplicar();
    expect(pagina['fallo']()).toBe('No se pudo aplicar la decisión.');
  });

  it('informa de un fallo al cargar el historial de moderación', async () => {
    foro.historial.and.rejectWith(new Error('Sin conexión'));
    const pagina = abrir(Moderacion);
    await esperar();
    expect(pagina['fallo']()).toBe('No se pudo recuperar el historial de decisiones.');
  });
});
