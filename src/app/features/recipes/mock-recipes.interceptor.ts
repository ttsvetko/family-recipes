import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { delay, of, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { mockRecipes } from './mock-recipes.data';

const mockApi = '/api/mock/recipes';
const simulatedLatencyMs = 350;

/** Local demo API: returns realistic recipe fixtures through the normal HttpClient pipeline. */
export const mockRecipesInterceptor: HttpInterceptorFn = (request, next) => {
  if (!environment.useMockData || request.method !== 'GET' || !request.url.startsWith(mockApi)) return next(request);

  const id = decodeURIComponent(request.url.slice(mockApi.length).replace(/^\//, ''));
  const recipe = id ? mockRecipes.find((entry) => entry.id === id) : undefined;
  if (id && !recipe) {
    return throwError(() => new HttpErrorResponse({ status: 404, statusText: 'Not Found', url: request.url, error: { message: 'Рецептата не е намерена.' } })).pipe(delay(simulatedLatencyMs));
  }

  const body = id ? recipe : { recipes: mockRecipes, isPartial: false };
  return of(new HttpResponse({ status: 200, body, url: request.url })).pipe(delay(simulatedLatencyMs));
};
