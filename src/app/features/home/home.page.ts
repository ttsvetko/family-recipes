import {ChangeDetectionStrategy,Component} from '@angular/core';
import {RouterLink} from '@angular/router';
import {MatButtonModule} from '@angular/material/button';
import {MatIconModule} from '@angular/material/icon';
import {CategoryGridComponent} from '../recipes/category-grid.component';
import {CatalogPage} from '../../pages/catalog.page';

@Component({
  standalone:true, changeDetection:ChangeDetectionStrategy.OnPush,
  imports:[RouterLink,MatButtonModule,MatIconModule,CategoryGridComponent,CatalogPage],
  templateUrl:'./home.page.html',styleUrl:'./home.page.scss'
})
export class HomePage {}
