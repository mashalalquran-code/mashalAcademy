import { CommonModule } from '@angular/common';

import {
  ChangeDetectionStrategy,
  Component,
} from '@angular/core';

import {
  FormsModule,
} from '@angular/forms';

import {
  RouterOutlet,
  RouterLink,
} from '@angular/router';

import {
  FlatpickrDirective,
  provideFlatpickrDefaults,
} from 'angularx-flatpickr';

import {
  SpkSalesCards,
} from '../../../../@spk/reusable-dashboard/spk-sales-cards/spk-sales-cards';

import {
  SpkApexcharts,
} from '../../../../@spk/spk-apexcharts/apexcharts';

import {
  SpkDropdowns,
} from '../../../../@spk/reusable-ui-elements/spk-dropdowns/spk-dropdowns';

import {
  SpkReusableTables,
} from '../../../../@spk/spk-reusable-tables/spk-reusable-tables';

import * as sales from '../../../shared/data/dashbaords/sales';

import {
  TranslatePipe,
} from '@ngx-translate/core';

// =====================================
// DYNAMIC AUTHORIZATION
// =====================================

import {
  HasPermissionDirective,
} from '../../../shared/authorization/directives/has-permission.directive';

import {
  PERMISSIONS,
} from '../../../shared/authorization/constants/permissions.constants';


@Component({

  selector: 'app-admin',

  standalone: true,

  imports: [

    CommonModule,

    FormsModule,

    RouterOutlet,

    RouterLink,

    FlatpickrDirective,

    SpkSalesCards,

    SpkApexcharts,

    SpkDropdowns,

    SpkReusableTables,

    TranslatePipe,

    HasPermissionDirective,

  ],

  providers: [

    provideFlatpickrDefaults(),

  ],

  templateUrl: './admin.html',

  styleUrl: './admin.scss',

  changeDetection:
    ChangeDetectionStrategy.OnPush,

})
export class Admin {

  // =====================================
  // DASHBOARD DATA
  // =====================================

  readonly salesData = sales;

  // =====================================
  // DYNAMIC PERMISSIONS
  // =====================================

  readonly permissions = PERMISSIONS;

  // =====================================
  // DATE RANGE
  // =====================================

  rangeValue: {
    from: Date;
    to: Date;
  } = {

    from: new Date(),

    to: this.addDays(
      new Date(),
      10,
    ),

  };

  private addDays(
    date: Date,
    days: number,
  ): Date {

    const result = new Date(date);

    result.setDate(
      result.getDate() + days,
    );

    return result;

  }

}