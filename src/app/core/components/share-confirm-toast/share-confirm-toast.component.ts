import { Component, OnInit } from '@angular/core';
import { NgPrimeModule } from '@prime-ng';

@Component({
  selector: 'app-share-confirm-toast',
  standalone: true,
  templateUrl: './share-confirm-toast.component.html',
  imports: [NgPrimeModule]
})
export class ShareConfirmToastComponent implements OnInit {

    constructor() { }

    ngOnInit(): void {
    }

}
