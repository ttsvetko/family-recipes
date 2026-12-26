import { environment } from '../environments/environment';
import { UpdateService } from './core/update.service';
import {ChangeDetectionStrategy, Component, inject} from '@angular/core';
import {RouterOutlet} from '@angular/router';
import {InstallService} from './core/preferences/install.service';

@Component({
  selector:'app-root',standalone:true,imports:[RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl:'./app.component.html',styleUrl:'./app.component.scss'
})
export class AppComponent {
  readonly testMode = environment.useFirebaseEmulators ? "Локални емулатори" : import.meta.env.MODE === "cloud" ? "Тестова среда" : "";
  readonly updates = inject(UpdateService);
  readonly installation = inject(InstallService);
}
