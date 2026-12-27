import { BreakpointObserver } from '@angular/cdk/layout';
import { Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class CatalogHeader {
  readonly desktop = toSignal(inject(BreakpointObserver).observe('(min-width: 1200px)').pipe(
    map(state => state.matches)
  ), { initialValue: false });
}
