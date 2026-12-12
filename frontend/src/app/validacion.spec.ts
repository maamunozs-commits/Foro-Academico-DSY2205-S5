import { FormControl, FormGroup } from '@angular/forms';
import { claveValida, coinciden, conTexto, correoValido, error, maximoBytes, nombreValido } from './validacion';
import { estiloCategoria, fechaUtc } from './modelo';

describe('Validación de formularios y presentación', () => {
  for (const [valor, regla] of [
    ['', 'required'], ['Aa1!', 'minlength'], ['a1!' + 'a'.repeat(62), 'maxlength'],
    ['abcdefghijk1', 'pattern'], ['abcdefghijk!', 'pattern'], ['1234567890!', 'pattern'],
    ['á'.repeat(37) + '1!', 'maximoBytes'],
  ]) {
    it('aplica la regla ' + regla + ' a contraseñas inválidas', () => {
      expect(new FormControl(valor, claveValida).hasError(regla)).toBeTrue();
    });
  }

  it('acepta una contraseña que cumple todas las reglas', () => {
    expect(new FormControl('ForoSeguro2026!', claveValida).valid).toBeTrue();
  });

  it('valida campos, longitud en bytes y confirmación', () => {
    expect(new FormControl('  ', nombreValido).invalid).toBeTrue();
    expect(new FormControl(0, conTexto).invalid).toBeTrue();
    expect(new FormControl('Ana', nombreValido).valid).toBeTrue();
    expect(new FormControl('sin-arroba', correoValido).invalid).toBeTrue();
    expect(new FormControl('ana@foro.test', correoValido).valid).toBeTrue();
    const campo = new FormControl('✓', maximoBytes(2));
    expect(campo.invalid).toBeTrue();
    campo.setValue(null);
    expect(campo.valid).toBeTrue();
    const grupo = new FormGroup({ clave: new FormControl('uno'), copia: new FormControl('dos') }, coinciden('clave', 'copia'));
    expect(grupo.hasError('noCoincide')).toBeTrue();
    grupo.controls.copia.setValue('uno');
    expect(grupo.valid).toBeTrue();
  });

  it('da mensajes relacionados con cada error después de interactuar', () => {
    const campo = new FormControl('');
    campo.setErrors({ required: true });
    expect(error(campo, 'Campo')).toBe('');
    campo.markAsTouched();
    for (const [tipo, valor, texto] of [
      ['required', true, 'obligatorio'], ['email', true, 'correo válido'],
      ['minlength', true, '10 caracteres'], ['maxlength', { requiredLength: 64 }, '64 caracteres'],
      ['maximoBytes', true, 'Reduce'], ['pattern', true, 'carácter especial'], ['otro', true, 'Revisa'],
    ] as const) {
      campo.setErrors({ [tipo]: valor });
      expect(error(campo, 'Campo')).toContain(texto);
    }
    campo.setErrors(null);
    expect(error(campo, 'Campo')).toBe('');
  });

  it('mantiene el estilo de categorías y respeta fechas con zona horaria', () => {
    expect(estiloCategoria('Ciberseguridad').color).toBe('ambar');
    expect(estiloCategoria('Otra').color).toBe('azul');
    expect(fechaUtc('2026-12-12T12:00:00')).toBe('2026-12-12T12:00:00Z');
    expect(fechaUtc('2026-12-12T12:00:00-03:00')).toBe('2026-12-12T12:00:00-03:00');
  });
});
