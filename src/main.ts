import '@fontsource-variable/manrope';
import './theme.scss';
import './styles.css';
import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';

bootstrapApplication(AppComponent, appConfig).catch((error: unknown) => {
  console.error(error);
  window.dispatchEvent(new Event('bootstrap-error'));
});
