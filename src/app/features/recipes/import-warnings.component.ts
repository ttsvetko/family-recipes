import { Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-import-warnings',
  standalone: true,
  imports: [MatIconModule],
  template: `
    @if (messages().length) {
      <aside>
        <strong><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">warning</mat-icon>{{ title() }}</strong>
        <ul>
          @for (message of messages(); track $index) { <li>{{ message }}</li> }
        </ul>
      </aside>
    }
  `,
  styles: [`
    aside { background: var(--mat-sys-tertiary-container); color: var(--mat-sys-on-tertiary-container); padding: 1rem; border-radius: var(--mat-sys-corner-medium); overflow-wrap: anywhere; }
    strong { display: flex; align-items: center; gap: .5rem; }
    mat-icon { flex-shrink: 0; }
    ul { list-style: disc; margin: .6rem 0 0; padding-inline-start: 1.4rem; }
    li + li { margin-top: .5rem; }
  `],
})
export class ImportWarningsComponent {
  readonly title = input('Провери преди запис');
  readonly messages = input.required<string[]>();
}
