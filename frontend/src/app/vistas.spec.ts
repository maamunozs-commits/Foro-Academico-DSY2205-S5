import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, throwError } from 'rxjs';
import { Aplicacion } from './aplicacion';
import { PaginaCuenta } from './cuenta';
import { Detalle } from './detalle';
import { Editor } from './editor';
import { EstadoForo } from './estado-foro';
import { Moderacion } from './moderacion';
import { Portada } from './portada';
import { Cuenta, Tema } from './modelo';
import { rutas } from './rutas';

describe('Vistas y estados de los formularios', () => {
  const usuario: Cuenta = { id: 7, nombre: 'Ada', correo: 'ada@foro.test', rol: 'USUARIO' };
  const fecha = '2026-12-12T12:00:00';
  const tema: Tema = {
    id: 10, titulo: 'Tema de Oracle', contenido: 'Contenido', categoriaId: 2, categoria: 'Bases de datos',
    autorId: 7, autorNombre: 'Ada', fechaCreacion: fecha, cantidadComentarios: 1,
  };
  const comentario = { id: 9, temaId: 10, contenido: 'Comentario propio', autorId: 7, autorNombre: 'Ada', fechaCreacion: fecha };
  const moderable = { id: 10, temaId: null, texto: tema.titulo, autor: 'Ada', oculto: false };
  let identidad = signal<Cuenta | undefined>(usuario);
  let foro: jasmine.SpyObj<EstadoForo>;
  let vista: RouterTestingHarness;

  beforeEach(async () => {
    identidad = signal<Cuenta | undefined>(usuario);
    foro = jasmine.createSpyObj<EstadoForo>('EstadoForo', [
      'categorias', 'buscar', 'tema', 'comentarios', 'contenidoModerable', 'historial', 'salir',
    ], { cuenta: identidad.asReadonly() });
    foro.categorias.and.resolveTo([{ id: 2, nombre: 'Bases de datos', descripcion: 'Oracle' }]);
    foro.buscar.and.returnValue(of({ contenido: [tema], totalElementos: 1, pagina: 0, totalPaginas: 2 }));
    foro.tema.and.resolveTo(tema);
    foro.comentarios.and.resolveTo([comentario]);
    foro.contenidoModerable.and.resolveTo([moderable]);
    foro.historial.and.resolveTo([{ id: 1, tipo: 'TEMA', contenidoId: 10, oculto: true, motivo: 'Revisión', fecha }]);
    TestBed.configureTestingModule({ providers: [provideRouter(rutas), { provide: EstadoForo, useValue: foro }] });
    vista = await RouterTestingHarness.create();
  });

  const texto = () => {
    vista.detectChanges();
    return vista.routeNativeElement?.textContent ?? '';
  };
  const esperar = () => new Promise<void>(resolve => setTimeout(resolve, 0));
  const esperarBusqueda = async () => {
    vista.detectChanges();
    await new Promise(resolve => setTimeout(resolve, 235));
  };

  it('muestra enlaces según el rol, el retorno a inicio y el salto accesible', async () => {
    const fixture = TestBed.createComponent(Aplicacion);
    fixture.detectChanges();
    const elemento = fixture.nativeElement as HTMLElement;
    expect(elemento.querySelector('nav')?.textContent).toContain('Mi perfil');
    elemento.querySelector<HTMLButtonElement>('nav button')!.click();
    expect(foro.salir).toHaveBeenCalled();
    identidad.set({ ...usuario, rol: 'ADMINISTRADOR' });
    fixture.detectChanges();
    expect(elemento.querySelector('nav')?.textContent).toContain('Moderación');
    identidad.set(undefined);
    fixture.detectChanges();
    expect(elemento.querySelector('nav')?.textContent).toContain('Crear cuenta');
    elemento.querySelector<HTMLButtonElement>('.salto')!.click();
    expect(document.activeElement?.id).toBe('contenido');
  });

  it('muestra las tarjetas, filtros, paginación, vacío y error de la portada', async () => {
    const portada = await vista.navigateByUrl('/', Portada);
    await esperarBusqueda();
    expect(texto()).toContain('Tema de Oracle');
    expect(texto()).toContain('Página 1 de 2');
    expect(vista.routeNativeElement!.querySelectorAll('.col-12.col-md-6.col-lg-4').length).toBe(1);
    const filtro = [...vista.routeNativeElement!.querySelectorAll('button')].find(item => item.textContent === 'Bases de datos')!;
    filtro.click();
    const buscador = vista.routeNativeElement!.querySelector<HTMLInputElement>('input[type="search"]')!;
    buscador.value = 'Oracle';
    buscador.dispatchEvent(new Event('input'));
    expect(portada['consulta']()).toEqual({ categoria: 2, texto: 'Oracle', pagina: 0 });
    foro.buscar.and.returnValue(of({ contenido: [], totalElementos: 0, pagina: 1, totalPaginas: 2 }));
    [...vista.routeNativeElement!.querySelectorAll('button')].find(item => item.textContent === 'Siguiente')!.click();
    await esperarBusqueda();
    expect(texto()).toContain('No se encontraron temas');
    expect(texto()).toContain('Página 2 de 2');
    foro.buscar.and.returnValue(throwError(() => new Error('Sin conexión')));
    [...vista.routeNativeElement!.querySelectorAll('button')].find(item => item.textContent === 'Limpiar filtros')!.click();
    await esperarBusqueda();
    expect(texto()).toContain('Volver a cargar');
    expect(texto()).toContain('No se pudieron cargar los temas.');
  });

  it('presenta errores de ingreso, registro y confirmación de contraseña', async () => {
    let pagina = await vista.navigateByUrl('/ingresar', PaginaCuenta);
    expect(texto()).toContain('Iniciar sesión');
    [...vista.routeNativeElement!.querySelectorAll('button')].find(item => item.textContent === 'Usar cuenta de administrador')!.click();
    expect(pagina['ingreso'].controls.correo.value).toBe('matias.munoz@foro.cl');
    pagina['ingreso'].reset();
    pagina['ingreso'].markAllAsTouched();
    pagina['mensaje'].set('Credenciales incorrectas');
    expect(texto()).toContain('Credenciales incorrectas');
    expect(texto()).toContain('Este campo es obligatorio.');
    pagina = await vista.navigateByUrl('/registro', PaginaCuenta);
    expect(texto()).toContain('Registrar cuenta');
    pagina['registro'].markAllAsTouched();
    pagina['registro'].controls.clave.setValue('ForoUno2026!');
    pagina['registro'].controls.confirmacion.setValue('ForoDos2026!');
    expect(texto()).toContain('Las contraseñas deben coincidir.');
    expect(texto()).toContain('Este campo es obligatorio.');
    pagina['registro'].controls.confirmacion.setValue('');
    expect(texto()).toContain('Este campo es obligatorio.');
  });

  it('presenta las etapas del correo de recuperación y los estados del perfil', async () => {
    let pagina = await vista.navigateByUrl('/recuperar', PaginaCuenta);
    pagina['recuperar'].markAllAsTouched();
    expect(texto()).toContain('Generar código');
    pagina['correoRecuperacion'].set(usuario.correo);
    pagina['cambio'].markAllAsTouched();
    expect(texto()).toContain('Código de recuperación');
    expect(texto()).toContain('Ingresa el código de seis dígitos');
    pagina['cambio'].controls.clave.setValue('ForoUno2026!');
    pagina['cambio'].controls.confirmacion.setValue('ForoDos2026!');
    expect(texto()).toContain('Las contraseñas deben coincidir.');
    pagina.cambiarCorreo();
    pagina['aviso'].set('Contraseña actualizada.');
    expect(texto()).toContain('Contraseña actualizada.');
    expect(texto()).not.toContain('Generar código');
    pagina = await vista.navigateByUrl('/perfil', PaginaCuenta);
    expect(texto()).toContain('Rol de la cuenta: Usuario');
    identidad.set({ ...usuario, rol: 'MODERADOR' });
    expect(texto()).toContain('Rol de la cuenta: Moderador');
    identidad.set({ ...usuario, rol: 'ADMINISTRADOR' });
    expect(texto()).toContain('Rol de la cuenta: Administrador');
    pagina['perfil'].setValue({ nombre: ' ', correo: 'x' });
    pagina['perfil'].markAllAsTouched();
    expect(texto()).toContain('Ingresa un correo válido.');
    pagina['confirmandoBorrado'].set(true);
    expect(texto()).toContain('Confirmar eliminación de mi cuenta');
  });

  it('distingue el editor nuevo, la edición del autor y un tema no editable', async () => {
    const editor = await vista.navigateByUrl('/publicar', Editor);
    editor['formulario'].markAllAsTouched();
    expect(texto()).toContain('Selecciona una categoría del foro.');
    expect(texto()).toContain('Este campo es obligatorio.');
    await vista.navigateByUrl('/temas/10/editar', Editor);
    await esperar();
    expect(texto()).toContain('Guardar cambios');
    expect(vista.routeNativeElement?.querySelector('option:nth-child(2)')?.textContent).toContain('Bases de datos');
    foro.tema.and.resolveTo({ ...tema, autorId: 4 });
    await vista.navigateByUrl('/publicar', Editor);
    await vista.navigateByUrl('/temas/11/editar', Editor);
    await esperar();
    expect(texto()).toContain('Tema no editable');
  });

  it('renderiza el detalle, el formulario, la edición y las confirmaciones de borrado', async () => {
    const pagina = await vista.navigateByUrl('/temas/10', Detalle);
    await esperar();
    expect(texto()).toContain('Editar tema');
    expect(texto()).toContain('Comentario propio');
    expect(texto()).toContain('Eliminar comentario');
    [...vista.routeNativeElement!.querySelectorAll('button')].find(item => item.textContent === 'Eliminar comentario')!.click();
    [...vista.routeNativeElement!.querySelectorAll('button')].find(item => item.textContent === 'Eliminar tema')!.click();
    pagina['aviso'].set('Error temporal');
    expect(texto()).toContain('Confirmar eliminación del tema');
    expect(texto()).toContain('Confirmar eliminación');
    pagina.editar(comentario);
    pagina['comentario'].setValue(' ');
    pagina['comentario'].markAsTouched();
    expect(texto()).toContain('Guardar comentario');
    expect(texto()).toContain('Este campo es obligatorio.');
    pagina['estado'].set('Comentario publicado.');
    expect(texto()).toContain('Comentario publicado.');
    pagina['comentarios'].set([]);
    identidad.set(undefined);
    expect(texto()).toContain('Este tema todavía no tiene comentarios');
    expect(texto()).toContain('Inicia sesión');
    await vista.navigateByUrl('/temas/x', Detalle);
    expect(texto()).toContain('Tema no disponible');
  });

  it('renderiza la cola y el historial de moderación, incluida la restitución', async () => {
    identidad.set({ ...usuario, rol: 'ADMINISTRADOR' });
    const pagina = await vista.navigateByUrl('/moderacion', Moderacion);
    await esperar();
    expect(texto()).toContain('Ocultamiento');
    expect(texto()).toContain('Revisión');
    pagina.seleccionar(moderable);
    pagina['formulario'].markAllAsTouched();
    expect(texto()).toContain('Ocultar contenido');
    expect(texto()).toContain('Debes confirmar la acción.');
    const oculto = { ...moderable, oculto: true, temaId: 10 };
    pagina['contenido'].set([oculto]);
    pagina.seleccionar(oculto);
    pagina['pagina'].set(1);
    pagina['siguiente'].set(true);
    expect(texto()).toContain('Restituir contenido');
    expect(texto()).toContain('Página 2');
    pagina['acciones'].set([{ id: 2, tipo: 'COMENTARIO', contenidoId: 10, oculto: false, motivo: 'Revisión', fecha }]);
    expect(texto()).toContain('Restitución');
    pagina['cargando'].set(true);
    expect(texto()).toContain('Cargando contenido…');
    pagina['cargando'].set(false);
    pagina['contenido'].set([]);
    pagina['acciones'].set([]);
    pagina['aviso'].set('Contenido restituido.');
    pagina['fallo'].set('Error temporal');
    expect(texto()).toContain('No hay contenido de este tipo.');
    expect(texto()).toContain('Aún no se han registrado decisiones.');
    expect(texto()).toContain('Contenido restituido.');
    expect(texto()).toContain('Error temporal');
  });
});
