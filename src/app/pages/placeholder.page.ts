import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';

@Component({ standalone: true, imports: [RouterLink, MatButtonModule, MatCardModule], template: `<main class="page"><mat-card><mat-card-content><h1>Тази част е в процес на изграждане</h1><a mat-button routerLink="/">Към началото</a></mat-card-content></mat-card></main>` })
export class PlaceholderPage {}
