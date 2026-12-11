import { Component } from '@angular/core';
import { OemComparatorComponent } from './components/oem-comparator/oem-comparator.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [OemComparatorComponent],
  template: `<app-oem-comparator></app-oem-comparator>`
})
export class App {}
