import { ConfirmService, ToastService } from './feedback.service';

describe('ToastService', () => {
  let toast: ToastService;
  beforeEach(() => { jasmine.clock().install(); toast = new ToastService(); });
  afterEach(() => jasmine.clock().uninstall());

  it('adds toasts with the right kind and auto-dismisses them', () => {
    toast.success('Saved');
    toast.error('Boom');
    expect(toast.toasts$.value.map(t => t.kind)).toEqual(['success', 'error']);
    jasmine.clock().tick(4001);               // success lasts 4s
    expect(toast.toasts$.value.map(t => t.message)).toEqual(['Boom']);
    jasmine.clock().tick(3000);               // error lasts 7s
    expect(toast.toasts$.value.length).toBe(0);
  });

  it('dismiss removes only that toast', () => {
    toast.info('a'); toast.info('b');
    toast.dismiss(toast.toasts$.value[0].id);
    expect(toast.toasts$.value.map(t => t.message)).toEqual(['b']);
  });
});

describe('ConfirmService', () => {
  let confirm: ConfirmService;
  beforeEach(() => (confirm = new ConfirmService()));

  it('resolves true when confirmed and clears the dialog', async () => {
    const p = confirm.ask('Approve this?');
    expect(confirm.state$.value?.message).toBe('Approve this?');
    confirm.state$.value!.resolve(true);
    expect(await p).toBeTrue();
    expect(confirm.state$.value).toBeNull();
  });

  it('resolves false when cancelled', async () => {
    const p = confirm.ask('Approve this?');
    confirm.state$.value!.resolve(false);
    expect(await p).toBeFalse();
  });

  it('opening a second dialog cancels the first', async () => {
    const first = confirm.ask('one');
    const second = confirm.ask('two');
    expect(await first).toBeFalse();
    confirm.state$.value!.resolve(true);
    expect(await second).toBeTrue();
  });

  it('uses the destructive (red) style for deletes and irreversible wording', () => {
    for (const m of ['Delete "x"? This cannot be undone.', 'Remove the image from this broadcast?', 'Permanently delete Sam?', 'Unappoint A from B?', 'Cancel subscription for Sam?']) {
      confirm.ask(m); expect(confirm.state$.value!.destructive).withContext(m).toBeTrue(); confirm.state$.value!.resolve(false);
    }
    for (const m of ['Approve 3 orders?', 'Enable payment access for Sam?', 'Resend this broadcast?']) {
      confirm.ask(m); expect(confirm.state$.value!.destructive).withContext(m).toBeFalse(); confirm.state$.value!.resolve(false);
    }
  });

  it('picks a specific confirm button label from the wording', () => {
    for (const [m, v] of [['Delete "x"? This cannot be undone.', 'Delete'], ['Are you sure you want to delete "A"?', 'Delete'], ['Remove the image?', 'Remove'], ['Approve 3 orders?', 'Approve'], ['Enable payment access?', undefined]] as const) {
      confirm.ask(m); expect(confirm.state$.value!.confirmText).withContext(m).toBe(v); confirm.state$.value!.resolve(false);
    }
  });

  it('an explicit destructive flag overrides the wording heuristic', () => {
    confirm.ask({ message: 'Approve?', destructive: true });
    expect(confirm.state$.value!.destructive).toBeTrue();
  });
});
