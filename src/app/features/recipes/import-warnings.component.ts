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
    aside { background: #fff3d6; color: #654100; padding: 1rem; border-radius: .75rem; overflow-wrap: anywhere; }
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
