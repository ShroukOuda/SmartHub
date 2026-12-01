import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class Contact {
  submit(name: string, email: string, message: string): boolean {
  // Simulated submission. Do not log the form contents (PII).
  return true;
  }
}

