import {render} from '../../../testing/render';
import {it,expect,vi} from 'vitest';
import {RecipeCoverComponent} from './recipe-cover.component';
import {ImageService} from '../../../data-access/images/image.service';

it('shows only the category icon without requesting a missing photo', () => {
  const downloadUrl = vi.fn();
  const {fixture,element} = render(RecipeCoverComponent, [{provide: ImageService, useValue: {downloadUrl}}]);
  fixture.componentRef.setInput('category', 'soups');
  fixture.detectChanges();
  expect(downloadUrl).not.toHaveBeenCalled();
  expect(element.querySelector('img')).toBeNull();
  expect(element.querySelector('mat-icon')?.textContent?.trim()).toBe('soup_kitchen');
});

it('ignores late image responses and recovers from broken images',async()=>{

 let resolve!:(url:string)=>void;
 const first=new Promise<string>(done=>resolve=done);
 const downloadUrl=vi.fn().mockReturnValueOnce(first).mockResolvedValueOnce('new.webp');
 const {fixture,element}=render(RecipeCoverComponent,[{provide:ImageService,useValue:{downloadUrl}}]);
 fixture.componentRef.setInput('category','soups');
 fixture.componentRef.setInput('path','old');
 fixture.detectChanges();
 fixture.componentRef.setInput('path','new');
 fixture.detectChanges();
 await Promise.resolve();
 resolve('old.webp');
 await first;
 fixture.detectChanges();
 expect(element.querySelector('img')?.getAttribute('src')).toBe('new.webp');
 element.querySelector('img')!.dispatchEvent(new Event('error'));
 fixture.detectChanges();
 expect(element.querySelector('img')).toBeNull();
 expect(element.querySelector('mat-icon')?.textContent?.trim()).toBe('soup_kitchen');

});
