import {render} from '../../../testing/render';
import {beforeEach,it,expect,vi} from 'vitest';
import {RecipeCardComponent} from './recipe-card.component';
import {mockRecipes} from '../../../features/recipes/mock-recipes.data';

// jsdom has no viewport. Keep the deferred cover offscreen for these tests.
beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
  return () => { vi.unstubAllGlobals(); };
});

it('retains filter links and disables an in-flight favorite action',async()=>{

 const {fixture,element,instance}=render(RecipeCardComponent);
 fixture.componentRef.setInput('item',mockRecipes[0]);
 fixture.componentRef.setInput('params',{q:'soup'});
 fixture.detectChanges();
 expect(element.querySelector('a')?.getAttribute('href')).toContain('?q=soup');
 expect(element.querySelector('.heart')).toBeNull();
 fixture.componentRef.setInput('authorized',true);
 fixture.componentRef.setInput('busy',true);
 fixture.detectChanges();
 const toggle=vi.fn();
 instance.toggle.subscribe(toggle);
 element.querySelector<HTMLButtonElement>('.heart')!.click();
 expect(toggle).not.toHaveBeenCalled();

});

it('updates the category badge without nesting a link inside the recipe link', () => {
 const {fixture,element}=render(RecipeCardComponent);
 for (const [category,label] of [['salads','Салати'],['soups','Супи']]) {
   fixture.componentRef.setInput('item',{...mockRecipes[0],category});
   fixture.detectChanges();
   expect(element.querySelector(`app-category [data-food="${category}"]`)?.textContent).toBe(label);
   expect(element.querySelector('app-category a')).toBeNull();
 }
});
