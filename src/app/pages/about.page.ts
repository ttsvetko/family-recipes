import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';

@Component({ standalone: true, imports: [RouterLink, MatButtonModule, MatCardModule], styleUrl: './about.page.scss', templateUrl: './about.page.html' })
export class AboutPage {}
