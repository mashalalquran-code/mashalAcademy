import {

  ChangeDetectionStrategy,

  Component,

} from '@angular/core';

import {
  Location,
} from '@angular/common';

@Component({

  selector: 'app-access-denied',

  standalone: true,

  template: `

    <section class="access-denied">

      <h1>403</h1>

      <h2>Access Denied</h2>

      <p>

        You do not have permission to access
        this page, or your permissions could
        not be verified.

      </p>

      <button
        type="button"
        (click)="goBack()">

        Go Back

      </button>

    </section>

  `,

  styles: [`

    :host {
      display: block;
    }

    .access-denied {
      padding: 48px 24px;
      text-align: center;
      color: var(--academy-text, inherit);
    }

    h1 {
      font-size: 64px;
      font-weight: 700;
      color: var(--academy-primary, #7357f6);
    }

    h2 {
      font-size: 24px;
      margin-bottom: 12px;
    }

    p {
      margin-bottom: 24px;
    }

    button {
      padding: 10px 24px;
      border-radius: 8px;
      background: var(--academy-primary, #7357f6);
      color: white;
      cursor: pointer;
    }

  `],

  changeDetection:
    ChangeDetectionStrategy.OnPush,

})
export class AccessDenied {

  constructor(

    private readonly location: Location,

  ) {}

  goBack(): void {

    this.location.back();

  }

}