import '@fontsource-variable/manrope';
import 'material-symbols/outlined.css';
import './theme.scss';
import './styles.css';
import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';
import { environment } from './environments/environment';

bootstrapApplication(AppComponent, appConfig).catch((error: unknown) => {
  console.error(error);
  window.dispatchEvent(new Event('bootstrap-error'));
});

if (import.meta.env.PROD && !environment.useMockData && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch((error: unknown) => console.error(error));
  });
}
