import '@angular/compiler';
import {signal} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {BrowserTestingModule,platformBrowserTesting} from '@angular/platform-browser/testing';
import {expect,it,vi} from 'vitest';
import {AuthService} from '../../core/auth/auth.service';
import {FavoriteState} from './favorite-state';
import {FavoriteService} from './favorite.service';

it('isolates pending writes when switching accounts and prevents double submission',async()=>{
  TestBed.initTestEnvironment(BrowserTestingModule,platformBrowserTesting());
  const currentUser=signal({uid:'alice'});
  let finish!:()=>void;
  const add=vi.fn(()=>new Promise<void>(resolve=>{finish=resolve;}));
  try {
    TestBed.configureTestingModule({providers:[
      {provide:AuthService,useValue:{currentUser,isAuthorized:()=>true}},
      {provide:FavoriteService,useValue:{add,list:async(uid:string)=>[uid]}}
    ]});
    const state=TestBed.inject(FavoriteState);
    TestBed.tick();
    await vi.waitFor(()=>expect(state.ready()).toBe(true));
    const pending=state.toggle('new');
    await state.toggle('new');
    expect(add).toHaveBeenCalledOnce();
    currentUser.set({uid:'bob'});
    expect(state.ids().size).toBe(0);
    TestBed.tick();
    await vi.waitFor(()=>expect(state.ready()).toBe(true));
    finish();
    await pending;
    expect([...state.ids()]).toEqual(['bob']);
  } finally { TestBed.resetTestEnvironment(); }
});
