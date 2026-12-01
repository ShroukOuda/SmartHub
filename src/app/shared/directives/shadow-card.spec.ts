import { ElementRef } from '@angular/core';
import { ShadowCard } from './shadow-card';

describe('ShadowCard', () => {
  it('should create an instance', () => {
    const directive = new ShadowCard(new ElementRef(document.createElement('div')));
    expect(directive).toBeTruthy();
  });
});
