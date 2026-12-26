import {render} from '../testing/render';
import {it,expect,vi} from 'vitest';
import {ShoppingListPage} from './shopping-list.page';
import {ShoppingListService} from '../features/shopping/shopping-list.service';
it('rejects whitespace and combines quantity and unit on submit',async()=>{

 const addManual=vi.fn();
 const {instance,element,fixture}=render(ShoppingListPage,[{provide:ShoppingListService,useValue:{items:()=>[],warning:()=>'',addManual}}]);
 fixture.detectChanges();
 const product=element.querySelector('input')!;
 instance.entry.setValue({product:' ',amount:'2',unit:' кг '});
 expect(window.dispatchEvent(new Event('before-app-update',{cancelable:true}))).toBe(false);
 instance.addItem(product);
 expect(addManual).not.toHaveBeenCalled();
 instance.entry.controls.product.setValue('ябълки');
 expect(window.dispatchEvent(new Event('before-app-update',{cancelable:true}))).toBe(false);
 instance.addItem(product);
 expect(addManual).toHaveBeenCalledWith('ябълки','2 кг');
 expect(instance.entry.controls.product.value).toBe('');
 expect(window.dispatchEvent(new Event('before-app-update',{cancelable:true}))).toBe(true);

});
