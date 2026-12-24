import { ApplicationConfig } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ActivatedRouteSnapshot, BaseRouteReuseStrategy, provideRouter, RouteReuseStrategy, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { environment } from '../environments/environment';
import { from, switchMap } from 'rxjs';

// The detail and edit pages load their recipe once, when the component is created.
export class RecipeRouteReuseStrategy extends BaseRouteReuseStrategy {
  override shouldReuseRoute(next: ActivatedRouteSnapshot, current: ActivatedRouteSnapshot): boolean {
    return super.shouldReuseRoute(next, current) && next.paramMap.get('id') === current.paramMap.get('id');
  }
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes, withComponentInputBinding()),
    { provide: RouteReuseStrategy, useClass: RecipeRouteReuseStrategy },
    provideHttpClient(withInterceptors(environment.useMockData ? [
      (request, next) => from(import('./features/recipes/mock-recipes.interceptor')).pipe(
        switchMap(({ mockRecipesInterceptor }) => mockRecipesInterceptor(request, next)),
      ),
    ] : [])),
  ],
};
