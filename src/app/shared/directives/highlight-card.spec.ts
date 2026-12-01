import { ElementRef } from '@angular/core';
import { HighlightCard } from './highlight-card';

describe('HighlightCard', () => {
  it('should create an instance', () => {
    const directive = new HighlightCard(new ElementRef(document.createElement('div')));
    expect(directive).toBeTruthy();
  });
});
