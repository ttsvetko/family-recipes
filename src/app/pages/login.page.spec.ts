import {render} from '../testing/render';
import {it,expect,vi} from 'vitest';
import {LoginPage} from './login.page';
import {signal} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {ActivatedRoute,Router,convertToParamMap} from '@angular/router';
import {AuthService} from '../core/auth/auth.service';
it('retries a failed family check and rejects an external return target',async()=>{

 const retryAccessCheck=vi.fn();
 const granted=signal(false);
 const {fixture,element}=render(LoginPage,[
  {provide:ActivatedRoute,useValue:{snapshot:{queryParamMap:convertToParamMap({returnUrl:'//example.com'})}}},
  {provide:AuthService,useValue:{isConfigured:true,authError:()=> 'Без връзка',retryAccessCheck,isAuthenticated:()=>true,isLoading:()=>false,isAuthorized:granted}}
 ]);
 const navigate=vi.spyOn(TestBed.inject(Router),'navigateByUrl').mockResolvedValue(true);
 fixture.detectChanges();
 element.querySelectorAll('button')[1]!.click();
 expect(retryAccessCheck).toHaveBeenCalledOnce();
 granted.set(true);
 fixture.detectChanges();
 expect(navigate).toHaveBeenCalledWith('/');

});
