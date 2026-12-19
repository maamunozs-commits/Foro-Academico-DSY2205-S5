import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ActivatedRoute } from '@angular/router';
import { EstadoForo } from './estado-foro';
import { Tienda, Pedidos } from './tienda';
import { Pedido } from './modelo';

describe('Tienda académica', () => {
  const producto = {id: 1, nombre: 'Teclado', descripcion: 'Compacto', precio: 1000};
  const pedido: Pedido = {id: 2, usuarioId: 7, productoId: 1, productoNombre: 'Teclado', cantidad: 2, total: 2000, estado: 'PAGADO', fecha: '2026-12-19T10:00:00'};
  let foro: jasmine.SpyObj<EstadoForo>;

  beforeEach(() => {
    foro = jasmine.createSpyObj('EstadoForo', ['productos','comprar','pedidos','entregar'], { cuenta: signal({ id: 7, nombre: 'Ada', correo: 'ada@foro.test', rol: 'ADMINISTRADOR' }) });
    foro.productos.and.resolveTo([producto]);
    foro.comprar.and.resolveTo(pedido);
    foro.pedidos.and.resolveTo([pedido]);
    foro.entregar.and.resolveTo({...pedido, estado: 'ENTREGADO'});
    TestBed.configureTestingModule({providers: [
      provideRouter([]), {provide: EstadoForo, useValue: foro},
      {provide: ActivatedRoute, useValue: {snapshot: {data: {administracion: true}}}}
    ]});
  });

  it('carga el catálogo, valida cantidad y confirma el pago simulado', async () => {
    const f = TestBed.createComponent(Tienda);
    const c = f.componentInstance;
    await c.ngOnInit();
    expect(c.productos()).toEqual([producto]);
    await c.comprar();
    c.seleccionar(producto);
    c.cantidad.setValue(0);
    await c.comprar();
    expect(foro.comprar).not.toHaveBeenCalled();
    c.cantidad.setValue(2);
    f.detectChanges();
    const envio = new Event('submit', {bubbles: true, cancelable: true});
    f.nativeElement.querySelector('form').dispatchEvent(envio);
    expect(envio.defaultPrevented).toBeTrue();
    await f.whenStable();
    expect(foro.comprar).toHaveBeenCalledWith(1,2);
    expect(c.aviso()).toContain('#2');
    expect(c.producto()).toBeNull();
    f.detectChanges();
  });

  it('muestra los errores de catálogo y compra', async () => {
    foro.productos.and.rejectWith(new Error('Sin conexión'));
    const c = TestBed.createComponent(Tienda).componentInstance;
    await c.ngOnInit();
    expect(c.error()).toContain('catálogo');
    c.seleccionar(producto);
    foro.comprar.and.rejectWith(new Error('Sin conexión'));
    await c.comprar();
    expect(c.error()).toContain('pedido');
  });

  it('carga pedidos, cambia su estado y maneja errores', async () => {
    const f = TestBed.createComponent(Pedidos);
    const c = f.componentInstance;
    await c.ngOnInit();
    expect(foro.pedidos).toHaveBeenCalledWith(true);
    await c.entregar(2);
    expect(c.pedidos()[0].estado).toBe('ENTREGADO');
    foro.entregar.and.rejectWith(new Error('Sin conexión'));
    await c.entregar(2);
    expect(c.error()).toContain('actualizar');
    foro.pedidos.and.rejectWith(new Error('Sin conexión'));
    await c.ngOnInit();
    expect(c.error()).toContain('cargar');
  });
});

