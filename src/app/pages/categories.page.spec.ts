import {render} from '../testing/render';
import {it,expect} from 'vitest';
import {CategoriesPage} from './categories.page';
import {categoryOptions} from '../domain/recipes/categories';
it('links each Bulgarian category to its stable query value',async()=>{

 const {fixture,element}=render(CategoriesPage);
 fixture.detectChanges();
 for(const {label,value} of categoryOptions){
   expect(element.querySelector('a[href="/?category='+value+'"]')?.textContent?.trim()).toBe(label);
 }

});
