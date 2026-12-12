import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EstadoForo, mensajeApi } from './estado-foro';
import { claveValida, coinciden, correoValido, error, nombreValido } from './validacion';

type Modo = 'ingresar' | 'registro' | 'recuperar' | 'perfil';

@Component({
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './cuenta.html',
})
export class PaginaCuenta {
  private readonly creador = inject(FormBuilder).nonNullable;
  private readonly ruta = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly foro = inject(EstadoForo);
  protected readonly modo = this.ruta.snapshot.data['modo'] as Modo;
  protected readonly titulo = { ingresar: 'Iniciar sesión', registro: 'Crear cuenta', recuperar: 'Recuperar contraseña', perfil: 'Mi perfil' }[this.modo];
  protected readonly error = error;
  protected readonly demo = ['localhost', '127.0.0.1'].includes(location.hostname);
  protected readonly mensaje = signal('');
  protected readonly aviso = signal('');
  protected readonly ocupado = signal(false);
  protected readonly correoRecuperacion = signal('');
  protected readonly confirmandoBorrado = signal(false);

  protected readonly ingreso = this.creador.group({
    correo: ['', correoValido], clave: ['', Validators.required],
  });
  protected readonly registro = this.creador.group({
    nombre: ['', nombreValido], correo: ['', correoValido], clave: ['', claveValida], confirmacion: ['', Validators.required],
  }, { validators: coinciden('clave', 'confirmacion') });
  protected readonly recuperar = this.creador.group({ correo: ['', correoValido] });
  protected readonly cambio = this.creador.group({
    codigo: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]], clave: ['', claveValida], confirmacion: ['', Validators.required],
  }, { validators: coinciden('clave', 'confirmacion') });
  protected readonly perfil = this.creador.group({
    nombre: [this.foro.cuenta()?.nombre ?? '', nombreValido],
    correo: [this.foro.cuenta()?.correo ?? '', correoValido],
  });

  rellenar(rol: 'USUARIO' | 'ADMINISTRADOR') {
    const correo = rol === 'ADMINISTRADOR' ? 'matias.munoz@foro.cl' : 'diego.rojas@foro.cl';
    this.ingreso.setValue({ correo, clave: 'ForoAcademico2026!' });
  }

  iniciar() {
    this.ingreso.markAllAsTouched();
    if (this.ingreso.invalid) return;
    return this.ejecutar(async () => {
      const { correo, clave } = this.ingreso.getRawValue();
      await this.foro.ingresar(correo, clave);
      const volver = this.ruta.snapshot.queryParamMap.get('volver');
      await this.router.navigateByUrl(volver?.startsWith('/') && !volver.startsWith('//') ? volver : '/');
    }, 'No se pudo iniciar sesión.');
  }

  crear() {
    this.registro.markAllAsTouched();
    if (this.registro.invalid) return;
    return this.ejecutar(async () => {
      const { nombre, correo, clave } = this.registro.getRawValue();
      await this.foro.registrar(nombre, correo, clave);
      try {
        await this.foro.ingresar(correo, clave);
        await this.router.navigateByUrl('/');
      } catch {
        await this.router.navigateByUrl('/ingresar');
      }
    }, 'No se pudo registrar la cuenta.');
  }

  generarCodigo() {
    this.recuperar.markAllAsTouched();
    if (this.recuperar.invalid) return;
    return this.ejecutar(async () => {
      const correo = this.recuperar.controls.correo.value;
      await this.foro.solicitarCodigo(correo);
      this.correoRecuperacion.set(correo);
    }, 'No se pudo solicitar el código.');
  }

  cambiarCorreo() {
    this.correoRecuperacion.set('');
    this.cambio.reset();
    this.mensaje.set('');
  }

  guardarClave() {
    this.cambio.markAllAsTouched();
    const correo = this.correoRecuperacion();
    if (this.cambio.invalid || !correo) return;
    return this.ejecutar(async () => {
      const { codigo, clave } = this.cambio.getRawValue();
      await this.foro.actualizarClave(correo, codigo, clave);
      this.cambiarCorreo();
      this.aviso.set('Contraseña actualizada. Ya puedes iniciar sesión.');
    }, 'No se pudo actualizar la contraseña.');
  }

  guardarPerfil() {
    this.perfil.markAllAsTouched();
    const cuenta = this.foro.cuenta();
    if (this.perfil.invalid || !cuenta) return;
    return this.ejecutar(async () => {
      const { nombre, correo } = this.perfil.getRawValue();
      const guardado = await this.foro.actualizarPerfil(cuenta.id, nombre, correo);
      this.perfil.reset({ nombre: guardado.nombre, correo: guardado.correo });
      this.aviso.set('Cambios guardados.');
    }, 'No se pudo guardar el perfil.');
  }

  eliminarCuenta() {
    const cuenta = this.foro.cuenta();
    if (!cuenta || !this.confirmandoBorrado()) return;
    return this.ejecutar(async () => {
      await this.foro.eliminarCuenta(cuenta.id);
      await this.router.navigateByUrl('/');
    }, 'No se pudo eliminar la cuenta.');
  }

  private async ejecutar(accion: () => Promise<void>, alternativa: string) {
    if (this.ocupado()) return;
    this.mensaje.set('');
    this.aviso.set('');
    this.ocupado.set(true);
    try {
      await accion();
    } catch (error) {
      this.mensaje.set(mensajeApi(error, alternativa));
    } finally {
      this.ocupado.set(false);
    }
  }
}
