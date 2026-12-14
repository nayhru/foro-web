import { FormControl, FormGroup } from '@angular/forms';
import { distintasValidator } from './grupo.validators';
import { campoInvalido, primerMensaje } from './mensajes-error';
import { REGLAS_PASSWORD, sinEspacios, tieneCaracterEspecial, tieneNumero, mayusculaYMinuscula } from './password.validators';
import {
  codigoVerificacion,
  largoTexto,
  nombreValido,
  noSoloEspacios,
  valorUnico,
} from './texto.validators';

const c = (valor: unknown) => new FormControl(valor);

describe('mensajes de error de los formularios', () => {
  it('devuelve el mensaje del primer error', () => {
    expect(primerMensaje(null)).toBeNull();
    expect(primerMensaje({ required: true })).toBe('Este campo es obligatorio.');
    expect(primerMensaje({ minlength: { requiredLength: 5 } })).toBe('Debe tener al menos 5 caracteres.');
    expect(primerMensaje({ maxlength: { requiredLength: 9 } })).toBe('No puede superar los 9 caracteres.');
    expect(primerMensaje({ raro: true })).toBe('El valor ingresado no es válido.');
    expect(primerMensaje({ required: true }, { required: 'Escribe algo' })).toBe('Escribe algo');
  });

  it('un campo es inválido solo si ya fue tocado o modificado', () => {
    const control = new FormControl('', { validators: (x) => (x.value ? null : { required: true }) });
    expect(campoInvalido(control)).toBe(false);
    control.markAsTouched();
    expect(campoInvalido(control)).toBe(true);
  });
});

describe('validadores de contraseña (casos vacíos y reglas)', () => {
  it('no marcan error con el campo vacío', () => {
    for (const v of [mayusculaYMinuscula, tieneNumero, tieneCaracterEspecial]) {
      expect(v(c(null))).toBeNull();
    }
    expect(sinEspacios(c('a b'))).toEqual({ espacios: true });
  });

  it('las reglas visibles se evalúan bien', () => {
    expect(REGLAS_PASSWORD.map((r) => r.cumple('Clave123!'))).toEqual([true, true, true, true, true]);
    expect(REGLAS_PASSWORD.map((r) => r.cumple(''))).toEqual([false, false, false, false, false]);
  });

  it('distintasValidator exige que la nueva sea distinta', () => {
    const grupo = new FormGroup({ a: c('Clave123!'), n: c('Clave123!') }, { validators: distintasValidator('a', 'n') });
    expect(grupo.errors).toEqual({ igualAActual: true });
    grupo.setValue({ a: 'Clave123!', n: 'Otra123!' });
    expect(grupo.errors).toBeNull();
    grupo.setValue({ a: '', n: 'Otra123!' });
    expect(grupo.errors).toBeNull();
  });
});

describe('validadores de texto (resto)', () => {
  it('nombreValido', () => {
    expect(nombreValido(c(''))).toBeNull();
    expect(nombreValido(c('María José'))).toBeNull();
    expect(nombreValido(c('R2D2'))).toEqual({ nombre: true });
  });

  it('noSoloEspacios', () => {
    expect(noSoloEspacios(c('   '))).toEqual({ soloEspacios: true });
    expect(noSoloEspacios(c(null))).toBeNull();
  });

  it('codigoVerificacion', () => {
    expect(codigoVerificacion(c(null))).toBeNull();
    expect(codigoVerificacion(c('123456'))).toBeNull();
    expect(codigoVerificacion(c('12a'))).toEqual({ codigo: true });
  });

  it('valorUnico', () => {
    const v = valorUnico((x) => x === 'ocupado');
    expect(v(c(' ocupado '))).toEqual({ duplicado: true });
    expect(v(c('libre'))).toBeNull();
    expect(v(c(null))).toBeNull();
  });

  it('largoTexto', () => {
    const v = largoTexto(3, 5);
    expect(v(c(null))).toBeNull();
    expect(v(c('ab'))).toEqual({ minlength: { requiredLength: 3, actualLength: 2 } });
    expect(v(c('abcdef'))).toEqual({ maxlength: { requiredLength: 5, actualLength: 6 } });
    expect(v(c(' abc '))).toBeNull();
  });
});
