import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({ standalone: true, imports: [RouterLink], template: `<main class="page"><a routerLink="/">← Начало</a><h1>Вход</h1><p>Входът с Google ще бъде наличен след настройка на Firebase.</p></main>` })
export class LoginPage {}
