import { X } from 'lucide-react';
import type { FormEventHandler, ReactNode } from 'react';

import { cx } from '#/lib/cx';

import { LEAVE_UNSAVED, type Question } from './confirm';
import { closeOrAsk, useModalDialog } from './dialog';
import { Button } from './ui';

/**
 * A wide dialog over the page, for picking from many or editing one thing at length: on a phone
 * it fills the screen, with its title and a close button along the top. On a bigger screen the
 * dialog covers the window and the card in it grows as tall as it needs, so the scrollbar at the
 * window's edge scrolls the card (the page behind stays put). `className` sizes the card. With
 * `leave` (an editor with unsaved changes), closing it asks that question first.
 */
export const Modal = ({ title, open, onClose, children, className, leave }: { title: ReactNode; open: boolean; onClose: () => void; children: ReactNode; className?: string; leave?: Question | null }) => {
    const dialog = useModalDialog(open, onClose, leave);

    return (
        <dialog
            {...dialog}
            className="m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto overscroll-contain border-0 bg-surface p-0 text-ink sm:bg-transparent sm:px-6 sm:py-[6dvh]"
        >
            {open && (
                <div
                    className={cx(
                        'flex h-full animate-rise flex-col overflow-clip bg-surface sm:mx-auto sm:h-auto sm:max-w-3xl sm:rounded-2xl sm:border sm:border-line sm:shadow-overlay',
                        className,
                    )}
                >
                    <div className="flex items-center justify-between gap-3 border-b border-line bg-surface px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 sm:px-5">
                        <h2 className="min-w-0 truncate text-base font-semibold">{title}</h2>
                        <button type="button" onClick={() => closeOrAsk(onClose, leave)} aria-label="Close" className="grid size-10 shrink-0 place-items-center rounded-lg text-muted hover:bg-subtle hover:text-ink sm:size-8">
                            <X className="size-4" />
                        </button>
                    </div>
                    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pb-[env(safe-area-inset-bottom)] sm:overflow-visible">{children}</div>
                </div>
            )}
        </dialog>
    );
};

const BODY = 'flex flex-col gap-4 p-4 sm:p-5';

/**
 * A dialog's content: 16px from its edges on a phone and 20px from a tablet up, as its header is,
 * its parts 16px apart. With `onSubmit` it is the dialog's form, its `ModalActions` last.
 */
export const ModalBody = ({ onSubmit, children, 'data-testid': testId }: { onSubmit?: FormEventHandler<HTMLFormElement>; children: ReactNode; 'data-testid'?: string }) => (
    onSubmit
        ? <form onSubmit={onSubmit} className={BODY} data-testid={testId}>{children}</form>
        : <div className={BODY} data-testid={testId}>{children}</div>
);

/**
 * The buttons at the foot of a dialog's form, on a rule of their own and to the right: Cancel (a
 * ghost button) first, the action it is for last.
 */
export const ModalActions = ({ children }: { children: ReactNode }) => (
    <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4">{children}</div>
);

/**
 * The foot of an editor in a dialog, the same on every page: what takes the thing away (a
 * danger-ghost Delete, and why it can't be) to the left as `children`, then Cancel, which asks
 * first when there are changes not saved, and `save`, the form's submit button, to the right.
 * Without `save` the viewer can only read it, and Cancel reads Close.
 */
export const EditorActions = ({ children, save, unsaved, onClose }: { children?: ReactNode; save?: ReactNode; unsaved: boolean; onClose: () => void }) => (
    <ModalActions>
        {children}
        <span className="flex-1" />
        <Button variant="ghost" onClick={() => closeOrAsk(onClose, unsaved ? LEAVE_UNSAVED : null)}>{save ? 'Cancel' : 'Close'}</Button>
        {save}
    </ModalActions>
);
