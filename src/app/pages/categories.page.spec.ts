import {render} from '../testing/render';
import {it,expect} from 'vitest';
import {RecipeService} from '../data-access/recipes/recipe.service';
import {CategoriesPage} from './categories.page';
import {categoryOptions} from '../domain/recipes/categories';
it('links each Bulgarian category to its stable query value',async()=>{

 const {fixture,element}=render(CategoriesPage,[{provide:RecipeService,useValue:{isConfigured:true,listCatalog:async()=>({recipes:[{category:"salads"}]})}}]);
 fixture.detectChanges();
 await fixture.whenStable();
 fixture.detectChanges();
 expect(element.querySelector('[data-food=salads] small')?.textContent?.trim()).toBe('1 рецепта');
 for(const {label,value} of categoryOptions){
   expect(element.querySelector('a[href="/?category='+value+'"] strong')?.textContent?.trim()).toBe(label);
 }

});
