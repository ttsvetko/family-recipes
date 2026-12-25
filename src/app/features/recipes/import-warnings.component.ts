import { Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-import-warnings',
  standalone: true,
  imports: [MatIconModule],
  templateUrl: './import-warnings.component.html',
  styleUrl: './import-warnings.component.scss',
})
export class ImportWarningsComponent {
  readonly title = input('Провери преди запис');
  readonly messages = input.required<string[]>();
}
