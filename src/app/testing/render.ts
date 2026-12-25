import '@angular/compiler';
import {type Provider,type Type} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {BrowserTestingModule,platformBrowserTesting} from '@angular/platform-browser/testing';
import {provideRouter} from '@angular/router';
import {afterEach} from 'vitest';

afterEach(()=>TestBed.resetTestEnvironment());

export function render<T>(component:Type<T>,providers:Provider[]=[]){
  TestBed.initTestEnvironment(BrowserTestingModule,platformBrowserTesting());
  TestBed.configureTestingModule({imports:[component],providers:[provideRouter([]),...providers]});
  const fixture=TestBed.createComponent(component);
  return {fixture,element:fixture.nativeElement as HTMLElement,instance:fixture.componentInstance};
}
