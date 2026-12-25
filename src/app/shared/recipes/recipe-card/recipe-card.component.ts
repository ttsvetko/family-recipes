import {ChangeDetectionStrategy, Component, input, output} from '@angular/core';
import {RouterLink, type Params} from '@angular/router';
import {MatCardModule} from '@angular/material/card';
import {MatButtonModule} from '@angular/material/button';
import {MatIconModule} from '@angular/material/icon';
import {MatChip, MatChipSet} from '@angular/material/chips';
import type {Recipe} from '../../../domain/recipes/recipe.model';
import {categoryLabels} from '../../../domain/recipes/categories';
import {RecipeCoverComponent} from '../recipe-cover/recipe-cover.component';

@Component({
 selector:'app-recipe-card', standalone:true,changeDetection:ChangeDetectionStrategy.OnPush,
 imports:[RouterLink,MatCardModule,MatButtonModule,MatIconModule,MatChip,MatChipSet,RecipeCoverComponent],
 templateUrl:'./recipe-card.component.html',styleUrl:'./recipe-card.component.scss'
})
export class RecipeCardComponent {
 readonly categoryLabels = categoryLabels;
 readonly item=input.required<Recipe>();
 readonly params=input<Params>({});
 readonly authorized=input(false);
 readonly favorite=input(false);
 readonly busy=input(false);
 readonly toggle=output<void>();
 readonly opened=output<void>();
}
