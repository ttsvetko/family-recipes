import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';

@Component({ standalone: true, imports: [RouterLink, MatButtonModule, MatCardModule], template: `<main class="page"><a mat-button routerLink="/">← Начало</a><mat-card><mat-card-content><h1>За семейните рецепти</h1><p>Място за рецепти, истории и вкусове, предавани между поколенията.</p></mat-card-content></mat-card></main>` })
export class AboutPage {}
