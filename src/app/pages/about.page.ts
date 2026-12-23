import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({ standalone: true, imports: [RouterLink], template: `<main class="page"><a routerLink="/">← Начало</a><h1>За семейните рецепти</h1><p>Място за рецепти, истории и вкусове, предавани между поколенията.</p></main>` })
export class AboutPage {}
