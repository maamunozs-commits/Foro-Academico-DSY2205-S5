import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink, ActivatedRoute } from '@angular/router';
import { EstadoForo, mensajeApi } from './estado-foro';
import { fechaUtc, Pedido, Producto } from './modelo';

@Component({
  imports: [CurrencyPipe, ReactiveFormsModule, RouterLink],
  templateUrl: './tienda.html'
})
export class Tienda implements OnInit {
  readonly foro = inject(EstadoForo);
  readonly productos = signal<Producto[]>([]);
  readonly producto = signal<Producto | null>(null);
  readonly cantidad = new FormControl(1, { nonNullable: true, validators: [Validators.required, Validators.min(1), Validators.max(20), Validators.pattern(/^\d+$/)] });
  readonly aviso = signal('');
  readonly error = signal('');
  readonly ocupado = signal(false);

  async ngOnInit() {
    try { this.productos.set(await this.foro.productos()); }
    catch (e) { this.error.set(mensajeApi(e, 'No se pudo cargar el catálogo.')); }
  }

  seleccionar(producto: Producto) {
    this.producto.set(producto);
    this.cantidad.reset(1);
    this.aviso.set('');
    this.error.set('');
  }

  async comprar() {
    this.cantidad.markAsTouched();
    const producto = this.producto();
    if (!producto || this.cantidad.invalid || this.ocupado()) return;
    this.ocupado.set(true);
    this.error.set('');
    try {
      const pedido = await this.foro.comprar(producto.id, this.cantidad.value);
      this.aviso.set('Pago simulado exitoso. Pedido #' + pedido.id + ' registrado.');
      this.producto.set(null);
    } catch (e) { this.error.set(mensajeApi(e, 'No se pudo registrar el pedido.')); }
    finally { this.ocupado.set(false); }
  }
}

@Component({
  imports: [CurrencyPipe, DatePipe, RouterLink],
  templateUrl: './pedidos.html'
})
export class Pedidos implements OnInit {
  readonly fechaUtc = fechaUtc;
  readonly foro = inject(EstadoForo);
  readonly administracion = inject(ActivatedRoute).snapshot.data['administracion'] === true;
  readonly pedidos = signal<Pedido[]>([]);
  readonly error = signal('');
  readonly ocupado = signal(false);

  async ngOnInit() {
    try { this.pedidos.set(await this.foro.pedidos(this.administracion)); }
    catch (e) { this.error.set(mensajeApi(e, 'No se pudieron cargar los pedidos.')); }
  }

  async entregar(id: number) {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.error.set('');
    try {
      const nuevo = await this.foro.entregar(id);
      this.pedidos.update(pedidos => pedidos.map(p => p.id === id ? nuevo : p));
    } catch (e) { this.error.set(mensajeApi(e, 'No se pudo actualizar el pedido.')); }
    finally { this.ocupado.set(false); }
  }
}
