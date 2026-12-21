import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { KbClickDirective } from './kb-click.directive';

@Component({ template: `<div id="a" appKbClick (click)="n = n + 1"><input id="i"></div><a id="b" role="tab" appKbClick></a>` })
class Host { n = 0; }

describe('KbClickDirective', () => {
  it('makes the element focusable, a button, and Enter/Space activates it', () => {
    TestBed.configureTestingModule({ declarations: [Host, KbClickDirective] });
    const f = TestBed.createComponent(Host); f.detectChanges();
    const a = f.nativeElement.querySelector('#a') as HTMLElement;
    expect(a.getAttribute('tabindex')).toBe('0');
    expect(a.getAttribute('role')).toBe('button');
    expect((f.nativeElement.querySelector('#b') as HTMLElement).getAttribute('role')).toBe('tab'); // existing role kept
    a.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    a.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
    expect(f.componentInstance.n).toBe(2);
    (f.nativeElement.querySelector('#i') as HTMLElement).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(f.componentInstance.n).toBe(2); // typing in a nested input must not trigger it
  });
});
