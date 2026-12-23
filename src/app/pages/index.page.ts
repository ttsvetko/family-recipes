import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  standalone: true,
  imports: [RouterLink],
  template: `<main class="page"><header><a routerLink="/" class="brand">Семейни рецепти</a><a routerLink="/about">За проекта</a></header><section><p class="eyebrow">НАШИЯТ СЕМЕЕН ТЕФТЕР</p><h1>Любимите вкусове<br />на едно място.</h1><p>Запазвайте и споделяйте рецепти с близките си.</p><a class="button" routerLink="/login">Вход за семейството</a></section></main>`,
})
export class IndexPage {}
