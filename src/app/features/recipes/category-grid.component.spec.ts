import {render} from '../../testing/render';
import {it,expect} from 'vitest';
import {CategoryGridComponent} from './category-grid.component';

it('limits the preview without dropping full catalogue links',async()=>{

 const {fixture,element}=render(CategoryGridComponent);
 fixture.detectChanges();
 expect(element.querySelectorAll('a')).toHaveLength(8);
 fixture.componentRef.setInput('preview',true);
 fixture.detectChanges();
 expect(element.querySelectorAll('a')).toHaveLength(3);
 expect(element.querySelector('img')?.getAttribute('src')).toBe('dishes/salads.webp');
 expect(element.querySelector('a')?.getAttribute('href')).toBe('/?category=salads');

});
