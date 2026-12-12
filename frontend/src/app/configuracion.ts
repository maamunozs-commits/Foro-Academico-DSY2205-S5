import { ApplicationConfig, LOCALE_ID, inject, provideAppInitializer } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, withHashLocation, withInMemoryScrolling } from '@angular/router';
import { registerLocaleData } from '@angular/common';
import locale from '@angular/common/locales/es-CL';
import { EstadoForo } from './estado-foro';
import { rutas } from './rutas';

registerLocaleData(locale);

export const configuracion: ApplicationConfig = {
  providers: [
    provideHttpClient(),
    provideAppInitializer(() => inject(EstadoForo).restaurar()),
    provideRouter(rutas, withHashLocation(), withInMemoryScrolling({ scrollPositionRestoration: 'top' })),
    { provide: LOCALE_ID, useValue: 'es-CL' },
  ],
};
