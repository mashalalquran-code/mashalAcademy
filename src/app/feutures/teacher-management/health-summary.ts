import { Component, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import type { HealthRecord } from './health-api.service';
@Component({selector:'app-health-summary',standalone:true,imports:[DatePipe],templateUrl:'./health-summary.html',styleUrl:'./health.scss'})
export class HealthSummary { readonly record=input.required<HealthRecord>(); }
