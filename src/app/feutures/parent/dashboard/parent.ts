import { Component } from '@angular/core';

@Component({
  selector: 'app-parent',

  standalone: true,

  template: `
    <div class="box">
      <div class="box-body">
        <h2 class="text-xl font-semibold">
          Parent Dashboard
        </h2>

        <p class="text-textmuted mt-2">
          Welcome to Mashal Academy
        </p>
      </div>
    </div>
  `,
})
export class Parent {}