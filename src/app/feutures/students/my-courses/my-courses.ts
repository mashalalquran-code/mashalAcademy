import { Component, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';
@Component({selector:'app-my-courses',standalone:true,imports:[RouterLink],templateUrl:'./my-courses.html',styleUrl:'./my-courses.scss',changeDetection:ChangeDetectionStrategy.OnPush})
export class MyCourses {}
