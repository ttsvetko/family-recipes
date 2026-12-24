import { ApplicationConfig } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { environment } from '../environments/environment';
import { from, switchMap } from 'rxjs';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors(environment.useMockData ? [
      (request, next) => from(import('./features/recipes/mock-recipes.interceptor')).pipe(
        switchMap(({ mockRecipesInterceptor }) => mockRecipesInterceptor(request, next)),
      ),
    ] : [])),
  ],
};
