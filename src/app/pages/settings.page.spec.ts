import {render} from '../testing/render';
import {it,expect,vi} from 'vitest';
import {SettingsPage} from './settings.page';
import {signal} from '@angular/core';
import {InstallService} from '../core/preferences/install.service';
it('only offers native installation when available outside standalone',async()=>{

 const installed=signal(false);
 const install=vi.fn();
 const {fixture,element}=render(SettingsPage,[{provide:InstallService,useValue:{installed,offer:()=>true,error:()=>false,install}}]);
 fixture.detectChanges();
 element.querySelector('button')!.click();
 expect(install).toHaveBeenCalledOnce();
 installed.set(true);
 fixture.detectChanges();
 expect(element.querySelector('button')).toBeNull();

});
